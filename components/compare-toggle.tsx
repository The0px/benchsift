import { Check, Plus } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { useCompare } from "@/lib/compare-store";
import { useI18n } from "@/lib/i18n";
import type { CatalogueModelKind } from "@/lib/model-kind";
import { cn } from "@/lib/utils";

/**
 * Adds a model to the comparison or takes it out. Every list of models uses
 * this one button, so it reads as a button and behaves the same everywhere.
 * A model of another kind than those already compared cannot join them.
 */
export function CompareToggle({ slug, name, kind, className }: { slug: string; name: string; kind: CatalogueModelKind; className?: string }) {
  const { t } = useI18n();
  const { toggle, isSelected, isFull, accepts, kind: comparedKind } = useCompare();
  const selected = isSelected(slug);
  const otherKind = !selected && !accepts(kind);
  const blocked = !selected && (isFull || otherKind);
  const hint = otherKind && comparedKind ? t.compare.otherKind(t.modelKinds[comparedKind]) : null;
  return (
    <Button
      type="button"
      variant={selected ? "default" : "outline"}
      size="icon-lg"
      onClick={() => toggle(slug, kind)}
      disabled={blocked}
      aria-pressed={selected}
      aria-label={`${selected ? t.card.removeCompare : t.card.addCompare} · ${name}${hint ? ` · ${hint}` : ""}`}
      title={hint ?? (blocked ? t.compare.maxReached : selected ? t.card.removeCompare : t.card.addCompare)}
      className={cn("selection-button touch-target size-11 shrink-0 sm:size-9", className)}
    >
      {selected ? <Check /> : <Plus />}
    </Button>
  );
}
