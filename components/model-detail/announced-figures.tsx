import { BookOpen, CodeIcon, ExternalLink, GlobeIcon, ImageIcon, PlayCircle, Shield, Trophy, Video } from "@/components/icons";
import { announcedModel, type AnnouncedModel, type AnnouncedResource } from "@/lib/announced-models";
import { useI18n } from "@/lib/i18n";
import type { LLMModel } from "@/lib/model-types";
import { DetailCard } from "./detail-primitives";

type Subject = Pick<LLMModel, "slug" | "model_creator">;

function SourceFooter({ href, label }: { href: string; label: string }) {
  return (
    <div className="border-t px-4 py-1">
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center gap-1 px-2 text-xs font-medium underline underline-offset-4"
      >
        {label}
        <ExternalLink className="size-3" />
      </a>
    </div>
  );
}

/** What the model is, in BenchSift's words, from its creator's announcement. */
function AboutCard({ entry }: { entry: AnnouncedModel }) {
  const { t, lang } = useI18n();
  const copy = t.detail.announcedFigures;
  return (
    <DetailCard
      icon={BookOpen}
      title={copy.aboutTitle}
      footer={<SourceFooter href={entry.announcement[lang]} label={copy.source} />}
    >
      <div className="max-w-prose text-sm leading-relaxed text-muted-foreground">
        {entry.summary[0] && <p>{entry.summary[0][lang]}</p>}
        {entry.summary.length > 1 && (
          <details className="group mt-2">
            <summary className="inline-flex min-h-9 cursor-pointer list-none items-center text-sm font-medium text-foreground underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">
              <span className="group-open:hidden">{t.summary.expand}</span>
              <span className="hidden group-open:inline">{t.summary.collapse}</span>
            </summary>
            <div className="mt-2 space-y-3">
              {entry.summary.slice(1).map((paragraph) => <p key={paragraph.en}>{paragraph[lang]}</p>)}
            </div>
          </details>
        )}
      </div>
    </DetailCard>
  );
}

/**
 * Les travaux que l'annonce montre. Chaque image s'affiche depuis les serveurs du
 * créateur et mène à sa figure dans l'annonce : les vidéos y restent.
 */
function ExamplesCard({ entry, creator }: { entry: AnnouncedModel; creator: string }) {
  const { t, lang } = useI18n();
  const copy = t.detail.announcedFigures;
  if (!entry.examples.length) return null;
  const announcement = entry.announcement[lang];
  return (
    <DetailCard
      icon={ImageIcon}
      title={copy.examplesTitle}
      description={copy.examplesDescription(creator)}
      className="[column-span:all]"
      footer={<SourceFooter href={announcement} label={copy.source} />}
    >
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {entry.examples.map((example) => (
          <li key={example.src} className="min-w-0">
            <a
              href={example.video?.figure ? `${announcement}?video=${example.video.figure}` : announcement}
              target="_blank"
              rel="noopener noreferrer"
              className="group block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
            >
              <figure className="space-y-2">
                {/* Le cadre tient sa forme sans son image : si elle manque, le lien reste visible. */}
                <span className="relative block aspect-video overflow-hidden rounded-xl border bg-muted">
                  <img
                    src={example.src}
                    width={example.width}
                    height={example.height}
                    alt={example.alt[lang]}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 size-full object-cover transition-opacity duration-150 group-hover:opacity-90"
                  />
                  {example.video && (
                    <span className="absolute bottom-2 left-2 inline-flex items-center gap-1.5 rounded-full bg-black/70 py-1 pr-2.5 pl-1.5 text-xs font-medium text-white">
                      <PlayCircle className="size-4" aria-hidden="true" />
                      {copy.videoBadge(creator)}
                      <ExternalLink className="size-3" aria-hidden="true" />
                    </span>
                  )}
                </span>
                <figcaption className="text-xs leading-snug text-muted-foreground group-hover:text-foreground">{example.caption[lang]}</figcaption>
              </figure>
            </a>
          </li>
        ))}
      </ul>
    </DetailCard>
  );
}

const RESOURCE_ICONS = { demo: GlobeIcon, video: Video, game: PlayCircle, code: CodeIcon, safety: Shield, benchmark: Trophy } as const;

