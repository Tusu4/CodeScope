// TypeScript mirrors of the FastAPI/Pydantic schemas (backend/app/schemas/*.py).
// Field names are exactly what the backend sends. Do not rename them here.

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export type TraceEvent = "line" | "call" | "return" | "exception";

/** schemas/execution.py: TraceStep */
export interface TraceStep {
  /** 1-based position in the trace */
  step: number;
  /** 1-based source line. The first "call" event of a program reports 0. */
  line: number;
  event: TraceEvent;
  function_name: string;
  /** JSON-safe snapshot of the frame's variables (tuples/sets arrive as lists) */
  locals: Record<string, JsonValue>;
  /** CUMULATIVE stdout up to and including this step */
  stdout: string;
  /** Only set on "return" events */
  return_value: JsonValue | null;
}

/** ExecutionResponse.error / SessionDetail.error */
export interface ExecutionError {
  type: string;
  message: string;
  line: number | null;
}

/** schemas/execution.py: ExecutionRequest */
export interface ExecutionRequest {
  code: string;
  stdin_inputs: string[];
}

/** schemas/execution.py: ExecutionResponse */
export interface ExecutionResponse {
  success: boolean;
  steps: TraceStep[];
  final_output: string;
  error: ExecutionError | null;
  session_id: string | null;
}

/** schemas/session.py: SessionSummary */
export interface SessionSummary {
  id: string;
  success: boolean;
  step_count: number;
  created_at: string;
  code_preview: string;
}

/** schemas/session.py: SessionDetail */
export interface SessionDetail {
  id: string;
  code: string;
  stdin_inputs: string[];
  success: boolean;
  step_count: number;
  steps: TraceStep[];
  final_output: string;
  error: ExecutionError | null;
  created_at: string;
}

export type ExplanationMode = "step" | "error" | "summary";

/** schemas/explanation.py: ExplainRequest */
export interface ExplainRequest {
  step_number: number | null;
  force_refresh: boolean;
}

/** schemas/explanation.py: ExplainResponse */
export interface ExplainResponse {
  session_id: string;
  step_number: number | null;
  mode: ExplanationMode;
  explanation: string;
  model: string;
  cached: boolean;
}

/** schemas/explanation.py: ExplanationItem */
export interface ExplanationItem {
  session_id: string;
  step_number: number | null;
  mode: ExplanationMode;
  explanation: string;
  model: string;
  created_at: string;
}

/** Client-side view of one run, whether it came from POST /execute or from a saved session. */
export interface TraceResult {
  sessionId: string | null;
  code: string;
  stdinInputs: string[];
  success: boolean;
  steps: TraceStep[];
  finalOutput: string;
  error: ExecutionError | null;
  source: "run" | "history";
  createdAt: string | null;
}
