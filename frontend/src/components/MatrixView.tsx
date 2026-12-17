import { motion } from "framer-motion";
import { cn } from "../lib/cn";
import { pyRepr } from "../lib/format";
import type { MatrixModel } from "../lib/viz";
import { Badge } from "./ui";

export function MatrixView({ model, stepIndex }: { model: MatrixModel; stepIndex: number }) {
  const columns = Math.max(...model.rows.map((row) => row.length));
  const columnIndexes = Array.from({ length: columns }, (_, column) => column);

  return (
    <div className="rounded-xl border border-edge bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm font-semibold text-ink">{model.name}</span>
        <span className="text-[13px] text-muted">
          grid &middot; {model.rows.length + model.hiddenRows} &times; {columns}
        </span>
        {model.isNew ? <Badge tone="brand">NEW</Badge> : null}
        {model.active ? (
          <Badge tone="brand">
            cell [{model.active.row}][{model.active.col}]
          </Badge>
        ) : null}
      </div>
      <div className="overflow-x-auto pb-1">
        <table className="border-separate border-spacing-1">
          <thead>
            <tr>
              <th className="w-7" />
              {columnIndexes.map((column) => (
                <th
                  key={column}
                  className={cn(
                    "px-1 text-center text-[12px] font-medium",
                    model.active?.col === column ? "text-brand-600" : "text-muted",
                  )}
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {model.rows.map((row, r) => (
              <tr key={r}>
                <th
                  className={cn(
                    "pr-1 text-right text-[12px] font-medium",
                    model.active?.row === r ? "text-brand-600" : "text-muted",
                  )}
                >
                  {r}
                </th>
                {columnIndexes.map((c) => {
                  const hasCell = c < row.length;
                  const changed = model.changed.has(`${r},${c}`);
                  const active = model.active?.row === r && model.active?.col === c;
                  const className = cn(
                    "flex h-10 min-w-[48px] items-center justify-center rounded-lg border px-2 font-mono text-[14px]",
                    !hasCell && "border-transparent",
                    hasCell && "border-edge bg-white text-ink",
                    changed && "border-brand-300 bg-brand-100 font-semibold text-brand-700",
                    active && "border-brand-500 bg-brand-50 ring-2 ring-brand-500 ring-offset-1",
                  );
                  return (
                    <td key={c} className="p-0">
                      {changed ? (
                        <motion.div
                          key={`changed-${stepIndex}-${r}-${c}`}
                          className={className}
                          initial={{ scale: 1.2, boxShadow: "0 0 0 0 rgba(249,115,22,0.55)" }}
                          animate={{ scale: 1, boxShadow: "0 0 0 9px rgba(249,115,22,0)" }}
                          transition={{ type: "spring", stiffness: 420, damping: 16 }}
                        >
                          {pyRepr(row[c], 10)}
                        </motion.div>
                      ) : (
                        <div className={className}>{hasCell ? pyRepr(row[c], 10) : ""}</div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {model.hiddenRows > 0 ? (
        <p className="mt-1 text-[13px] text-muted">+{model.hiddenRows} more rows not shown</p>
      ) : null}
    </div>
  );
}
