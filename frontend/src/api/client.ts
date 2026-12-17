import type {
  ExecutionRequest,
  ExecutionResponse,
  ExplainRequest,
  ExplainResponse,
  ExplanationItem,
  SessionDetail,
  SessionSummary,
} from "./types";

const configuredBase = import.meta.env.VITE_API_BASE_URL;

/** Backend origin. Override with VITE_API_BASE_URL (see .env.example). */
export const API_BASE_URL = (
  configuredBase && configuredBase.trim() ? configuredBase.trim() : "http://127.0.0.1:8000"
).replace(/\/+$/, "");

const API_V1 = `${API_BASE_URL}/api/v1`;

/** status 0 means the request never got an HTTP answer (backend down, CORS, timeout). */
export class ApiError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }

  get isNetwork(): boolean {
    return this.status === 0;
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

interface RequestOptions {
  method?: "GET" | "POST";
  body?: unknown;
  signal?: AbortSignal;
  timeoutMs?: number;
}

async function readDetail(response: Response): Promise<string> {
  try {
    const data: unknown = await response.json();
    if (data && typeof data === "object" && "detail" in data) {
      const detail = (data as { detail: unknown }).detail;
      if (typeof detail === "string") return detail;
      if (Array.isArray(detail)) {
        return detail
          .map((item) => {
            if (item && typeof item === "object" && "msg" in item) {
              const loc = Array.isArray((item as { loc?: unknown }).loc)
                ? ((item as { loc: unknown[] }).loc.slice(1).join(".") || "request")
                : "request";
              return `${loc}: ${String((item as { msg: unknown }).msg)}`;
            }
            return String(item);
          })
          .join("; ");
      }
    }
  } catch {
    // body was not JSON
  }
  return `The server answered with HTTP ${response.status}.`;
}

async function request<T>(url: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, signal, timeoutMs = 30_000 } = options;

  const controller = new AbortController();
  let timedOut = false;
  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const forwardAbort = () => controller.abort();
  signal?.addEventListener("abort", forwardAbort);

  try {
    const response = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new ApiError(response.status, await readDetail(response));
    }
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (signal?.aborted) throw error; // the caller cancelled on purpose
    if (timedOut) {
      throw new ApiError(0, `The request timed out after ${Math.round(timeoutMs / 1000)} seconds.`);
    }
    throw new ApiError(0, `Cannot reach the CodeScope backend at ${API_BASE_URL}. Is it running?`);
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener("abort", forwardAbort);
  }
}

/** GET /health */
export function checkHealth(signal?: AbortSignal): Promise<{ status: string }> {
  return request(`${API_BASE_URL}/health`, { signal, timeoutMs: 4_000 });
}

/** POST /api/v1/execute */
export function executeCode(
  body: ExecutionRequest,
  signal?: AbortSignal,
): Promise<ExecutionResponse> {
  return request(`${API_V1}/execute`, { method: "POST", body, signal, timeoutMs: 60_000 });
}

/** GET /api/v1/sessions */
export function listSessions(
  limit = 30,
  offset = 0,
  signal?: AbortSignal,
): Promise<SessionSummary[]> {
  return request(`${API_V1}/sessions?limit=${limit}&offset=${offset}`, { signal });
}

/** GET /api/v1/sessions/{id} */
export function getSession(sessionId: string, signal?: AbortSignal): Promise<SessionDetail> {
  return request(`${API_V1}/sessions/${encodeURIComponent(sessionId)}`, { signal });
}

/** POST /api/v1/sessions/{id}/explain (a local LLM can be slow, so allow a long wait) */
export function explainSession(
  sessionId: string,
  body: ExplainRequest,
  signal?: AbortSignal,
): Promise<ExplainResponse> {
  return request(`${API_V1}/sessions/${encodeURIComponent(sessionId)}/explain`, {
    method: "POST",
    body,
    signal,
    timeoutMs: 150_000,
  });
}

/** GET /api/v1/sessions/{id}/explanations */
export function listExplanations(
  sessionId: string,
  signal?: AbortSignal,
): Promise<ExplanationItem[]> {
  return request(`${API_V1}/sessions/${encodeURIComponent(sessionId)}/explanations`, { signal });
}
