/**
 * One full-width playback bar for both clips of the Comparison Studio.
 *
 * It drives the reference (master) player; the performance follows through the active
 * reference -> performance mapping (useSyncedFollower), so play/pause, seek, frame steps, loop and
 * speed apply to both clips. Neither player shows its own controls, so both images get the same
 * stage height.
 */
import { useEffect, useState, type ReactNode } from "react";
import { Button, Select, SegmentedControl, cn } from "@/components/ui";
import { usePlayerTime } from "@/components/project/TrimEditor";
import { PLAYBACK_RATES, type VideoPlayerHandle } from "@/components/video/VideoPlayer";
import type { SyncMode, TimeMapping } from "@/lib/alignment";
import { formatTime } from "@/lib/format";
import { displayedFrame } from "@/lib/pose";

/** Whether a player's video is playing (follows play/pause/ended events). */
export function usePlaying(player: React.RefObject<VideoPlayerHandle | null>): boolean {
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    let detach: (() => void) | undefined;
    let timer = 0;
    const attach = () => {
      const v = player.current?.video;
      if (!v) {
        timer = window.setTimeout(attach, 100);
        return;
      }
      const update = () => setPlaying(!v.paused && !v.ended);
      const events = ["play", "playing", "pause", "ended"] as const;
      for (const e of events) v.addEventListener(e, update);
      update();
      detach = () => {
        for (const e of events) v.removeEventListener(e, update);
      };
    };
    attach();
    return () => {
      window.clearTimeout(timer);
      detach?.();
    };
  }, [player]);
  return playing;
}

export interface LoopRange {
  start: number;
  end: number;
}

