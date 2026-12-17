import { cn } from "@/components/ui";

export const STUDIO_TABS = [
  ["coaching", "Coaching", "Coaching"],
  ["music", "Music sync", "Sync"],
  ["tracking", "Tracking", "Tracking"],
  ["measurements", "Measurements", "Measure"],
  ["precision", "Precision 3D", "3D"],
] as const;
export type StudioTab = typeof STUDIO_TABS[number][0];

/** Keep the target below the sticky studio navigation, including its two-row phone layout. */
export const SECTION_OFFSET = "scroll-mt-24 md:scroll-mt-14";

export function showStudioSection(id: string) {
  const section = document.getElementById(id);
  section?.focus({ preventScroll: true });
  section?.scrollIntoView({ block: "start" });
}

export function StudioNavigation({ tab, onOpen, findings, confirmMusic }: {
  tab: StudioTab;
  onOpen: (tab: StudioTab) => void;
  findings: number;
  confirmMusic: boolean;
}) {
  return (
    <nav aria-label="Studio" className="sticky top-0 z-20 border-b border-border bg-bg text-sm font-medium md:flex md:items-center md:gap-4 lg:gap-6 max-[359px]:text-[13px]">
      <div className="flex items-center justify-center gap-6 md:gap-4 md:border-r md:border-border md:pr-4">
        <button type="button" className="min-h-10 text-muted underline-offset-4 hover:text-text hover:underline" onClick={() => showStudioSection("studio-playback")}>
          Playback
        </button>
        <button type="button" className="min-h-10 text-muted underline-offset-4 hover:text-text hover:underline" onClick={() => showStudioSection("studio-timeline")}>
          <span>8-counts<span className="md:max-lg:hidden"> &amp; timeline</span></span>
        </button>
      </div>
      <div role="tablist" aria-label="Comparison tools" className="flex justify-between gap-1 md:justify-start md:gap-4 lg:gap-6">
        {STUDIO_TABS.map(([id, label, short], index) => (
          <button
            key={id}
            id={`studio-tab-${id}`}
            type="button"
            role="tab"
            aria-label={label}
            aria-description={id === "music" && confirmMusic ? "Confirm music sync" : id === "coaching" ? `${findings} findings` : undefined}
            aria-controls={`studio-panel-${id}`}
            aria-selected={tab === id}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => onOpen(id)}
            onKeyDown={(event) => {
              const total = STUDIO_TABS.length;
              const nextIndex = event.key === "ArrowRight" ? (index + 1) % total
                : event.key === "ArrowLeft" ? (index - 1 + total) % total
                  : event.key === "Home" ? 0 : event.key === "End" ? total - 1 : -1;
              if (nextIndex < 0) return;
              event.preventDefault();
              event.stopPropagation(); // Do not seek the player while moving between tabs.
              const next = STUDIO_TABS[nextIndex][0];
              document.getElementById(`studio-tab-${next}`)?.focus({ preventScroll: true });
              onOpen(next);
            }}
            className={cn(
              "-mb-px flex min-h-11 items-center gap-1.5 border-b-2",
              tab === id ? "border-accent text-accent" : "border-transparent text-muted hover:text-text",
            )}
          >
            <span className="min-[540px]:hidden">{short}</span>
            <span className="hidden min-[540px]:inline">{label}</span>
            {id === "coaching" && findings > 0 && <span className="tabular hidden text-xs text-faint sm:inline">{findings}</span>}
            {id === "music" && confirmMusic && <span className="size-1.5 rounded-full bg-warn" title="Confirm music sync" />}
          </button>
        ))}
      </div>
    </nav>
  );
}
