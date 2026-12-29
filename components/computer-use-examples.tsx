import { useEffect, useRef, useState } from "react";
import { ArrowRight, ImageIcon, Play } from "@/components/icons";
import { Link } from "@/components/link";
import { SourceLink } from "@/components/source-link";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  COMPUTER_USE_EXAMPLES,
  COMPUTER_USE_EXAMPLES_ID,
  mediaBytes,
  shotUrl,
  videoUrl,
  type ComputerUseBenchmark,
  type ComputerUseExample,
  type ComputerUseExampleSet,
} from "@/lib/computer-use-examples";
import { formatNumber, labelColon } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * Des tâches du benchmark, avec l'enregistrement d'un agent quand la source en
 * publie un. Rien n'est demandé à la source avant que le visiteur ne le veuille.
 */
export function ComputerUseExamples({ benchmark }: { benchmark: ComputerUseBenchmark }) {
  const { t, lang } = useI18n();
  const copy = t.computerUseExamples;
  const set: ComputerUseExampleSet = COMPUTER_USE_EXAMPLES[benchmark];
  const recorded = set.examples.some((example) => example.run);
  const steps = set.examples.some((example) => example.run?.media.kind === "steps");
  return (
    <section id={COMPUTER_USE_EXAMPLES_ID} aria-labelledby="examples-title" className="flex scroll-mt-20 flex-col gap-3">
      <div>
        <h2 id="examples-title" className="text-lg font-semibold">{copy.title}</h2>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">{copy.leads[benchmark]}</p>
        {benchmark === "cuaSpeedrun" && (
          <Link href={`/benchmarks/osworld#${COMPUTER_USE_EXAMPLES_ID}`} className="mt-1 inline-flex min-h-6 items-center rounded-sm text-sm font-medium text-[color:var(--link)] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {copy.seeOsworld}
          </Link>
        )}
      </div>
      {recorded ? (
        <ul className={cn("grid gap-3", !steps && "md:grid-cols-2")}>
          {set.examples.map((example) => (
            <li key={example.id} className="surface flex min-w-0 flex-col gap-3 p-4 sm:p-5">
              <ExampleText example={example} />
              {example.run && set.base && <Recording title={example.title[lang]} run={example.run} base={set.base} />}
            </li>
          ))}
        </ul>
      ) : (
        <dl className="surface grid gap-px overflow-hidden bg-border/60 sm:grid-cols-2">
          {set.examples.map((example) => (
            <div key={example.id} className="bg-card px-4 py-3 sm:px-5">
              <dt className="text-sm font-medium">{example.title[lang]}</dt>
              <dd className="mt-0.5 text-sm leading-6 text-muted-foreground">{example.task[lang]}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <SourceLink href={set.sourceUrl} label={set.source} />
        <span>{t.detail.examplesVersion(set.revision.slice(0, 7))}</span>
        <a href={set.license.href} target="_blank" rel="noopener noreferrer" className="rounded-sm underline underline-offset-2 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {t.detail.examplesLicense(set.license.name)}
        </a>
      </p>
    </section>
  );
}

function ExampleText({ example }: { example: ComputerUseExample }) {
  const { t, lang } = useI18n();
  const copy = t.computerUseExamples;
  const { run } = example;
  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <h3 className="text-[15px] font-medium leading-6">{example.title[lang]}</h3>
        {run && (
          <Badge variant={run.result === "failed" ? "outline" : "secondary"}>
            {typeof run.result === "number" ? copy.score(run.result.toLocaleString(lang)) : copy[run.result]}
          </Badge>
        )}
      </div>
      <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">{example.task[lang]}</p>
      {run?.note && <p className="mt-1 max-w-3xl text-sm leading-6">{run.note[lang]}</p>}
      {run && (
        <p className="mt-1 text-xs text-muted-foreground">
          {run.agent}{run.media.kind === "steps" && ` · ${copy.steps(run.media.total)}`}
        </p>
      )}
    </div>
  );
}

function Recording({ title, run, base }: { title: string; run: NonNullable<ComputerUseExample["run"]>; base: string }) {
  const { t, lang } = useI18n();
  const copy = t.computerUseExamples;
  const [asked, setAsked] = useState(false);
  const shown = useRef<HTMLVideoElement & HTMLUListElement>(null);
  const { media } = run;
  // Le bouton disparaît une fois pressé : le focus passe à ce qui le remplace.
  useEffect(() => {
    if (asked) shown.current?.focus({ preventScroll: true });
  }, [asked]);

  if (!asked) {
    const size = formatNumber(mediaBytes(media) / 1_000_000, lang, 1);
    return (
      <Button variant="outline" size="control" className="self-start" onClick={() => setAsked(true)} aria-label={`${media.kind === "video" ? copy.watch(size) : copy.showSteps(size)}${labelColon(lang)}${title}`}>
        {media.kind === "video" ? <Play data-icon="inline-start" /> : <ImageIcon data-icon="inline-start" />}
        {media.kind === "video" ? copy.watch(size) : copy.showSteps(size)}
      </Button>
    );
  }
  if (media.kind === "video") {
    return (
      <video
        ref={shown}
        src={videoUrl(base, media)}
        aria-label={title}
        width={1600}
        height={900}
        controls
        autoPlay
        muted
        playsInline
        className="aspect-video h-auto w-full rounded-lg border bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
    );
  }
  return (
    <ul ref={shown} tabIndex={-1} aria-label={title} className="grid gap-4 focus:outline-none md:grid-cols-3">
      {media.shots.map((shot) => {
        const url = shotUrl(base, media, shot.step);
        return (
          <li key={shot.step} className="min-w-0">
            <a href={url} target="_blank" rel="noopener noreferrer" className="block rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <img src={url} alt={shot.alt[lang]} width={1280} height={720} decoding="async" referrerPolicy="no-referrer" className="aspect-video h-auto w-full rounded-lg border bg-muted" />
            </a>
            <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
              <span className="font-medium text-foreground">{copy.step(shot.step)}</span> · {shot.alt[lang]}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

/** Dans l'en-tête d'une page de benchmark : mène à la section des exemples, plus bas. */
export function ComputerUseExamplesJump() {
  const { t } = useI18n();
  return (
    <a href={`#${COMPUTER_USE_EXAMPLES_ID}`} className="mt-2 inline-flex min-h-6 items-center rounded-sm text-sm font-medium text-[color:var(--link)] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {t.computerUseExamples.jump}
    </a>
  );
}

/** Sur la page des exemples : les benchmarks dont les tâches sont montrées. */
export function ComputerUseExampleLinks() {
  const { t } = useI18n();
  const copy = t.computerUseExamples;
  const pages = [
    { href: "/benchmarks/cua-driver-bench", name: t.nav.cuaDriverBench, detail: copy.gallery.cuaDriverBench },
    { href: "/benchmarks/osworld", name: t.nav.osworld, detail: copy.gallery.osworld },
    { href: "/benchmarks/cua-speedrun", name: t.nav.cuaSpeedrun, detail: copy.gallery.cuaSpeedrun },
  ];
  return (
    <section aria-labelledby="computer-use-examples" className="flex flex-col gap-3">
      <div>
        <h2 id="computer-use-examples" className="text-lg font-semibold">{copy.galleryTitle}</h2>
        <p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">{copy.galleryLead}</p>
      </div>
      <ul className="grid gap-3 md:grid-cols-3">
        {pages.map(({ href, name, detail }) => (
          <li key={href} className="group surface relative flex min-w-0 items-center gap-3 p-4 transition-colors hover:bg-muted/40">
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-medium">
                <Link href={`${href}#${COMPUTER_USE_EXAMPLES_ID}`} className="rounded-sm after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-[inherit] focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring">
                  {name}
                </Link>
              </h3>
              <p className="mt-0.5 text-xs leading-5 text-muted-foreground">{detail}</p>
            </div>
            <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          </li>
        ))}
      </ul>
    </section>
  );
}
