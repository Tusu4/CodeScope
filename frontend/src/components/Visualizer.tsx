import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { StepAnalysis } from "../lib/analysis";
import type { RunnerPhase } from "../hooks/useRunner";
import { cn } from "../lib/cn";
import { ArrayView } from "./ArrayView";
import { CallStackView } from "./CallStackView";
import { MatrixView } from "./MatrixView";
import { VariablesInspector } from "./VariablesInspector";
import { Button, Panel, Shimmer, Spinner } from "./ui";

type VizTab = "visual" | "variables";

const TABS: Array<{ id: VizTab; label: string }> = [
  { id: "visual", label: "Visual View" },
  { id: "variables", label: "Variables & Call Stack" },
];

function LoadingState({ label }: { label: string }) {
  return (
    <div className="flex h-full flex-col gap-5 p-5" aria-busy="true">
      <div className="flex items-center gap-3 text-sm font-medium text-brand-700">
        <Spinner className="text-brand-500" />
        {label}
      </div>
      <div className="flex gap-2">
        {Array.from({ length: 7 }, (_, index) => (
          <Shimmer key={index} className="h-11 w-[52px]" />
        ))}
      </div>
      <div className="space-y-2.5">
        <Shimmer className="h-4 w-2/3" />
        <Shimmer className="h-4 w-1/2" />
        <Shimmer className="h-4 w-3/5" />
      </div>
      <Shimmer className="h-24 w-full" />
    </div>
  );
}

function Welcome({ onRun }: { onRun: () => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-5 p-8 text-center">
      <div className="flex gap-2" aria-hidden="true">
        {[5, 2, 9, 1, 6].map((value, index) => (
          <span
            key={value}
            className={cn(
              "flex h-12 w-12 items-center justify-center rounded-lg border font-mono text-base",
              index === 2
                ? "border-brand-500 bg-brand-100 font-semibold text-brand-700"
                : "border-edge bg-white text-ink",
            )}
          >
            {value}
          </span>
        ))}
      </div>
      <div>
        <h2 className="text-lg font-semibold text-ink">Watch your algorithm run, one step at a time</h2>
        <p className="mx-auto mt-1 max-w-md text-[14px] text-muted">
          Press Run &amp; Trace to record every line. Lists, grids and recursion are drawn automatically.
        </p>
      </div>
      <Button variant="primary" onClick={onRun}>
        Run &amp; Trace
      </Button>
    </div>
  );
}

function VisualView({ analysis }: { analysis: StepAnalysis }) {
  const { structures, stack } = analysis;
  const showStack = stack.length > 1 || (stack.length === 1 && !stack[0].isModule);
  const empty = structures.arrays.length === 0 && structures.matrices.length === 0 && !showStack;

  return (
    <div className="flex flex-col gap-3">
      {structures.arrays.map((model) => (
        <ArrayView key={model.name} model={model} stepIndex={analysis.index} />
      ))}
      {structures.matrices.map((model) => (
        <MatrixView key={model.name} model={model} stepIndex={analysis.index} />
      ))}
      {showStack ? (
        <CallStackView
          stack={stack}
          returnValue={analysis.returnValue}
          isReturnStep={analysis.step.event === "return"}
        />
      ) : null}
      {empty ? (
        <div className="rounded-xl border border-dashed border-brand-200 bg-warm px-5 py-8 text-center">
          <p className="text-[14px] font-medium text-ink">Nothing to draw at this step</p>
          <p className="mt-1 text-[13px] text-muted">
            Lists, grids and recursive calls appear here. Open the Variables tab to see every value.
          </p>
        </div>
      ) : null}
    </div>
  );
}

interface VisualizerProps {
  analysis: StepAnalysis | null;
  phase: RunnerPhase;
  hasResult: boolean;
  onRun: () => void;
}

export function Visualizer({ analysis, phase, hasResult, onRun }: VisualizerProps) {
  const [tab, setTab] = useState<VizTab>("visual");
  const busy = phase !== "idle";

  let body: ReactNode;
  if (busy) {
    body = (
      <LoadingState
        label={phase === "running" ? "Running and tracing your code safely\u2026" : "Loading the saved run\u2026"}
      />
    );
  } else if (!hasResult) {
    body = <Welcome onRun={onRun} />;
  } else if (!analysis) {
    body = (
      <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center">
        <p className="text-sm font-semibold text-ink">No steps were recorded</p>
        <p className="max-w-sm text-[14px] text-muted">
          The program stopped before running its first line. Fix the error shown on the left and run again.
        </p>
      </div>
    );
  } else {
    body = (
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex shrink-0 gap-1 border-b border-edge px-3" role="tablist">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={cn(
                "relative h-11 px-3 text-sm font-medium transition-colors duration-150",
                tab === item.id ? "text-brand-600" : "text-muted hover:text-ink",
              )}
            >
              {item.label}
              {tab === item.id ? (
                <motion.span
                  layoutId="viz-tab-underline"
                  className="absolute inset-x-2 bottom-0 h-[3px] rounded-md bg-brand-500"
                  transition={{ duration: 0.2, ease: "easeOut" }}
                />
              ) : null}
            </button>
          ))}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={tab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
            >
              {tab === "visual" ? <VisualView analysis={analysis} /> : <VariablesInspector analysis={analysis} />}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    );
  }

  return <Panel className="min-h-[320px] lg:min-h-0 lg:flex-[3_1_0%]">{body}</Panel>;
}
