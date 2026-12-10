/// <reference types="vite/client" />
import {
  Asset,
  type ErrorComponentProps,
  Outlet,
  createRootRoute,
  Scripts,
  useRouter,
  useRouterState,
  useTags,
} from "@tanstack/react-router";
import type { CSSProperties, ReactNode } from "react";
import { Motion } from "@/components/motion";
import { Providers } from "@/components/providers";
import { RouteError } from "@/components/error-page";
import { WebMcpProvider } from "@/components/webmcp-provider";
import { fetchPreferences } from "@/lib/server-fns";
import { loadTranslations, useI18n } from "@/lib/i18n";
import { SITE_NAME, seo, websiteJsonLd } from "@/lib/seo";
import { localeFromPath } from "@/lib/locale";
import { PAGE_MOTION, pageThemeOf, type PageTheme } from "@/lib/page-theme";
import { creatorTheme } from "@/components/diorama/creator-tint";
import type { ViewMode } from "@/lib/view-mode";
import { LanguageSuggestion } from "@/components/language-suggestion";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import appCss from "../styles/globals.css?url";

export const Route = createRootRoute({
  // The language is the URL's: /fr/... is French, everything else English.
  // Its strings load here, before any head or render reads them.
  beforeLoad: async ({ location }) => {
    const lang = localeFromPath(new URL(location.publicHref, "http://localhost").pathname);
    await loadTranslations(lang);
    return { lang };
  },
  head: ({ match }) => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      ...seo({
        title: SITE_NAME,
        path: "/",
        lang: match.context.lang,
        jsonLd: websiteJsonLd(match.context.lang),
      }).meta,
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      // The text font is discovered only once the stylesheet parses; preloading
      // it saves a round trip on slow connections. Geist Mono stays lazy.
      { rel: "preload", href: "/fonts/Geist.woff2", as: "font", type: "font/woff2", crossOrigin: "anonymous" },
      {
        rel: "icon",
        type: "image/png",
        sizes: "48x48",
        href: "/favicon-97b25adc-48.png",
      },
      {
        rel: "icon",
        type: "image/svg+xml",
        sizes: "any",
        href: "/favicon-97b25adc.svg",
      },

    ],
  }),
  // Reads language/theme cookies so the document renders with the right
  // preferences on the server (replaces the Next.js `cookies()` call).
  loader: async () => fetchPreferences(),
  errorComponent: RootError,
  component: RootComponent,
});

function RootComponent() {
  const { theme, viewMode, analyticsConsent } = Route.useLoaderData();
  const { lang } = Route.useRouteContext();
  return (
    <RootDocument lang={lang} viewMode={viewMode}>
      <Providers initialLang={lang} initialTheme={theme} initialViewMode={viewMode} initialAnalyticsConsent={analyticsConsent}>
        <SkipLink />
        <LanguageSuggestion />
        <div className="flex flex-1 flex-col">
          <Outlet />
        </div>
        <MobileTabBar />
        <WebMcpProvider />
        <Motion />
      </Providers>
    </RootDocument>
  );
}

/** An error the root itself raised, in the language of the address (loaded first by `beforeLoad`). */
function RootError(props: ErrorComponentProps) {
  const pathname = useRouterState({ select: (state) => state.location.publicHref });
  const lang = localeFromPath(new URL(pathname, "http://localhost").pathname);
  return (
    <RootDocument lang={lang}>
      <Providers initialLang={lang} initialTheme="system">
        <RouteError {...props} />
      </Providers>
    </RootDocument>
  );
}

function RootDocument({
  children,
  lang = "en",
  viewMode = "normal",
}: {
  children: ReactNode;
  lang?: string;
  /** The level of detail the server rendered; a change made in the page is written on <html> by `lib/view-mode.tsx`. */
  viewMode?: ViewMode;
}) {
  // The page's theme and, on a model or creator page, the creator's colour (lib/page-theme.ts).
  const [theme, tint] = useRouterState({
    select: (state) => {
      const page = state.matches.at(-1);
      const name = pageThemeOf(page?.pathname ?? state.location.pathname);
      if (name !== "creator") return name;
      const data = page?.loaderData as { slug?: string; model?: { model_creator?: { slug?: string } } } | undefined;
      const creator = page?.routeId === "/creators/$slug" ? data?.slug : data?.model?.model_creator?.slug;
      return creator ? `creator|${creatorTheme(creator).tint}` : "benchsift";
    },
  }).split("|") as [PageTheme, string?];
  return (
    <html
      lang={lang}
      className="h-full"
      data-page-theme={theme}
      data-page-motion={PAGE_MOTION[theme]}
      data-view-mode={viewMode}
      style={tint ? ({ "--theme-tint": tint } as CSSProperties) : undefined}
      suppressHydrationWarning
    >
      <head>
        <DocumentHead />

      </head>
      <body
        className="min-h-full flex flex-col bg-background antialiased"
        suppressHydrationWarning
      >
        {children}
        <Scripts />
      </body>
    </html>
  );
}

/**
 * HeadContent, except that route chunks preload at low priority: the
 * server-rendered page is readable before they run, so the stylesheet, fonts
 * and images it shows first get the bandwidth.
 */
function DocumentHead() {
  const tags = useTags();
  const nonce = useRouter().options.ssr?.nonce;
  return (
    <>
      {tags.map((tag) => {
        const key = `tsr-meta-${JSON.stringify(tag)}`;
        const preload = tag.tag === "link" && tag.attrs?.rel === "modulepreload";
        return <Asset {...tag} attrs={preload ? { ...tag.attrs, fetchPriority: "low" } : tag.attrs} key={key} nonce={nonce} />;
      })}
    </>
  );
}

function SkipLink() { const { t } = useI18n(); return <a href="#main-content" className="skip-link">{t.trust.skip}</a>; }
