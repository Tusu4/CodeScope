import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "../lib/cn";

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent",
        className,
      )}
      aria-hidden="true"
    />
  );
}

export function AlertIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
  );
}

type ButtonVariant = "primary" | "secondary" | "ghost";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: "sm" | "md";
  loading?: boolean;
  icon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", loading = false, icon, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      disabled={disabled || loading}
      className={cn(
        "inline-flex select-none items-center justify-center gap-2 rounded-lg font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-55",
        size === "sm" ? "h-8 px-3 text-[13px]" : "h-10 px-4 text-sm",
        variant === "primary" &&
          "bg-brand-500 text-white shadow-sm hover:bg-brand-600 active:bg-brand-700",
        variant === "secondary" &&
          "border border-brand-200 bg-white text-ink hover:border-brand-300 hover:bg-brand-50",
        variant === "ghost" && "text-muted hover:bg-brand-50 hover:text-brand-600",
        className,
      )}
      {...rest}
    >
      {loading ? <Spinner /> : icon}
      {children}
    </button>
  );
});

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  active?: boolean;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, active = false, className, children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-45",
        active
          ? "border-brand-500 bg-brand-500 text-white hover:bg-brand-600"
          : "border-brand-200 bg-white text-ink hover:border-brand-300 hover:bg-brand-50",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});

export type BadgeTone = "brand" | "neutral" | "success" | "danger" | "warn";

const TONES: Record<BadgeTone, string> = {
  brand: "bg-brand-100 text-brand-700",
  neutral: "bg-[#F6EFE7] text-muted",
  success: "bg-emerald-50 text-emerald-700",
  danger: "bg-red-50 text-red-700",
  warn: "bg-amber-50 text-amber-700",
};

export function Badge({
  tone = "neutral",
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[12px] font-semibold leading-5",
        TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Calm warm skeleton block. Every loading state uses this instead of a blank screen. */
export function Shimmer({ className }: { className?: string }) {
  return <div className={cn("shimmer animate-shimmer rounded-md", className)} aria-hidden="true" />;
}

export function IndeterminateBar({ active, className }: { active: boolean; className?: string }) {
  if (!active) return <div className={cn("h-1 w-full", className)} />;
  return (
    <div
      className={cn("relative h-1 w-full overflow-hidden bg-brand-100", className)}
      role="progressbar"
      aria-label="Working"
    >
      <div className="absolute inset-y-0 left-0 w-[30%] animate-indeterminate rounded-md bg-brand-500" />
    </div>
  );
}

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <section
      className={cn(
        "flex min-h-0 flex-col overflow-hidden rounded-xl border border-edge bg-white shadow-card",
        className,
      )}
    >
      {children}
    </section>
  );
}

export function PanelHeader({
  icon,
  title,
  right,
}: {
  icon?: ReactNode;
  title: ReactNode;
  right?: ReactNode;
}) {
  return (
    <header className="flex min-h-[44px] shrink-0 items-center justify-between gap-3 border-b border-edge bg-canvas px-4 py-2">
      <div className="flex min-w-0 items-center gap-2 text-sm font-semibold text-ink">
        {icon ? <span className="text-brand-500">{icon}</span> : null}
        <span className="truncate">{title}</span>
      </div>
      {right ? <div className="flex shrink-0 items-center gap-2">{right}</div> : null}
    </header>
  );
}
