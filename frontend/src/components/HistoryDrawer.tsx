import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { History } from "lucide-react";
import type { SessionSummary } from "../api/types";
import { cn } from "../lib/cn";
import { formatDateTime, timeAgo } from "../lib/format";
import { CloseIcon, RefreshIcon } from "./icons";
import { Badge, Button, IconButton, Shimmer } from "./ui";

interface HistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  items: SessionSummary[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onSelect: (sessionId: string) => void;
  activeId: string | null;
}

export function HistoryDrawer({
  open,
  onClose,
  items,
  loading,
  error,
  onRefresh,
  onSelect,
  activeId,
}: HistoryDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <>
          <motion.div
            key="backdrop"
            className="fixed inset-0 z-40 bg-ink/25"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />
          <motion.aside
            key="drawer"
            role="dialog"
            aria-label="Session history"
            className="fixed inset-y-0 right-0 z-50 flex w-[430px] max-w-full flex-col border-l border-edge bg-white shadow-pop"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.24, ease: "easeOut" }}
          >
            <header className="flex h-[60px] shrink-0 items-center justify-between border-b border-edge px-4">
              <div className="flex items-center gap-2 text-[15px] font-semibold text-ink">
                <History className="h-4 w-4 text-brand-500" />
                Session history
              </div>
              <div className="flex items-center gap-2">
                <IconButton label="Refresh history" onClick={onRefresh}>
                  <RefreshIcon className="h-4 w-4" />
                </IconButton>
                <IconButton label="Close history" onClick={onClose}>
                  <CloseIcon className="h-4 w-4" />
                </IconButton>
              </div>
            </header>

            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              {loading && items.length === 0 ? (
                <div className="space-y-3" aria-busy="true">
                  {Array.from({ length: 5 }, (_, index) => (
                    <div key={index} className="rounded-xl border border-edge p-4">
                      <Shimmer className="mb-3 h-4 w-32" />
                      <Shimmer className="mb-2 h-3.5 w-full" />
                      <Shimmer className="h-3.5 w-2/3" />
                    </div>
                  ))}
                </div>
              ) : error ? (
                <div className="rounded-xl border border-brand-200 bg-brand-50 p-4">
                  <p className="text-sm font-semibold text-brand-700">Could not load the history</p>
                  <p className="mt-1 text-[14px] text-ink">{error}</p>
                  <Button className="mt-3" size="sm" variant="secondary" onClick={onRefresh}>
                    Try again
                  </Button>
                </div>
              ) : items.length === 0 ? (
                <p className="px-2 py-10 text-center text-[14px] text-muted">
                  No saved runs yet. Press Run &amp; Trace and it will show up here.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {items.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => onSelect(item.id)}
                        className={cn(
                          "w-full rounded-xl border p-4 text-left transition-colors duration-150 hover:border-brand-300 hover:bg-brand-50",
                          item.id === activeId ? "border-brand-500 bg-brand-50" : "border-edge bg-white",
                        )}
                      >
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Badge tone={item.success ? "success" : "danger"}>
                              {item.success ? "Success" : "Failed"}
                            </Badge>
                            <span className="text-[13px] text-muted">{item.step_count} steps</span>
                          </div>
                          <span className="text-[13px] text-muted" title={formatDateTime(item.created_at)}>
                            {timeAgo(item.created_at)}
                          </span>
                        </div>
                        <p className="line-clamp-2 break-words font-mono text-[13px] text-ink">
                          {item.code_preview || "(empty)"}
                        </p>
                        <p className="mt-2 text-[13px] font-medium text-brand-600">Replay this run</p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </motion.aside>
        </>
      ) : null}
    </AnimatePresence>
  );
}
