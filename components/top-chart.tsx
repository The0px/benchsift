import { Link } from "@/components/link";
import { ModelProviderIcon } from "@/components/model-provider-icon";
import { getModelLogoKey } from "@/lib/provider-map";
import { cn } from "@/lib/utils";

export interface TopChartEntry {
  slug: string;
  name: string;
  creatorSlug: string;
  iconUrl: string | null;
  value: number;
  /** Valeur déjà formatée, quand le format dépend du modèle. */
  display?: string;
}

/**
 * Les premiers d'un classement en colonnes, comme les graphiques d'Artificial Analysis :
 * la valeur au-dessus, le logo et le nom dessous. Le premier est en bleu plein.
 */
export function TopChart({ title, note, entries, format, label }: { title: string; note?: string; entries: TopChartEntry[]; format: (value: number) => string; label: string }) {
  if (entries.length < 3) return null;
  const max = Math.max(...entries.map((entry) => entry.value), Number.EPSILON);
  const min = Math.min(...entries.map((entry) => entry.value));
  // Le bas de l'échelle descend sous le plus petit pour que les écarts restent lisibles.
  const floor = Math.max(0, min - (max - min) * 1.5);
  return (
    <figure className="surface p-4 sm:p-5">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span className="text-[15px] font-semibold tracking-tight">{title}</span>
        {note && <span className="text-xs text-muted-foreground">{note}</span>}
      </figcaption>
      <ol aria-label={label} className="mt-5 grid h-44 grid-cols-[repeat(var(--count),minmax(0,1fr))] items-end gap-1.5 sm:gap-3" style={{ "--count": entries.length } as React.CSSProperties}>
        {entries.map((entry, index) => {
          const height = 12 + ((entry.value - floor) / (max - floor || 1)) * 88;
          return (
            <li key={entry.slug} className="flex h-full min-w-0 flex-col items-center justify-end gap-1.5">
              <span className={cn("figure text-[11px] font-semibold sm:text-xs", index !== 0 && "text-muted-foreground")}>{entry.display ?? format(entry.value)}</span>
              <Link
                href={`/models/${entry.slug}`}
                title={entry.name}
                data-leader={index === 0 || undefined}
                aria-label={`${index + 1}. ${entry.name} · ${entry.display ?? format(entry.value)}`}
                className={cn(
                  "w-full max-w-14 rounded-t-lg transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  index === 0 ? "bg-chart-1" : "bg-chart-1/35",
                )}
                style={{ height: `${height}%` }}
              />
            </li>
          );
        })}
      </ol>
      <div aria-hidden="true" className="mt-2 grid grid-cols-[repeat(var(--count),minmax(0,1fr))] gap-1.5 border-t pt-2 sm:gap-3" style={{ "--count": entries.length } as React.CSSProperties}>
        {entries.map((entry) => (
          <span key={entry.slug} className="flex min-w-0 flex-col items-center gap-1 text-center">
            <ModelProviderIcon provider={getModelLogoKey(entry.slug, entry.creatorSlug)} iconUrl={entry.iconUrl} size={18} />
            <span className="line-clamp-2 hidden text-[11px] leading-tight text-muted-foreground sm:block">{entry.name}</span>
          </span>
        ))}
      </div>
    </figure>
  );
}
