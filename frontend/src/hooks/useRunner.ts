import { useCallback, useRef, useState } from "react";
import { ApiError, executeCode, getSession, isAbortError } from "../api/client";
import type { ExecutionResponse, SessionDetail, TraceResult } from "../api/types";

export type RunnerPhase = "idle" | "running" | "loading-session";

function fromExecution(
  code: string,
  stdinInputs: string[],
  response: ExecutionResponse,
): TraceResult {
  return {
    sessionId: response.session_id,
    code,
    stdinInputs,
    success: response.success,
    steps: response.steps,
    finalOutput: response.final_output,
    error: response.error,
    source: "run",
    createdAt: null,
  };
}

function fromSession(detail: SessionDetail): TraceResult {
  return {
    sessionId: detail.id,
    code: detail.code,
    stdinInputs: detail.stdin_inputs,
    success: detail.success,
    steps: detail.steps,
    finalOutput: detail.final_output,
    error: detail.error,
    source: "history",
    createdAt: detail.created_at,
  };
}

function toApiError(error: unknown): ApiError {
  return error instanceof ApiError ? error : new ApiError(0, "Something unexpected went wrong.");
}

/** Runs code (POST /execute) or replays a saved session (GET /sessions/{id}). */
export function useRunner() {
  const [result, setResult] = useState<TraceResult | null>(null);
  const [phase, setPhase] = useState<RunnerPhase>("idle");
  const [failure, setFailure] = useState<ApiError | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const begin = useCallback((next: RunnerPhase): AbortController => {
    controllerRef.current?.abort(); // a newer action always wins
    const controller = new AbortController();
    controllerRef.current = controller;
    setPhase(next);
    setFailure(null);
    return controller;
  }, []);

  const run = useCallback(
    async (code: string, stdinInputs: string[]): Promise<TraceResult | null> => {
      const controller = begin("running");
      try {
        const response = await executeCode(
          { code, stdin_inputs: stdinInputs },
          controller.signal,
        );
        const next = fromExecution(code, stdinInputs, response);
        setResult(next);
        setPhase("idle");
        return next;
      } catch (error) {
        if (isAbortError(error)) return null;
        setFailure(toApiError(error));
        setPhase("idle");
        return null;
      }
    },
    [begin],
  );

  const replay = useCallback(
    async (sessionId: string): Promise<TraceResult | null> => {
      const controller = begin("loading-session");
      try {
        const detail = await getSession(sessionId, controller.signal);
        const next = fromSession(detail);
        setResult(next);
        setPhase("idle");
        return next;
      } catch (error) {
        if (isAbortError(error)) return null;
        setFailure(toApiError(error));
        setPhase("idle");
        return null;
      }
    },
    [begin],
  );

  const clearFailure = useCallback(() => setFailure(null), []);

  return { result, phase, failure, run, replay, clearFailure };
}
