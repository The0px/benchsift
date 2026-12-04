import { useState } from "react";
import { useTheme } from "next-themes";
import { Moon, Sun } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";

/**
 * The theme switches at once: next-themes suspends colour transitions during
 * the swap, so the page changes in one frame. The new theme's icon turns in
 * (globals.css, "Changing"), only once the visitor has switched: a page that
 * loads shows it still.
 */
export function ThemeToggle() {
  const { setTheme } = useTheme();
  const { lang } = useI18n();
  const [switched, setSwitched] = useState(0);

  function toggle() {
    const next = document.documentElement.classList.contains("dark") ? "light" : "dark";
    document.cookie = `benchsift_theme=${next};path=/;max-age=31536000;SameSite=Lax`;
    setTheme(next);
    setSwitched((count) => count + 1);
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggle}
      aria-label={lang === "fr" ? "Changer de thème" : "Toggle theme"}
      className="touch-target relative size-10 sm:size-8"
    >
      <span key={switched} className={switched ? "theme-icon-in flex items-center justify-center" : "flex items-center justify-center"}>
        <Sun className="size-4 opacity-100 dark:opacity-0" />
        <Moon className="absolute size-4 opacity-0 dark:opacity-100" />
      </span>
    </Button>
  );
}
