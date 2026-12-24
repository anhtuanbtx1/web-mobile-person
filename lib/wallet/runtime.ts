/**
 * Whether this deployment has somewhere durable to append events.
 *
 * On Vercel it does not: Node functions get a read-only filesystem with a
 * writable /tmp, and "files in /tmp belong to a single function instance —
 * other instances can't read them, and they don't persist after the instance
 * stops." A JSONL log there would lose idempotency across instances and
 * vanish between cold starts, so the webhook refuses rather than pretending
 * to record, and the dashboard renders demo data instead of a permanent
 * empty state.
 *
 * Swap in Postgres/Redis and this becomes `true` everywhere.
 */
export const HAS_WRITABLE_STORE = !process.env.VERCEL;
