import { useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";

import { DEMO_SESSION, useJourneySession } from "@/lib/journeySession";

/** Opens the Delhi → Agra sample journey. */
export function useStartDemo() {
  const { setSession } = useJourneySession();
  const navigate = useNavigate();
  return useCallback(() => {
    setSession(DEMO_SESSION);
    void navigate({ to: "/journey" });
  }, [setSession, navigate]);
}
