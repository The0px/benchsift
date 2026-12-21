import type { MetricDistribution } from "@/lib/model-insights";
import { cn } from "@/lib/utils";

const WIDTH = 280;
const HEIGHT = 40;
const GAP = 2;

/**
 * Où le modèle se place dans le catalogue : un histogramme des modèles mesurés,
 * la case du modèle en bleu. Dessiné en SVG fixe, identique au serveur et au navigateur.
 */
export function DistributionStrip({
  distribution,
  minLabel,
  maxLabel,
  label,
  className,
}: {
  distribution: MetricDistribution;
  minLabel: string;
  maxLabel: string;
  /** Phrase lue par les lecteurs d'écran à la place du dessin. */
  label: string;
  className?: string;
}) {
  const { bins, at } = distribution;
  const peak = Math.max(...bins, 1);
  const step = WIDTH / bins.length;
  const barWidth = step - GAP;
  return (
    <figure className={cn("flex flex-col gap-1", className)}>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" className="h-10 w-full" role="img" aria-label={label}>
        {bins.map((count, index) => {
          const height = count === 0 ? 1.5 : Math.max(3, (count / peak) * (HEIGHT - 6));
          const mine = index === at;
          return (
            <rect
              key={index}
              x={index * step + GAP / 2}
              y={HEIGHT - height}
              width={barWidth}
              height={height}
              rx={1.5}
              className={mine ? "fill-chart-1" : "fill-muted-foreground/20"}
            />
          );
        })}
        <rect x={at * step + GAP / 2} y={0} width={barWidth} height={HEIGHT} rx={1.5} className="fill-chart-1/10" />
      </svg>
      <figcaption className="figure flex justify-between text-[11px] text-muted-foreground" aria-hidden="true">
        <span>{minLabel}</span>
        <span>{maxLabel}</span>
      </figcaption>
    </figure>
  );
}
