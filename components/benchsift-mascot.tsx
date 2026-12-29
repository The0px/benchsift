import { createContext, useContext, useEffect, useImperativeHandle, useRef, useState, type Ref, type RefObject } from "react";
import { MusicNotes, Stop } from "@/components/icons";
import { useMascotLevel } from "@/components/mascot-volume";
import { useI18n } from "@/lib/i18n";
import { portraitSizes, startKingfisher, type MascotHandle, type Portrait } from "@/lib/kingfisher";
import { cn } from "@/lib/utils";

export const SidebarBird = createContext<RefObject<MascotHandle | null> | null>(null);

/** The same mechanical kingfisher as in the films. */
export function BenchSiftMascot({
  ref,
  recordRef,
  compact = false,
  pose,
  alt = "",
  className,
}: {
  ref?: Ref<MascotHandle>;
  recordRef?: RefObject<HTMLAudioElement | null>;
  compact?: boolean;
  pose: Portrait;
  alt?: string;
  className?: string;
}) {
  const { t } = useI18n();
  const button = useRef<HTMLButtonElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const bird = useRef<ReturnType<typeof startKingfisher> | null>(null);
  const level = useMascotLevel();
  const sidebar = useContext(SidebarBird);
  const [singing, setSinging] = useState(false);
  const label = singing ? t.about.stopMascot : t.about.hearMascot;
  const Icon = singing ? Stop : MusicNotes;
  useImperativeHandle(ref, () => ({
    respond(gesture, target) {
      // The title portrait is a fallback for layouts without the deck.
      const visible = pose === "perched" || button.current?.offsetWidth ? bird.current : sidebar?.current;
      visible?.respond(gesture, target);
    },
    follow: (frame, delta, ready) => bird.current?.follow?.(frame, delta, ready),
  }), [pose, sidebar]);
  useEffect(() => {
    if (!button.current || !canvas.current) return;
    const player = startKingfisher(pose, button.current, canvas.current, setSinging, recordRef?.current);
    bird.current = player;
    if (compact && sidebar) sidebar.current = player;
    return () => {
      if (sidebar?.current === player) sidebar.current = null;
      bird.current = null;
      player.stop();
    };
  }, [pose, recordRef, compact, sidebar]);
  useEffect(() => { bird.current?.setLevel(level); }, [level, pose, recordRef, compact, sidebar]);

  return (
    <button
      type="button"
      ref={button}
      data-kingfisher={pose}
      aria-label={label}
      aria-description={alt || undefined}
      title={label}
      className={cn(
        "group/bird relative block aspect-square shrink-0 touch-manipulation rounded-full select-none",
        "focus-visible:ring-4 focus-visible:ring-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        className,
      )}
    >
      <img
        src={`/mascot/kingfisher-${pose}.webp`}
        width={portraitSizes[pose]}
        height={portraitSizes[pose]}
        alt={alt}
        loading={compact || pose !== "perched" ? "lazy" : undefined}
        decoding="async"
        className="pointer-events-none size-full group-data-animated/bird:invisible"
      />
      <canvas
        ref={canvas}
        aria-hidden="true"
        width={1}
        height={1}
        className="pointer-events-none invisible absolute inset-0 size-full group-data-animated/bird:visible"
      />
      <span className={cn(
        "absolute grid place-items-center rounded-full border bg-card text-foreground shadow-sm group-hover/bird:border-ring group-hover/bird:text-link",
        pose === "perched" ? (compact ? "size-4.5" : "size-6 xl:size-7") : "size-5 sm:size-6",
        pose === "flight" && "bottom-[13%] left-[7%] sm:bottom-[18%] sm:left-[10%]",
        pose === "watching" && "bottom-[6%] left-[4%]",
        // The last spark drops to the wing just inside this edge.
        pose === "perched" && (recordRef ? "top-[19%] -right-[4%]" : "bottom-[15%] left-[7%]"),
      )}>
        <Icon className={compact ? "size-3" : pose === "perched" ? "size-4" : "size-3 sm:size-3.5"} />
      </span>
    </button>
  );
}
