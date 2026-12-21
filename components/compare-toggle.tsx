import { useState } from "react";
import { CheckDrawn, PlusDrawn } from "@/components/icons";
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
  // Posé au premier clic seulement : l'icône qui arrive se dessine, rien ne bouge au chargement.
  const [toggled, setToggled] = useState(false);
  const otherKind = !selected && !accepts(kind);
  const blocked = !selected && (isFull || otherKind);
  const hint = otherKind && comparedKind ? t.compare.otherKind(t.modelKinds[comparedKind]) : null;
  return (
    <Button
      type="button"
      variant={selected ? "default" : "outline"}
      size="icon-lg"
      onClick={() => { setToggled(true); toggle(slug, kind); }}
      data-toggled={toggled || undefined}
      disabled={blocked}
      aria-pressed={selected}
      aria-label={`${selected ? t.card.removeCompare : t.card.addCompare} · ${name}${hint ? ` · ${hint}` : ""}`}
      title={hint ?? (blocked ? t.compare.maxReached : selected ? t.card.removeCompare : t.card.addCompare)}
      className={cn("selection-button touch-target size-11 shrink-0 sm:size-9", className)}
    >
      {selected ? <CheckDrawn key="check" /> : <PlusDrawn key="plus" />}
    </Button>
  );
}
