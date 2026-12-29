import { Link } from "@/components/link";
import { useI18n } from "@/lib/i18n";
import { BrandMark } from "@/components/brand-mark";
import { SeasonCorner } from "@/components/season";
import { AnalyticsPreferencesButton } from "@/components/analytics-consent";

/** Un pied de page discret : la navigation vit dans la barre latérale et la barre mobile. */
export function SiteFooter() {
  const { t } = useI18n();
  return (
    <footer className="site-footer mt-8 border-t">
      <SeasonCorner className="lg:hidden" />
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 text-xs text-muted-foreground sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
        <p className="flex min-w-0 items-center gap-2.5">
          <BrandMark className="size-4 shrink-0 text-foreground" />
          <span><span className="font-medium text-foreground">BenchSift</span> · {t.footer.description}</span>
        </p>
        <nav aria-label={t.trust.legal} className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Link href="/about">{t.nav.about}</Link>
          <Link href="/privacy">{t.trust.privacy}</Link>
          <Link href="/legal">{t.trust.legal}</Link>
          <Link href="/accessibility">{t.trust.accessibility}</Link>
          <AnalyticsPreferencesButton />
          <a href="https://github.com/The0px/benchsift" target="_blank" rel="noopener noreferrer">GitHub</a>
          <a href="https://github.com/The0px" target="_blank" rel="noopener noreferrer">© The0px</a>
          <a href="https://nxtaigen.com/">NxtAIGen</a>
          <a href="https://github.com/The0px/benchsift/blob/main/LICENSE" target="_blank" rel="noopener noreferrer">{t.footer.license}</a>
        </nav>
      </div>
    </footer>
  );
}
