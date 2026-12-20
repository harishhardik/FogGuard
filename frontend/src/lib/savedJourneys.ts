import { useCallback, useEffect, useState } from "react";

import type { JourneySession } from "@/lib/journeySession";
import type { DataMode, JourneyAnalysis, JourneyRequest } from "@/types/journey";

/** Journey inputs. Cached results are stored under a separate key per journey. */
export interface SavedJourney {
  id: string;
  name: string;
  mode: DataMode;
  request: JourneyRequest;
  savedAt: string;
}

export interface SavedResult {
  analysedAt: string;
  result: JourneyAnalysis;
}

const LIST_KEY = "fogguard.saved.v1";
const RESULT_PREFIX = "fogguard.result.v1.";
const CHANGE_EVENT = "fogguard:saved-changed";

function read<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function notify() {
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function listSavedJourneys(): SavedJourney[] {
  const list = read<SavedJourney[]>(LIST_KEY);
  return Array.isArray(list) ? list : [];
}

export function getSavedResult(id: string): SavedResult | null {
  return read<SavedResult>(`${RESULT_PREFIX}${id}`);
}

export function setSavedResult(id: string, result: JourneyAnalysis, analysedAt: string): void {
  write(`${RESULT_PREFIX}${id}`, { analysedAt, result } satisfies SavedResult);
  notify();
}

export function saveJourney(
  session: JourneySession,
  result: JourneyAnalysis,
  analysedAt: string,
): SavedJourney | null {
  const entry: SavedJourney = {
    id: crypto.randomUUID(),
    name: `${session.request.origin.name} → ${session.request.destination.name}`,
    mode: session.mode,
    request: session.request,
    savedAt: new Date().toISOString(),
  };
  if (!write(LIST_KEY, [entry, ...listSavedJourneys()])) return null;
  write(`${RESULT_PREFIX}${entry.id}`, { analysedAt, result } satisfies SavedResult);
  notify();
  return entry;
}

export function renameSavedJourney(id: string, name: string): void {
  write(
    LIST_KEY,
    listSavedJourneys().map((entry) => (entry.id === id ? { ...entry, name } : entry)),
  );
  notify();
}

export function deleteSavedJourney(id: string): void {
  write(
    LIST_KEY,
    listSavedJourneys().filter((entry) => entry.id !== id),
  );
  try {
    window.localStorage.removeItem(`${RESULT_PREFIX}${id}`);
  } catch {
    // Nothing else to clean up.
  }
  notify();
}

export function useSavedJourneys() {
  const [items, setItems] = useState<SavedJourney[]>([]);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(() => {
    setItems(listSavedJourneys());
    setReady(true);
  }, []);

  useEffect(() => {
    refresh();
    window.addEventListener(CHANGE_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(CHANGE_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [refresh]);

  return { items, ready };
}
