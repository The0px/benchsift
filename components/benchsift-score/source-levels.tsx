import type { BenchmarkLogoKey } from "@/components/benchmark-logo";
import type { BenchSiftScorePart, BenchSiftScoreSource } from "@/lib/benchsift-score";
import { formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";

/** Nom, nom court et logo de chaque classement combiné par le score BenchSift. */
export const SOURCE_DISPLAY: Record<BenchSiftScoreSource, { name: string; short: string; logo: BenchmarkLogoKey }> = {
  artificial_analysis_intelligence_index: { name: "Artificial Analysis Intelligence Index", short: "AA", logo: "artificialAnalysis" },
  aa_progress_index: { name: "AA Progress Index", short: "AA Progress", logo: "artificialAnalysis" },
  lmarena_text: { name: "Arena Text", short: "Arena", logo: "lmArena" },
  lmarena_webdev: { name: "Arena WebDev", short: "WebDev", logo: "lmArena" },
  frontiermath_tiers_1_3: { name: "FrontierMath Tiers 1–3", short: "FM", logo: "epochAi" },
  arc_agi_2: { name: "ARC-AGI-2", short: "ARC", logo: "arcPrize" },
  vals_index_v2: { name: "Vals Index", short: "Vals", logo: "valsAi" },
  epoch_gpqa_diamond: { name: "GPQA Diamond (Epoch AI)", short: "GPQA", logo: "epochAi" },
};

/** Le niveau d'un modèle dans chaque source qui l'a mesuré, en pastilles. */
export function SourceLevels({ parts }: { parts: readonly BenchSiftScorePart[] }) {
  const { t, lang } = useI18n();
  return (
    <ul className="flex flex-wrap gap-1.5">
      {parts.map((part) => {
        const display = SOURCE_DISPLAY[part.key];
        const level = formatNumber(part.percentile, lang, 0);
        return (
          <li key={part.key} title={t.benchsiftScore.percentileOf(display.name, formatNumber(part.place, lang, 0), formatNumber(part.measured, lang, 0), level)} className="figure inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs">
            <span className="text-muted-foreground">{display.short}</span>
            <span className="font-medium">{level}</span>
          </li>
        );
      })}
    </ul>
  );
}
