import { useQuery } from "@tanstack/react-query";
import { Link, createFileRoute } from "@tanstack/react-router";
import { Bookmark, BookmarkCheck, Pencil, RefreshCw, Share2, TriangleAlert } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import {
  AnalysisProgress,
  AnalysisUnavailable,
  ForecastUnavailable,
  NoJourney,
} from "@/components/journey/AnalysisStates";
import { DepartureChart } from "@/components/journey/DepartureChart";
import { DepartureSimulator } from "@/components/journey/DepartureSimulator";
import { RecommendationCard, RecommendationReasons } from "@/components/journey/RecommendationCard";
import { RouteTimeline } from "@/components/journey/RouteTimeline";
import { SegmentMetrics } from "@/components/journey/SegmentDetails";
import { LazyRouteMap } from "@/components/map/LazyRouteMap";
import { DemoBadge, RiskBadge } from "@/components/RiskBadge";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { formatDate, formatDateTime, formatDuration, formatTime } from "@/lib/format";
import {
  findOriginalCandidate,
  findRecommendedCandidate,
  journeySummary,
} from "@/lib/journeyInsights";
import {
  analysisQueryKey,
  fetchAnalysis,
  useJourneySession,
  type JourneySession,
} from "@/lib/journeySession";
import { saveJourney, setSavedResult } from "@/lib/savedJourneys";
import { useApiHealth } from "@/lib/useApiHealth";
import { useIsDesktop } from "@/lib/useIsDesktop";
import { useStartDemo } from "@/lib/useStartDemo";
import { cn } from "@/lib/utils";
import type { JourneyAnalysis } from "@/types/journey";

