import { SegmentedControl } from "@/components/segmented-control";
import { useI18n } from "@/lib/i18n";
import { reachForViewMode, useViewMode } from "@/lib/view-mode";

/** The site's level of detail: the same control in the header, the mobile sheet and wherever a page offers more. */
export function ViewModeToggle({ className, size = "sm", stretch }: { className?: string; size?: "default" | "sm"; stretch?: boolean }) {
  const { t } = useI18n();
  const { choice, setMode } = useViewMode();
  return (
    // The wrapper takes no box of its own: it hears the visitor reach for the control, and names it for the paw that changes the mode (lib/motion-detail.ts).
    <span data-detail-control className="contents" onPointerEnter={reachForViewMode} onFocus={reachForViewMode}>
    <SegmentedControl
      value={choice}
      onChange={setMode}
      label={t.grid.viewModes.label}
      size={size}
      stretch={stretch}
      className={className}
      options={[
        { value: "normal", label: t.grid.viewModes.normal },
        { value: "advanced", label: t.grid.viewModes.advanced },
      ]}
    />
    </span>
  );
}
