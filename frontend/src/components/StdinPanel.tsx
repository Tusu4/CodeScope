import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown } from "lucide-react";
import { cn } from "../lib/cn";
import { parseStdin } from "../lib/format";
import { Badge, Panel } from "./ui";

interface StdinPanelProps {
  value: string;
  onChange: (value: string) => void;
  open: boolean;
  onToggle: () => void;
}

export function StdinPanel({ value, onChange, open, onToggle }: StdinPanelProps) {
  const count = parseStdin(value).length;

  return (
    <Panel>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex min-h-[44px] w-full items-center justify-between gap-3 px-4 py-2 text-left transition-colors duration-150 hover:bg-brand-50"
      >
        <span className="flex items-center gap-2 text-sm font-semibold text-ink">
          Program Inputs (stdin)
          {count > 0 ? <Badge tone="brand">{count}</Badge> : null}
        </span>
        <ChevronDown
          className={cn("h-4 w-4 text-muted transition-transform duration-200", open && "rotate-180")}
        />
      </button>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="border-t border-edge px-4 pb-4 pt-3">
              <textarea
                value={value}
                onChange={(event) => onChange(event.target.value)}
                rows={3}
                spellCheck={false}
                placeholder={"One value per line, e.g.\nAda\n3"}
                className="w-full resize-y rounded-lg border border-edge bg-canvas px-3 py-2 font-mono text-[14px] text-ink placeholder:text-slate-400 focus:border-brand-400 focus:bg-white"
              />
              <p className="mt-2 text-[13px] text-muted">
                Each <code className="rounded-md bg-brand-50 px-1 font-mono">input()</code> call
                reads the next line.
              </p>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </Panel>
  );
}
