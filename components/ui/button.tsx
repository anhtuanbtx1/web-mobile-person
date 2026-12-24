"use client";

import { Loader2 } from "lucide-react";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-primary text-on-primary hover:bg-primary-hover active:bg-primary-hover",
  secondary:
    "bg-surface text-foreground border border-border-strong hover:bg-surface-sunken active:bg-pressed",
  ghost: "text-primary hover:bg-primary-soft active:bg-primary-soft",
  danger: "bg-danger text-on-danger hover:brightness-110 active:brightness-110",
};

const SIZES: Record<Size, string> = {
  // Every size clears 44px of touch target even when the visual box is shorter.
  sm: "h-9 min-h-9 px-3 text-footnote gap-1.5 touch-target",
  md: "h-11 px-4 text-body gap-2",
  lg: "h-13 px-5 text-callout gap-2",
};

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  block?: boolean;
  icon?: ReactNode;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = "primary",
      size = "md",
      loading = false,
      block = false,
      icon,
      className,
      children,
      disabled,
      type = "button",
      ...props
    },
    ref,
  ) {
    return (
      <button
        ref={ref}
        type={type}
        // Stays clickable while loading so the label never jumps; the handler
        // guards re-entry. Only a truly unavailable action is disabled.
        disabled={disabled}
        aria-busy={loading || undefined}
        className={cn(
          "inline-flex select-none items-center justify-center rounded-control font-semibold",
          "transition-[background-color,color,opacity,filter,scale] duration-150 ease-out-quart",
          // Scale, not layout — a press must not nudge its neighbours.
          "active:scale-[0.97]",
          "disabled:pointer-events-none disabled:opacity-45",
          VARIANTS[variant],
          SIZES[size],
          block && "w-full",
          className,
        )}
        {...props}
      >
        {loading ? (
          <Loader2 className="size-[1.125em] animate-spin" aria-hidden="true" />
        ) : (
          icon
        )}
        {children}
      </button>
    );
  },
);

type IconButtonProps = Omit<ButtonProps, "children" | "icon" | "block"> & {
  /** Required: an icon alone tells a screen reader nothing. */
  label: string;
  icon: ReactNode;
};

export function IconButton({
  label,
  icon,
  variant = "ghost",
  className,
  ...props
}: IconButtonProps) {
  return (
    <Button
      aria-label={label}
      variant={variant}
      className={cn("size-11 shrink-0 rounded-full p-0", className)}
      {...props}
    >
      {icon}
    </Button>
  );
}
