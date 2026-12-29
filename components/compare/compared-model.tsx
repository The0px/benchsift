import { cn } from "@/lib/utils";

/** One colour per comparison column, shared by the markers and the chart lines. */
export const SERIES_COLORS = ["var(--series-1)", "var(--series-2)", "var(--series-3)", "var(--series-4)"] as const;

export function seriesColor(index: number): string {
  return SERIES_COLORS[index % SERIES_COLORS.length];
}

/** The numbered marker shared by table columns, stacked rows and the chart legend. */
export function ModelMarker({ index, color = seriesColor(index), className }: { index: number; color?: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      style={{ background: color }}
      className={cn(
        "flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums text-card",
        className,
      )}
    >
      {index + 1}
    </span>
  );
}
