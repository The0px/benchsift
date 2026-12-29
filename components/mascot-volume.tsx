import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { Popover, Slider } from "radix-ui";
import { SpeakerHigh, SpeakerLow, SpeakerSlash } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

const initial = 60;
const key = "benchsift_volume";
const Volume = createContext<{
  level: number;
  adjust: (value: number) => void;
  toggle: () => void;
} | null>(null);

export function useMascotLevel() {
  return useContext(Volume)?.level ?? initial;
}

/** Music and the short call have separate clocks, but share one volume. */
export function MascotVolumeProvider({ audio, children }: {
  audio: RefObject<HTMLAudioElement | null>;
  children: ReactNode;
}) {
  const [level, setLevel] = useState(initial);
  const previous = useRef(initial);
  const pending = useRef<number | null>(null);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(key);
      if (saved && /^(?:100|[1-9]?\d)$/.test(saved)) {
        setLevel(Number(saved));
        if (Number(saved)) previous.current = Number(saved);
      }
    } catch { /* Private browsing can disable storage. */ }
    const save = () => {
      if (pending.current === null) return;
      try { localStorage.setItem(key, String(pending.current)); } catch { /* The tab still keeps the level. */ }
      pending.current = null;
    };
    window.addEventListener("pagehide", save);
    return () => {
      window.removeEventListener("pagehide", save);
      save();
    };
  }, []);
  useEffect(() => {
    if (!audio.current) return;
    audio.current.volume = level / 100;
    audio.current.muted = level === 0;
  }, [audio, level]);

  function adjust(value: number) {
    if (value) previous.current = value;
    pending.current = value;
    setLevel(value);
  }
  return (
    <Volume value={{ level, adjust, toggle: () => adjust(level ? 0 : previous.current) }}>
      {children}
    </Volume>
  );
}

export function RecordVolume() {
  const { t } = useI18n();
  const volume = useContext(Volume);
  if (!volume) return null;
  const { level, adjust, toggle } = volume;
  const Speaker = !level ? SpeakerSlash : level < 50 ? SpeakerLow : SpeakerHigh;
  const action = level ? t.about.mute : t.about.unmute;
  const label = t.about.volume + " · " + level + "%";
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <Button type="button" variant="ghost" size="icon" aria-label={label} title={label}
          className="touch-target size-8 shrink-0 rounded-full text-muted-foreground data-[state=open]:bg-muted data-[state=open]:text-foreground">
          <Speaker className="size-4" />
        </Button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content side="top" sideOffset={6} collisionPadding={8} data-slot="popover-content"
          aria-label={t.about.volume} className="z-[60] flex w-12 flex-col items-center gap-1 rounded-full border bg-popover pt-3 pb-1 text-popover-foreground shadow-lg">
          <span className="figure text-xs text-muted-foreground" aria-hidden="true">{level}%</span>
          <Slider.Root orientation="vertical" min={0} max={100} step={1} value={[level]}
            onValueChange={([value]) => adjust(value)}
            className="relative flex h-32 w-11 max-h-[45dvh] cursor-pointer touch-none items-center justify-center py-2 select-none">
            <Slider.Track className="relative h-full w-1 overflow-hidden rounded-full bg-muted-foreground/75">
              <Slider.Range className="absolute w-full rounded-full bg-foreground" />
            </Slider.Track>
            <Slider.Thumb aria-label={t.about.volume} aria-valuetext={level + "%"}
              className="block size-3.5 rounded-full bg-foreground shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:size-4" />
          </Slider.Root>
          <Button type="button" variant="ghost" size="icon" aria-label={action} title={action}
            className="touch-target size-9 rounded-full" onClick={toggle}>
            <Speaker className="size-4" />
          </Button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
