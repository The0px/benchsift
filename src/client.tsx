import { StrictMode, startTransition } from "react";
import { hydrateRoot } from "react-dom/client";
import { StartClient } from "@tanstack/react-start/client";
import { loadTranslations } from "@/lib/i18n";
import { localeFromPath } from "@/lib/locale";

// Hydration reuses the server's route context without running `beforeLoad`
// again, so the page's strings must be here before the first client render.
void loadTranslations(localeFromPath(window.location.pathname)).then(() => {
  startTransition(() => {
    hydrateRoot(
      document,
      <StrictMode>
        <StartClient />
      </StrictMode>,
    );
  });
});
