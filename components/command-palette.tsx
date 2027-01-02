import { lazy, Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Dialog } from "radix-ui";
import { useNavigate } from "@tanstack/react-router";
import { GitCompareArrows, ImageIcon, Info, PanelsTopLeft, Search, Ranking, Trophy } from "@/components/icons";
import { BenchmarkLogo } from "@/components/benchmark-logo";
import { BENCHMARK_LINK_GROUPS } from "@/components/nav-links";
import { matchesSearch } from "@/lib/model-grid-logic";
import { getModelLogoKey } from "@/lib/provider-map";
import { fetchSearchIndex } from "@/lib/server-fns";
import type { CompareModelOption } from "@/lib/compare-model";
import { useI18n, type Translations } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const MODEL_LIMIT = 8;

// Keep the input and shortcut ready. Pages without model cards need the logo
// catalogue only when results are visible. A missing icon never blocks search.
const ResultLogo = lazy(() => import("@/components/model-provider-icon").then(
  ({ ModelProviderIcon }) => ({ default: ModelProviderIcon }),
  () => ({ default: () => <Search className="size-4" /> }),
));

let opened = false;
const listeners = new Set<() => void>();
function setOpened(next: boolean) {
  opened = next;
  for (const listener of listeners) listener();
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Ouvre la recherche globale depuis n'importe quel bouton du site. */
export function openCommandPalette() {
  setOpened(true);
}

const PAGES: ReadonlyArray<{ href: string; icon: typeof Trophy; label: (t: Translations) => string }> = [
  { href: "/", icon: Ranking, label: (t) => t.mobile.ranking },
  { href: "/benchmarks", icon: PanelsTopLeft, label: (t) => t.nav.allBenchmarks },
  { href: "/compare", icon: GitCompareArrows, label: (t) => t.compare.compare },
  { href: "/examples", icon: ImageIcon, label: (t) => t.nav.examples },
  { href: "/about", icon: Info, label: (t) => t.nav.about },
];

interface Item {
  key: string;
  href: string;
  label: string;
  detail?: string;
  icon: ReactNode;
}

function normalize(value: string) {
  return value.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

// Le catalogue n'est chargé qu'à la première ouverture, puis gardé pour la session.
let index: Promise<CompareModelOption[]> | null = null;
function loadIndex() {
  index ??= fetchSearchIndex().catch((error) => {
    index = null;
    throw error;
  });
  return index;
}

export function CommandPalette() {
  const { t } = useI18n();
  const open = useSyncExternalStore(subscribe, () => opened, () => false);
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [models, setModels] = useState<CompareModelOption[] | null>(null);
  const [active, setActive] = useState(0);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpened(!opened);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open || models) return;
    let live = true;
    loadIndex().then((options) => live && setModels(options), () => undefined);
    return () => {
      live = false;
    };
  }, [open, models]);

  const groups = useMemo(() => {
    const q = normalize(query.trim());
    const pages: Item[] = PAGES.filter((page) => !q || normalize(page.label(t)).includes(q)).map((page) => ({
      key: `page:${page.href}`,
      href: page.href,
      label: page.label(t),
      icon: <page.icon className="size-4 text-muted-foreground" />,
    }));
    const benchmarks: Item[] = q
      ? BENCHMARK_LINK_GROUPS.flatMap(({ key, links }) => {
          const category = t.benchmarkHub.groups[key].title;
          return links
            // The address keeps the former name of a renamed benchmark (CursorBench).
            .filter((link) => [link.label(t), category, link.href.slice(link.href.lastIndexOf("/") + 1)].some((text) => normalize(text).includes(q)))
            .map((link) => ({
              key: `bench:${link.href}`,
              href: link.href,
              label: link.label(t),
              detail: category,
              icon: <BenchmarkLogo logo={link.logo} />,
            }));
        })
      : [];
    const found: Item[] = q && models
      ? models
          .filter((model) => matchesSearch(model, query))
          .sort((a, b) => (b.intelligence_score ?? -1) - (a.intelligence_score ?? -1))
          .slice(0, MODEL_LIMIT)
          .map((model) => {
            return {
              key: `model:${model.slug}`,
              href: `/models/${model.slug}`,
              label: model.name,
              detail: model.model_creator.name,
              icon: (
                <Suspense fallback={null}>
                  <ResultLogo provider={getModelLogoKey(model.slug, model.model_creator.slug)} iconUrl={model.provider_icon_url} size={18} />
                </Suspense>
              ),
            };
          })
      : [];
    return [
      { title: t.palette.models, items: found },
      { title: t.palette.benchmarks, items: benchmarks },
      { title: t.palette.pages, items: pages },
    ].filter((group) => group.items.length > 0);
  }, [query, models, t]);

  const flat = groups.flatMap((group) => group.items);

  useEffect(() => setActive(0), [query]);
  useEffect(() => {
    list.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const go = (item: Item | undefined) => {
    if (!item) return;
    setOpened(false);
    setQuery("");
    void navigate({ to: item.href as never });
  };

  let position = -1;
  return (
    <Dialog.Root open={open} onOpenChange={setOpened}>
      <Dialog.Portal>
        <Dialog.Overlay data-slot="palette-overlay" className="fixed inset-0 z-50 bg-black/40" />
        <Dialog.Content
          aria-describedby={undefined}
          className="fixed inset-x-3 top-[12vh] z-50 mx-auto flex max-h-[70vh] max-w-xl flex-col overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-2xl"
          data-slot="palette"
        >
          <Dialog.Title className="sr-only">{t.palette.open}</Dialog.Title>
          <div className="flex items-center gap-2 border-b px-3">
            <Search className="size-4 shrink-0 text-muted-foreground" />
            <input
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  setActive((index) => Math.min(index + 1, flat.length - 1));
                } else if (event.key === "ArrowUp") {
                  event.preventDefault();
                  setActive((index) => Math.max(index - 1, 0));
                } else if (event.key === "Enter") {
                  event.preventDefault();
                  go(flat[active]);
                }
              }}
              placeholder={t.palette.placeholder}
              aria-label={t.palette.placeholder}
              role="combobox"
              aria-expanded="true"
              aria-controls="command-palette-list"
              aria-activedescendant={flat[active] ? `palette-${active}` : undefined}
              className="h-12 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm"
            />
          </div>
          <div ref={list} id="command-palette-list" role="listbox" className="overflow-y-auto p-1.5">
            {groups.map((group) => (
              <div key={group.title} role="group" aria-label={group.title} className="pb-1">
                <p className="px-2.5 pt-2 pb-1 text-xs font-medium text-muted-foreground">{group.title}</p>
                {group.items.map((item) => {
                  position += 1;
                  const index = position;
                  return (
                    <div
                      key={item.key}
                      id={`palette-${index}`}
                      data-index={index}
                      role="option"
                      aria-selected={index === active}
                      onPointerMove={() => setActive(index)}
                      onClick={() => go(item)}
                      className={cn(
                        "flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2.5 text-sm sm:min-h-9",
                        index === active && "bg-muted",
                      )}
                    >
                      <span className="flex size-5 shrink-0 items-center justify-center">{item.icon}</span>
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      {item.detail && <span className="shrink-0 text-xs text-muted-foreground">{item.detail}</span>}
                    </div>
                  );
                })}
              </div>
            ))}
            {query.trim() && !models && <p className="px-2.5 py-3 text-sm text-muted-foreground">{t.palette.loading}</p>}
            {query.trim() && models && flat.length === 0 && <p className="px-2.5 py-3 text-sm text-muted-foreground">{t.palette.empty}</p>}
          </div>
          <div className="hidden items-center gap-1.5 border-t px-3 py-2 text-xs text-muted-foreground sm:flex">
            <kbd className="rounded border bg-muted px-1.5 font-mono">↵</kbd> {t.palette.navigate}
            <kbd className="ml-auto rounded border bg-muted px-1.5 font-mono">esc</kbd>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** Le champ qui ouvre la recherche : un vrai bouton, rendu pareil au serveur et au navigateur. */
export function SearchTrigger({ className }: { className?: string }) {
  const { t } = useI18n();
  return (
    <button
      type="button"
      onClick={openCommandPalette}
      className={cn(
        "flex h-9 items-center gap-2 rounded-full border bg-muted/60 px-3.5 text-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
    >
      <Search className="size-4" />
      <span className="flex-1 truncate text-left">{t.palette.placeholder}</span>
      <kbd className="hidden rounded-full border bg-card px-1.5 text-[11px] sm:inline">⌘K</kbd>
    </button>
  );
}
