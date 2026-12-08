import { Link } from "@/components/link";
import { harnessSlug } from "@/lib/harness-profile";
import { cn } from "@/lib/utils";

/** The name of a harness, leading to its page; plain text when a source's slug gives no address. */
export function HarnessLink({ slug, name, className }: { slug: string; name: string; className?: string }) {
  const target = harnessSlug(slug);
  if (!target) return <span className={className}>{name}</span>;
  return (
    <Link
      href={`/harnesses/${target}`}
      className={cn("rounded-sm underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}
    >
      {name}
    </Link>
  );
}
