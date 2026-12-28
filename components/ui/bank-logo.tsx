"use client";

import { Landmark } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { bankLogoId, bankLogoSrc } from "@/lib/banks";

type Props = {
  /** The account's `bank_code`. An unknown one falls back, it does not break. */
  code: string | null | undefined;
  className?: string;
};

/**
 * A bank's mark, or the generic one when there isn't a mark to show.
 *
 * Decorative: every row that uses this prints the bank's name as text
 * beside it, so the image carries no information of its own and is hidden
 * from assistive tech rather than given an alt that would be read twice.
 *
 * A plain <img>, not next/image: these are static SVGs, which next/image
 * passes through unoptimized anyway, and the fallback needs an onError the
 * wrapper does not expose cleanly.
 */
export function BankLogo({ code, className }: Props) {
  const id = bankLogoId(code);
  // A file can be missing even when the id is known — a trimmed logo folder,
  // a bad deploy — and a broken-image glyph is worse than the generic mark.
  const [broken, setBroken] = useState(false);

  if (!id || broken) {
    return (
      <span
        aria-hidden="true"
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-primary",
          className,
        )}
      >
        <Landmark className="size-[1.125rem]" />
      </span>
    );
  }

  return (
    // The ring does the work a border cannot: several marks are white or
    // near-white inside their disc, which would float edgeless on a light
    // card without something to end them.
    <img
      src={bankLogoSrc(id)}
      alt=""
      aria-hidden="true"
      width={36}
      height={36}
      onError={() => setBroken(true)}
      className={cn(
        "size-9 shrink-0 rounded-full bg-white ring-1 ring-border-strong ring-inset",
        className,
      )}
    />
  );
}
