/**
 * One side of the Project Workspace practice pair: the player (whole frame, aspect preserved, stage
 * height from the surrounding VideoPair), pose overlay, dancer selection and trim editor.
 *
 * Dancer selection is a two-step draft: drag a box (kept in working-video pixels together with the
 * frame time it was drawn on), then Save. Expanding/collapsing the column only changes CSS, so the
 * playhead, the saved selection and the draft box all survive it.
 */
import { Maximize, Minimize, Save, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Badge, Button, Callout, IconButton, Select, cn } from "@/components/ui";
import { BoxDrawLayer, VideoBoxOverlay, type VideoBox } from "@/components/video/BoxDrawLayer";
import { PoseOverlay } from "@/components/video/PoseOverlay";
import { PAIR_STAGE_CLASS } from "@/components/video/VideoPair";
import { VideoPlayer, usePlayerShortcuts, type VideoPlayerHandle } from "@/components/video/VideoPlayer";
import { usePoseData, useUpdateVideo } from "@/hooks/queries";
import { formatTime } from "@/lib/format";
import { effectiveRange, type TimeRangeS } from "@/lib/trim";
import { api } from "@/services/api";
import { errorMessage } from "@/services/http";
import type { PoseAnalysis, Video } from "@/types/api";
import { TrimEditor, usePlayerTime } from "./TrimEditor";

/** Show the saved selection box only around the frame it was drawn on (the dancer moves). */
function SelectionBox({ video, player }: { video: Video; player: React.RefObject<VideoPlayerHandle | null> }) {
  const t = usePlayerTime(player);
  const sel = video.dancer_selection;
  if (!sel?.box) return null;
  const frame = 1 / (video.fps || 30);
  if (Math.abs(t - sel.time_s) > 1.5 * frame) return null;
  return <VideoBoxOverlay box={sel.box} label="Selected dancer" tone={video.role === "reference" ? "ref" : "perf"} />;
}

export interface BoxDraft {
  box: VideoBox;
  /** Frame time the box was drawn on (seconds, working video). */
  time_s: number;
}

