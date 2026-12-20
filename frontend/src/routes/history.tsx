import { useQueryClient } from "@tanstack/react-query";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Bookmark, Check, Clock3, Pencil, RefreshCw, Trash2, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { DemoBadge } from "@/components/RiskBadge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";
import { analysisQueryKey, useJourneySession, type JourneySession } from "@/lib/journeySession";
import {
  deleteSavedJourney,
  getSavedResult,
  renameSavedJourney,
  useSavedJourneys,
  type SavedJourney,
} from "@/lib/savedJourneys";
import { useStartDemo } from "@/lib/useStartDemo";

export const Route = createFileRoute("/history")({
  head: () => ({
    meta: [
      { title: "Saved trips — FogGuard" },
      {
        name: "description",
        content:
          "Reopen journeys saved on this device or recalculate them with the latest forecast.",
      },
      { property: "og:title", content: "Saved trips — FogGuard" },
      {
        property: "og:description",
        content:
          "Reopen journeys saved on this device or recalculate them with the latest forecast.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: HistoryPage,
});

const MODE_LABEL: Record<string, string> = {
  car: "Car",
  motorcycle: "Motorcycle",
  walking: "Walking",
};

function SavedCard({ journey }: { journey: SavedJourney }) {
  const { setSession } = useJourneySession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(journey.name);
  const cached = getSavedResult(journey.id);

  const session: JourneySession = {
    mode: journey.mode,
    request: journey.request,
    savedId: journey.id,
  };

  const open = (recalculate: boolean) => {
    const key = analysisQueryKey(session);
    if (recalculate || !cached) {
      queryClient.removeQueries({ queryKey: key });
    } else {
      queryClient.setQueryData(key, cached.result, {
        updatedAt: new Date(cached.analysedAt).getTime(),
      });
    }
    setSession(session);
    void navigate({ to: "/journey" });
  };

  const commitName = () => {
    const trimmed = name.trim();
    if (trimmed) renameSavedJourney(journey.id, trimmed);
    else setName(journey.name);
    setEditing(false);
  };

  return (
    <li className="surface p-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          {editing ? (
            <form
              className="flex items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                commitName();
              }}
            >
              <input
                autoFocus
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={80}
                aria-label="Trip name"
                className="h-10 min-w-0 flex-1 rounded-xl border bg-card px-3 text-base font-semibold outline-hidden focus:border-primary focus:ring-3 focus:ring-primary/15"
              />
              <Button
                type="submit"
                size="icon"
                className="size-10 rounded-xl"
                aria-label="Save name"
              >
                <Check />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-10 rounded-xl"
                aria-label="Cancel renaming"
                onClick={() => {
                  setName(journey.name);
                  setEditing(false);
                }}
              >
                <X />
              </Button>
            </form>
          ) : (
            <div className="flex items-center gap-2">
              <h2 className="truncate text-lg font-semibold tracking-tight">{journey.name}</h2>
              <button
                type="button"
                onClick={() => setEditing(true)}
                aria-label={`Rename ${journey.name}`}
                className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                <Pencil className="size-3.5" />
              </button>
            </div>
          )}
          <p className="mt-1 text-sm text-muted-foreground tabular-nums">
            {journey.request.origin.name} → {journey.request.destination.name} · leave{" "}
            {formatDateTime(journey.request.departure_time, journey.request.timezone)} ·{" "}
            {MODE_LABEL[journey.request.travel_mode] ?? journey.request.travel_mode}
          </p>
          <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground tabular-nums">
            <Clock3 className="size-3.5" aria-hidden="true" />
            {cached ? `Last analysed ${formatDateTime(cached.analysedAt)}` : "No saved analysis"}
          </p>
        </div>
        {journey.mode === "demo" && <DemoBadge />}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={() => open(false)} className="h-10 rounded-xl px-4">
          Open
        </Button>
        <Button variant="outline" onClick={() => open(true)} className="h-10 rounded-xl px-4">
          <RefreshCw />
          Recalculate
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" className="ml-auto h-10 rounded-xl px-3 text-muted-foreground">
              <Trash2 />
              Delete
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete “{journey.name}”?</AlertDialogTitle>
              <AlertDialogDescription>
                The trip and its saved analysis will be removed from this device.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep trip</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  deleteSavedJourney(journey.id);
                  toast.success("Trip deleted.");
                }}
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </li>
  );
}

function HistoryPage() {
  const { items, ready } = useSavedJourneys();
  const startDemo = useStartDemo();

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:py-14">
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Saved trips</h1>
      <p className="mt-2 text-muted-foreground">
        Trips are stored on this device only. No account is needed.
      </p>

      {ready && items.length === 0 && (
        <div className="surface mt-8 flex flex-col items-center px-6 py-14 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl border bg-background">
            <Bookmark className="size-5 text-muted-foreground" aria-hidden="true" />
          </span>
          <h2 className="mt-4 text-lg font-semibold">No saved trips yet</h2>
          <p className="mt-1 max-w-sm text-sm leading-6 text-muted-foreground">
            Analyse a journey and choose Save trip to keep it here for later.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button asChild className="h-11 rounded-xl px-5">
              <Link to="/">Plan a journey</Link>
            </Button>
            <Button variant="outline" onClick={startDemo} className="h-11 rounded-xl px-5">
              Explore demo journey
            </Button>
          </div>
        </div>
      )}

      {items.length > 0 && (
        <ul className="mt-8 space-y-4">
          {items.map((journey) => (
            <SavedCard key={journey.id} journey={journey} />
          ))}
        </ul>
      )}
    </div>
  );
}
