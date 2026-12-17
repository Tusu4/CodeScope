import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Braces, Check, ChevronDown, History, Layers, Play } from "lucide-react";
import type { Preset } from "../lib/presets";
import type { BackendStatus } from "../hooks/useBackendHealth";
import { cn } from "../lib/cn";
import { Badge, Button } from "./ui";

interface TopBarProps {
  presets: Preset[];
  activePreset: Preset | null;
  onSelectPreset: (preset: Preset) => void;
  onRun: () => void;
  running: boolean;
  onOpenHistory: () => void;
  backend: BackendStatus;
  onRecheck: () => void;
}

function PresetMenu({
  presets,
  active,
  onSelect,
}: {
  presets: Preset[];
  active: Preset | null;
  onSelect: (preset: Preset) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <Button
        variant="secondary"
        onClick={() => setOpen((current) => !current)}
        aria-haspopup="listbox"
        aria-expanded={open}
        icon={<Layers className="h-4 w-4 text-brand-500" />}
      >
        <span className="max-w-[170px] truncate">{active ? active.label : "DSA Presets"}</span>
        <ChevronDown
          className={cn("h-4 w-4 text-muted transition-transform duration-150", open && "rotate-180")}
        />
      </Button>

      <AnimatePresence>
        {open ? (
          <motion.div
            role="listbox"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="absolute left-0 top-full z-30 mt-2 max-h-[70vh] w-[360px] max-w-[88vw] overflow-y-auto rounded-xl border border-edge bg-white p-1.5 shadow-pop"
          >
            {presets.map((preset) => {
              const selected = active?.id === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    setOpen(false);
                    onSelect(preset);
                  }}
                  className={cn(
                    "flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition-colors duration-150 hover:bg-brand-50",
                    selected && "bg-brand-50",
                  )}
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center text-brand-500">
                    {selected ? <Check className="h-4 w-4" /> : null}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-ink">{preset.label}</span>
                      <Badge>{preset.tag}</Badge>
                    </span>
                    <span className="mt-0.5 block text-[13px] leading-snug text-muted">
                      {preset.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function BackendChip({ status, onRecheck }: { status: BackendStatus; onRecheck: () => void }) {
  const config = {
    checking: { dot: "bg-brand-400 animate-softpulse", label: "Connecting\u2026" },
    online: { dot: "bg-emerald-500", label: "Backend online" },
    offline: { dot: "bg-red-500", label: "Backend offline" },
  }[status];

  return (
    <button
      type="button"
      onClick={onRecheck}
      title="Click to re-check the backend connection"
      className="hidden items-center gap-2 rounded-lg px-2.5 py-1.5 text-[13px] text-muted transition-colors duration-150 hover:bg-brand-50 md:flex"
    >
      <span className={cn("h-2 w-2 rounded-full", config.dot)} />
      {config.label}
    </button>
  );
}

export function TopBar({
  presets,
  activePreset,
  onSelectPreset,
  onRun,
  running,
  onOpenHistory,
  backend,
  onRecheck,
}: TopBarProps) {
  return (
    <header className="relative z-20 flex h-[60px] shrink-0 items-center justify-between gap-3 border-b border-edge bg-white px-4">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500 text-white shadow-sm">
            <Braces className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <div className="text-[17px] font-semibold tracking-tight text-ink">CodeScope</div>
            <div className="hidden text-[12px] text-muted sm:block">See your code think</div>
          </div>
        </div>
        <PresetMenu presets={presets} active={activePreset} onSelect={onSelectPreset} />
      </div>

      <div className="flex items-center gap-2">
        <BackendChip status={backend} onRecheck={onRecheck} />
        <Button variant="secondary" onClick={onOpenHistory} icon={<History className="h-4 w-4 text-brand-500" />}>
          <span className="hidden sm:inline">History</span>
        </Button>
        <Button
          variant="primary"
          onClick={onRun}
          loading={running}
          icon={<Play className="h-4 w-4" />}
          title="Run and trace (Ctrl+Enter)"
        >
          Run &amp; Trace
          <kbd className="ml-1 hidden rounded-md bg-white/20 px-1.5 py-0.5 text-[11px] font-medium lg:inline">
            Ctrl+&crarr;
          </kbd>
        </Button>
      </div>
    </header>
  );
}