export function PairColumn({
  video,
  alternatives,
  onChoose,
  analysis,
  expanded,
  onToggleExpand,
  active,
  onActivate,
}: {
  video: Video;
  alternatives: Video[];
  onChoose: (id: string) => void;
  /** Latest completed pose analysis for this video (draws its skeleton on the player). */
  analysis?: PoseAnalysis | null;
  expanded: boolean;
  onToggleExpand: () => void;
  /** Keyboard shortcuts drive the active side only. */
  active: boolean;
  onActivate: () => void;
}) {
  const role = video.role === "reference" ? "reference" : "performance";
  const player = useRef<VideoPlayerHandle>(null);
  const root = useRef<HTMLDivElement>(null);
  const [rate, setRate] = useState(1);
  const [mirrored, setMirrored] = useState(false);
  const [loopOn, setLoopOn] = useState(false);
  const [range, setRange] = useState<TimeRangeS>(() => effectiveRange(video));
  const [selecting, setSelecting] = useState(false);
  const [draft, setDraft] = useState<BoxDraft | null>(null);
  const [showPose, setShowPose] = useState(true);
  const update = useUpdateVideo(video.id);
  const poses = usePoseData(analysis?.id, { include_3d: false }, !!analysis && showPose);
  const time = usePlayerTime(player);
  usePlayerShortcuts(player, active);
  const onRange = useCallback((r: TimeRangeS) => setRange(r), []);
  const sel = video.dancer_selection;
  const frame = 1 / (video.fps || 30);
  const selOutsideTrim = useMemo(() => {
    if (!sel) return false;
    const r = effectiveRange(video);
    return sel.time_s < r.start - 1e-3 || sel.time_s > r.end + 1e-3;
  }, [sel, video]);

  useEffect(() => {
    if (expanded) root.current?.scrollIntoView({ block: "nearest" });
  }, [expanded]);

  const startSelecting = () => {
    player.current?.pause();
    setDraft(null);
    setSelecting(true);
    // The button sits below the video: bring the frame to draw on into view.
    root.current?.querySelector('[data-testid="video-stage"]')?.scrollIntoView({ block: "nearest" });
  };
  const cancelSelecting = () => {
    setSelecting(false);
    setDraft(null);
  };
  const saveDraft = () => {
    if (!draft) return;
    update.mutate(
      { dancer_selection: { method: "box", box: draft.box, time_s: draft.time_s }, clear_dancer_selection: false, clear_trim: false },
      { onSuccess: cancelSelecting },
    );
  };
  const draftOffFrame = draft !== null && Math.abs(time - draft.time_s) > frame / 2;

  return (
    <div
      ref={root}
      className="space-y-2"
      data-testid={`pair-column-${role}`}
      data-active={active ? "true" : "false"}
      onPointerDownCapture={onActivate}
      onFocusCapture={onActivate}
    >
      <div className="flex h-10 items-center gap-3">
        <h2 className={cn("shrink-0 text-base font-semibold tracking-tight", role === "reference" ? "text-ref" : "text-perf")}>
          {role === "reference" ? "Reference" : "Your take"}
        </h2>
        <div className="min-w-0 flex-1">
          {alternatives.length > 1 ? (
            <Select
              className="block h-8 truncate text-sm font-medium"
              value={video.id}
              onChange={(e) => onChoose(e.target.value)}
              aria-label={role === "reference" ? "Reference shown in the pair" : "Take shown in the pair"}
              data-testid={role === "reference" ? "pair-reference-select" : "pair-take-select"}
            >
              {alternatives.map((v) => {
                const { start, end } = effectiveRange(v);
                return (
                  <option key={v.id} value={v.id}>
                    {v.label} · {formatTime(start, false)}–{formatTime(end, false)}
                  </option>
                );
              })}
            </Select>
          ) : (
            <p className="truncate text-sm text-muted" title={video.original_filename}>
              {video.label}
            </p>
          )}
        </div>
        <IconButton
          label={expanded ? "Collapse video" : "Expand video"}
          data-testid={`expand-${role}`}
          aria-pressed={expanded}
          icon={expanded ? <Minimize className="size-4" /> : <Maximize className="size-4" />}
          onClick={onToggleExpand}
        />
      </div>

      <VideoPlayer
        ref={player}
        testId={`player-${role}`}
        src={api.mediaUrl(video.id)}
        fps={video.fps}
        rate={rate}
        onRateChange={setRate}
        mirrored={mirrored}
        onMirroredChange={setMirrored}
        loop={range}
        loopEnabled={loopOn}
        onLoopEnabledChange={setLoopOn}
        stageClassName={cn(PAIR_STAGE_CLASS, !expanded && "max-h-[55svh] md:max-h-[clamp(260px,calc(100svh-23rem),58svh)]")}
        hud={
          selecting ? (
            <div className="absolute top-2 left-1/2 -translate-x-1/2 rounded-full bg-black/70 px-3 py-1 text-xs whitespace-nowrap text-white">
              {draft ? "Adjust by drawing again, then Save" : "Drag a box around the dancer"}
            </div>
          ) : undefined
        }
      >
        {showPose && poses.data && <PoseOverlay data={poses.data} color={role === "reference" ? "--dv-ref" : "--dv-perf"} />}
        {!selecting && <SelectionBox video={video} player={player} />}
        {selecting && <BoxDrawLayer draft={draft?.box ?? null} onDraft={(box) => setDraft({ box, time_s: Math.round((player.current?.getTime() ?? 0) * 1000) / 1000 })} />}
      </VideoPlayer>

      <TrimEditor video={video} player={player} onRangeChange={onRange} />

      <div className="space-y-2 border-t border-border pt-3" data-testid="dancer-selection">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
          <p className="text-sm text-muted">
            {selecting ? (
              draft ? <>Box drawn at {formatTime(draft.time_s)} <Badge tone="warn">unsaved</Badge></> : "Draw a box around one dancer."
            ) : sel ? (
              <>Dancer <span className="font-medium text-ok">selected</span> at {formatTime(sel.time_s)}</>
            ) : "More than one dancer?"}
          </p>
          {!selecting && (
            <button type="button" className="min-h-8 text-sm font-medium text-accent hover:underline" onClick={startSelecting} data-testid="select-dancer">
              {sel ? "Redraw dancer box" : "Select dancer"}
            </button>
          )}
        </div>
        {selOutsideTrim && !selecting && (
          <Callout tone="warn" title="Selection is outside the trimmed range">
            Draw the box again on a frame inside the trim so the analysis can start from it.
          </Callout>
        )}
        <div className="flex flex-wrap gap-2">
          {selecting && (
            <>
              <Button size="sm" variant="primary" icon={<Save className="size-3.5" />} disabled={!draft} loading={update.isPending} onClick={saveDraft} data-testid="save-selection">
                Save selection
              </Button>
              {draftOffFrame && draft && (
                <Button size="sm" variant="ghost" onClick={() => player.current?.seek(draft.time_s)}>
                  Return to {formatTime(draft.time_s)}
                </Button>
              )}
              <Button size="sm" variant="ghost" icon={<X className="size-3.5" />} onClick={cancelSelecting} data-testid="cancel-selection">
                Cancel
              </Button>
            </>
          )}
          {sel && !selecting && (
            <>
              <Button size="sm" variant="ghost" onClick={() => player.current?.seek(sel.time_s)}>
                Show selection
              </Button>
              <Button size="sm" variant="ghost" onClick={() => update.mutate({ clear_dancer_selection: true, clear_trim: false })}>
                Clear selection
              </Button>
            </>
          )}
        </div>
        {update.isError && <p role="alert" className="text-xs text-bad">{errorMessage(update.error)}</p>}
      </div>

      {analysis && (
        <label className="flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" className="accent-accent" checked={showPose} onChange={(e) => setShowPose(e.target.checked)} />
          Show pose from last analysis ({analysis.model_name || analysis.backend})
        </label>
      )}
      {poses.isError && showPose && <p role="alert" className="text-sm text-bad">{errorMessage(poses.error)}</p>}
    </div>
  );
}
