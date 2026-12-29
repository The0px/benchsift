import type { ReactNode } from "react";
import { Check, Plus, X } from "@/components/icons";
import { Link } from "@/components/link";
import { ModelProviderIcon } from "@/components/model-provider-icon";
import { CreatorName } from "@/components/creator-name";
import { Button } from "@/components/ui/button";
import { formatMoney, formatNumber, formatSpeed } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { textMetricValue } from "@/lib/model-metrics";
import type { LLMModel } from "@/lib/model-types";
import { getModelLogoKey } from "@/lib/provider-map";
import { cn } from "@/lib/utils";
import { ModelMarker, seriesColor } from "./compared-model";

interface Figure {
  key: string;
  label: string;
  better: "higher" | "lower";
  value: (model: LLMModel) => number | null | undefined;
  format: (value: number) => string;
}

/**
 * Les modèles comparés côte à côte, chacun dans sa carte de couleur avec ses trois
 * chiffres clés, et la carte qui en ajoute un. Elle remplace l'en-tête du tableau.
 */
export function ComparisonLineup({
  models,
  pending,
  leaving,
  fresh,
  onRemove,
  addSlot,
  max,
}: {
  models: LLMModel[];
  pending: boolean;
  leaving: string | null;
  fresh: string | null;
  onRemove: (slug: string) => void;
  addSlot: ReactNode | null;
  max: number;
}) {
  const { t, lang } = useI18n();
  const figures: Figure[] = [
    { key: "intelligence", label: t.card.intelligence, better: "higher", value: (model) => textMetricValue(model, "artificial_analysis_intelligence_index"), format: (value) => formatNumber(value, lang) },
    { key: "speed", label: t.detail.outputSpeed, better: "higher", value: (model) => model.median_output_tokens_per_second, format: (value) => formatSpeed(value, lang) },
    { key: "price", label: t.grid.ranking.price, better: "lower", value: (model) => model.pricing.price_1m_blended_3_to_1, format: (value) => formatMoney(value, lang) },
  ];
  // Le meilleur n'est marqué que s'il y a au moins deux valeurs à départager.
  const best = new Map(figures.map((figure) => {
    const values = models.map(figure.value).filter((value): value is number => value != null && Number.isFinite(value));
    if (values.length < 2) return [figure.key, null] as const;
    return [figure.key, figure.better === "higher" ? Math.max(...values) : Math.min(...values)] as const;
  }));
  const count = models.length + (addSlot ? 1 : 0);

  return (
    <ol
      aria-label={t.compare.selectedModels(models.length)}
      className={cn(
        "grid gap-3",
        count > 1 && "sm:grid-cols-2",
        count === 3 && "lg:grid-cols-3",
        count === 4 && "xl:grid-cols-4",
      )}
    >
      {models.map((model, index) => (
        <li
          key={model.slug}
          className={cn(
            "surface @container relative flex min-w-0 flex-col overflow-hidden",
            model.slug === leaving && "compare-column-leaving",
            model.slug === fresh && "compare-column-fresh",
          )}
        >
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1" style={{ background: seriesColor(index) }} />
          <div className="flex items-start gap-3 px-4 pt-5 pb-4">
            <span className="relative flex size-12 shrink-0 items-center justify-center rounded-2xl border border-border/70 bg-card">
              <ModelProviderIcon provider={getModelLogoKey(model.slug, model.model_creator.slug)} iconUrl={model.provider_icon_url} size={28} />
              <ModelMarker index={index} className="absolute -right-1.5 -bottom-1.5 ring-2 ring-card" />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <Link
                href={`/models/${model.slug}`}
                title={model.name}
                className="line-clamp-2 rounded-md text-[15px] font-semibold leading-5 hover:text-[color:var(--link)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {model.name}
              </Link>
              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                <CreatorName slug={model.model_creator.slug} name={model.model_creator.name} />
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              disabled={pending}
              aria-label={`${t.compare.remove} ${model.name}`}
              onClick={() => onRemove(model.slug)}
              className="-mt-1 -mr-1.5 size-8 shrink-0 text-muted-foreground hover:text-foreground pointer-coarse:size-11"
            >
              <X className="size-3.5" />
            </Button>
          </div>
          <dl className="mt-auto grid gap-px border-t border-border/60 bg-border/60 @xs:grid-cols-3">
            {figures.map((figure) => {
              const raw = figure.value(model);
              const value = raw != null && Number.isFinite(raw) ? raw : null;
              const winner = value != null && value === best.get(figure.key);
              return (
                <div key={figure.key} className="flex items-center justify-between gap-2 bg-card px-3 py-1.5 @xs:block @xs:px-2 @xs:py-2.5">
                  <dt className="text-[11px] text-muted-foreground">{figure.label}</dt>
                  <dd className={cn("figure flex shrink-0 items-center gap-1 whitespace-nowrap text-sm @xs:mt-0.5", winner ? "font-semibold" : value == null ? "text-muted-foreground" : "font-medium")}>
                    {winner && (
                      <>
                        <Check aria-hidden="true" className="size-3.5 shrink-0 text-chart-1" />
                        <span className="sr-only">{t.compare.best}: </span>
                      </>
                    )}
                    {value == null ? "—" : figure.format(value)}
                  </dd>
                </div>
              );
            })}
          </dl>
        </li>
      ))}
      {addSlot && (
        <li className="surface flex min-w-0 flex-col gap-3 bg-muted/30 p-4">
          <p className="flex items-center gap-2.5 text-sm font-medium">
            <span className="icon-chip" aria-hidden="true"><Plus className="size-4" /></span>
            {t.compare.addModel}
            <span className="figure ml-auto text-xs font-normal text-muted-foreground">{models.length}/{max}</span>
          </p>
          {addSlot}
        </li>
      )}
    </ol>
  );
}
