import { useEffect, useRef } from "react";
import { TerminalIcon } from "./icons";
import { Panel, PanelHeader } from "./ui";

interface ConsolePanelProps {
  stdout: string;
  /** text printed by the current step (shown highlighted) */
  delta: string;
  caption: string | null;
}

export function ConsolePanel({ stdout, delta, caption }: ConsolePanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [stdout]);

  const highlight = delta !== "" && stdout.endsWith(delta);
  const stable = highlight ? stdout.slice(0, stdout.length - delta.length) : stdout;

  return (
    <Panel className="h-[170px] shrink-0">
      <PanelHeader
        icon={<TerminalIcon className="h-4 w-4" />}
        title="Console Output"
        right={caption ? <span className="text-[13px] text-muted">{caption}</span> : null}
      />
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-auto bg-white px-4 py-3">
        {stdout === "" ? (
          <p className="text-[14px] text-muted">Nothing printed yet. Output appears here as you step.</p>
        ) : (
          <pre className="whitespace-pre-wrap break-words font-mono text-[14px] leading-relaxed text-ink">
            {stable}
            {highlight ? (
              <mark className="rounded-md bg-brand-100 px-0.5 text-brand-700">{delta}</mark>
            ) : null}
          </pre>
        )}
      </div>
    </Panel>
  );
}
