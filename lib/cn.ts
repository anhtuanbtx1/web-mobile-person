import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge classifies an unrecognised `text-*` as a COLOUR, so without
 * this our custom sizes collide with our custom colours: `cn("text-body",
 * "text-success")` silently drops the size. Every custom token that shares a
 * utility prefix with a built-in group has to be declared here.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "caption",
            "footnote",
            "body",
            "callout",
            "title-1",
            "title-2",
            "title-3",
            "display",
          ],
        },
      ],
      shadow: [{ shadow: ["raised"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
