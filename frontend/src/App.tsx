import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import type { TraceStep } from "./api/types";
import { CodeEditor } from "./components/CodeEditor";
import { ConsolePanel } from "./components/ConsolePanel";
import { DiagnosticBanner, NoticeBanner } from "./components/DiagnosticBanner";
import { ExplainerPanel, type ExplainTab } from "./components/ExplainerPanel";
import { HistoryDrawer } from "./components/HistoryDrawer";
import { PlaybackBar } from "./components/PlaybackBar";
import { StdinPanel } from "./components/StdinPanel";
import { TopBar } from "./components/TopBar";
import { Visualizer } from "./components/Visualizer";
import { useBackendHealth } from "./hooks/useBackendHealth";
import { useExplainer } from "./hooks/useExplainer";
import { usePlayback } from "./hooks/usePlayback";
import { useRunner } from "./hooks/useRunner";
import { useSessions } from "./hooks/useSessions";
import { analyzeStep } from "./lib/analysis";
import { parseStdin } from "./lib/format";
import { DEFAULT_PRESET, PRESETS, type Preset } from "./lib/presets";
import { buildTraceIndex, firstMeaningfulIndex } from "./lib/trace";

const STORAGE_KEYS = {
  code: "codescope.code",
  stdin: "codescope.stdin",
} as const;

/** Matches ExecutionRequest.code max_length in the backend. */
const MAX_CODE_LENGTH = 20_000;

const EMPTY_STEPS: TraceStep[] = [];

function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // storage unavailable (private mode): the app simply does not remember
  }
}

