import { useRouter, useRouterState } from "@tanstack/react-router";
import { Presence } from "radix-ui/internal";
import { cloneElement, useEffect, type ReactElement } from "react";
import { arriveFrom, leaveFor, startMotion, watchLinks } from "@/lib/motion";

/**
 * Keeps what the site opens by itself on the page while it leaves, as Radix
 * does for its own: the stylesheet moves a thing in and out by its
 * `data-state` ("Opening"), and one it gives no way out is gone at once.
 */
export function Leaves({ open, children }: { open: boolean; children: ReactElement<{ "data-state"?: string }> }) {
  return <Presence.Root present={open}>{cloneElement(children, { "data-state": open ? "open" : "closed" })}</Presence.Root>;
}

/** Starts the page's motion (lib/motion.ts) on each page shown, and tells it when one page gives way to another. */
export function Motion() {
  const router = useRouter();
  const pathname = useRouterState({ select: (state) => state.resolvedLocation?.pathname ?? state.location.pathname });

  useEffect(() => {
    const main = document.getElementById("main-content");
    if (main) return startMotion(main);
  }, [pathname]);

  useEffect(() => {
    const stops = [
      watchLinks(),
      router.subscribe("onBeforeNavigate", ({ toLocation, pathChanged }) => { if (pathChanged) leaveFor(toLocation.pathname); }),
      router.subscribe("onRendered", ({ fromLocation, pathChanged }) => { if (pathChanged && fromLocation) arriveFrom(fromLocation.pathname); }),
    ];
    return () => { for (const stop of stops) stop(); };
  }, [router]);

  return null;
}
