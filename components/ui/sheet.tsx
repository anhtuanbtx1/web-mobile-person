"use client";

import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { IconButton } from "./button";

type SheetProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  /** Footer actions pinned above the home indicator. */
  footer?: ReactNode;
};

/**
 * Bottom sheet built on <dialog>, which gives us the focus trap, Escape, the
 * top layer, and background inertness without reimplementing any of it.
 */
export function Sheet({ open, onClose, title, children, footer }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  // Locks the page behind the sheet; without this, iOS scrolls the body
  // underneath once the sheet's own content hits its end.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={onClose}
      // Backdrop taps close; taps inside the panel must not bubble out to here.
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      aria-label={title}
      className={cn(
        "sheet m-0 mt-auto w-full max-w-app bg-transparent p-0 backdrop:bg-scrim",
        "mx-auto max-h-[85dvh]",
      )}
    >
      <div
        className={cn(
          "flex max-h-[85dvh] flex-col rounded-t-sheet bg-surface",
          "pb-[env(safe-area-inset-bottom,0px)]",
        )}
      >
        <div className="flex items-center gap-2 border-b border-border px-4 py-3">
          {/* Grabber reads as "draggable", so it's omitted: this sheet isn't. */}
          <h2 className="min-w-0 flex-1 truncate text-callout font-semibold">
            {title}
          </h2>
          <IconButton
            label="Close"
            onClick={onClose}
            icon={<X className="size-5" aria-hidden="true" />}
            className="-mr-2"
          />
        </div>

        <div className="overflow-y-auto overscroll-contain px-4 py-4">
          {children}
        </div>

        {footer && (
          <div className="border-t border-border px-4 py-3">{footer}</div>
        )}
      </div>
    </dialog>
  );
}
