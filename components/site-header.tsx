import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import { switchLocaleHref } from "@/lib/locale";
import { Link } from "@/components/link";
import { ChevronRight, Coffee, GlobeIcon, ExternalLink, GitCompareArrows, GalleryIcon, Info, MessageSquarePlus, PanelsTopLeft, Search, Ranking, VinylIcon } from "@/components/icons";
import { SearchTrigger, openCommandPalette } from "@/components/command-palette";
import { useCompare } from "@/lib/compare-store";
import { BenchmarkLogo } from "@/components/benchmark-logo";
import { BENCHMARK_LINK_GROUPS, DATA_SOURCE_LINKS, isBenchmarkPath } from "@/components/nav-links";
import { cn } from "@/lib/utils";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { SeasonCorner, Garland, SeasonMenu } from "@/components/season";
import { useI18n, type Lang } from "@/lib/i18n";
import { MascotPlayer, useRecordPlayback } from "@/components/mascot-player";
import { MobileSheet } from "@/components/mobile-sheet";

const SIDE_ITEM =
  "flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 text-sm text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring data-[active=true]:bg-card data-[active=true]:font-medium data-[active=true]:text-foreground data-[active=true]:shadow-[0_1px_2px_rgb(15_17_21/0.06)] dark:data-[active=true]:bg-[color-mix(in_srgb,var(--foreground)_14%,var(--card))] [&>svg]:size-[18px]";
const SIDE_HEADING = "px-2.5 pt-6 pb-1.5 text-xs font-medium text-muted-foreground";

/** A real link to this page in the other language, so crawlers follow it too. */
function LangToggle() {
  const { lang, setLang } = useI18n();
  const next: Lang = lang === "fr" ? "en" : "fr";
  const publicHref = useRouterState({ select: (state) => state.location.publicHref });
  return (
    <Button variant="ghost" size="sm" asChild className="touch-target h-10 gap-1.5 px-2.5 text-xs font-medium sm:h-8">
      <a
        href={switchLocaleHref(publicHref, next)}
        hrefLang={next}
        lang={next}
        aria-label={lang === "fr" ? "Switch to English" : "Passer en français"}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
          event.preventDefault();
          setLang(next);
        }}
      >
        <GlobeIcon aria-hidden="true" className="size-3.5" />
        {/* Chaque lettre dans sa case, pour tourner comme un panneau d'affichage. */}
        <span className="lang-flap" aria-hidden="true">{[...next.toUpperCase()].map((letter, index) => <span key={index}>{letter}</span>)}</span>
      </a>
    </Button>
  );
}

