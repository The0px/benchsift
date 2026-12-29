import { useState } from "react";
import { AudioLines, ImageIcon } from "@/components/icons";
import { DetailCard } from "@/components/model-detail/detail-primitives";
import { SourceLink } from "@/components/source-link";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { modelExamples, type ModelExamples } from "@/lib/model-examples";
import type { LLMModel } from "@/lib/model-types";

/**
 * Sample outputs the model's creator publishes on Hugging Face. They load
 * from huggingface.co only once the visitor asks: nothing on the site reaches
 * a third party unasked, and a page stays light until then.
 */
export function ModelExamplesCard({ model }: { model: LLMModel }) {
  const { t } = useI18n();
  const examples = modelExamples(model);
  if (!examples) return null;
  return (
    <DetailCard
      icon={examples.items.every((item) => item.kind === "audio") ? AudioLines : ImageIcon}
      title={t.detail.examples}
      description={t.detail.examplesDescription}
      contentClassName="space-y-4"
    >
      {/* L'accord pour charger les fichiers d'un dépôt ne vaut pas pour celui du modèle suivant. */}
      <ExamplesPanel key={examples.repo} examples={examples} />
    </DetailCard>
  );
}

/** The files of one set behind their button, then where they come from. */
export function ExamplesPanel({ examples, open = false, quiet = false }: {
  examples: ModelExamples;
  open?: boolean;
  /** One panel among many on the page: its button stands back behind the page's own. */
  quiet?: boolean;
}) {
  const { t, lang } = useI18n();
  const [asked, setAsked] = useState(false);
  const shown = open || asked;
  const Kind = examples.items.every((item) => item.kind === "audio") ? AudioLines : ImageIcon;
  const megabytes = formatNumber(examples.items.reduce((sum, item) => sum + item.bytes, 0) / 1_000_000, lang, 1);
  return (
    <>
      {shown ? (
        <div className="flex flex-col gap-4">
          {examples.items.map((item) =>
            item.kind === "image" ? (
              <a
                key={item.path}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <img
                  src={item.url}
                  alt={item.alt[lang]}
                  width={item.width}
                  height={item.height}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="mx-auto h-auto max-h-[32rem] w-auto max-w-full rounded-lg border bg-muted"
                />
              </a>
            ) : (
              <figure key={item.path} className="space-y-3">
                <audio controls preload="none" src={item.url} aria-label={item.alt[lang]} className="w-full" />
                {item.text && (
                  <figcaption className="text-sm text-muted-foreground">
                    <span className="font-medium text-foreground">{t.detail.examplesTextRead}</span>{" "}
                    <q lang="en">{item.text}</q>
                  </figcaption>
                )}
              </figure>
            ),
          )}
        </div>
      ) : (
        <Button variant={quiet ? "outline" : "default"} onClick={() => setAsked(true)}>
          <Kind data-icon="inline-start" />
          {t.detail.examplesShow(megabytes)}
        </Button>
      )}
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <SourceLink href={examples.repoUrl} label={examples.repo} />
        <span>{t.detail.examplesVersion(examples.revision.slice(0, 7))}</span>
        <span>{t.detail.examplesLicense(examples.license)}</span>
      </p>
    </>
  );
}
