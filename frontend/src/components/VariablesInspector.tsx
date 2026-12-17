import type { JsonValue } from "../api/types";
import type { StepAnalysis } from "../lib/analysis";
import { cn } from "../lib/cn";
import { isCallableMarker, pyRepr } from "../lib/format";
import type { ChangeTag } from "../lib/trace";
import { formatSignature } from "./CallStackView";
import { Badge } from "./ui";

function VariableCard({ name, value, tag }: { name: string; value: JsonValue; tag?: ChangeTag }) {
  return (
    <div
      className={cn(
        "rounded-lg border px-3 py-2 transition-colors duration-200",
        tag ? "border-brand-300 bg-brand-50" : "border-edge bg-white",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[13px] font-semibold text-ink">{name}</span>
        {tag ? <Badge tone="brand">{tag === "new" ? "NEW" : "UPDATED"}</Badge> : null}
      </div>
      <div
        className={cn(
          "mt-1 max-h-24 overflow-auto break-words font-mono text-[13px]",
          isCallableMarker(value) ? "italic text-muted" : "text-ink",
        )}
      >
        {pyRepr(value, 240)}
      </div>
    </div>
  );
}

function VariableGrid({
  locals,
  tags,
}: {
  locals: Record<string, JsonValue>;
  tags?: Map<string, ChangeTag>;
}) {
  const entries = Object.entries(locals);
  if (entries.length === 0) {
    return <p className="text-[14px] text-muted">No variables in this scope yet.</p>;
  }
  return (
    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {entries.map(([name, value]) => (
        <VariableCard key={name} name={name} value={value} tag={tags?.get(name)} />
      ))}
    </div>
  );
}

export function VariablesInspector({ analysis }: { analysis: StepAnalysis }) {
  const frames = [...analysis.stack].reverse(); // running function first
  const top = frames[0];
  const others = frames.slice(1);

  return (
    <div className="flex flex-col gap-3">
      <div className="rounded-xl border border-edge bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-ink">Current scope</span>
          {top ? (
            <span className="font-mono text-[13px] text-muted">{formatSignature(top)}</span>
          ) : null}
        </div>
        <VariableGrid locals={analysis.step.locals} tags={analysis.changes} />
        {analysis.step.event === "return" ? (
          <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2">
            <span className="text-[13px] font-semibold text-emerald-700">Returning </span>
            <code className="font-mono text-[13px] text-ink">{pyRepr(analysis.returnValue, 160)}</code>
          </div>
        ) : null}
      </div>

      {others.length > 0 ? (
        <div className="rounded-xl border border-edge bg-white p-4">
          <div className="mb-2 text-sm font-semibold text-ink">Enclosing scopes</div>
          <div className="flex flex-col gap-2">
            {others.map((frame) => (
              <details key={frame.frameId} className="group rounded-lg border border-edge bg-canvas px-3 py-2">
                <summary className="cursor-pointer select-none font-mono text-[13px] font-semibold text-ink">
                  {formatSignature(frame)}
                  {frame.currentLine !== null ? (
                    <span className="ml-2 font-sans font-normal text-muted">line {frame.currentLine}</span>
                  ) : null}
                </summary>
                <div className="mt-2">
                  <VariableGrid locals={frame.locals} />
                </div>
              </details>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
