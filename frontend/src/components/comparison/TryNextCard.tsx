/**
 * "Try this next": one well-supported difference from the ranked findings (lib/coaching.ts) with
 * when it happens, what was measured, and one concrete adjustment — or why nothing qualifies.
 * "Replay this moment" loops the interval in both clips through the shared transport.
 */
import { Button, Card } from "@/components/ui";
import { pickNextStep, type ReplayMoment } from "@/lib/coaching";
import { formatTime } from "@/lib/format";
import type { ComparisonResult, Finding } from "@/types/api";

const fmt = (v: number | null | undefined, unit: string) => (v === null || v === undefined ? "—" : `${Math.round(v)}${unit === "deg" ? "°" : ` ${unit}`}`);

export function TryNextCard({
  result,
  onReplayFinding,
  onReplayMoment,
}: {
  result: ComparisonResult;
  onReplayFinding: (f: Finding) => void;
  onReplayMoment: (m: ReplayMoment) => void;
}) {
  const step = pickNextStep(result);
  return (
    <Card className="space-y-3 border-accent/25 bg-accent-soft px-4 py-5 sm:px-6" data-testid="try-next" data-kind={step.kind}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h2 className="text-lg font-semibold tracking-tight">Try this next</h2>
        <span className="tabular text-sm text-muted" data-testid="try-next-interval">
          Reference {formatTime(step.replay.start)}–{formatTime(step.replay.end)}
        </span>
        <Button
          size="sm"
          variant="primary"
          className="sm:ml-auto"
          data-testid="replay-moment"
          onClick={() => (step.kind === "finding" ? onReplayFinding(step.finding) : onReplayMoment(step.replay))}
        >
          Replay this moment
        </Button>
      </div>
      {step.kind === "finding" ? (
        <div className="max-w-3xl space-y-2" data-testid="try-next-finding" data-finding={step.finding.id} data-feature={step.finding.feature}>
          <p className="text-lg font-medium leading-snug tracking-tight">{step.finding.message}</p>
          <p className="text-base leading-relaxed" data-testid="try-next-tip">
            {step.finding.practice.tip || "Watch the movement slowly and match the reference pose."} Practice at {step.finding.practice.playback_rate}× speed, then compare another take.
          </p>
          <details className="pt-1 text-sm leading-relaxed text-muted">
            <summary className="w-fit text-accent">View measurements</summary>
            <p className="mt-2" data-testid="try-next-measurement">
              {formatTime(step.finding.ref_start_s)}–{formatTime(step.finding.ref_end_s)} · Reference{" "}
              {fmt(step.finding.measurement.reference_value, step.finding.measurement.unit)} · You{" "}
              {fmt(step.finding.measurement.performance_value, step.finding.measurement.unit)} · Difference{" "}
              {fmt(step.finding.measurement.difference, step.finding.measurement.unit)}
            </p>
            <p>Confidence {Math.round(step.finding.confidence * 100)}% · This measurement was reliable in both videos for {Math.round(step.coverage * 100)}% of this section.</p>
          </details>
        </div>
      ) : (
        <p className="text-base text-muted" data-testid="try-next-reason">
          {step.reason} You can still replay this section to practice.
        </p>
      )}
    </Card>
  );
}