export function SharedTransport({
  master,
  follower,
  unlinked,
  refFps,
  perfFps,
  mapping,
  range,
  rate,
  onRateChange,
  loop,
  loopOn,
  onLoopOnChange,
  perfMirrored,
  onPerfMirroredChange,
  syncMode,
  onSyncModeChange,
  realtimeAvailable,
  extra,
}: {
  master: React.RefObject<VideoPlayerHandle | null>;
  follower: React.RefObject<VideoPlayerHandle | null>;
  unlinked: boolean;
  refFps: number;
  perfFps: number;
  /** Active reference -> performance mapping (null: the performance shows the same time). */
  mapping: TimeMapping | null;
  /** Reference-time range of the seek bar (the compared stretch). */
  range: [number, number];
  rate: number;
  onRateChange: (r: number) => void;
  /** Loop range in reference time (the selected moment, else the compared stretch). */
  loop: LoopRange;
  loopOn: boolean;
  onLoopOnChange: (on: boolean) => void;
  perfMirrored: boolean;
  onPerfMirroredChange: (m: boolean) => void;
  syncMode: SyncMode;
  onSyncModeChange: (m: SyncMode) => void;
  /** Whether a music-clock (expected timing) mapping exists. */
  realtimeAvailable: boolean;
  extra?: ReactNode;
}) {
  const t = usePlayerTime(master);
  const takeTime = usePlayerTime(follower);
  const playing = usePlaying(master);
  const frame = 1 / (refFps > 0 ? refFps : 30);
  // While scrubbing, the bar shows the requested time until the player has reached it; otherwise
  // a re-render with the (throttled) old time would reset the input and its trailing change event
  // would seek back.
  const [scrub, setScrub] = useState<number | null>(null);
  useEffect(() => {
    if (scrub === null) return;
    if (Math.abs(t - scrub) < frame) {
      setScrub(null);
      return;
    }
    const id = window.setTimeout(() => setScrub(null), 2000);
    return () => window.clearTimeout(id);
  }, [t, scrub, frame]);
  const perfT = unlinked ? takeTime : mapping ? mapping.map(t) : t;
  const inside = unlinked || !mapping || mapping.contains(t, frame);
  const target = unlinked ? "reference" : "both";
  const [a, b] = range;

  const togglePlay = () => {
    const p = master.current;
    const v = p?.video;
    if (!p || !v) return;
    if (!v.paused && !v.ended) {
      p.pause();
      return;
    }
    const now = v.currentTime;
    if (loopOn && (now < loop.start - frame || now > loop.end - frame / 2)) p.seek(loop.start);
    else if (!loopOn && now >= b - frame) p.seek(a); // replay the compared stretch from its start
    void p.play().catch(() => undefined);
  };

  return (
    <div
      className="flex flex-wrap items-center gap-x-1.5 gap-y-2 rounded-[var(--radius-card)] border border-border bg-surface px-2 py-2 sm:gap-x-3 sm:px-3"
      data-testid="shared-transport"
      data-playing={playing ? "true" : "false"}
    >
      <div className="flex items-center gap-1">
        <Button size="xs" title="Previous frame (,)" aria-label="Previous frame (,)" data-testid="transport-prev" onClick={() => master.current?.stepFrame(-1)}>−1</Button>
        <Button size="sm" className="min-w-16"
          aria-label={`${playing ? "Pause" : "Play"} ${target} (space)`}
          data-testid="transport-play"
          variant="primary"
          onClick={togglePlay}>{playing ? "Pause" : "Play"}</Button>
        <Button size="xs" title="Next frame (.)" aria-label="Next frame (.)" data-testid="transport-next" onClick={() => master.current?.stepFrame(1)}>+1</Button>
      </div>
      <div className="tabular flex shrink-0 flex-col text-[13px] leading-snug" data-testid="transport-time">
        <span>
          <span className="mr-1 inline-block size-1.5 rounded-full bg-ref align-middle" />
          <span className="sr-only xl:not-sr-only">Reference </span>{formatTime(t)} <span className="text-faint">frame {displayedFrame(t, refFps)}</span>
        </span>
        <span className={cn(!inside && "text-faint")} title={inside ? undefined : "Outside the compared stretch"}>
          <span className="mr-1 inline-block size-1.5 rounded-full bg-perf align-middle" />
          <span className="sr-only xl:not-sr-only">Your take </span>{formatTime(perfT)} <span className="text-faint">frame {displayedFrame(perfT, perfFps)}</span>
        </span>
      </div>
      <input
        type="range"
        className="dv-range -order-1 min-w-24 basis-full"
        data-testid="transport-seek"
        aria-label={unlinked ? "Seek reference video" : "Seek both videos (reference time)"}
        min={a}
        max={b}
        step={frame}
        value={Math.min(b, Math.max(a, scrub ?? t))}
        onChange={(e) => {
          const v = Number(e.target.value);
          setScrub(v);
          master.current?.seek(v);
        }}
      />
      <div className="ml-auto w-[4.5rem] shrink-0 sm:w-20 lg:ml-0">
        <Select className="h-8 text-sm" data-testid="transport-rate" value={rate} onChange={(e) => onRateChange(Number(e.target.value))} aria-label={unlinked ? "Reference playback speed" : "Playback speed (both videos)"}>
          {PLAYBACK_RATES.map((r) => (
            <option key={r} value={r}>
              {r}×
            </option>
          ))}
        </Select>
      </div>
      <div className="ml-auto flex min-w-0 flex-wrap items-center justify-between gap-1 max-lg:basis-full lg:justify-end lg:gap-2">
        {extra}
        {realtimeAvailable && !unlinked && (
          <SegmentedControl
            size="sm"
            value={syncMode}
            onChange={onSyncModeChange}
            options={[
              { value: "matched", label: "Movement", title: "Your video follows the reference by matched movement" },
              { value: "realtime", label: "Music", title: "Your video follows the music clock (where you should be on tempo)" },
            ]}
          />
        )}
        <Button size="xs"
          aria-label={loopOn ? `Loop on (${formatTime(loop.start)}–${formatTime(loop.end)})` : "Loop off"}
          data-testid="transport-loop"
          aria-pressed={loopOn}
          variant={loopOn ? "subtle" : "ghost"}
          onClick={() => onLoopOnChange(!loopOn)}>Loop</Button>
        <Button size="xs"
          aria-label={perfMirrored ? "Your video is mirrored" : "Mirror your video"}
          data-testid="transport-mirror"
          aria-pressed={perfMirrored}
          variant={perfMirrored ? "subtle" : "ghost"}
          onClick={() => onPerfMirroredChange(!perfMirrored)}>Mirror</Button>
      </div>
    </div>
  );
}
