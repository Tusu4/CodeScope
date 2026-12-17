import { motion } from "framer-motion";
import { cn } from "../lib/cn";
import { pyRepr } from "../lib/format";
import type { ArrayModel, Cell } from "../lib/viz";
import { Badge } from "./ui";

function ArrayCell({
  index,
  cell,
  changed,
  pointers,
}: {
  index: number;
  cell: Cell;
  changed: boolean;
  pointers: string[];
}) {
  const label = pyRepr(cell, 12);
  const boxClass = cn(
    "flex h-11 min-w-[52px] items-center justify-center rounded-lg border px-2 font-mono text-[14px]",
    changed
      ? "border-brand-500 bg-brand-100 font-semibold text-brand-700"
      : "border-edge bg-white text-ink",
  );

  return (
    <div className="flex shrink-0 flex-col items-center gap-1">
      <span className="text-[12px] text-muted">{index}</span>
      {changed ? (
        <motion.div
          className={boxClass}
          initial={{ y: -12, scale: 1.18, boxShadow: "0 0 0 0 rgba(249,115,22,0.55)" }}
          animate={{ y: 0, scale: 1, boxShadow: "0 0 0 10px rgba(249,115,22,0)" }}
          transition={{ type: "spring", stiffness: 420, damping: 16 }}
        >
          {label}
        </motion.div>
      ) : (
        <div className={boxClass}>{label}</div>
      )}
      <div className="flex min-h-[40px] flex-col items-center gap-0.5">
        {pointers.length > 0 ? <span className="text-[10px] leading-none text-brand-500">&#9650;</span> : null}
        {pointers.map((name) => (
          <span
            key={name}
            className="rounded-md bg-brand-500 px-1.5 text-[12px] font-semibold leading-5 text-white"
          >
            {name}
          </span>
        ))}
      </div>
    </div>
  );
}

export function ArrayView({ model, stepIndex }: { model: ArrayModel; stepIndex: number }) {
  const total = model.cells.length + model.hiddenCount;
  return (
    <div className="rounded-xl border border-edge bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm font-semibold text-ink">{model.name}</span>
        <span className="text-[13px] text-muted">list &middot; {total} {total === 1 ? "item" : "items"}</span>
        {model.isNew ? <Badge tone="brand">NEW</Badge> : null}
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {model.cells.length === 0 ? (
          <span className="rounded-lg border border-dashed border-brand-200 px-3 py-2 text-[13px] text-muted">
            empty list
          </span>
        ) : null}
        {model.cells.map((cell, index) => {
          const changed = model.changed.has(index);
          return (
            <ArrayCell
              // a changed cell gets a fresh key per step, so its bounce replays on every step
              key={changed ? `changed-${stepIndex}-${index}` : `cell-${index}`}
              index={index}
              cell={cell}
              changed={changed}
              pointers={model.pointers.get(index) ?? []}
            />
          );
        })}
        {model.hiddenCount > 0 ? (
          <span className="flex h-11 shrink-0 items-center self-center rounded-lg border border-dashed border-brand-200 px-3 text-[13px] text-muted">
            +{model.hiddenCount} more
          </span>
        ) : null}
      </div>
    </div>
  );
}
