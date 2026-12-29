import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Check, FirIcon, FireworkIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { celebratedYear, SEASONS, seasonCookie, untilNewYear, type Season, type SeasonState } from "@/lib/season";

const OUT_OF_SEASON: SeasonState = { today: null, active: null };

interface SeasonContextValue extends SeasonState {
  /** Vrai après un choix du visiteur : la guirlande ne s'allume que là, jamais au chargement. */
  justLit: boolean;
  choose: (season: Season | null) => void;
}

const SeasonContext = createContext<SeasonContextValue>({ ...OUT_OF_SEASON, justLit: false, choose: () => {} });

export function SeasonProvider({ initial = OUT_OF_SEASON, children }: { initial?: SeasonState; children: ReactNode }) {
  const [{ today }] = useState(initial);
  const [active, setActive] = useState(initial.active);
  const [justLit, setJustLit] = useState(false);
  const value = useMemo(() => ({
    today,
    active,
    justLit,
    choose: (season: Season | null) => {
      document.cookie = seasonCookie(season, today);
      setJustLit(season !== null);
      setActive(season);
    },
  }), [today, active, justLit]);
  return <SeasonContext value={value}>{children}</SeasonContext>;
}

/** La valeur de `data-season` sur la page : tout l'habillage en découle (src/styles/season.css). */
export function useActiveSeason(): Season | undefined {
  return useContext(SeasonContext).active ?? undefined;
}

const ICONS = { christmas: FirIcon, newyear: FireworkIcon } as const;

/** Choisit l'habillage de fin d'année ; absent le reste de l'année. */
export function SeasonMenu() {
  const { today, active, choose } = useContext(SeasonContext);
  const { t } = useI18n();
  const id = useId();
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  if (!today) return null;
  const Icon = ICONS[active ?? today];
  const labels = t.nav.season;

  // Le menu vit dans la couche du dessus : il se place sous son bouton à l'ouverture.
  function open() {
    const rect = trigger.current?.getBoundingClientRect();
    if (!rect || !menu.current) return;
    menu.current.style.top = `${rect.bottom + 6}px`;
    menu.current.style.right = `${document.documentElement.clientWidth - rect.right}px`;
  }

  return (
    <>
      <Button ref={trigger} variant="ghost" size="icon" popoverTarget={id} onClick={open} aria-label={labels.label} title={labels.label} data-lit={active ? true : undefined} className="season-toggle touch-target size-10 sm:size-8">
        <Icon className="size-4" />
      </Button>
      <div ref={menu} id={id} popover="auto" role="group" aria-label={labels.label} className="season-menu">
        {[...SEASONS, null].map((season) => {
          const Choice = season ? ICONS[season] : null;
          return (
            <button key={season ?? "none"} type="button" aria-pressed={active === season} onClick={() => { choose(season); menu.current?.hidePopover(); }}>
              {Choice ? <Choice className="size-4" /> : <span className="size-4" />}
              <span>{labels[season ?? "none"]}</span>
              {active === season && <Check className="ml-auto size-4" />}
            </button>
          );
        })}
        {active && <p>{active === "christmas" ? labels.christmasHint : labels.newyearHint}</p>}
      </div>
    </>
  );
}

/** La neige ou les feux d'artifice, au-dessus de la page et sans rien intercepter. Chargés en saison seulement. */
export function SeasonScene() {
  const { active, justLit } = useContext(SeasonContext);
  const air = useRef<HTMLCanvasElement>(null);
  const ground = useRef<HTMLDivElement>(null);
  const backdrop = useRef<HTMLDivElement>(null);
  const veil = useRef<HTMLCanvasElement>(null);
  const celebrate = useRef(justLit);
  celebrate.current = justLit;
  useEffect(() => {
    if (!active) return;
    let stop: (() => void) | undefined;
    let left = false;
    const start = async () => {
      const { createBackdrop } = await import("@/lib/season-backdrop");
      const stops: (() => void)[] = [];
      stop = () => stops.forEach((end) => end());
      if (active === "christmas") {
        const [{ startSnow }, { startSanta }, { startWinter, WINTER }] = await Promise.all([import("@/lib/season-snow"), import("@/lib/season-santa"), import("@/lib/season-winter")]);
        if (left || !air.current || !ground.current || !backdrop.current || !veil.current) return;
        const scene = createBackdrop(backdrop.current, WINTER);
        stops.push(startWinter(scene, veil.current), startSnow(air.current, ground.current), startSanta(scene, celebrate.current), scene.stop);
      } else {
        const [{ startFireworks }, { CITY, startCity }] = await Promise.all([import("@/lib/season-fireworks"), import("@/lib/season-city")]);
        if (left || !air.current || !backdrop.current) return;
        const scene = createBackdrop(backdrop.current, CITY);
        stops.push(startCity(scene), startFireworks(air.current, scene, celebrate.current), scene.stop);
      }
    };
    void start();
    return () => { left = true; stop?.(); };
  }, [active]);
  if (!active) return null;
  return (
    <div aria-hidden="true">
      <div ref={ground} className="season-ground" />
      <canvas key={active} ref={air} className="season-air" />
      <div key={`backdrop-${active}`} ref={backdrop} className="season-backdrop">
        {active === "christmas" && <canvas ref={veil} data-layer="veil" />}
        <canvas data-layer="sky" />
        <canvas data-layer="stage" />
        <canvas data-layer="land" />
      </div>
    </div>
  );
}

