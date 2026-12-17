import { useCallback, useEffect, useState } from "react";

export type PlaybackSpeed = 0.5 | 1 | 2;

const BASE_INTERVAL_MS = 750;

/**
 * Step cursor with auto-play.
 * `resetKey` changes whenever a new trace is loaded, which rewinds to `startIndex`.
 */
export function usePlayback(total: number, startIndex: number, resetKey: unknown) {
  const [index, setIndex] = useState(startIndex);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);

  useEffect(() => {
    setIndex(startIndex);
    setPlaying(false);
  }, [resetKey, startIndex]);

  useEffect(() => {
    if (!playing) return;
    if (index >= total - 1) {
      setPlaying(false);
      return;
    }
    const id = window.setTimeout(
      () => setIndex((current) => Math.min(current + 1, total - 1)),
      BASE_INTERVAL_MS / speed,
    );
    return () => window.clearTimeout(id);
  }, [playing, index, speed, total]);

  const first = useCallback(() => {
    setPlaying(false);
    setIndex(startIndex);
  }, [startIndex]);

  const last = useCallback(() => {
    setPlaying(false);
    setIndex(Math.max(total - 1, 0));
  }, [total]);

  const prev = useCallback(() => {
    setPlaying(false);
    setIndex((current) => Math.max(current - 1, 0));
  }, []);

  const next = useCallback(() => {
    setPlaying(false);
    setIndex((current) => Math.min(current + 1, Math.max(total - 1, 0)));
  }, [total]);

  const seek = useCallback(
    (target: number) => {
      setPlaying(false);
      setIndex(Math.min(Math.max(target, 0), Math.max(total - 1, 0)));
    },
    [total],
  );

  const toggle = useCallback(() => {
    if (total === 0) return;
    if (!playing && index >= total - 1) setIndex(startIndex); // replay from the beginning
    setPlaying((current) => !current);
  }, [playing, index, total, startIndex]);

  return {
    index: Math.min(index, Math.max(total - 1, 0)),
    playing,
    speed,
    setSpeed,
    first,
    last,
    prev,
    next,
    seek,
    toggle,
  };
}