/** La navigation sur ordinateur : une barre latérale fixe, comme dans une application. */
function Sidebar() {
  const { t, lang } = useI18n();
  const pathname = useRouterState({ select: (state) => (state.resolvedLocation ?? state.location).pathname });
  const { selected, lastChange } = useCompare();
  const onRanking = pathname === "/" || pathname.startsWith("/models") || pathname.startsWith("/creators");
  const onBenchmark = isBenchmarkPath(pathname) && pathname !== "/benchmarks";
  const compareSearch = selected.length ? `?models=${selected.join(",")}` : "";
  const nav = useRef<HTMLElement>(null);
  // La liste des benchmarks dépasse la hauteur de l'écran : la page ouverte est ramenée en vue, avec sa catégorie.
  useEffect(() => {
    const active = nav.current?.querySelector<HTMLElement>('[data-active="true"]');
    active?.closest('[role="group"]')?.scrollIntoView({ block: "nearest" });
    active?.scrollIntoView({ block: "nearest" });
  }, [pathname]);
  return (
    <aside className="app-sidebar fixed inset-y-0 left-0 z-30 hidden w-[var(--sidebar-width)] flex-col border-r bg-background lg:flex">
      <Link href="/" aria-label={t.nav.home} className="mx-3 flex h-14 shrink-0 items-center gap-2 px-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <BrandMark className="size-5" />
        <span className="text-[15px] font-semibold tracking-tight">{t.brand}</span>
      </Link>
      <nav ref={nav} aria-label={lang === "fr" ? "Navigation principale" : "Primary navigation"} className="flex min-h-0 flex-col overflow-y-auto px-3 pb-3">
        <div className="flex flex-col gap-0.5">
          <Link href="/" data-active={onRanking} aria-current={onRanking ? "page" : undefined} className={SIDE_ITEM}>
            <Ranking className="size-4" />{t.mobile.ranking}
          </Link>
          <Link href={`/compare${compareSearch}`} data-active={pathname.startsWith("/compare")} className={SIDE_ITEM}>
            <GitCompareArrows className="size-4" />{t.compare.compare}
            {selected.length > 0 && <span key={selected.length} data-bump={lastChange ? true : undefined} className="figure ml-auto rounded bg-foreground px-1.5 text-[11px] font-medium text-background">{selected.length}</span>}
          </Link>
          <Link href="/examples" data-active={pathname === "/examples"} className={SIDE_ITEM}>
            <GalleryIcon className="size-4" />{t.nav.examples}
          </Link>
        </div>
        <p className={SIDE_HEADING}>{t.mobile.overview}</p>
        <div className="flex flex-col gap-0.5">
          <Link href="/benchmarks" data-active={pathname === "/benchmarks"} className={SIDE_ITEM}>
            <PanelsTopLeft className="size-4" />{t.nav.allBenchmarks}
          </Link>
          {/* La liste complète reste repliée, sauf quand on lit l'un d'eux. */}
          <details open={onBenchmark} className="group">
            <summary className={cn(SIDE_ITEM, "cursor-pointer list-none [&::-webkit-details-marker]:hidden")}>
              <ChevronRight className="size-4 transition-transform group-open:rotate-90" />{t.nav.otherBenchmarks}
            </summary>
            <div className="mt-0.5 ml-[1.1rem] flex flex-col gap-3 border-l pt-1 pl-2">
              {BENCHMARK_LINK_GROUPS.map(({ key, links }) => (
                <div key={key} role="group" aria-label={t.benchmarkHub.groups[key].title} className="flex flex-col gap-0.5">
                  <p className="px-2.5 pb-0.5 text-xs font-semibold text-foreground">{t.benchmarkHub.groups[key].title}</p>
                  {links.map(({ href, logo, label }) => (
                    <Link key={href} href={href} data-active={pathname.startsWith(href)} aria-current={pathname.startsWith(href) ? "page" : undefined} className={cn(SIDE_ITEM, "min-h-8 text-[13px]")}>
                      <BenchmarkLogo logo={logo} />
                      <span className="truncate">{label(t)}</span>
                    </Link>
                  ))}
                </div>
              ))}
            </div>
          </details>
        </div>
        <p className={SIDE_HEADING}>{t.nav.dataSources}</p>
        <div className="flex flex-col gap-0.5">
          {DATA_SOURCE_LINKS.map(({ href, label }) => (
            <a key={href} href={href} target="_blank" rel="noopener noreferrer" className={SIDE_ITEM}>
              <ExternalLink className="size-4" />{label(t)}
            </a>
          ))}
        </div>
      </nav>
      <SeasonCorner className="hidden shrink-0 [@media(min-height:40rem)]:block" />
      <div className="sidebar-turntable" role="group" aria-label={t.hero.turntable}>
        <MascotPlayer compact />
      </div>
      <div className="flex shrink-0 flex-col gap-0.5 border-t p-3 [@media(max-height:54rem)]:py-1.5">
        <Link href="/about" data-active={pathname === "/about"} className={SIDE_ITEM}><Info className="size-4" />{t.nav.about}</Link>
        <a href="https://github.com/The0px/benchsift/issues" target="_blank" rel="noopener noreferrer" className={SIDE_ITEM}><MessageSquarePlus className="size-4" />{t.nav.feedback}</a>
        <a href="https://buymeacoffee.com/scorpion7slayer" target="_blank" rel="noopener noreferrer" className={SIDE_ITEM}><Coffee className="size-4" />{t.nav.buyMeACoffee}</a>
      </div>
    </aside>
  );
}

/** Keep the sidebar and its moving pickup mounted across route changes. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell flex flex-1 flex-col">
      <Sidebar />
      {children}
    </div>
  );
}

function MobileTurntable() {
  const { t } = useI18n();
  const { playing, name } = useRecordPlayback();
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const label = playing ? `${t.hero.turntable} · ${name}` : t.hero.turntable;
  const show = () => setOpen(true);
  useEffect(() => {
    if (!open) return;
    const wide = window.matchMedia("(min-width: 64rem)");
    const close = () => { if (wide.matches) setOpen(false); };
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, [open]);
  return (
    <>
      <Button ref={trigger} type="button" variant="ghost" size="icon" className={cn(
        "touch-target size-10 sm:size-8 lg:hidden", playing && "bg-muted text-link",
      )} onClick={show} aria-label={label} title={label} aria-haspopup="dialog" aria-expanded={open}>
        <VinylIcon className="size-5" />
      </Button>
      <MobileSheet open={open} onOpenChange={setOpen} title={t.hero.turntable} returnFocus={trigger}>
        <div className="p-4"><MascotPlayer /></div>
      </MobileSheet>
    </>
  );
}

export function SiteHeader() {
  const { t } = useI18n();

  return (
    <>
      <header className="sticky top-0 z-20 border-b bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-2 px-3 sm:px-6 lg:px-8">
          <Link href="/" aria-label={t.nav.home} className="mr-1 flex min-h-10 items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden">
            <BrandMark className="size-5" />
            <span className="hidden text-[15px] font-semibold tracking-tight min-[420px]:inline">{t.brand}</span>
          </Link>
          <SearchTrigger className="hidden w-full max-w-sm lg:flex" />
          <div className="ml-auto flex items-center gap-0.5 sm:gap-1">
            <Button variant="ghost" size="icon" onClick={openCommandPalette} aria-label={t.palette.open} className="touch-target size-10 lg:hidden">
              <Search className="size-4" />
            </Button>
            <MobileTurntable />
            <LangToggle />
            <SeasonMenu />
            <ThemeToggle />
          </div>
        </div>
      </header>
      <Garland />
    </>
  );
}
