import { Check, Plus } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useCompare } from "@/lib/compare-store";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/**
 * Adds a model to the comparison or takes it out. Every list of models uses
 * this one button, so it reads as a button and behaves the same everywhere.
 */
export function CompareToggle({ slug, name, className }: { slug: string; name: string; className?: string }) {
  const { t } = useI18n();
  const { toggle, isSelected, isFull } = useCompare();
  const selected = isSelected(slug);
  const blocked = !selected && isFull;
  return (
    <Button
      type="button"
      variant={selected ? "default" : "outline"}
      size="icon-lg"
      onClick={() => toggle(slug)}
      disabled={blocked}
      aria-pressed={selected}
      aria-label={`${selected ? t.card.removeCompare : t.card.addCompare} · ${name}`}
      title={blocked ? t.compare.maxReached : selected ? t.card.removeCompare : t.card.addCompare}
      className={cn("selection-button touch-target size-11 shrink-0 sm:size-9", className)}
    >
      {selected ? <Check /> : <Plus />}
    </Button>
  );
}
