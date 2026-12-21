import { cloneElement, type ReactElement } from "react";

/** Shows what the site opens by itself, marked with the `data-state` the stylesheet fades in. */
export function Leaves({ open, children }: { open: boolean; children: ReactElement<{ "data-state"?: string }> }) {
  return open ? cloneElement(children, { "data-state": "open" }) : null;
}
