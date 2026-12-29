import {
  createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject,
} from "react";
import { BenchSiftMascot, SidebarBird } from "@/components/benchsift-mascot";
import { MascotVolumeProvider, RecordVolume } from "@/components/mascot-volume";
import { Pause, Play } from "@/components/icons";
import { SegmentedControl } from "@/components/segmented-control";
import { useI18n } from "@/lib/i18n";
import type { MascotHandle } from "@/lib/kingfisher";
import { callEvent, records, type Side } from "@/lib/record-motion";
import { duration, startTurntable, turntableArt, type Playback } from "@/lib/turntable";
import { cn } from "@/lib/utils";

const sides = [{ value: "a", label: "A" }, { value: "b", label: "B" }] as const;

type RecordOptions = {
  initialSide?: Side;
  cueSeconds?: number;
  onSideChange?: (side: Side) => void;
};

const RecordContext = createContext<{
  audio: RefObject<HTMLAudioElement | null>;
  player: ReturnType<typeof startTurntable> | null;
  state: Playback;
  side: Side;
  choose: (next: Side) => void;
  heard: boolean;
  explored: boolean;
} | null>(null);

export function useRecordPlayback() {
  const record = useContext(RecordContext);
  return { playing: record?.state === "playing", name: records[record?.side ?? "a"].name };
}

/** Mount the audio above the router outlet. Only the controls belong to a page. */
export function TurntableProvider({ children, initialSide = "a", cueSeconds, onSideChange }: RecordOptions & { children: ReactNode }) {
  const audio = useRef<HTMLAudioElement>(null);
  const sidebar = useRef<MascotHandle>(null);
  const [player, setPlayer] = useState<ReturnType<typeof startTurntable> | null>(null);
  const [heard, setHeard] = useState(false);
  const [explored, setExplored] = useState(false);
  const [side, setSide] = useState<Side>(initialSide);
  const [state, setState] = useState<Playback>("idle");

  useEffect(() => {
    const record = audio.current;
    if (!record) return;
    const controller = startTurntable(record, setState);
    const hint = () => setHeard(true);
    record.addEventListener(callEvent, hint, { once: true });
    setPlayer(controller);
    return () => {
      record.removeEventListener(callEvent, hint);
      controller.stop();
    };
  }, []);

  useEffect(() => {
    if (cueSeconds !== undefined) player?.cue(cueSeconds);
  }, [player, cueSeconds]);

  // Leave the drag hint on the first play. A pause or a seek reveals
  // the track change without adding another row or moving the controls.
  function offerChange() {
    if (!explored && side === "a" && audio.current && audio.current.currentTime > 0) setExplored(true);
  }

  const value = useMemo(() => ({
    audio, player, state, side, heard, explored,
    choose(next: Side) {
      if (!player || side === next) return;
      player.choose(next);
      setSide(next);
      onSideChange?.(next);
    },
  }), [player, state, side, heard, explored, onSideChange]);

  return (
    <RecordContext value={value}>
      <audio ref={audio} data-side={side} preload="none" onPause={offerChange} onSeeked={offerChange} />
      <SidebarBird value={sidebar}>
        <MascotVolumeProvider audio={audio}>{children}</MascotVolumeProvider>
      </SidebarBird>
    </RecordContext>
  );
}

/** The standalone film preview supplies its own side and starting frame. */
export function MascotPlayer({ compact = false, ...options }: RecordOptions & { compact?: boolean }) {
  const record = useContext(RecordContext);
  if (!record) {
    return <TurntableProvider {...options}><MascotPlayer compact={compact} /></TurntableProvider>;
  }
  return <RecordView compact={compact} record={record} />;
}

