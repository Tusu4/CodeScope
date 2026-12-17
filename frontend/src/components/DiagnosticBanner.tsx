import { motion } from "framer-motion";
import type { ExecutionError } from "../api/types";
import { SparkIcon } from "./icons";
import { AlertIcon, Button } from "./ui";
import { cn } from "../lib/cn";

const HINTS: Record<string, string> = {
  SyntaxError: "Python could not read this code. Look for a missing colon, bracket or quote.",
  IndentationError: "The indentation does not match the block above it.",
  TabError: "Tabs and spaces are mixed in the indentation.",
  SecurityViolationError:
    "This program uses something that is blocked for safety (for example os, sys, open or eval).",
  ZeroDivisionError: "A number was divided by zero.",
  IndexError: "The code asked for a list position that does not exist.",
  KeyError: "The code looked up a dictionary key that is not there.",
  NameError: "A variable or function is used before it is defined (or misspelled).",
  TypeError: "An operation was used on a value of the wrong type.",
  ValueError: "A function received a value of the right type but an unusable content.",
  RecursionError: "Recursion went too deep. Check the base case.",
  StepLimitExceeded:
    "The run was stopped after the maximum number of steps. Look for a loop that never ends, or recursion without a base case.",
  SandboxTimeout: "The program ran longer than the time limit and was stopped.",
  SandboxMemoryLimit: "The program tried to use more memory than the sandbox allows.",
  MemoryError: "The program tried to use more memory than is available.",
  SandboxUnavailable:
    "The sandbox could not start. Start Docker Desktop, or run the backend with SANDBOX_ENABLED=false.",
  SandboxImageMissing:
    "Build the sandbox image: docker build -f Dockerfile.sandbox -t codescope-sandbox:latest .",
};

interface DiagnosticBannerProps {
  error: ExecutionError;
  canDiagnose: boolean;
  diagnosing: boolean;
  onDiagnose: () => void;
}

export function DiagnosticBanner({ error, canDiagnose, diagnosing, onDiagnose }: DiagnosticBannerProps) {
  const environment = error.type.startsWith("Sandbox");
  const hint = HINTS[error.type];

  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      role="alert"
      className={cn(
        "shrink-0 rounded-xl border p-4",
        environment ? "border-amber-200 bg-amber-50" : "border-red-200 bg-red-50",
      )}
    >
      <div className="flex gap-3">
        <AlertIcon
          className={cn("mt-0.5 h-5 w-5 shrink-0", environment ? "text-amber-600" : "text-red-600")}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn("text-sm font-semibold", environment ? "text-amber-800" : "text-red-800")}>
              {error.type}
            </span>
            {error.line !== null ? (
              <span className="rounded-md bg-white px-2 py-0.5 text-[12px] font-semibold text-ink">
                Line {error.line}
              </span>
            ) : null}
          </div>
          <p className="mt-1 break-words text-[14px] text-ink">{error.message || "No details were provided."}</p>
          {hint ? <p className="mt-1 text-[13px] text-muted">{hint}</p> : null}
          {canDiagnose ? (
            <Button
              className="mt-3"
              variant="primary"
              size="sm"
              loading={diagnosing}
              onClick={onDiagnose}
              icon={<SparkIcon className="h-4 w-4" />}
            >
              Diagnose Error with AI
            </Button>
          ) : null}
        </div>
      </div>
    </motion.div>
  );
}

interface NoticeBannerProps {
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
  onDismiss: () => void;
}

/** For problems that are not the user's program: backend down, request timed out, input too long. */
export function NoticeBanner({ title, message, actionLabel, onAction, onDismiss }: NoticeBannerProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      role="alert"
      className="shrink-0 rounded-xl border border-brand-200 bg-brand-50 p-4"
    >
      <div className="flex gap-3">
        <AlertIcon className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-brand-700">{title}</div>
          <p className="mt-1 break-words text-[14px] text-ink">{message}</p>
          <div className="mt-3 flex gap-2">
            {actionLabel && onAction ? (
              <Button variant="primary" size="sm" onClick={onAction}>
                {actionLabel}
              </Button>
            ) : null}
            <Button variant="ghost" size="sm" onClick={onDismiss}>
              Dismiss
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
