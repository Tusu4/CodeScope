import { useCallback, useEffect, useState } from "react";
import { checkHealth } from "../api/client";

export type BackendStatus = "checking" | "online" | "offline";

/** Pings GET /health on mount and every few seconds so the header always tells the truth. */
export function useBackendHealth(intervalMs = 15_000) {
  const [status, setStatus] = useState<BackendStatus>("checking");

  const check = useCallback(async () => {
    try {
      await checkHealth();
      setStatus("online");
    } catch {
      setStatus("offline");
    }
  }, []);

  useEffect(() => {
    void check();
    const id = window.setInterval(() => void check(), intervalMs);
    return () => window.clearInterval(id);
  }, [check, intervalMs]);

  return { status, recheck: check };
}
