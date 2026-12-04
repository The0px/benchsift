import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { X } from "@/components/icons";
import { Leaves } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { translationsFor, useI18n, type Lang } from "@/lib/i18n";
import { readCookieValue } from "@/lib/http-cookie";
import { preferredLocale, switchLocaleHref } from "@/lib/locale";

const COOKIE = "benchsift_lang";

/**
 * Offers the visitor's language when the page is in the other one. It only
 * suggests: nothing redirects, so crawlers and shared links get the language
 * of the address. Read after hydration, since it depends on the browser.
 */
export function LanguageSuggestion() {
  const { lang, setLang } = useI18n();
  const publicHref = useRouterState({ select: (state) => state.location.publicHref });
  /** The language last offered: it is still named while the offer leaves the page. */
  const [suggested, setSuggested] = useState<Lang | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let saved: string | undefined;
    try { saved = readCookieValue(document.cookie, COOKIE); } catch { saved = undefined; }
    const preferred = preferredLocale(saved, navigator.languages ?? [navigator.language]);
    if (preferred !== lang) setSuggested(preferred);
    setOpen(preferred !== lang);
  }, [lang]);

  if (!suggested) return null;
  const copy = translationsFor(suggested).langSuggestion;
  const dismiss = () => {
    // Staying is a choice too: remember it so the offer does not come back.
    document.cookie = `${COOKIE}=${lang};path=/;max-age=31536000;SameSite=Lax`;
    setOpen(false);
  };

  // It floats, so it never pushes the page down, and covers no title: with the
  // bottom tabs it is a pill above them (and above the consent card while that
  // is shown, see globals.css); without them, a card under the header's end.
  return (
    <Leaves open={open}>
      <div
        role="region"
        aria-label={copy.message}
        lang={suggested}
        data-language-suggestion
        className="unfolds fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 mx-auto flex w-fit max-w-[calc(100vw-1.5rem)] origin-bottom flex-wrap items-center gap-1 rounded-full border bg-popover p-1.5 text-popover-foreground shadow-lg lg:top-[calc(3.5rem+0.5rem)] lg:right-6 lg:bottom-auto lg:left-auto lg:mx-0 lg:w-76 lg:origin-top-right lg:gap-2 lg:rounded-xl lg:p-3"
      >
        {/* The pill has no room for it: the button says the same, and the region is named by it. */}
        <p className="hidden w-full text-sm lg:block">{copy.message}</p>
        <Button asChild size="sm" className="touch-target h-9 rounded-full px-4 lg:h-8 lg:flex-1 lg:rounded-md">
          <a
            href={switchLocaleHref(publicHref, suggested)}
            hrefLang={suggested}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
              event.preventDefault();
              setLang(suggested);
            }}
          >
            {copy.action}
          </a>
        </Button>
        <Button size="icon" variant="ghost" className="touch-target size-9 shrink-0 rounded-full lg:size-8 lg:rounded-md" onClick={dismiss} aria-label={copy.dismiss} title={copy.dismiss}>
          <X className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </Leaves>
  );
}
