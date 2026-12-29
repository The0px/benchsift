import { Link } from "@/components/link";
import { ModelProviderIcon } from "@/components/model-provider-icon";
import { getModelLogoKey } from "@/lib/provider-map";
import { cn } from "@/lib/utils";

interface TopChartEntry {
  /** Rang dans le classement entier, quand la liste affichée est filtrée ; sinon la place dans le graphique. */
  rank?: number;
  slug: string;
  name: string;
  creatorSlug: string;
  iconUrl: string | null;
  value: number;
  /** Valeur déjà formatée, quand le format dépend du modèle. */
  display?: string;
}

/**
 * Les premiers d'un classement en colonnes, ou en lignes si les valeurs longues
 * (prix, débits…) risquent de se chevaucher. Le premier est en bleu plein.
 */
export function TopChart({ title, note, entries, format, label }: { title: string; note?: string; entries: TopChartEntry[]; format: (value: number) => string; label: string }) {
  if (entries.length < 3) return null;
  const max = Math.max(...entries.map((entry) => entry.value), Number.EPSILON);
  const min = Math.min(...entries.map((entry) => entry.value));
  // Le bas de l'échelle descend sous le plus petit pour que les écarts restent lisibles.
  const floor = Math.max(0, min - (max - min) * 1.5);
  const values = entries.map((entry) => entry.display ?? format(entry.value));
  const longValues = values.some((value) => value.length > 4);
  return (
    <figure className={cn("surface p-4 sm:p-5", longValues && "@container/chart")}>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-[15px] font-semibold tracking-tight">{title}</span>
        {note && <span className="text-xs text-muted-foreground">{note}</span>}
      </figcaption>
      <ol
        aria-label={label}
        className="mt-5 grid grid-cols-[repeat(var(--count),minmax(0,1fr))] gap-0.5 min-[375px]:gap-1.5 sm:gap-3 @max-2xl/chart:grid-cols-1 @max-2xl/chart:gap-3"
        style={{ "--count": entries.length } as React.CSSProperties}
      >
        {entries.map((entry, index) => {
          const extent = 12 + ((entry.value - floor) / (max - floor || 1)) * 88;
          return (
            <li key={entry.slug} className="min-w-0">
              <Link
                href={`/models/${entry.slug}`}
                title={entry.name}
                aria-label={`${entry.rank ?? index + 1}. ${entry.name} · ${values[index]}`}
                className="flex flex-col rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring @max-2xl/chart:grid @max-2xl/chart:grid-cols-[minmax(0,1fr)_auto] @max-2xl/chart:items-center @max-2xl/chart:gap-x-3 @max-2xl/chart:gap-y-1"
              >
                <span className="flex h-44 flex-col items-center justify-end gap-1.5 @max-2xl/chart:contents">
                  <span className={cn(
                    "figure whitespace-nowrap text-[11px] font-semibold sm:text-xs @max-2xl/chart:col-start-2 @max-2xl/chart:text-xs",
                    index === 0 ? "text-foreground" : "text-muted-foreground",
                  )}>
                    {values[index]}
                  </span>
                  <span
                    data-leader={index === 0 || undefined}
                    className={cn(
                      "h-[var(--extent)] w-full max-w-14 rounded-t-lg transition-opacity hover:opacity-80",
                      "@max-2xl/chart:col-span-2 @max-2xl/chart:h-2.5 @max-2xl/chart:w-[var(--extent)] @max-2xl/chart:max-w-none @max-2xl/chart:rounded-full",
                      index === 0 ? "bg-chart-1" : "bg-chart-1/35",
                    )}
                    style={{ "--extent": `${extent}%` } as React.CSSProperties}
                  />
                </span>
                <span aria-hidden="true" className="mt-2 flex min-w-0 flex-col items-center gap-1 border-t pt-2 text-center @max-2xl/chart:row-start-1 @max-2xl/chart:mt-0 @max-2xl/chart:flex-row @max-2xl/chart:gap-2 @max-2xl/chart:border-0 @max-2xl/chart:pt-0 @max-2xl/chart:text-left">
                  <ModelProviderIcon provider={getModelLogoKey(entry.slug, entry.creatorSlug)} iconUrl={entry.iconUrl} size={18} />
                  <span className="hidden wrap-anywhere text-[11px] leading-tight text-muted-foreground sm:line-clamp-2 @max-2xl/chart:line-clamp-2 @max-2xl/chart:text-xs">{entry.name}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