export const Route = createFileRoute("/journey")({
  head: () => ({
    meta: [
      { title: "Journey analysis — FogGuard" },
      {
        name: "description",
        content:
          "Route-level visibility forecast, fog risk by departure time and a recommended time to leave.",
      },
      { property: "og:title", content: "Journey analysis — FogGuard" },
      {
        property: "og:description",
        content:
          "Route-level visibility forecast, fog risk by departure time and a recommended time to leave.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: JourneyPage,
});

function JourneyPage() {
  const { session, ready, setSession } = useJourneySession();
  const { state: apiState } = useApiHealth();
  const startDemo = useStartDemo();

  const query = useQuery({
    queryKey: analysisQueryKey(session),
    queryFn: ({ signal }) => {
      if (!session) throw new Error("No journey selected");
      return fetchAnalysis(session, apiState === "online", signal);
    },
    enabled: ready && !!session && (session.mode === "live" || apiState !== "checking"),
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  const analysedAt = query.dataUpdatedAt ? new Date(query.dataUpdatedAt).toISOString() : null;

  // Keep the cached result of a saved trip in step with the latest analysis.
  useEffect(() => {
    if (session?.savedId && query.data && analysedAt) {
      setSavedResult(session.savedId, query.data, analysedAt);
    }
  }, [session?.savedId, query.data, analysedAt]);

  if (!ready) return <div className="min-h-[60dvh]" aria-busy="true" />;
  if (!session) return <NoJourney onDemo={startDemo} />;

  const routeName = `${session.request.origin.name} → ${session.request.destination.name}`;

  if (!query.data) {
    if (query.isError) {
      return (
        <AnalysisUnavailable
          error={query.error}
          retrying={query.isFetching}
          onRetry={() => void query.refetch()}
          onDemo={startDemo}
        />
      );
    }
    return <AnalysisProgress route={routeName} />;
  }

  if (query.data.candidates.length === 0) {
    return <ForecastUnavailable onRetry={() => void query.refetch()} />;
  }

  return (
    <Dashboard
      key={`${query.data.journey_id}-${query.data.generated_at}`}
      session={session}
      analysis={query.data}
      analysedAt={analysedAt}
      refreshing={query.isFetching}
      onRefresh={async () => {
        const result = await query.refetch();
        if (result.isError) {
          toast.error("Live analysis is currently unavailable.", {
            description: "Still showing the earlier forecast. Check its retrieval time below.",
          });
        } else {
          toast.success(session.mode === "demo" ? "Demo data reloaded." : "Forecast refreshed.");
        }
      }}
      onSaved={(savedId) => setSession({ ...session, savedId })}
    />
  );
}

interface DashboardProps {
  session: JourneySession;
  analysis: JourneyAnalysis;
  analysedAt: string | null;
  refreshing: boolean;
  onRefresh: () => Promise<void>;
  onSaved: (savedId: string) => void;
}

function Dashboard({
  session,
  analysis,
  analysedAt,
  refreshing,
  onRefresh,
  onSaved,
}: DashboardProps) {
  const timezone = analysis.timezone;
  const isDemo = analysis.data_mode === "demo";
  const isDesktop = useIsDesktop();

  const recommended = useMemo(() => findRecommendedCandidate(analysis), [analysis]);
  const original = useMemo(
    () => findOriginalCandidate(analysis, session.request),
    [analysis, session.request],
  );

  const [candidateId, setCandidateId] = useState<string>(
    recommended?.id ?? original?.id ?? analysis.candidates[0]?.id ?? "",
  );
  const [segmentId, setSegmentId] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const candidate =
    analysis.candidates.find((item) => item.id === candidateId) ?? analysis.candidates[0];
  if (!candidate) return null;
  const selectedSegment = candidate.segments.find((segment) => segment.id === segmentId) ?? null;

  const share = async () => {
    const text = journeySummary(analysis, session.request, candidate);
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Journey summary copied.", { description: "Paste it into a message or note." });
    } catch {
      toast.error("Couldn't copy the summary.", {
        description: "Your browser blocked clipboard access.",
      });
    }
  };

  const save = () => {
    const entry = saveJourney(session, analysis, analysedAt ?? new Date().toISOString());
    if (!entry) {
      toast.error("Couldn't save this trip.", {
        description: "Storage on this device is full or switched off.",
      });
      return;
    }
    onSaved(entry.id);
    toast.success("Trip saved on this device.", { description: "Find it under Saved Trips." });
  };

  const actionClass = "h-10 rounded-xl px-2.5 text-[13px]";

  return (
    <div className="lg:grid lg:h-[calc(100dvh-4rem)] lg:grid-cols-[minmax(0,38fr)_minmax(0,62fr)] lg:grid-rows-[auto_minmax(0,1fr)]">
      <header className="border-b bg-background px-4 py-4 sm:px-6 lg:col-start-1 lg:row-start-1 lg:border-r">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="min-w-0 text-2xl font-semibold tracking-tight sm:text-[28px]">
            {session.request.origin.name} <span className="text-muted-foreground">→</span>{" "}
            {session.request.destination.name}
          </h1>
          {isDemo && <DemoBadge />}
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground tabular-nums">
          <span>{analysis.route.distance_km.toFixed(1)} km</span>
          <span aria-hidden="true">|</span>
          <span>{formatDuration(analysis.route.duration_minutes)}</span>
          <span aria-hidden="true">|</span>
          <span>{formatDate(candidate.departure_time, timezone)}</span>
        </p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Button asChild variant="outline" className={actionClass}>
            <Link to="/">
              <Pencil />
              Edit journey
            </Link>
          </Button>
          <Button
            variant="outline"
            className={actionClass}
            onClick={save}
            disabled={!!session.savedId}
          >
            {session.savedId ? <BookmarkCheck /> : <Bookmark />}
            {session.savedId ? "Saved" : "Save trip"}
          </Button>
          <Button variant="outline" className={actionClass} onClick={() => void share()}>
            <Share2 />
            Share
          </Button>
          <Button
            variant="outline"
            className={actionClass}
            onClick={() => void onRefresh()}
            disabled={refreshing}
          >
            <RefreshCw className={cn(refreshing && "animate-spin")} />
            Refresh forecast
          </Button>
        </div>
      </header>

      <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <LazyRouteMap
          className="h-[46dvh] min-h-[320px] w-full lg:h-full"
          segments={candidate.segments}
          routeKey={`${analysis.journey_id}-${analysis.generated_at}`}
          timezone={timezone}
          selectedId={segmentId}
          onSelect={(id) => {
            setSegmentId(id);
            if (id && !isDesktop) setSheetOpen(true);
          }}
          caption={`Departure ${formatTime(candidate.departure_time, timezone)}`}
          demo={isDemo}
          wheelZoom={isDesktop}
          floatingCardClassName="hidden lg:block"
        />
      </div>

      <div className="space-y-4 bg-background px-4 py-4 sm:px-6 lg:col-start-1 lg:row-start-2 lg:overflow-y-auto lg:border-r">
        {analysis.warnings.length > 0 && (
          <ul className="space-y-2">
            {analysis.warnings.map((warning) => (
              <li
                key={warning}
                className="flex gap-2 rounded-xl border border-risk-moderate/35 bg-risk-moderate/10 px-3 py-2.5 text-sm leading-5"
              >
                <TriangleAlert
                  className="mt-0.5 size-4 shrink-0 text-risk-moderate"
                  aria-hidden="true"
                />
                {warning}
              </li>
            ))}
          </ul>
        )}

        <RecommendationCard
          recommendation={analysis.recommendation}
          recommended={recommended}
          original={original}
          timezone={timezone}
          isShowingRecommended={candidate.id === recommended?.id}
          onShowRecommended={() => recommended && setCandidateId(recommended.id)}
        />
        <DepartureSimulator
          candidates={analysis.candidates}
          selected={candidate}
          original={original}
          recommendedId={recommended?.id ?? null}
          deadline={session.request.arrival_deadline}
          timezone={timezone}
          onSelect={setCandidateId}
        />
        <RecommendationReasons
          reasons={analysis.recommendation.reasons}
          recommended={recommended}
          timezone={timezone}
        />
        <DepartureChart
          candidates={analysis.candidates}
          selectedId={candidate.id}
          recommendedId={recommended?.id ?? null}
          timezone={timezone}
          onSelect={setCandidateId}
        />
        <RouteTimeline
          segments={candidate.segments}
          timezone={timezone}
          selectedId={segmentId}
          onSelect={setSegmentId}
        />

        <section
          aria-labelledby="data-title"
          className="px-1 pb-4 text-xs leading-5 text-muted-foreground"
        >
          <h2 id="data-title" className="text-xs font-semibold text-foreground">
            About this data
          </h2>
          <p className="mt-1">
            {isDemo
              ? "Sample data for demonstration. It is not a forecast for any real day."
              : `Forecast retrieved ${formatDateTime(analysis.generated_at, timezone)}.`}
            {analysedAt && !isDemo ? ` Loaded here ${formatDateTime(analysedAt)}.` : ""} Readings
            are model forecasts unless marked as measured observations.
          </p>
          {analysis.sources.length > 0 && (
            <p className="mt-1">
              Sources:{" "}
              {analysis.sources.map((source, index) => {
                const name = typeof source === "string" ? source : source.name;
                const url = typeof source === "string" ? undefined : source.url;
                return (
                  <span key={name}>
                    {index > 0 && ", "}
                    {url ? (
                      <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-foreground underline-offset-4 hover:underline"
                      >
                        {name}
                      </a>
                    ) : (
                      name
                    )}
                  </span>
                );
              })}
            </p>
          )}
          <p className="mt-1">
            Conditions may change rapidly. Always follow official weather advisories, road
            restrictions and actual driving conditions.
          </p>
        </section>
      </div>

      <Drawer open={sheetOpen && !!selectedSegment && !isDesktop} onOpenChange={setSheetOpen}>
        <DrawerContent>
          {selectedSegment && (
            <div className="mx-auto w-full max-w-lg px-4 pb-8">
              <DrawerHeader className="px-0 text-left">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <DrawerTitle>{selectedSegment.name}</DrawerTitle>
                    <DrawerDescription className="tabular-nums">
                      Expected arrival {formatTime(selectedSegment.eta, timezone)}
                    </DrawerDescription>
                  </div>
                  <RiskBadge level={selectedSegment.risk_level} />
                </div>
              </DrawerHeader>
              {selectedSegment.data_quality === "unavailable" ? (
                <p className="text-sm text-muted-foreground">
                  No forecast is available for this checkpoint at this time.
                </p>
              ) : (
                <SegmentMetrics segment={selectedSegment} timezone={timezone} />
              )}
            </div>
          )}
        </DrawerContent>
      </Drawer>
    </div>
  );
}
