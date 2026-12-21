import { Combobox, type ComboboxItem } from "@/components/catalog-combobox";
import { CatalogSelect } from "@/components/catalog-select";
import { InfoTip } from "@/components/info-tip";
import { MobileSheet } from "@/components/mobile-sheet";
import { Button } from "@/components/ui/button";
import type { CatalogState } from "@/lib/catalog-search";
import { useI18n } from "@/lib/i18n";
import type { WeightAccessFilter } from "@/lib/model-grid-logic";

/** Provider and weight access, in a sheet. */
export function CatalogFilters({
  open,
  onOpenChange,
  returnFocus,
  state,
  update,
  onReset,
  providerItems,
  resultCount,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  returnFocus: React.RefObject<HTMLButtonElement | null>;
  state: CatalogState;
  update: <K extends keyof CatalogState>(key: K, value: CatalogState[K]) => void;
  onReset: () => void;
  providerItems: ComboboxItem[];
  resultCount: number;
}) {
  const { t } = useI18n();
  const weightItems: Array<{ value: WeightAccessFilter; label: string }> = [
    { value: "all", label: t.grid.weightAccess.all },
    { value: "open", label: t.grid.weightAccess.open },
    { value: "closed", label: t.grid.weightAccess.closed },
  ];
  const filtered = state.provider !== "all" || state.weights !== "all";

  return (
    <MobileSheet open={open} onOpenChange={onOpenChange} title={t.catalogUi.filters} returnFocus={returnFocus}>
      <div className="grid gap-5 p-4">
        <div className="grid gap-2 text-sm font-medium">
          <span>{t.grid.providerLabel}</span>
          <Combobox
            items={providerItems}
            value={state.provider}
            onChange={(value) => update("provider", value)}
            placeholder={t.grid.allProviders}
            label={t.grid.providerLabel}
            withSearch
            width="w-full"
          />
        </div>
        <div className="grid gap-2 text-sm font-medium">
          <span className="flex items-center gap-1">
            {t.grid.weightAccess.label}
            <InfoTip label={`${t.glossary.infoLabel} · ${t.grid.weightAccess.label}`} content={t.glossary.openWeights} />
          </span>
          <CatalogSelect
            value={state.weights}
            onChange={(value) => update("weights", value)}
            label={t.grid.weightAccess.label}
            options={weightItems}
          />
        </div>
        <Button variant="ghost" className="min-h-11 rounded-full" disabled={!filtered} onClick={onReset}>{t.trust.resetFilters}</Button>
      </div>
      <div className="sticky bottom-0 border-t bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button className="min-h-12 w-full rounded-full" onClick={() => onOpenChange(false)}>
          {t.mobile.showResults} · {resultCount}
        </Button>
      </div>
    </MobileSheet>
  );
}
