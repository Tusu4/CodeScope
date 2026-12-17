import type { ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { TraceStep } from "../api/types";
import { explanationKey, type ExplainFailure, type ExplainerState } from "../hooks/useExplainer";
import { cn } from "../lib/cn";
import { RefreshIcon, SparkIcon } from "./icons";
import { RichText } from "./RichText";
import { AlertIcon, Badge, Button, Panel, PanelHeader, Shimmer, Spinner } from "./ui";

export type ExplainTab = "step" | "run";

const MODE_LABEL = {
  step: "Step explanation",
  error: "Error diagnosis",
  summary: "Algorithm summary",
} as const;

function describeFailure(failure: ExplainFailure): { title: string; hint: string } {
  const message = failure.message.toLowerCase();
  if (failure.status === 0) {
    return {
      title: "Can't reach the backend",
      hint: "Start the API (uvicorn app.main:app --reload) and try again.",
    };
  }
  if (failure.status === 503 && message.includes("disabled")) {
    return {
      title: "The AI explainer is switched off",
      hint: "The server runs with EXPLAINER_ENABLED=false. Playback and visualizers keep working.",
    };
  }
  if (failure.status === 503) {
    return {
      title: "The AI model is offline or too slow",
      hint: "Start Ollama (ollama serve), check the model with ollama list, or raise LLM_TIMEOUT_SECONDS. Playback and visualizers keep working.",
    };
  }
  if (failure.status === 502) {
    return {
      title: "The AI model returned an error",
      hint: "Check that the model name is correct and pulled (ollama list).",
    };
  }
  if (failure.status === 400 || failure.status === 404) {
    return { title: "This can't be explained", hint: "" };
  }
  return { title: "Something went wrong", hint: "" };
}

interface ExplainerPanelProps {
  sessionId: string | null;
  step: TraceStep | null;
  runSucceeded: boolean | null;
  explainer: ExplainerState;
  tab: ExplainTab;
  onTabChange: (tab: ExplainTab) => void;
}

export function ExplainerPanel({
  sessionId,
  step,
  runSucceeded,
  explainer,
  tab,
  onTabChange,
}: ExplainerPanelProps) {
  const stepNumber = step?.step ?? null;
  const targetStep = tab === "step" ? stepNumber : null;
  const canRequest = sessionId !== null && (tab === "run" || stepNumber !== null);
  const key = explanationKey(targetStep);

  const entry = explainer.entries[key];
  const pending = explainer.pending[key] === true;
  const failure = explainer.failures[key];

  const failed = runSucceeded === false;
  const actionLabel = tab === "step" ? "Explain This Step" : failed ? "Diagnose Error" : "Explain Full Run";
  const runTabLabel = failed ? "Error diagnosis" : "Full run";
  const pendingLabel =
    tab === "step"
      ? "Analyzing step variables with AI\u2026"
      : failed
        ? "Diagnosing the error with AI\u2026"
        : "Analyzing the whole run with AI\u2026";

  const ask = (force: boolean) => void explainer.request(targetStep, force);

  let content: ReactNode;
  if (sessionId === null) {
    content = (
      <p className="text-[14px] text-muted">
        {step || runSucceeded !== null
          ? "This run was not saved, so it cannot be explained. Run it again to get an explanation."
          : "Run some code, then ask the AI to explain a step or the whole run."}
      </p>
    );
  } else if (pending) {
    content = (
      <div className="space-y-3" aria-busy="true">
        <div className="flex items-center gap-2.5 text-sm font-medium text-brand-700">
          <Spinner className="text-brand-500" />
          {pendingLabel}
        </div>
        <Shimmer className="h-4 w-full" />
        <Shimmer className="h-4 w-11/12" />
        <Shimmer className="h-4 w-4/5" />
        <Shimmer className="h-4 w-2/3" />
      </div>
    );
  } else if (failure) {
    const { title, hint } = describeFailure(failure);
    content = (
      <div className="rounded-xl border border-brand-200 bg-brand-50 p-4">
        <div className="flex gap-3">
          <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-brand-700">{title}</div>
            {hint ? <p className="mt-1 text-[14px] text-ink">{hint}</p> : null}
            <p className="mt-1 break-words text-[13px] text-muted">{failure.message}</p>
            <Button className="mt-3" size="sm" variant="secondary" onClick={() => ask(false)}>
              Try again
            </Button>
          </div>
        </div>
      </div>
    );
  } else if (entry) {
    content = (
      <div>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <Badge tone="brand">{MODE_LABEL[entry.mode]}</Badge>
          {entry.cached ? <Badge tone="neutral">Cached</Badge> : null}
          <span className="text-[13px] text-muted">{entry.model}</span>
          <Button
            className="ml-auto"
            size="sm"
            variant="ghost"
            onClick={() => ask(true)}
            icon={<RefreshIcon className="h-3.5 w-3.5" />}
          >
            Regenerate
          </Button>
        </div>
        <RichText text={entry.text} />
      </div>
    );
  } else {
    content = (
      <div className="flex flex-col items-start gap-3">
        <p className="text-[14px] text-muted">
          {tab === "step"
            ? stepNumber !== null
              ? `Ask the AI what happens at step ${stepNumber} and why the variables change.`
              : "Run some code and pick a step to explain."
            : failed
              ? "Ask the AI why the program failed and how to fix it conceptually."
              : "Ask the AI which algorithm this is, how fast it is, and what the key moments were."}
        </p>
        <Button
          variant="primary"
          disabled={!canRequest}
          onClick={() => ask(false)}
          icon={<SparkIcon className="h-4 w-4" />}
        >
          {actionLabel}
        </Button>
      </div>
    );
  }

  return (
    <Panel className="min-h-[270px] lg:min-h-0 lg:flex-[2_1_0%]">
      <PanelHeader
        icon={<SparkIcon className="h-4 w-4" />}
        title="AI Explainer"
        right={
          <div className="flex items-center gap-1 rounded-lg border border-edge bg-white p-1" role="tablist">
            {(
              [
                { id: "step", label: stepNumber !== null ? `Step ${stepNumber}` : "This step" },
                { id: "run", label: runTabLabel },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => onTabChange(item.id)}
                className={cn(
                  "h-7 rounded-md px-3 text-[13px] font-semibold transition-colors duration-150",
                  tab === item.id ? "bg-brand-500 text-white" : "text-muted hover:bg-brand-100 hover:text-brand-700",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        }
      />
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${tab}-${tab === "step" ? stepNumber : "run"}-${pending ? "p" : failure ? "f" : entry ? "e" : "n"}`}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
          >
            {content}
          </motion.div>
        </AnimatePresence>
      </div>
      {tab === "step" && step ? (
        <footer className="shrink-0 border-t border-edge bg-canvas px-4 py-2 text-[13px] text-muted">
          Follows the playback: move to another step and its explanation appears here.
        </footer>
      ) : null}
    </Panel>
  );
}
