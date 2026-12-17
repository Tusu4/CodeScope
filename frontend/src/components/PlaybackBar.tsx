import type { CSSProperties } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, SkipBack, SkipForward } from "lucide-react";
import type { TraceEvent, TraceStep } from "../api/types";
import type { PlaybackSpeed } from "../hooks/usePlayback";
import { cn } from "../lib/cn";
import { Badge, IconButton, Panel, type BadgeTone } from "./ui";

const EVENT_TONE: Record<TraceEvent, BadgeTone> = {
  call: "brand",
  line: "neutral",
  return: "success",
  exception: "danger",
};

export function EventBadge({ event }: { event: TraceEvent }) {
  return <Badge tone={EVENT_TONE[event]}>{event}</Badge>;
}

const SPEEDS: PlaybackSpeed[] = [0.5, 1, 2];

interface PlaybackBarProps {
  index: number;
  total: number;
  step: TraceStep | null;
  playing: boolean;
  speed: PlaybackSpeed;
  onSpeed: (speed: PlaybackSpeed) => void;
  onFirst: () => void;
  onPrev: () => void;
  onToggle: () => void;
  onNext: () => void;
  onLast: () => void;
  onSeek: (index: number) => void;
}

export function PlaybackBar({
  index,
  total,
  step,
  playing,
  speed,
  onSpeed,
  onFirst,
  onPrev,
  onToggle,
  onNext,
  onLast,
  onSeek,
}: PlaybackBarProps) {
  const disabled = total === 0;
  const fill = total > 1 ? (index / (total - 1)) * 100 : 0;

  return (
    <Panel className="shrink-0 overflow-visible p-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-1.5">
          <IconButton label="First step" onClick={onFirst} disabled={disabled}>
            <SkipBack className="h-4 w-4" />
          </IconButton>
          <IconButton label="Step back (Left arrow)" onClick={onPrev} disabled={disabled || index <= 0}>
            <ChevronLeft className="h-4 w-4" />
          </IconButton>
          <IconButton
            label={playing ? "Pause" : "Play"}
            onClick={onToggle}
            disabled={disabled}
            active
            className="w-11"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </IconButton>
          <IconButton
            label="Step forward (Right arrow)"
            onClick={onNext}
            disabled={disabled || index >= total - 1}
          >
            <ChevronRight className="h-4 w-4" />
          </IconButton>
          <IconButton label="Last step" onClick={onLast} disabled={disabled}>
            <SkipForward className="h-4 w-4" />
          </IconButton>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-edge bg-canvas p-1" role="group" aria-label="Playback speed">
          {SPEEDS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => onSpeed(option)}
              aria-pressed={speed === option}
              className={cn(
                "h-7 min-w-[44px] rounded-md px-2 text-[13px] font-semibold transition-colors duration-150",
                speed === option ? "bg-brand-500 text-white" : "text-muted hover:bg-brand-100 hover:text-brand-700",
              )}
            >
              {option}x
            </button>
          ))}
        </div>

        <div className="ml-auto flex min-w-0 items-center gap-2 text-sm">
          <span className="font-semibold text-ink">
            Step {total === 0 ? 0 : index + 1} <span className="font-normal text-muted">of {total}</span>
          </span>
          {step ? <EventBadge event={step.event} /> : null}
          {step ? (
            <span className="hidden truncate text-[13px] text-muted md:inline">
              {step.line >= 1 ? `line ${step.line} \u00b7 ` : ""}
              {step.function_name === "<module>" ? "main program" : `${step.function_name}()`}
            </span>
          ) : null}
        </div>
      </div>

      <input
        type="range"
        className="mt-2"
        aria-label="Step scrubber"
        min={0}
        max={Math.max(total - 1, 0)}
        value={Math.min(index, Math.max(total - 1, 0))}
        disabled={disabled}
        onChange={(event) => onSeek(Number(event.target.value))}
        style={{ "--fill": `${fill}%` } as CSSProperties}
      />
    </Panel>
  );
}
