import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export interface SectionLink {
  id: string;
  label: string;
}

/**
 * Sommaire collant d'une fiche : il reste sous la barre du haut pendant la lecture.
 * Une section que le niveau de détail masque perd son lien après l'hydratation.
 */
export function SectionNav({ sections, label, page }: {
  sections: SectionLink[];
  label: string;
  /** Ce qui nomme la fiche affichée : d'une fiche à l'autre le menu reste monté, et ses sections se remesurent. */
  page: string;
}) {
  const [hidden, setHidden] = useState<string[]>([]);
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    const elements = sections
      .map((section) => document.getElementById(section.id))
      .filter((element): element is HTMLElement => element != null);
    const measure = () => setHidden(sections.filter((section) => {
      const element = document.getElementById(section.id);
      // Un conteneur dont la carte ne s'affiche pas reste dans la page, vide : sans hauteur, il perd son lien.
      return !element || element.getBoundingClientRect().height === 0;
    }).map((section) => section.id));
    measure();
    const observer = new IntersectionObserver((entries) => {
      const seen = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (seen[0]) setCurrent(seen[0].target.id);
    }, { rootMargin: "-120px 0px -60% 0px" });
    for (const element of elements) observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, [sections, page]);

  return (
    <nav aria-label={label} className="sticky top-14 z-10 -mb-2 border-b bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75">
      <ul className="-mb-px flex gap-1 overflow-x-auto">
        {sections.filter((section) => !hidden.includes(section.id)).map((section) => (
          <li key={section.id} className="shrink-0">
            <a
              href={`#${section.id}`}
              aria-current={current === section.id ? "location" : undefined}
              className={cn(
                "flex h-11 items-center border-b-2 border-transparent px-2.5 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                current === section.id && "border-foreground font-medium text-foreground",
              )}
            >
              {section.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
