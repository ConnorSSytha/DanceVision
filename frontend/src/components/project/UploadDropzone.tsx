import { Clapperboard, FileVideo, X } from "lucide-react";
import { useId, useRef, useState, type RefObject } from "react";
import { Button, ErrorBanner, ProgressBar, cn } from "@/components/ui";
import { useUploadVideo } from "@/hooks/queries";
import { formatBytes } from "@/lib/format";
import { ApiError } from "@/services/http";
import type { Video, VideoRole } from "@/types/api";

export const ACCEPTED_EXTENSIONS = [".mp4", ".mov", ".m4v", ".webm", ".mkv", ".avi"];
const ACCEPT_ATTR = [...ACCEPTED_EXTENSIONS, "video/*"].join(",");

/** Client-side pre-check mirroring the backend's accepted extensions (the backend re-validates). */
export function checkVideoFile(file: File): string | null {
  const dot = file.name.lastIndexOf(".");
  const ext = dot >= 0 ? file.name.slice(dot).toLowerCase() : "";
  if (!ACCEPTED_EXTENSIONS.includes(ext)) {
    return `"${file.name}" is not a supported video. Upload ${ACCEPTED_EXTENSIONS.join(", ")} — convert other formats to MP4 (H.264).`;
  }
  if (file.size === 0) return `"${file.name}" is empty.`;
  return null;
}

export function UploadDropzone({
  projectId,
  role,
  title,
  description,
  onUploaded,
  compact = false,
  inputRef,
}: {
  projectId: string;
  role: VideoRole;
  title: string;
  description?: string;
  onUploaded?: (video: Video) => void;
  compact?: boolean;
  inputRef?: RefObject<HTMLInputElement | null>;
}) {
  const localInput = useRef<HTMLInputElement>(null);
  const formatsId = useId();
  const input = inputRef ?? localInput;
  const abort = useRef<AbortController | null>(null);
  const upload = useUploadVideo(projectId);
  const [over, setOver] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [current, setCurrent] = useState<File | null>(null);
  const [error, setError] = useState<unknown>(null);

  const start = (file: File) => {
    const problem = checkVideoFile(file);
    if (problem) {
      setError(new ApiError(415, "unsupported_media_type", problem));
      return;
    }
    setError(null);
    setCurrent(file);
    setProgress(0);
    abort.current = new AbortController();
    upload.mutate(
      { file, fields: { role, source: "upload" }, onProgress: setProgress, signal: abort.current.signal },
      {
        onSuccess: (video) => onUploaded?.(video),
        onError: (e) => {
          if (e instanceof ApiError && e.code === "aborted") return;
          if (e instanceof ApiError && e.status === 413 && !e.hint) {
            setError(new ApiError(413, "too_large", "The file is larger than the upload limit.", "Trim or compress the video and try again."));
          } else setError(e);
        },
        onSettled: () => {
          setProgress(null);
          setCurrent(null);
        },
      },
    );
  };

  const uploading = progress !== null;
  const reference = role === "reference";
  const RoleIcon = reference ? Clapperboard : FileVideo;
  return (
    <div className="space-y-3">
      <button
        type="button"
        disabled={uploading}
        aria-label={compact ? title : `Upload ${title.toLowerCase()}`}
        aria-describedby={formatsId}
        data-testid={`dropzone-${role}`}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          const f = e.dataTransfer.files?.[0];
          if (f && !uploading) start(f);
        }}
        className={cn(
          "group flex w-full cursor-pointer items-center justify-center gap-2 rounded-[var(--radius-card)] border border-dashed text-center transition-colors disabled:cursor-default",
          compact ? "flex-wrap px-4 py-4" : "min-h-60 flex-col px-5 py-8 md:min-h-80",
          over ? "border-accent bg-accent-soft" : "border-border-strong bg-surface/55 hover:border-accent hover:bg-accent-soft",
        )}
      >
        {compact ? (
          <>
            <span className="text-sm font-medium">{title}</span>
          </>
        ) : (
          <>
            <span className={cn("mb-1 grid size-12 place-items-center rounded-xl", reference ? "bg-ref-soft text-ref" : "bg-perf-soft text-perf")}>
              <RoleIcon className="size-6" strokeWidth={1.7} />
            </span>
            <span className="text-xl font-medium tracking-tight">{title}</span>
            {description && <span className="text-sm text-muted">{description}</span>}
            <span className="mt-3 flex flex-wrap items-center justify-center gap-2 text-sm text-muted">
              <span className="inline-flex items-center gap-1.5 font-medium text-accent group-hover:underline">
                Choose video
              </span>
              or drop it here
            </span>
          </>
        )}
        <span id={formatsId} className={compact ? "sr-only" : "text-sm text-muted"}>MP4, MOV, M4V, WebM, MKV or AVI</span>
      </button>
      <input
        ref={input}
        type="file"
        disabled={uploading}
        accept={ACCEPT_ATTR}
        className="hidden"
        data-testid={`file-input-${role}`}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) start(f);
        }}
      />
      {uploading && current && (
        <div className="rounded-xl border border-border bg-surface-2 px-4 py-3" data-testid="upload-progress">
          <div className="mb-2 flex items-center justify-between gap-3 text-xs">
            <span className="truncate text-muted">
              Uploading {current.name} · {formatBytes(current.size)}
            </span>
            <span className="tabular text-faint">{Math.round((progress ?? 0) * 100)}%</span>
          </div>
          <ProgressBar value={progress} />
          <div className="mt-2 flex justify-end">
            <Button size="xs" variant="ghost" icon={<X className="size-3" />} onClick={() => abort.current?.abort()}>
              Cancel upload
            </Button>
          </div>
        </div>
      )}
      {error !== null && <ErrorBanner error={error} title="Upload failed" />}
    </div>
  );
}
