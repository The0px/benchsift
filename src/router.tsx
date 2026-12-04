import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";
import { RouteError, RouteNotFound } from "@/components/error-page";
import { createLocaleRewrite } from "@/lib/locale";

/**
 * Whether the browser can tell one kind of view transition from another. The
 * router only skips a transition where it can: elsewhere it would run one on
 * every change of address, filters included.
 */
function pageTransitions(): boolean {
  return typeof document !== "undefined" && typeof CSS !== "undefined" && CSS.supports("selector(:active-view-transition-type(a))");
}

export function getRouter() {
  // English at the root, French under /fr: one route tree for both.
  const { rewrite } = createLocaleRewrite();
  return createRouter({
    routeTree,
    rewrite,
    defaultPreload: "intent",
    defaultPreloadDelay: 100,
    defaultStaleTime: 30_000,
    defaultGcTime: 120_000,
    defaultPreloadGcTime: 30_000,
    scrollRestoration: true,
    // One page gives way to another in a view transition (globals.css); a change of filters or of sort on the same page does not.
    defaultViewTransition: pageTransitions() && {
      types: ({ pathChanged }) => (pathChanged && !window.matchMedia("(prefers-reduced-motion: reduce)").matches ? ["page"] : false),
    },
    defaultErrorComponent: RouteError,
    defaultNotFoundComponent: RouteNotFound,
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
