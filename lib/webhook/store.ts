import { appendFile, mkdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import type { TransactionEvent } from "./schema";

// Overridable so a test run can be pointed at a scratch log instead of
// writing salary events into the log the dashboard reads.
const FILE = process.env.WEBHOOK_EVENTS_FILE
  ? path.resolve(process.cwd(), process.env.WEBHOOK_EVENTS_FILE)
  : path.join(process.cwd(), ".data", "events.jsonl");
const DIR = path.dirname(FILE);

export type StoredEvent = TransactionEvent & { received_at: string };

/**
 * Append-only JSONL log of received events.
 *
 * Deliberate limits of this storage choice, so they are not discovered later:
 *  - Single process only. The seen-id set and the write queue live in memory,
 *    so two Node processes against one file can both accept the same event id
 *    and can interleave writes. Move to SQLite or Postgres before running more
 *    than one instance.
 *  - Startup cost is O(file size): the id set is hydrated by reading the whole
 *    log once.
 *  - No deletion or compaction.
 */

let seen: Set<string> | null = null;
let hydrating: Promise<Set<string>> | null = null;
/** Bytes we believe are on disk, used to notice external truncation. */
let knownSize = 0;

// Serializes appends. fs.appendFile is not atomic for arbitrary sizes, so two
// concurrent writes could interleave and corrupt a line.
let writeQueue: Promise<unknown> = Promise.resolve();

async function hydrate(): Promise<Set<string>> {
  const ids = new Set<string>();
  let raw: string;
  try {
    raw = await readFile(FILE, "utf8");
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return ids;
    throw err;
  }

  for (const line of raw.split("\n")) {
    if (!line.trim()) continue;
    try {
      const parsed = JSON.parse(line) as { id?: unknown };
      if (typeof parsed.id === "string") ids.add(parsed.id);
    } catch {
      // A torn final line from an interrupted write — skip it rather than
      // failing every subsequent request.
    }
  }
  return ids;
}

async function currentSize(): Promise<number> {
  try {
    return (await stat(FILE)).size;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return 0;
    throw err;
  }
}

async function seenIds(): Promise<Set<string>> {
  // The cache is only valid while the file still contains everything we think
  // it does. Deleting or truncating the log out from under a running server —
  // exactly what `npm run seed:reset` does — would otherwise leave every
  // re-sent event looking like a duplicate, and the reseed would silently
  // write nothing.
  if (seen && (await currentSize()) < knownSize) {
    seen = null;
    hydrating = null;
    knownSize = 0;
  }

  if (seen) return seen;

  hydrating ??= hydrate().then(async (ids) => {
    knownSize = await currentSize();
    seen = ids;
    return ids;
  });
  return hydrating;
}

export type AppendResult = { duplicate: boolean };

export async function appendEvent(event: TransactionEvent): Promise<AppendResult> {
  const ids = await seenIds();
  if (ids.has(event.id)) return { duplicate: true };

  // Reserved before the await so two in-flight requests with the same id
  // cannot both pass the check above and write twice.
  ids.add(event.id);

  const stored: StoredEvent = { ...event, received_at: new Date().toISOString() };
  const line = `${JSON.stringify(stored)}\n`;

  const write = writeQueue.then(async () => {
    await mkdir(DIR, { recursive: true });
    await appendFile(FILE, line, "utf8");
    knownSize += Buffer.byteLength(line, "utf8");
  });
  // Keep the chain alive even if this write fails, or every later append hangs.
  writeQueue = write.catch(() => {});

  try {
    await write;
  } catch (err) {
    // Roll the reservation back so a retry of a failed write is not mistaken
    // for a duplicate and silently dropped.
    ids.delete(event.id);
    throw err;
  }

  return { duplicate: false };
}

/** Reads the whole log. For tests and for wiring the dashboard up later. */
export async function readEvents(): Promise<StoredEvent[]> {
  try {
    const raw = await readFile(FILE, "utf8");
    return raw
      .split("\n")
      .filter((l) => l.trim())
      .flatMap((l) => {
        try {
          return [JSON.parse(l) as StoredEvent];
        } catch {
          return [];
        }
      });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw err;
  }
}

/** Test hook: drops the in-memory id cache so a fresh file is re-read. */
export function __resetCache() {
  seen = null;
  hydrating = null;
  knownSize = 0;
}

export const EVENTS_FILE = FILE;
