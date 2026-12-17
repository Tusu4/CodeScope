import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, explainSession, listExplanations } from "../api/client";
import type { ExplanationMode } from "../api/types";

export interface ExplanationEntry {
  text: string;
  mode: ExplanationMode;
  model: string;
  cached: boolean;
}

export interface ExplainFailure {
  status: number;
  message: string;
}

/** "run" is the whole-run explanation (summary or error diagnosis), otherwise one trace step. */
export function explanationKey(stepNumber: number | null): string {
  return stepNumber === null ? "run" : `step:${stepNumber}`;
}

function without<T>(record: Record<string, T>, key: string): Record<string, T> {
  const copy = { ...record };
  delete copy[key];
  return copy;
}

/**
 * AI explanations for one session:
 * preloads everything already cached (GET /explanations) and requests new ones (POST /explain).
 */
export function useExplainer(sessionId: string | null) {
  const [entries, setEntries] = useState<Record<string, ExplanationEntry>>({});
  const [pending, setPending] = useState<Record<string, boolean>>({});
  const [failures, setFailures] = useState<Record<string, ExplainFailure>>({});
  const sessionRef = useRef<string | null>(sessionId);
  const inflight = useRef(new Set<string>());

  useEffect(() => {
    sessionRef.current = sessionId;
    inflight.current.clear();
    setEntries({});
    setPending({});
    setFailures({});
    if (!sessionId) return;

    const controller = new AbortController();
    listExplanations(sessionId, controller.signal)
      .then((items) => {
        const loaded: Record<string, ExplanationEntry> = {};
        for (const item of items) {
          loaded[explanationKey(item.step_number)] = {
            text: item.explanation,
            mode: item.mode,
            model: item.model,
            cached: true,
          };
        }
        setEntries(loaded);
      })
      .catch(() => undefined); // offline or unknown session: the panel simply starts empty
    return () => controller.abort();
  }, [sessionId]);

  const request = useCallback(async (stepNumber: number | null, forceRefresh = false) => {
    const id = sessionRef.current;
    if (!id) return;
    const key = explanationKey(stepNumber);
    if (inflight.current.has(key)) return;
    inflight.current.add(key);
    setPending((current) => ({ ...current, [key]: true }));
    setFailures((current) => without(current, key));

    try {
      const response = await explainSession(id, {
        step_number: stepNumber,
        force_refresh: forceRefresh,
      });
      if (sessionRef.current !== id) return;
      setEntries((current) => ({
        ...current,
        [key]: {
          text: response.explanation,
          mode: response.mode,
          model: response.model,
          cached: response.cached,
        },
      }));
    } catch (error) {
      if (sessionRef.current !== id) return;
      const apiError = error instanceof ApiError ? error : new ApiError(0, "Something unexpected went wrong.");
      setFailures((current) => ({
        ...current,
        [key]: { status: apiError.status, message: apiError.message },
      }));
    } finally {
      inflight.current.delete(key);
      if (sessionRef.current === id) setPending((current) => without(current, key));
    }
  }, []);

  return { entries, pending, failures, request };
}

export type ExplainerState = ReturnType<typeof useExplainer>;
