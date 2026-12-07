import { useState } from "react";
import { AudioLines, ImageIcon } from "@/components/icons";
import { Link } from "@/components/link";
import { ExamplesPanel } from "@/components/model-detail/model-examples";
import { ModelProviderIcon } from "@/components/model-provider-icon";
import { PageCat } from "@/components/diorama/page-cat";
import { TitleLetters } from "@/components/title-letters";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { formatNumber } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import type { ExampleModel } from "@/lib/model-examples";
import { getModelLogoKey } from "@/lib/provider-map";

/** Every catalogue model whose creator publishes reviewed examples, one card each. */
export function ExamplesView({ models }: { models: ReadonlyArray<ExampleModel> }) {
  const { t, lang } = useI18n();
  const [allShown, setAllShown] = useState(false);
  const megabytes = formatNumber(
    models.reduce((sum, model) => sum + model.examples.items.reduce((bytes, item) => bytes + item.bytes, 0), 0) / 1_000_000,
    lang,
    0,
  );
  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
      <PageCat kind="examples" className="page-cat-compact shrink-0 self-end sm:order-last" />
      <header className="max-w-3xl min-w-0">
        <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          <TitleLetters text={t.examples.title} />
        </h1>
        <p className="mt-4 text-base leading-7 text-muted-foreground">{t.examples.lead}</p>
        {models.length > 0 && !allShown && (
          <Button className="mt-6" onClick={() => setAllShown(true)}>
            {t.examples.showAll(megabytes)}
          </Button>
        )}
      </header>
      </div>
      {models.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.examples.empty}</p>
      ) : (
        <ul className="grid gap-4 lg:grid-cols-2">
          {models.map((model) => {
            const audio = model.examples.items.every((item) => item.kind === "audio");
            const Kind = audio ? AudioLines : ImageIcon;
            return (
              <li key={model.slug} className="min-w-0">
                <Card className="h-full">
                  <CardHeader className="border-b border-border/70">
                    <div className="flex items-center gap-3">
                      <ModelProviderIcon provider={getModelLogoKey(model.slug, model.creator.slug)} size={32} iconUrl={model.provider_icon_url} />
                      <div className="min-w-0 flex-1">
                        <h2 className="truncate text-sm font-medium">
                          <Link href={`/models/${model.slug}`} className="rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                            {model.name}
                          </Link>
                        </h2>
                        <p className="truncate text-xs text-muted-foreground">
                          <Link href={`/creators/${model.creator.slug}`} className="rounded-sm hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                            {model.creator.name}
                          </Link>
                        </p>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 rounded border px-1.5 py-px text-[11px] font-medium text-muted-foreground">
                        <Kind aria-hidden="true" className="size-3" />
                        {audio ? t.examples.audio : t.examples.images(model.examples.items.length)}
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <ExamplesPanel examples={model.examples} open={allShown} quiet />
                  </CardContent>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
      <p className="max-w-3xl text-sm leading-6 text-muted-foreground">{t.examples.method}</p>
    </div>
  );
}
