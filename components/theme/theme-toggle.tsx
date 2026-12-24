"use client";

import { Moon, Sun } from "lucide-react";
import { IconButton } from "@/components/ui/button";
import { useTheme } from "./use-theme";

/**
 * Both states are rendered and swapped by the `dark:` variant rather than by
 * React state — the active theme is only known after hydration, and a JS-driven
 * toggle would show the wrong icon on the first frame of every dark-mode load.
 */
export function ThemeToggle() {
  const { toggle } = useTheme();

  return (
    <>
      <IconButton
        label="Switch to dark theme"
        onClick={toggle}
        icon={<Moon className="size-5" aria-hidden="true" />}
        className="dark:hidden"
      />
      <IconButton
        label="Switch to light theme"
        onClick={toggle}
        icon={<Sun className="size-5" aria-hidden="true" />}
        className="hidden dark:inline-flex"
      />
    </>
  );
}
