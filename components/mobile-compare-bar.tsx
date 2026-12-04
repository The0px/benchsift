import { useState } from "react";
import { Link as RouterLink } from "@tanstack/react-router";
import { useCompare } from "@/lib/compare-store";
import { useI18n } from "@/lib/i18n";
import { Leaves } from "./motion";
import { Button } from "./ui/button";
import { GitCompareArrows, X } from "./icons";

export function MobileCompareBar() {
  const { selected, clear } = useCompare();
  const { t } = useI18n();
  // While the dock leaves it still shows the selection it held, not an empty one.
  const [held, setHeld] = useState(selected);
  if (selected.length && held !== selected) setHeld(selected);
  const shown = selected.length ? selected : held;
  if (!shown.length) return null;
  return <Leaves open={selected.length > 0}>
    <aside data-compare-dock aria-label={t.mobile.selection} className="compare-selection-dock fixed right-6 bottom-6 z-30 hidden min-w-80 items-center gap-3 rounded-xl border bg-card p-2 shadow-lg lg:flex">
      <button type="button" onClick={clear} aria-label={t.compare.clear} className="flex size-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"><X className="size-4" /></button>
      <span className="min-w-0 flex-1 text-xs font-medium tabular-nums" role="status">{t.compare.selectedCount(shown.length)}</span>
      <Button asChild className="h-11 shrink-0 gap-2"><RouterLink to="/compare" search={{ models: shown.join(",") }}><GitCompareArrows className="size-4" />{t.compare.compare}</RouterLink></Button>
    </aside>
  </Leaves>;
}