export default function App() {
  // ---- editor state (remembered between visits) ------------------------------------------------
  const [boot] = useState(() => {
    const savedCode = readStored(STORAGE_KEYS.code);
    return {
      firstVisit: savedCode === null,
      code: savedCode ?? DEFAULT_PRESET.code,
      stdin: readStored(STORAGE_KEYS.stdin) ?? "",
    };
  });
  const [code, setCode] = useState(boot.code);
  const [stdinText, setStdinText] = useState(boot.stdin);
  const [stdinOpen, setStdinOpen] = useState(boot.stdin.trim() !== "");
  const [notice, setNotice] = useState<string | null>(null);

  // ---- ui state --------------------------------------------------------------------------------
  const [historyOpen, setHistoryOpen] = useState(false);
  const [explainTab, setExplainTab] = useState<ExplainTab>("step");

  // ---- data ------------------------------------------------------------------------------------
  const health = useBackendHealth();
  const runner = useRunner();
  const sessions = useSessions();
  const { result, phase, failure } = runner;

  const steps = useMemo(() => result?.steps ?? EMPTY_STEPS, [result]);
  const traceIndex = useMemo(() => buildTraceIndex(steps), [steps]);
  const startIndex = useMemo(() => firstMeaningfulIndex(steps), [steps]);
  const playback = usePlayback(steps.length, startIndex, result);
  const analysis = useMemo(
    () => (steps.length > 0 ? analyzeStep(steps, traceIndex, playback.index) : null),
    [steps, traceIndex, playback.index],
  );
  const explainer = useExplainer(result?.sessionId ?? null);

  // ---- derived ---------------------------------------------------------------------------------
  const running = phase !== "idle";
  const stale = result !== null && result.code !== code;
  const activeLine = !stale && analysis && analysis.step.line >= 1 ? analysis.step.line : null;
  const activePreset = useMemo(() => PRESETS.find((preset) => preset.code === code) ?? null, [code]);
  const consoleText = analysis ? analysis.step.stdout : result && steps.length === 0 ? result.finalOutput : "";
  const consoleCaption = analysis ? `up to step ${analysis.step.step}` : result ? "final output" : null;

  // ---- remember the editor ---------------------------------------------------------------------
  useEffect(() => writeStored(STORAGE_KEYS.code, code), [code]);
  useEffect(() => writeStored(STORAGE_KEYS.stdin, stdinText), [stdinText]);

  // ---- actions ---------------------------------------------------------------------------------
  const execute = useCallback(
    async (sourceCode: string, stdin: string) => {
      setNotice(null);
      if (sourceCode.trim() === "") {
        setNotice("There is no code to run yet. Write something or pick a preset.");
        return;
      }
      if (sourceCode.length > MAX_CODE_LENGTH) {
        setNotice(`The code is longer than ${MAX_CODE_LENGTH.toLocaleString()} characters, which is the limit.`);
        return;
      }
      const traced = await runner.run(sourceCode, parseStdin(stdin));
      if (traced) {
        setExplainTab("step");
        void sessions.refresh();
      }
    },
    [runner.run, sessions.refresh],
  );

  const handleRun = useCallback(() => void execute(code, stdinText), [execute, code, stdinText]);

  const handleSelectPreset = useCallback(
    (preset: Preset) => {
      const stdin = preset.stdin ?? "";
      setCode(preset.code);
      setStdinText(stdin);
      setStdinOpen(stdin !== "");
      void execute(preset.code, stdin);
    },
    [execute],
  );

  const handleReplay = useCallback(
    async (sessionId: string) => {
      setNotice(null);
      const traced = await runner.replay(sessionId);
      if (traced) {
        setCode(traced.code);
        setStdinText(traced.stdinInputs.join("\n"));
        setStdinOpen(traced.stdinInputs.length > 0);
        setExplainTab("step");
        setHistoryOpen(false);
      }
    },
    [runner.replay],
  );

  const handleDiagnose = useCallback(() => {
    setExplainTab("run");
    void explainer.request(null, false);
  }, [explainer]);

  const openHistory = useCallback(() => {
    setHistoryOpen(true);
    void sessions.refresh();
  }, [sessions]);

  // ---- global shortcuts ------------------------------------------------------------------------
  const runRef = useRef(handleRun);
  runRef.current = handleRun;
  const playbackRef = useRef(playback);
  playbackRef.current = playback;

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const inEditor = Boolean(target?.closest(".cm-editor"));

      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        if (inEditor) return; // the editor's own keymap already handles it
        event.preventDefault();
        runRef.current();
        return;
      }

      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (target?.closest("input, textarea, select, [contenteditable='true'], .cm-editor")) return;
      event.preventDefault();
      if (event.key === "ArrowLeft") playbackRef.current.prev();
      else playbackRef.current.next();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // ---- first visit: show a finished trace straight away ----------------------------------------
  const autoRan = useRef(false);
  useEffect(() => {
    if (!boot.firstVisit || autoRan.current) return;
    autoRan.current = true;
    void execute(boot.code, boot.stdin);
  }, [boot, execute]);

  // ---- render ----------------------------------------------------------------------------------
  const diagnosing = explainer.pending["run"] === true;

  return (
    <div className="flex h-full min-h-0 flex-col bg-canvas">
      <TopBar
        presets={PRESETS}
        activePreset={activePreset}
        onSelectPreset={handleSelectPreset}
        onRun={handleRun}
        running={running}
        onOpenHistory={openHistory}
        backend={health.status}
        onRecheck={health.recheck}
      />

      <main className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-3 lg:grid-cols-[minmax(360px,5fr)_minmax(0,7fr)] lg:overflow-hidden">
        {/* Left: code, inputs, console */}
        <div className="flex min-h-0 flex-col gap-3">
          <AnimatePresence initial={false}>
            {failure ? (
              <NoticeBanner
                key="failure"
                title={failure.isNetwork ? "Can't reach the CodeScope backend" : "The request failed"}
                message={
                  failure.isNetwork
                    ? `${failure.message} Start it with: uvicorn app.main:app --reload`
                    : failure.message
                }
                actionLabel="Try again"
                onAction={handleRun}
                onDismiss={runner.clearFailure}
              />
            ) : null}
            {notice ? (
              <NoticeBanner key="notice" title="Check your code" message={notice} onDismiss={() => setNotice(null)} />
            ) : null}
            {result?.error && !stale ? (
              <DiagnosticBanner
                key="diagnostic"
                error={result.error}
                canDiagnose={result.sessionId !== null}
                diagnosing={diagnosing}
                onDiagnose={handleDiagnose}
              />
            ) : null}
          </AnimatePresence>

          <CodeEditor
            value={code}
            onChange={setCode}
            activeLine={activeLine}
            onRun={handleRun}
            running={running}
            stale={stale}
          />
          <StdinPanel
            value={stdinText}
            onChange={setStdinText}
            open={stdinOpen}
            onToggle={() => setStdinOpen((open) => !open)}
          />
          <ConsolePanel stdout={consoleText} delta={analysis?.stdoutDelta ?? ""} caption={consoleCaption} />
        </div>

        {/* Right: playback, visualizers, AI explainer */}
        <div className="flex min-h-0 flex-col gap-3">
          <PlaybackBar
            index={playback.index}
            total={steps.length}
            step={analysis?.step ?? null}
            playing={playback.playing}
            speed={playback.speed}
            onSpeed={playback.setSpeed}
            onFirst={playback.first}
            onPrev={playback.prev}
            onToggle={playback.toggle}
            onNext={playback.next}
            onLast={playback.last}
            onSeek={playback.seek}
          />
          <Visualizer analysis={analysis} phase={phase} hasResult={result !== null} onRun={handleRun} />
          <ExplainerPanel
            sessionId={result?.sessionId ?? null}
            step={analysis?.step ?? null}
            runSucceeded={result ? result.success : null}
            explainer={explainer}
            tab={explainTab}
            onTabChange={setExplainTab}
          />
        </div>
      </main>

      <HistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        items={sessions.items}
        loading={sessions.loading}
        error={sessions.error}
        onRefresh={() => void sessions.refresh()}
        onSelect={(id) => void handleReplay(id)}
        activeId={result?.sessionId ?? null}
      />
    </div>
  );
}