/** Le compte à rebours jusqu'à minuit, puis le vœu. Écrit après l'hydratation : seul le navigateur connaît son heure. */
function Countdown() {
  const { t } = useI18n();
  const [now, setNow] = useState<Date | null>(null);
  const left = now && untilNewYear(now);
  const lastHour = Boolean(left && left.days === 0 && left.hours === 0);
  useEffect(() => {
    const update = () => setNow(new Date());
    update();
    const id = window.setInterval(update, lastHour ? 1000 : 15_000);
    return () => window.clearInterval(id);
  }, [lastHour]);
  if (!now) return null;
  const pad = (value: number) => String(value).padStart(2, "0");
  return (
    <p className="champagne-note" aria-hidden="true">
      <strong className="figure">{celebratedYear(now)}</strong>
      <span className="figure">
        {!left ? t.nav.season.wish : lastHour ? `${pad(left.minutes)}:${pad(left.seconds)}` : t.nav.season.countdown(left.days, left.hours, left.minutes)}
      </span>
    </p>
  );
}

/** Le feu de camp ou le champagne : au pied de la barre latérale sur ordinateur, au bas des pages ailleurs. */
export function SeasonCorner({ className }: { className?: string }) {
  const { active } = useContext(SeasonContext);
  const { t } = useI18n();
  const canvas = useRef<HTMLCanvasElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  // Sans mouvement, la scène reste une image : son bouton n'aurait rien à jouer, il ne prend plus le focus.
  const [still, setStill] = useState(false);
  useEffect(() => setStill(window.matchMedia("(prefers-reduced-motion: reduce)").matches), []);
  useEffect(() => {
    if (!active) return;
    let stop: (() => void) | undefined;
    let left = false;
    const start = async () => {
      const draw = active === "christmas" ? (await import("@/lib/season-campfire")).startCampfire : (await import("@/lib/season-champagne")).startChampagne;
      if (!left && canvas.current && button.current) stop = draw(canvas.current, button.current);
    };
    void start();
    return () => { left = true; stop?.(); };
  }, [active]);
  if (!active) return null;
  const label = active === "christmas" ? t.nav.season.campfire : t.nav.season.champagne;
  return (
    <div className={className}>
      <button ref={button} type="button" disabled={still} aria-label={still ? undefined : label} title={still ? undefined : label} className="campfire">
        <canvas key={active} ref={canvas} aria-hidden="true" />
        {active === "newyear" && <Countdown />}
      </button>
    </div>
  );
}

/** Assez de travées de 160 px pour un écran de 3 840 px ; celles qui dépassent sont coupées. */
const SWAGS = Array.from({ length: 24 }, (_, index) => index);
/** Les ampoules d'une travée, posées sur la courbe du fil. */
const BULBS = [{ x: 16, y: 5.6 }, { x: 48, y: 11.6 }, { x: 80, y: 13.6 }, { x: 112, y: 11.6 }, { x: 144, y: 5.6 }];
const COLOURS = ["1", "2", "3", "4"];

/**
 * La guirlande pendue sous la barre du haut. Elle suit la page au défilement au
 * lieu de rester devant le texte, et ne bouge jamais d'elle-même.
 */
export function Garland() {
  const { active, justLit } = useContext(SeasonContext);
  if (!active) return null;
  return (
    <div className="garland" aria-hidden="true" data-just-lit={justLit || undefined}>
      <div>
        {SWAGS.map((swag) => (
          <svg key={swag} width="160" height="24" viewBox="0 0 160 24">
            <path d="M0 0Q80 27 160 0" />
            {BULBS.map(({ x, y }, index) => {
              const position = swag * BULBS.length + index;
              return (
                <g key={x} transform={`translate(${x} ${y})`}>
                  <rect x="-1.5" y="-1" width="3" height="3" rx=".6" />
                  <ellipse cy="5" rx="2.5" ry="3.5" data-bulb={COLOURS[position % COLOURS.length]} style={{ animationDelay: `${position * 22}ms` }} />
                </g>
              );
            })}
          </svg>
        ))}
      </div>
    </div>
  );
}
