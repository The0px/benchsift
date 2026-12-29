import type { ReactNode } from "react";
import { Link } from "@/components/link";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface MetricBarRow {
  key: string;
  label: ReactNode;
  value: number | null | undefined;
  /** Couleur de la barre ; sinon bleue si mise en avant, grise sinon. */
  color?: string;
  emphasis?: boolean;
  href?: string;
}

/** En dessous, il n'y a rien à comparer : la mesure ne se dessine pas. */
export const MIN_METRIC_BAR_ROWS = 2;

/**
 * Une mesure dessinée en barres horizontales, de la meilleure valeur à la moins bonne :
 * la lecture des graphiques d'Artificial Analysis, partagée par la fiche et le comparateur.
 */
export function MetricBars({
  title,
  better,
  rows,
  format,
}: {
  title: string;
  better: "higher" | "lower";
  rows: MetricBarRow[];
  format: (value: number) => string;
}) {
  const { t } = useI18n();
  const measured = rows
    .filter((row): row is MetricBarRow & { value: number } => row.value != null && Number.isFinite(row.value))
    .sort((a, b) => (better === "higher" ? b.value - a.value : a.value - b.value));
  if (measured.length < MIN_METRIC_BAR_ROWS) return null;
  const max = Math.max(...measured.map((row) => row.value), Number.EPSILON);
  return (
    <figure className="flex min-w-0 flex-col gap-3">
      <figcaption className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-medium">{title}</span>
        <span className="text-[11px] text-muted-foreground">{better === "higher" ? t.insight.higherIsBetter : t.insight.lowerIsBetter}</span>
      </figcaption>
      <ol className="flex flex-col gap-2.5">
        {measured.map((row) => (
          <li key={row.key} className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-3 text-[13px]">
              {row.href && !row.emphasis ? (
                <Link href={row.href} className="flex min-w-0 items-center gap-1.5 text-muted-foreground hover:text-foreground">{row.label}</Link>
              ) : (
                <span className={cn("flex min-w-0 items-center gap-1.5", row.color ? "font-medium" : row.emphasis ? "font-semibold" : "text-muted-foreground")}>{row.label}</span>
              )}
              <span className={cn("figure shrink-0", row.emphasis ? "font-semibold" : "text-muted-foreground")}>{format(row.value)}</span>
            </div>
            <span className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <span
                className={cn("block h-full rounded-full", !row.color && (row.emphasis ? "bg-chart-1" : "bg-muted-foreground/30"))}
                style={{ width: `${Math.max(2, (row.value / max) * 100)}%`, backgroundColor: row.color }}
              />
            </span>
          </li>
        ))}
      </ol>
    </figure>
  );
}

/** La grille qui aligne plusieurs mesures côte à côte. */
export function MetricBarsGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-x-10 gap-y-6 md:grid-cols-[repeat(auto-fit,minmax(16rem,1fr))]">{children}</div>;
}
