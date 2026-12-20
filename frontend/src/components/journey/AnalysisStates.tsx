import { Link } from "@tanstack/react-router";
import { Check, CloudOff, Loader2, MapPinned, RefreshCw, TriangleAlert } from "lucide-react";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ApiError } from "@/services/api";

function Centered({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-12rem)] max-w-md flex-col items-center justify-center px-4 py-16 text-center">
      {children}
    </div>
  );
}

const STAGES = [
  "Finding the route",
  "Checking forecast conditions",
  "Comparing departure windows",
  "Preparing your recommendation",
];

/**
 * The service answers in a single request, so these steps describe the order of
 * work rather than measured progress. No percentages are shown.
 */
export function AnalysisProgress({ route }: { route: string }) {
  const [step, setStep] = useState(0);

  useEffect(() => {
    const timers = [1400, 3400, 6000].map((delay, index) =>
      setTimeout(() => setStep(index + 1), delay),
    );
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <Centered>
      <p className="text-sm font-medium text-muted-foreground">{route}</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight">Analysing your journey</h1>
      <ol className="mt-8 w-full space-y-1 text-left" role="status" aria-live="polite">
        {STAGES.map((stage, index) => {
          const done = index < step;
          const current = index === step;
          return (
            <li
              key={stage}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors",
                current && "bg-card font-medium shadow-soft",
                !done && !current && "text-muted-foreground",
              )}
            >
              <span className="flex size-5 shrink-0 items-center justify-center">
                {done ? (
                  <Check className="size-4 text-risk-lower" aria-hidden="true" />
                ) : current ? (
                  <Loader2 className="size-4 animate-spin text-primary" aria-hidden="true" />
                ) : (
                  <span className="size-1.5 rounded-full bg-border" aria-hidden="true" />
                )}
              </span>
              {stage}
            </li>
          );
        })}
      </ol>
    </Centered>
  );
}

function errorDetail(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.kind === "timeout") {
      return "The request timed out before the analysis service replied. The forecast providers may be slow right now.";
    }
    if (error.kind === "network") {
      return "The analysis service couldn't be reached. Check your connection, or that the service is running.";
    }
    if (error.kind === "invalid_response") {
      return "The analysis service replied, but the forecast was incomplete and can't be shown.";
    }
    if (error.status === 404) return "No route or forecast was found for this journey.";
    if (error.status === 422 || error.status === 400) {
      return `The service couldn't accept these journey details. ${error.message}`;
    }
    return error.message;
  }
  return "Something unexpected went wrong while requesting the analysis.";
}

function isInputError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    error.kind === "http" &&
    (error.status === 400 || error.status === 422)
  );
}

export function AnalysisUnavailable({
  error,
  onRetry,
  onDemo,
  retrying,
}: {
  error: unknown;
  onRetry: () => void;
  onDemo: () => void;
  retrying: boolean;
}) {
  const inputError = isInputError(error);
  return (
    <Centered>
      <span className="flex size-12 items-center justify-center rounded-2xl border bg-card shadow-soft">
        {inputError ? (
          <TriangleAlert className="size-5 text-risk-moderate" aria-hidden="true" />
        ) : (
          <CloudOff className="size-5 text-muted-foreground" aria-hidden="true" />
        )}
      </span>
      <h1 className="mt-5 text-2xl font-semibold tracking-tight">
        {inputError ? "Check your journey details" : "Live analysis is currently unavailable."}
      </h1>
      <p role="alert" className="mt-2 text-sm leading-6 text-muted-foreground">
        {errorDetail(error)}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {inputError ? (
          <Button asChild className="h-11 rounded-xl px-5">
            <Link to="/">Edit journey details</Link>
          </Button>
        ) : (
          <Button onClick={onRetry} disabled={retrying} className="h-11 rounded-xl px-5">
            <RefreshCw className={cn(retrying && "animate-spin")} />
            Retry
          </Button>
        )}
        <Button variant="outline" onClick={onDemo} className="h-11 rounded-xl px-5">
          Explore demo journey
        </Button>
      </div>
      {!inputError && (
        <Link
          to="/"
          className="mt-4 text-sm font-medium text-primary underline-offset-4 hover:underline"
        >
          Edit journey details
        </Link>
      )}
      <p className="mt-6 text-xs text-muted-foreground">
        Sample data is never shown in place of a live forecast.
      </p>
    </Centered>
  );
}

export function NoJourney({ onDemo }: { onDemo: () => void }) {
  return (
    <Centered>
      <span className="flex size-12 items-center justify-center rounded-2xl border bg-card shadow-soft">
        <MapPinned className="size-5 text-muted-foreground" aria-hidden="true" />
      </span>
      <h1 className="mt-5 text-2xl font-semibold tracking-tight">No journey to show yet</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        Plan a journey to see visibility along your route, or open the sample journey.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button asChild className="h-11 rounded-xl px-5">
          <Link to="/">Plan a journey</Link>
        </Button>
        <Button variant="outline" onClick={onDemo} className="h-11 rounded-xl px-5">
          Explore demo journey
        </Button>
      </div>
    </Centered>
  );
}

export function ForecastUnavailable({ onRetry }: { onRetry: () => void }) {
  return (
    <Centered>
      <span className="flex size-12 items-center justify-center rounded-2xl border bg-card shadow-soft">
        <CloudOff className="size-5 text-muted-foreground" aria-hidden="true" />
      </span>
      <h1 className="mt-5 text-2xl font-semibold tracking-tight">Forecast unavailable</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        The route was found, but no forecast came back for any departure time. Forecasts usually
        cover the next few days only.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button onClick={onRetry} className="h-11 rounded-xl px-5">
          <RefreshCw />
          Retry
        </Button>
        <Button asChild variant="outline" className="h-11 rounded-xl px-5">
          <Link to="/">Edit journey</Link>
        </Button>
      </div>
    </Centered>
  );
}
