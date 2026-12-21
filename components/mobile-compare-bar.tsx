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
    <aside data-compare-dock aria-label={t.mobile.selection} className="compare-selection-dock dark fixed right-0 bottom-6 left-[var(--sidebar-width)] z-30 mx-auto hidden w-fit items-center gap-2 rounded-full border bg-background/95 p-1.5 pl-2 text-foreground shadow-[0_12px_32px_-8px_rgb(0_0_0/0.45)] backdrop-blur lg:flex">
      <button type="button" onClick={clear} aria-label={t.compare.clear} className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"><X className="size-4" /></button>
      <span className="min-w-0 flex-1 px-1 text-sm font-medium tabular-nums" role="status">{t.compare.selectedCount(shown.length)}</span>
      <Button asChild className="h-10 shrink-0 gap-2 px-4"><RouterLink to="/compare" search={{ models: shown.join(",") }}><GitCompareArrows className="size-4" />{t.compare.compare}</RouterLink></Button>
    </aside>
  </Leaves>;
}