/** Où voir ou essayer son travail : démos, code et pages citées, chacune chez son éditeur. */
function ResourcesCard({ entry }: { entry: AnnouncedModel }) {
  const { t, lang } = useI18n();
  const copy = t.detail.announcedFigures;
  if (!entry.resources?.length) return null;
  return (
    <DetailCard icon={PlayCircle} title={copy.resourcesTitle} description={copy.resourcesDescription} contentClassName="px-2 pt-2 pb-2">
      <ul>
        {entry.resources.map((resource: AnnouncedResource) => {
          const Icon = RESOURCE_ICONS[resource.kind];
          return (
            <li key={`${resource.kind}:${resource.href}:${resource.label.en}`}>
              <a
                href={resource.href}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex min-h-11 items-start gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{resource.label[lang]}</span>
                  <span className="block text-xs leading-snug text-muted-foreground">{resource.detail[lang]}</span>
                </span>
                <ExternalLink className="mt-1 size-3.5 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
              </a>
            </li>
          );
        })}
      </ul>
    </DetailCard>
  );
}

/** The results a creator states in its announcement, kept apart from every measurement. */
function FiguresCard({ entry, creator }: { entry: AnnouncedModel; creator: string }) {
  const { t, lang } = useI18n();
  const copy = t.detail.announcedFigures;
  if (!entry.figures.length) return null;
  return (
    <DetailCard
      id="announced-figures"
      icon={Trophy}
      title={copy.title}
      description={copy.description(creator)}
      footer={<SourceFooter href={entry.announcement[lang]} label={copy.source} />}
    >
      <dl className="divide-y divide-border/70">
        {entry.figures.map((figure) => (
          <div key={figure.id} className="grid gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-6">
            <dt className="min-w-0">
              <span className="block text-sm font-medium">{figure.benchmark[lang]}</span>
              <span className="block text-xs text-muted-foreground">{figure.measure[lang]}</span>
            </dt>
            <dd className="sm:text-right">
              <span className={figure.value ? "text-base font-semibold tabular-nums" : "text-sm text-muted-foreground"}>
                {figure.value ? figure.value[lang] : copy.noNumber}
              </span>
              {figure.baselines?.length ? (
                <span className="block text-xs text-muted-foreground tabular-nums">
                  {copy.beside} · {figure.baselines.map((baseline) => `${baseline.name} ${baseline.value[lang]}`).join(" · ")}
                </span>
              ) : null}
            </dd>
          </div>
        ))}
      </dl>
    </DetailCard>
  );
}

/** Everything a creator's announcement tells of a model no source measures yet: what it is, its work, its figures. */
export function AnnouncementCards({ model }: { model: Subject }) {
  const entry = announcedModel(model.slug);
  if (!entry) return null;
  return (
    <>
      <ExamplesCard entry={entry} creator={model.model_creator.name} />
      <AboutCard entry={entry} />
      <ResourcesCard entry={entry} />
      <FiguresCard entry={entry} creator={model.model_creator.name} />
    </>
  );
}

/**
 * Le haut de fiche d'un modèle qu'aucune source ne mesure encore : ce que son
 * créateur en publie, sans verdict ni rang, et le chemin vers ses chiffres.
 */
export function AnnouncementSummary({ model }: { model: Subject }) {
  const { t } = useI18n();
  const entry = announcedModel(model.slug);
  if (!entry) return null;
  const copy = t.detail.announcedFigures;
  const creator = model.model_creator.name;
  return (
    <div className="surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <span className="icon-chip size-7" aria-hidden="true"><Trophy className="size-4" /></span>
          {copy.summaryLabel(creator)}
        </p>
        <p className="mt-3 text-lg font-semibold leading-snug tracking-tight">{copy.summaryVerdict}</p>
        <p className="mt-0.5 text-sm text-muted-foreground">{copy.summaryCounts(entry.figures.length, entry.examples.length)}</p>
      </div>
      {entry.figures.length > 0 && (
        <a
          href="#announced-figures"
          className="inline-flex min-h-9 shrink-0 items-center gap-2 self-start rounded-full border bg-background px-4 text-sm font-medium transition-colors hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:self-center pointer-coarse:min-h-11"
        >
          <Trophy className="size-4" aria-hidden="true" />
          {copy.summaryLink}
        </a>
      )}
    </div>
  );
}
