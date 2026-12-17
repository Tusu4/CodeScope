import { useCallback, useRef, useState } from "react";
import { ApiError, isAbortError, listSessions } from "../api/client";
import type { SessionSummary } from "../api/types";

/** Session history for the drawer (GET /sessions). */
export function useSessions() {
  const [items, setItems] = useState<SessionSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setLoading(true);
    setError(null);
    try {
      setItems(await listSessions(30, 0, controller.signal));
      setLoading(false);
    } catch (caught) {
      if (isAbortError(caught)) return;
      setError(caught instanceof ApiError ? caught.message : "Could not load the history.");
      setLoading(false);
    }
  }, []);

  return { items, loading, error, refresh };
}
