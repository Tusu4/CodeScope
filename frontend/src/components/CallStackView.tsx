import { AnimatePresence, motion } from "framer-motion";
import type { JsonValue } from "../api/types";
import { cn } from "../lib/cn";
import { pyRepr } from "../lib/format";
import type { StackFrameView } from "../lib/trace";
import { Badge } from "./ui";

const MAX_VISIBLE_FRAMES = 10;

export function formatSignature(frame: StackFrameView): string {
  if (frame.isModule) return "Main program";
  const args = Object.entries(frame.args)
    .map(([name, value]) => `${name}=${pyRepr(value, 18)}`)
    .join(", ");
  return `${frame.name}(${args})`;
}

interface CallStackViewProps {
  stack: StackFrameView[];
  returnValue: JsonValue | null;
  isReturnStep: boolean;
}

export function CallStackView({ stack, returnValue, isReturnStep }: CallStackViewProps) {
  // top of the stack first, like a pile of cards
  const frames = [...stack].reverse().slice(0, MAX_VISIBLE_FRAMES);
  const hidden = stack.length - frames.length;

  return (
    <div className="rounded-xl border border-edge bg-white p-4">
      <div className="mb-3 flex items-center gap-2">
        <span className="text-sm font-semibold text-ink">Call stack</span>
        <span className="text-[13px] text-muted">
          {stack.length} {stack.length === 1 ? "frame" : "frames"} deep
        </span>
      </div>
      <div className="flex flex-col gap-2">
        <AnimatePresence initial={false}>
          {frames.map((frame) => (
            <motion.div
              key={frame.frameId}
              layout
              initial={{ opacity: 0, y: -14, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.97 }}
              transition={{ duration: 0.2, ease: "easeOut" }}
              className={cn(
                "flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5",
                frame.isTop ? "border-brand-500 bg-brand-50" : "border-edge bg-canvas",
              )}
            >
              <div className="min-w-0">
                <div className="truncate font-mono text-[14px] font-semibold text-ink">
                  {formatSignature(frame)}
                </div>
                {frame.currentLine !== null ? (
                  <div className="text-[13px] text-muted">at line {frame.currentLine}</div>
                ) : null}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {frame.isTop && isReturnStep ? (
                  <Badge tone="success">returns {pyRepr(returnValue ?? null, 20)}</Badge>
                ) : null}
                {frame.isTop ? <Badge tone="brand">ACTIVE</Badge> : null}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {hidden > 0 ? (
          <p className="text-[13px] text-muted">+{hidden} more frames below</p>
        ) : null}
      </div>
    </div>
  );
}
