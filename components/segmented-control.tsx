import { useLayoutEffect, useRef, useState } from "react";
import type { RuneIcon } from "@/components/icons";
import { cn } from "@/lib/utils";

/** How many stacked options one row of a phone holds with their labels whole. */
const MOBILE_ROW = 6;

/**
 * A row of mutually exclusive buttons whose highlight slides to the active
 * option. Each option stays a native button with `aria-pressed`, so keyboard
 * and assistive-technology behavior do not depend on the animation.
 */
export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
  size = "default",
  stretch = false,
  stackOnMobile = false,
  wrap = false,
  variant = "pill",
}: {
  value: T;
  onChange: (value: T) => void;
  options: ReadonlyArray<{ value: T; label: string; controls?: string; icon?: RuneIcon }>;
  label: string;
  className?: string;
  size?: "default" | "sm";
  /** Options share the full width in equal columns. */
  stretch?: boolean;
  /**
   * Below `sm`, each icon sits above its label so several options fit a phone;
   * past six, they stand in two rows rather than be cut to a few letters.
   */
  stackOnMobile?: boolean;
  /** Options that do not fit one row go on to the next, for a choice among many. */
  wrap?: boolean;
  /** `tabs` : une rangée de pastilles, pour le choix qui décide de ce que toute la page liste. */
  variant?: "pill" | "tabs";
}) {
  const tabs = variant === "tabs";
  const root = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const rows = stackOnMobile && options.length > MOBILE_ROW && variant === "pill";

  useLayoutEffect(() => {
    const container = root.current;
    if (!container) return;
    const measure = () => {
      const active = container.querySelector<HTMLElement>('[aria-pressed="true"]');
      setIndicator(
        active
          ? { left: active.offsetLeft, top: active.offsetTop, width: active.offsetWidth, height: active.offsetHeight }
          : null,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    return () => observer.disconnect();
  }, [value, options]);

  return (
    <div
      ref={root}
      role="group"
      aria-label={label}
      // The track matches the 44px toolbar controls; options fill its height so
      // their touch targets stay 44px while the highlight is inset.
      className={cn(
        tabs
          ? "relative flex max-w-full items-center gap-1.5 overflow-x-auto py-0.5 [scrollbar-width:none]"
          : "relative inline-flex h-11 max-w-full items-stretch rounded-full bg-muted p-1 sm:h-9",
        stackOnMobile && !tabs && "max-sm:h-auto",
        // Sur plusieurs lignes, la piste suit son contenu : une hauteur fixe ferait déborder la seconde ligne.
        wrap && (tabs ? "flex-wrap overflow-visible" : "h-auto flex-wrap rounded-3xl sm:h-auto"),
        rows && "max-sm:grid! max-sm:grid-cols-4",
        className,
      )}
    >
      {indicator && !tabs && (
        <span
          aria-hidden="true"
          className="segmented-indicator absolute top-0 left-0 rounded-full bg-card shadow-[0_1px_3px_rgb(15_17_21/0.12)] dark:bg-[color-mix(in_oklch,var(--foreground)_18%,var(--card))] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]"
          style={{ transform: `translate(${indicator.left}px, ${indicator.top}px)`, width: indicator.width, height: indicator.height }}
        />
      )}
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            aria-controls={option.controls}
            onClick={() => onChange(option.value)}
            className={cn(
              "relative z-10 rounded-full",
              tabs && "h-9 border px-3.5 pointer-coarse:h-11",
              tabs && (active ? "border-foreground bg-foreground text-background" : "bg-card hover:border-foreground/30"),
              stretch && !tabs ? "flex-1" : "shrink-0",
              wrap && !tabs && "min-h-11 sm:min-h-0",
              // Stacked options get equal columns on phones; elsewhere none shrinks below its label.
              stackOnMobile && "max-sm:min-w-0",
              "font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
              size === "sm" ? "px-2 text-xs min-[360px]:px-3" : tabs ? "text-sm" : "px-3.5 text-sm",
              stackOnMobile && !tabs && "max-sm:min-h-13 max-sm:px-1 max-sm:py-1.5 max-sm:text-xs",
              !tabs && (active ? "text-foreground" : "text-muted-foreground hover:text-foreground"),
              // Sans indicateur mesuré (premier rendu), l'option active se lit déjà comme choisie.
              active && !indicator && !tabs && "bg-card shadow-[0_1px_3px_rgb(15_17_21/0.12)] dark:bg-[color-mix(in_oklch,var(--foreground)_18%,var(--card))] dark:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]",
            )}
          >
            <span className={cn("flex items-center justify-center gap-1.5", stackOnMobile && !tabs && "max-sm:flex-col max-sm:gap-1")}>
              {option.icon && <option.icon aria-hidden="true" className="size-4 shrink-0" />}
              <span className={cn("whitespace-nowrap", stackOnMobile && !tabs && "max-sm:max-w-full max-sm:truncate")}>{option.label}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
