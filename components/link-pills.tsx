import { Link } from "@/components/link";
import { cn } from "@/lib/utils";

export interface PillLink {
  href: string;
  label: string;
  /** A way out of the list (all models, the comparator), drawn as a plain link. */
  secondary?: boolean;
}

/** A titled row of internal links to related pages, at the end of a page; many links come sorted in named groups. */
export function LinkPills({ id, title, groups = [], links, className }: {
  id: string;
  title: string;
  groups?: Array<{ title: string; links: PillLink[] }>;
  links: PillLink[];
  className?: string;
}) {
  const filled = groups.filter((group) => group.links.length > 0);
  if (links.length === 0 && filled.length === 0) return null;
  return (
    <nav aria-labelledby={id} className={cn("mt-10 border-t pt-6", className)}>
      <h2 id={id} className="text-base font-semibold">{title}</h2>
      {filled.length > 0 && (
        <div className="mt-4 flex flex-col gap-4">
          {filled.map((group) => (
            <div key={group.title} role="group" aria-label={group.title} className="grid gap-2 sm:grid-cols-[11rem_minmax(0,1fr)]">
              <h3 className="text-sm font-medium text-muted-foreground sm:pt-2.5">{group.title}</h3>
              <PillList links={group.links} />
            </div>
          ))}
        </div>
      )}
      <PillList links={links} className="mt-3" />
    </nav>
  );
}

function PillList({ links, className }: { links: PillLink[]; className?: string }) {
  return (
    <ul className={cn("flex flex-wrap gap-2", className)}>
      {links.map((link) => (
        <li key={link.href}>
          <Link
            href={link.href}
            className={cn(
              "inline-flex min-h-10 items-center rounded-full px-3.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              link.secondary ? "font-medium text-primary underline-offset-4 hover:underline" : "border bg-card hover:bg-muted",
            )}
          >
            {link.label}
          </Link>
        </li>
      ))}
    </ul>
  );
}
