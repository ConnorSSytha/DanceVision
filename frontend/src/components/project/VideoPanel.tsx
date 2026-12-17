/**
 * Compact row for one video in the Project Workspace lists (references and takes): thumbnail,
 * label, status, processing progress / actionable failure, "Show in pair" and delete. Playback,
 * trimming and dancer selection happen in the practice pair above (PairColumn).
 */
import { Columns2, Film, Trash2 } from "lucide-react";
import { useState } from "react";
import { Badge, Button, Card, ConfirmDialog, ErrorBanner, IconButton, StatusPill } from "@/components/ui";
import { useDeleteVideo, useReprocessVideo } from "@/hooks/queries";
import { useJob } from "@/hooks/useJobs";
import { formatBytes, formatDuration, formatTime } from "@/lib/format";
import { effectiveRange } from "@/lib/trim";
import { errorMessage } from "@/services/http";
import type { Video } from "@/types/api";
import { JobProgress } from "./JobProgress";

function videoMeta(v: Video): string {
  const parts = [formatDuration(v.duration_s)];
  if (v.fps) parts.push(`${v.fps % 1 === 0 ? v.fps : v.fps.toFixed(2)} fps`);
  if (v.width && v.height) parts.push(`${v.width}×${v.height}`);
  parts.push(v.has_audio ? "audio" : "no audio");
  if (v.size_bytes) parts.push(formatBytes(v.size_bytes));
  return parts.join(" · ");
}

/** The video row may lag the job store by a moment; trust a live running job. */
export function useIsProcessing(video: Video): boolean {
  const ingestJob = useJob(video.ingest_job_id);
  return video.status === "processing" || !!(ingestJob && (ingestJob.status === "queued" || ingestJob.status === "running"));
}

export function VideoPanel({
  video,
  projectId,
  inPair = false,
  onShowInPair,
}: {
  video: Video;
  projectId: string;
  /** This video is the one shown in the practice pair. */
  inPair?: boolean;
  onShowInPair?: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const del = useDeleteVideo(projectId);
  const reprocess = useReprocessVideo();
  const tone = video.role === "reference" ? "ref" : "perf";
  const processing = useIsProcessing(video);

  return (
    <Card className="overflow-hidden" data-testid={`video-panel-${video.role}`} data-video-id={video.id} data-in-pair={inPair ? "true" : "false"}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-3">
        <div className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-surface-3 sm:w-20">
          {video.thumbnail_url ? (
            <img src={video.thumbnail_url} alt="" className="h-full w-full object-contain" />
          ) : (
            <Film className="absolute inset-0 m-auto size-5 text-faint" />
          )}
        </div>
        <div className="min-w-0 flex-[1_1_10rem]">
          <div className="mb-1 flex flex-wrap items-center gap-1.5">
            <Badge tone={tone}>{video.role === "reference" ? "Reference" : "Your take"}</Badge>
            {(processing || video.status !== "ready") && <StatusPill status={processing ? "processing" : video.status} />}
            {inPair && <Badge tone="accent">In use</Badge>}
          </div>
          <p className="text-base font-medium break-words" title={video.original_filename}>
            {video.label}
          </p>
          {video.status === "ready" ? (
            <>
              <p className="mt-0.5 text-sm text-muted">
                {video.trim_start_s === null ? formatDuration(video.duration_s) :
                  `Trimmed to ${formatTime(effectiveRange(video).start)}–${formatTime(effectiveRange(video).end)}`}
                {video.dancer_selection && " · Dancer selected"}
              </p>
              <details className="mt-2 text-sm text-muted">
                <summary className="text-accent">File details</summary>
                <p className="mt-1 break-all">{video.original_filename}</p>
                <p>{videoMeta(video)}</p>
              </details>
            </>
          ) : <p className="mt-1 text-sm break-all text-muted">{video.original_filename}</p>}
        </div>
        <div className="ml-auto flex items-center gap-1">
          {video.status === "ready" && !processing && !inPair && onShowInPair && (
            <Button size="xs" variant="secondary" icon={<Columns2 className="size-3.5" />} onClick={onShowInPair} data-testid="show-in-pair">
              Use this video
            </Button>
          )}
          {(processing || video.status !== "failed") && (
            <IconButton label="Delete video" icon={<Trash2 className="size-4" />} onClick={() => setConfirmDelete(true)} />
          )}
        </div>
      </div>

      {processing && (
        <div className="border-t border-border px-4 py-3">
          <JobProgress jobId={video.ingest_job_id} fallbackLabel="Waiting to process video" />
        </div>
      )}

      {!processing && video.status === "failed" && (
        <div className="space-y-3 border-t border-border px-4 py-3">
          <ErrorBanner error={new Error(`${video.error ?? "Processing failed."}${video.error_hint ? ` — ${video.error_hint}` : ""}`)} title="This video could not be processed" />
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              loading={reprocess.isPending}
              onClick={() => reprocess.mutate(video.id)}
            >
              Retry processing
            </Button>
            <Button size="sm" variant="ghost" icon={<Trash2 className="size-3.5" />} onClick={() => setConfirmDelete(true)}>
              Delete
            </Button>
          </div>
          {reprocess.isError && <p className="text-xs text-bad">{errorMessage(reprocess.error)}</p>}
        </div>
      )}

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`Delete "${video.label}"?`}
        description="The video file, its analyses and any comparisons that use it are permanently deleted from this computer."
        confirmLabel="Delete video"
        danger
        loading={del.isPending}
        onConfirm={() => del.mutate(video.id, { onSuccess: () => setConfirmDelete(false) })}
      />
    </Card>
  );
}
