import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

import { DEMO_JOURNEY, DEMO_REQUEST } from "@/data/demoJourney";
import { analyzeJourney, getDemoJourney } from "@/services/api";
import type { DataMode, JourneyAnalysis, JourneyRequest } from "@/types/journey";

/** The journey currently open on the analysis page. */
export interface JourneySession {
  mode: DataMode;
  request: JourneyRequest;
  savedId: string | null;
}

export const DEMO_SESSION: JourneySession = {
  mode: "demo",
  request: DEMO_REQUEST,
  savedId: null,
};

const STORAGE_KEY = "fogguard.session.v1";

export function analysisQueryKey(session: JourneySession | null) {
  return ["analysis", session?.mode ?? "none", session?.request ?? null] as const;
}

/**
 * Demo sessions use sample data only (the backend's /journeys/demo when it is
 * online, otherwise the bundled dataset). Live sessions never fall back to it.
 */
export async function fetchAnalysis(
  session: JourneySession,
  apiOnline: boolean,
  signal?: AbortSignal,
): Promise<JourneyAnalysis> {
  if (session.mode === "demo") {
    if (apiOnline) {
      try {
        return await getDemoJourney(signal);
      } catch {
        return DEMO_JOURNEY;
      }
    }
    return DEMO_JOURNEY;
  }
  return analyzeJourney(session.request, signal);
}

interface SessionContextValue {
  session: JourneySession | null;
  /** False until the stored session has been read in the browser. */
  ready: boolean;
  setSession: (session: JourneySession | null) => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function JourneySessionProvider({ children }: { children: ReactNode }) {
  const [session, setSessionState] = useState<JourneySession | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(STORAGE_KEY);
      if (raw) setSessionState(JSON.parse(raw) as JourneySession);
    } catch {
      // Storage can be unavailable in private windows.
    }
    setReady(true);
  }, []);

  const setSession = useCallback((next: JourneySession | null) => {
    setSessionState(next);
    try {
      if (next) window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      else window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage failures; the session still lives in memory.
    }
  }, []);

  const value = useMemo(() => ({ session, ready, setSession }), [session, ready, setSession]);
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useJourneySession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error("useJourneySession must be used inside JourneySessionProvider");
  return context;
}
