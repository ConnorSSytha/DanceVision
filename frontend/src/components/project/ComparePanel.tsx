import { Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  Button,
  Card,
  ConfirmDialog,
  ErrorBanner,
  IconButton,
  StatusPill,
  cn,
} from "@/components/ui";
import { useCreateComparison, useDeleteComparison, useSystemStatus } from "@/hooks/queries";
import { formatDegrees, formatPercent, relativeTime } from "@/lib/format";
import { trackerOptions, type TrackerId } from "@/lib/tracker";
import { isApiError } from "@/services/http";
import { isActive, type Comparison, type ProjectDetail, type Video } from "@/types/api";
import { JobProgress } from "./JobProgress";

function ComparisonRow({ c, projectId, videos }: { c: Comparison; projectId: string; videos: Map<string, Video> }) {
  const [confirm, setConfirm] = useState(false);
  const del = useDeleteComparison(projectId);
  const perf = c.performance_video_id ? videos.get(c.performance_video_id) : undefined;
  const s = c.summary;
  return (
    <li className="space-y-2 px-4 py-3" data-testid="comparison-row">
      <div className="flex items-center gap-2">
        <Link to={`/projects/${projectId}/compare/${c.id}`} className="group min-w-0 flex-1 hover:text-accent">
          <p className="flex items-center gap-1 text-base font-medium">
            <span className="break-words group-hover:underline">{c.label || `vs ${perf?.label ?? "performance"}`}</span>
          </p>
          <p className="mt-1 text-sm text-muted">{relativeTime(c.created_at)}</p>
        </Link>
        <StatusPill status={c.status} />
        <IconButton label="Delete comparison" icon={<Trash2 className="size-3.5" />} onClick={() => setConfirm(true)} />
      </div>
      {isActive(c.status) && <JobProgress jobId={c.job_id} fallbackLabel="Waiting for pose analysis…" compact />}
      {c.status === "completed" && s && (
        <p className="text-sm leading-relaxed text-muted">
          {s.n_findings} finding{s.n_findings === 1 ? "" : "s"} ·{" "}
          {s.overall_pose_difference_deg !== null ? (
            <>
              <span className="tabular font-medium text-text">{formatDegrees(s.overall_pose_difference_deg, 1)}</span> average difference in arm and leg angles ·{" "}
            </>
          ) : (
            "No reliable pose match · "
          )}
          {formatPercent(s.reliable_fraction)} of frames could be compared
        </p>
      )}
      {(c.status === "failed" || c.status === "interrupted" || c.status === "cancelled") && (
        <p className="text-xs text-bad">
          {c.error ?? `Comparison ${c.status}.`} {c.error_hint && <span className="text-muted">{c.error_hint}</span>}
        </p>
      )}
      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Delete this comparison?"
        description="The comparison result is deleted. Videos and pose analyses are kept."
        confirmLabel="Delete"
        danger
        loading={del.isPending}
        onConfirm={() => del.mutate(c.id, { onSuccess: () => setConfirm(false) })}
      />
    </li>
  );
}

export function ComparisonHistory({ project }: { project: ProjectDetail }) {
  const videos = useMemo(() => new Map(project.videos.map((v) => [v.id, v])), [project.videos]);
  return (
    <Card>
      <ul className="divide-y divide-border">
        {project.comparisons.map((c) => (
          <ComparisonRow key={c.id} c={c} projectId={project.id} videos={videos} />
        ))}
      </ul>
    </Card>
  );
}

