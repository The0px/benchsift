import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useViewMode } from "@/lib/view-mode";

/**
 * Tells a visitor in Normal mode that the page holds more, and shows it. Every
 * page that leaves something out in Normal mode ends with this one line.
 */
export function MoreInAdvanced({ className }: { className?: string }) {
  const { t } = useI18n();
  const { setMode } = useViewMode();
  return (
    <div className={cn("normal-only flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed bg-card/50 px-4 py-3", className)}>
      <p className="min-w-0 flex-1 basis-64 text-sm text-muted-foreground">{t.viewMode.moreHint}</p>
      <Button type="button" variant="outline" size="sm" className="touch-target" onClick={() => setMode("advanced")}>
        {t.viewMode.showAdvanced}
      </Button>
    </div>
  );
}