function RecordView({ compact, record: session }: {
  compact: boolean;
  record: NonNullable<React.ContextType<typeof RecordContext>>;
}) {
  const { t } = useI18n();
  const { audio, player, state, side, heard, explored, choose } = session;
  const mascot = useRef<MascotHandle>(null);
  const cover = useRef<HTMLImageElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const counter = useRef<HTMLSpanElement>(null);
  const groove = useRef<HTMLDivElement>(null);
  const record = records[side];
  const playing = state === "playing";
  const retry = compact && state === "error";
  const label = retry ? t.about.recordError : (playing ? t.about.pauseRecord : t.about.playRecord)(record.name);
  const Icon = playing ? Pause : Play;

  useEffect(() => {
    if (!player || !canvas.current || !counter.current || !groove.current) return;
    return player.attach(canvas.current, counter.current, groove.current,
      (frame, delta, ready) => mascot.current?.follow?.(frame, delta, ready));
  }, [player]);

  function select(next: Side) {
    if (side === next) return;
    if (audio.current?.paused) mascot.current?.respond("look", cover.current);
    choose(next);
  }

  return (
    <figure data-compact={compact || undefined} className="@container/deck relative mx-auto w-full max-w-[21rem] text-center sm:max-w-none">
      <div data-record-art className="relative mx-auto aspect-[4/3] select-none">
        <img
          ref={cover}
          src={turntableArt(`turntable-${side}.webp`)}
          alt=""
          width={800}
          height={600}
          loading={compact ? "lazy" : undefined}
          decoding="async"
          className="block size-full"
        />
        <canvas
          ref={canvas}
          width={1}
          height={1}
          aria-hidden="true"
          hidden
          className="pointer-events-none absolute top-[14.66667%] left-[11%] h-[66.66667%] w-[58%]"
        />
        {/* Centre the feet on the engraved circle, leaving the pickup free. */}
        <div className="absolute top-[9.57%] left-[46.22%] z-10 w-[50.5%]">
          <BenchSiftMascot ref={mascot} pose="perched" alt={t.about.mascotAlt} recordRef={audio} compact={compact} className="w-full" />
        </div>
      </div>
      <div data-record-buttons className={cn("mx-auto flex max-w-[21rem] items-center justify-center", compact ? "gap-0.5" : "gap-1")}>
        <button
          data-record-play
          type="button"
          title={label}
          aria-label={label}
          onClick={player?.toggle}
          className={cn(
            "group/record flex min-w-0 flex-1 items-center gap-1.5 rounded-full font-medium tracking-tight before:absolute before:inset-x-0 before:top-0 before:mx-auto before:aspect-[4/3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:h-11",
            compact ? "h-10 text-left text-xs" : "h-11 border bg-card pr-2.5 pl-1.5 text-xs shadow-sm hover:border-foreground/30 @min-[20.25rem]/deck:text-sm sm:pl-1 sm:@min-[20.25rem]/deck:h-9 pointer-coarse:pl-1.5",
          )}
        >
          <span className={cn("grid shrink-0 place-items-center rounded-full bg-primary text-primary-foreground group-hover/record:bg-primary/85", compact ? "size-8" : "size-7")}>
            <Icon className="size-4" aria-hidden="true" />
          </span>
          <span data-record-title className="grid min-w-0 gap-0.5 text-left @min-[20.25rem]/deck:contents">
            <span aria-live={compact ? "off" : "polite"} className="truncate">{record.name}</span>
            <span ref={counter} hidden={retry} aria-hidden="true" className="figure text-xs text-muted-foreground @min-[20.25rem]/deck:ml-auto">
              {duration(record.seconds)}
            </span>
            {retry && <span role="alert" className="text-link">{t.errors.actions.retry}</span>}
          </span>
        </button>
        {/* Keep keyboard order next to Play while the hit area follows the printed record. */}
        <div data-record-dial className="pointer-events-none absolute inset-x-0 top-0 mx-auto aspect-[4/3]">
          <div
            ref={groove}
            role="slider"
            tabIndex={0}
            hidden
            aria-label={t.about.recordPosition}
            aria-description={t.about.recordKeys}
            aria-valuemin={0}
            aria-valuemax={record.seconds}
            aria-valuenow={0}
            title={t.about.turnRecord}
            className="pointer-events-auto absolute top-[60.2%] left-[32.54%] z-10 h-[23.5%] min-h-11 w-[40%] -translate-1/2 cursor-grab touch-none rounded-[50%] hover:outline-2 hover:outline-card/80 focus-visible:ring-2 focus-visible:ring-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:cursor-grabbing"
          />
        </div>
        <SegmentedControl<Side>
          value={side}
          options={sides}
          onChange={select}
          label={t.about.recordSide}
          size="sm"
          className={cn("shrink-0 pointer-coarse:h-11 pointer-coarse:p-0 pointer-coarse:[&>button]:min-w-11", compact && "[&>button]:min-w-6 [&>button]:px-2")}
        />
        <RecordVolume />
      </div>
      {!compact && <figcaption className="grid min-h-9 place-items-center text-xs leading-5 text-muted-foreground pointer-coarse:min-h-11">
        {state === "error" ? <span role="alert">{t.about.recordError}</span> : (
          <>
            <span className="motion-safe:hidden">{t.about.mascot}</span>
            {side === "a" && !explored ? (
              <span className="motion-reduce:hidden" aria-live="polite">
                {playing ? t.about.turnRecord : heard ? t.about.sleeveHint : t.about.mascot}
              </span>
            ) : (
              <button
                type="button"
                onClick={player?.playGesture}
                aria-description={t.about.playRecord(record.name)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full px-2 font-medium text-link underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring motion-reduce:hidden pointer-coarse:min-h-11"
              >
                <Play aria-hidden="true" className="size-3.5" />
                {side === "a" ? t.about.changeCue : t.about.starCue}
              </button>
            )}
          </>
        )}
      </figcaption>}
    </figure>
  );
}
