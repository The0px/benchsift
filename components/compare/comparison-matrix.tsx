import { Fragment, useEffect, useRef, useState } from "react";
import { InfoTip } from "@/components/info-tip";
import type { LLMModel } from "@/lib/model-types";
import { bestComparisonValue } from "@/lib/comparison-rows";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ComparisonCell } from "./comparison-cell";
import { ModelMarker, seriesColor } from "./compared-model";
import { ModelProviderIcon } from "@/components/model-provider-icon";
import { getModelLogoKey } from "@/lib/provider-map";
import type { RowSection } from "./row-sections";

/**
 * Desktop table: model identities stay pinned under the site header while the
 * measurements scroll, and every value cell lines up under its model.
 */
export function ComparisonMatrix({
  models,
  sections,
  viewKey,
  pending,
  leaving,
  fresh,
  empty,
}: {
  models: LLMModel[];
  sections: RowSection[];
  viewKey: string;
  pending: boolean;
  leaving: string | null;
  fresh: string | null;
  empty: string;
}) {
  const { t } = useI18n();
  const sentinel = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    const element = sentinel.current;
    if (!element) return;
    // The sentinel leaves the viewport exactly when the header row becomes pinned.
    const observer = new IntersectionObserver(([entry]) => setStuck(!entry.isIntersecting), {
      rootMargin: "-58px 0px 0px 0px",
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const columnState = (slug: string) =>
    cn(slug === leaving && "compare-column-leaving", slug === fresh && "compare-column-fresh");
  const columnCount = models.length + 1;

  return (
    <div className="hidden lg:block">
      <div ref={sentinel} aria-hidden="true" />
      <div className="surface overflow-clip">
        <table
          aria-busy={pending}
          data-stuck={stuck || undefined}
          className="compare-matrix w-full table-fixed border-collapse text-sm"
        >
          <caption className="sr-only">{t.compare.title}</caption>
          <colgroup>
            <col className="w-52 xl:w-60" />
            {models.map((model) => <col key={model.slug} />)}
          </colgroup>
          <thead>
            <tr>
              <th scope="col" className="compare-sticky-head border-b pl-5 text-left text-xs font-medium text-muted-foreground">
                {t.compareWorkspace.metrics}
              </th>
              {models.map((model, index) => (
                <th key={model.slug} scope="col" className={cn("compare-sticky-head border-b px-4 text-left font-normal", columnState(model.slug))}>
                  <span className="flex min-w-0 items-center gap-2">
                    <ModelMarker index={index} />
                    <ModelProviderIcon provider={getModelLogoKey(model.slug, model.model_creator.slug)} iconUrl={model.provider_icon_url} size={18} />
                    <span className="min-w-0 truncate text-sm font-semibold" title={model.name}>{model.name}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody key={viewKey}>
            {sections.map((section) => (
              <Fragment key={section.key}>
                {section.title && (
                  <tr>
                    <th colSpan={columnCount} scope="colgroup" className="border-b border-border/60 bg-muted/40 px-5 pt-3 pb-2 text-left text-xs font-semibold text-foreground">
                      {section.title}
                    </th>
                  </tr>
                )}
                {section.rows.map((row) => {
                  const best = bestComparisonValue(row);
                  return (
                    <tr key={row.id} className="border-b border-border/60 transition-colors duration-150 last:border-b-0 hover:bg-muted/40">
                      <th scope="row" className="py-3 pr-3 pl-5 text-left align-top text-sm font-normal leading-5 text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          {row.label}
                          {row.hint && <InfoTip label={`${t.glossary.infoLabel} · ${row.label}`} content={row.hint} />}
                        </span>
                      </th>
                      {row.values.map((value, index) => (
                        <td key={models[index].slug} className={cn("px-4 py-3 align-top", columnState(models[index].slug))}>
                          <ComparisonCell row={row} value={value} best={best} color={seriesColor(index)} />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </Fragment>
            ))}
            {sections.length === 0 && (
              <tr>
                <td colSpan={columnCount} className="p-8 text-center text-sm text-muted-foreground">
                  <span role="status">{empty}</span>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
