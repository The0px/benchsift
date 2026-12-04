import { useEffect, useRef, useSyncExternalStore, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import type { SceneLoader } from "./scenes";

/*
 * A 3D scene in a box the page reserves (stage.ts). Nothing of it is fetched
 * before its box comes near the screen: a scene further down the page costs
 * nothing until the visitor gets there. Decorative: hidden from assistive
 * technology, and left still under reduced motion.
 */

const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribe = (notify: () => void) => {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};

/** `load` must keep its identity between renders: pass a loader of scenes/index.ts. */
export function Diorama({ load, className, style }: { load: SceneLoader; className?: string; style?: CSSProperties }) {
  const host = useRef<HTMLSpanElement>(null);
  const still = useSyncExternalStore(subscribe, () => window.matchMedia(REDUCED).matches, () => false);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let stop: (() => void) | undefined;
    let gone = false;
    const near = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      near.disconnect();
      Promise.all([import("./stage"), load()]).then(
        ([{ mount }, scene]) => { if (!gone) stop = mount(element, scene.default, { still }); },
        () => { element.dataset.state = "off"; },
      );
    }, { rootMargin: "400px" });
    near.observe(element);
    return () => {
      gone = true;
      near.disconnect();
      stop?.();
    };
  }, [load, still]);

  return <span ref={host} aria-hidden="true" className={cn("diorama select-none", className)} style={style} />;
}