export function ComparePanel({
  projectId,
  reference: ref,
  performance: perf,
}: {
  projectId: string;
  reference?: Video;
  performance?: Video;
}) {
  const navigate = useNavigate();
  const create = useCreateComparison(projectId);
  const [thorough, setThorough] = useState(false);
  const [tracker, setTracker] = useState<TrackerId>("sam2");
  const system = useSystemStatus();
  const trackers = trackerOptions(system.data?.backends);
  // Compare only the two clips on screen, even when another take is ready in the library.
  const ready = ref?.status === "ready" && perf?.status === "ready";
  const failed = ref?.status === "failed" || perf?.status === "failed";
  const bothBoxed = !!ref?.dancer_selection?.box && !!perf?.dancer_selection?.box;
  const sam3Ready = trackers[1].available && bothBoxed;
  // Never send a SAM 3 request the form says cannot run (the job would only fall back).
  const chosen: TrackerId = tracker === "sam3" && sam3Ready ? "sam3" : "sam2";

  const canUseStandard = thorough && isApiError(create.error) && create.error.details.fallback_mode === "standard";
  const start = (useStandardFallback = false) => {
    if (!ready) return;
    const useThorough = thorough && !useStandardFallback;
    const sam3 = useThorough && chosen === "sam3";
    create.mutate(
      {
        reference_video_id: ref.id,
        performance_video_id: perf.id,
        analysis: useThorough ? { backend: "mediapipe", mode: "thorough", ...(sam3 ? { tracker: "sam3" as const } : {}) } : {
          backend: "mediapipe", mode: "standard", variant: useStandardFallback ? "full" : undefined,
        },
        options: { mirror: "auto" },
        label: `${perf.label} vs ${ref.label}${useThorough ? (sam3 ? " (thorough · SAM 3)" : " (thorough)") : ""}`,
      },
      { onSuccess: (c) => navigate(`/projects/${projectId}/compare/${c.id}`) },
    );
  };

  const hint = failed
    ? "One video couldn’t be processed. Retry it below or choose a different file."
    : !ref && !perf
    ? "Add two videos of the same routine. Similar camera angles work best."
    : !ref ? "Add the reference video you’re learning from."
    : !perf ? "Add your take to compare it with the reference."
    : !ready ? "Preparing your videos. You can compare them when both are ready."
    : thorough ? "MediaPipe Heavy checks every frame and retries unclear poses. This takes longer."
    : "Match the same section in both videos. Save any edits before comparing.";

  return (
    <div className="mb-4 space-y-3" data-testid="compare-panel">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <p className="min-w-0 flex-[1_1_18rem] text-[15px] leading-snug text-muted" aria-live="polite">{hint}</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:gap-x-5">
          {ready && (
            <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm font-medium" data-testid="thorough-option">
              <input type="checkbox" className="size-4 accent-accent" checked={thorough} onChange={(e) => setThorough(e.target.checked)} />
              Thorough analysis
            </label>
          )}
          <Button variant="primary" disabled={!ready} onClick={() => start()} loading={create.isPending}>
            Analyze & compare
          </Button>
        </div>
      </div>
      {ready && thorough && (
        <fieldset className="grid min-w-0 gap-3 rounded-xl border border-border bg-surface p-4 text-sm text-muted md:grid-cols-2" data-testid="tracker-choice">
          <legend className="px-1 font-medium text-text">Dancer tracker</legend>
          {trackers.map((o) => {
            const needsBox = o.id === "sam3" && o.available && !bothBoxed;
            const disabled = !o.available || needsBox;
            return (
              <div key={o.id} data-testid={`tracker-option-${o.id}`} data-available={o.available ? "true" : "false"}>
                <label className={cn("flex items-start gap-2", disabled ? "cursor-not-allowed" : "cursor-pointer")}>
                  <input
                    type="radio"
                    name="tracker"
                    className="mt-1 shrink-0 accent-accent"
                    value={o.id}
                    checked={chosen === o.id}
                    disabled={disabled}
                    onChange={() => setTracker(o.id)}
                  />
                  <span className="min-w-0">
                    <span className={cn("font-medium", disabled ? "text-muted" : "text-text")}>{o.label}</span>{" "}
                    <span data-testid={`tracker-detail-${o.id}`}>
                      {needsBox ? "Draw the dancer box on both videos to use SAM 3 — it follows the dancer you select." : o.detail}
                    </span>
                  </span>
                </label>
                {/* Outside the label: a disabled radio must not swallow clicks on "What's missing". */}
                {o.reason && (
                  <details className="ml-5 mt-1" data-testid={`tracker-reason-${o.id}`}>
                    <summary className="cursor-pointer text-faint hover:text-muted">What's missing and how to set it up</summary>
                    <p className="mt-1 text-xs text-faint [overflow-wrap:anywhere]">{o.reason.replaceAll("→", " / ")}</p>
                  </details>
                )}
              </div>
            );
          })}
        </fieldset>
      )}
      {ready && create.isError && <ErrorBanner error={create.error} />}
      {ready && canUseStandard && (
        <Button variant="secondary" onClick={() => { setThorough(false); start(true); }} loading={create.isPending}>
          Run Standard Analysis
        </Button>
      )}
    </div>
  );
}
