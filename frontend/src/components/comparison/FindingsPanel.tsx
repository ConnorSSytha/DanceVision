import { useMemo, useState } from "react";
import { Badge, Button, Card, CardHeader, ReliabilityBadge, SeverityBadge, Switch, cn } from "@/components/ui";
import { formatMeasurement, formatTime } from "@/lib/format";
import { REGION_LABEL } from "@/types/skeleton";
import type { BodyRegion, Finding } from "@/types/api";

export function filterFindings(findings: Finding[], regions: Set<BodyRegion>, showSuppressed: boolean): Finding[] {
  return findings
    .filter((f) => (showSuppressed || !f.suppressed) && (regions.size === 0 || regions.has(f.region)))
    .sort((a, b) => a.ref_start_s - b.ref_start_s);
}

function FindingCard({
  f,
  selected,
  onReplay,
}: {
  f: Finding;
  selected: boolean;
  onReplay: (f: Finding) => void;
}) {
  const [open, setOpen] = useState(false);
  const m = f.measurement;
  return (
    <li
      className={cn("py-4 transition-colors", selected && "bg-accent-soft px-3", f.suppressed && "opacity-60")}
      data-testid="finding-card" data-kind={f.kind}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-base leading-snug font-medium text-text">{f.message}</p>
        <SeverityBadge severity={f.severity} />
      </div>
      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-muted">
        <span className="tabular">
          {formatTime(f.ref_start_s)}–{formatTime(f.ref_end_s)}
        </span>
        <Badge>{REGION_LABEL[f.region]}</Badge>
        <ReliabilityBadge level={f.reliability} confidence={f.confidence} />
        {f.suppressed && <Badge tone="neutral">low confidence — hidden by default</Badge>}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button size="sm" variant="subtle" onClick={() => onReplay(f)}>
          Replay at {f.practice.playback_rate}×
        </Button>
        <button type="button" aria-expanded={open} className="min-h-8 px-1 text-sm text-accent hover:underline" onClick={() => setOpen((o) => !o)}>
          {open ? "Hide measurement details" : "How this was measured"}
        </button>
      </div>
      {open && (
        <div className="mt-3 space-y-1.5 text-sm leading-relaxed text-muted">
          {m.reference_value !== null && m.performance_value !== null && (
            <p className="tabular font-medium text-text">
              Reference {formatMeasurement(m.reference_value, m.unit)} · you {formatMeasurement(m.performance_value, m.unit)}
              {m.difference !== null && <span className="text-faint"> · difference {formatMeasurement(m.difference, m.unit)}</span>}
            </p>
          )}
          <p>{f.detail}</p>
          {f.reliability_reasons.length > 0 && (
            <ul className="list-disc pl-4">
              {f.reliability_reasons.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          )}
          {f.practice.tip && <p className="text-text">Tip: {f.practice.tip}</p>}
        </div>
      )}
    </li>
  );
}

export function FindingsPanel({
  findings,
  selected,
  onReplay,
}: {
  findings: Finding[];
  selected: string | null;
  onReplay: (f: Finding) => void;
}) {
  const [regions, setRegions] = useState<Set<BodyRegion>>(new Set());
  const [showSuppressed, setShowSuppressed] = useState(false);
  const present = useMemo(() => [...new Set(findings.map((f) => f.region))], [findings]);
  const shown = filterFindings(findings, regions, showSuppressed);
  const hiddenCount = findings.filter((f) => f.suppressed).length;
  return (
    <Card className="flex min-h-0 min-w-0 flex-col" data-testid="findings-panel">
      <CardHeader
        title={`Movement differences · ${shown.length}`}
        subtitle={present.length > 1 ? "Choose a body area to filter the list." : undefined}
      />
      <div className="space-y-3 px-5 pb-3">
        {present.length > 1 && (
          <div role="group" aria-label="Filter by body region" className="flex flex-wrap gap-1.5">
            {present.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={regions.has(r)}
                onClick={() =>
                  setRegions((s) => {
                    const n = new Set(s);
                    if (n.has(r)) n.delete(r);
                    else n.add(r);
                    return n;
                  })
                }
                className={cn(
                  "rounded-md border px-3 py-1.5 text-sm",
                  regions.has(r) ? "border-accent bg-accent-soft text-accent" : "border-border text-muted hover:text-text",
                )}
              >
                {REGION_LABEL[r]}
              </button>
            ))}
            {regions.size > 0 && (
              <button type="button" className="glass-button glass-quiet rounded-md px-2 py-1 text-xs text-accent hover:underline" onClick={() => setRegions(new Set())}>
                Clear filters
              </button>
            )}
          </div>
        )}
        {hiddenCount > 0 && (
          <Switch
            checked={showSuppressed}
            onChange={setShowSuppressed}
            label={`Show ${hiddenCount} low-confidence finding${hiddenCount === 1 ? "" : "s"}`}
            description="Below the reliability threshold (occlusion, different camera angles, unreliable alignment)."
          />
        )}
      </div>
      <ul className="min-h-0 flex-1 divide-y divide-border overflow-y-auto px-5 pb-3">
        {shown.length === 0 && (
          <li className="rounded-xl border border-border bg-surface-2 px-3 py-4 text-sm text-muted">
            {findings.length === 0
              ? "No consistent differences stood out in the sections we could compare."
              : "No findings match the current filters."}
          </li>
        )}
        {shown.map((f) => (
          <FindingCard key={f.id} f={f} selected={selected === f.id} onReplay={onReplay} />
        ))}
      </ul>
    </Card>
  );
}
