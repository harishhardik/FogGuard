import { createFileRoute } from "@tanstack/react-router";
import { Clock3, Route as RouteIcon, SlidersHorizontal } from "lucide-react";
import { useState } from "react";

import { LazyRouteMap } from "@/components/map/LazyRouteMap";
import { JourneyForm } from "@/components/planner/JourneyForm";
import { RiskBadge } from "@/components/RiskBadge";
import { DEMO_JOURNEY } from "@/data/demoJourney";
import { formatTime, formatVisibility } from "@/lib/format";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "FogGuard — See beyond the fog" },
      {
        name: "description",
        content:
          "Compare forecast visibility along your winter route at the time you'll reach each stretch, and find a better time to leave.",
      },
      { property: "og:title", content: "FogGuard — See beyond the fog" },
      {
        property: "og:description",
        content:
          "Compare forecast visibility along your winter route at the time you'll reach each stretch, and find a better time to leave.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

const POINTS = [
  {
    icon: Clock3,
    title: "Forecasts for when you arrive",
    text: "Each stretch is checked at the hour you're expected to reach it, not at the time you set off.",
  },
  {
    icon: RouteIcon,
    title: "Risk along the whole route",
    text: "See which parts of the road have reduced visibility, colour-coded on the map.",
  },
  {
    icon: SlidersHorizontal,
    title: "Compare departure times",
    text: "Slide through later departures to see how visibility and arrival time trade off.",
  },
];

function Home() {
  const candidates = DEMO_JOURNEY.candidates;
  const original = candidates[0];
  const recommended =
    candidates.find((candidate) => candidate.id === DEMO_JOURNEY.recommended_candidate_id) ??
    original;
  const [showRecommended, setShowRecommended] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const candidate = showRecommended ? recommended : original;

  return (
    <div className="mx-auto max-w-[1680px] px-4 pt-8 pb-16 sm:px-6 lg:px-8 lg:pt-12">
      <div className="grid gap-8 lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)] lg:gap-10 xl:grid-cols-[minmax(0,500px)_minmax(0,1fr)]">
        <section aria-labelledby="hero-title" className="min-w-0">
          <p className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
            <span className="size-1.5 rounded-full bg-cyan" aria-hidden="true" />
            Winter travel planning
          </p>
          <h1
            id="hero-title"
            className="mt-5 text-[2.75rem] leading-[1.02] font-semibold tracking-[-0.035em] text-balance sm:text-6xl xl:text-7xl"
          >
            See beyond
            <br />
            the{" "}
            <span className="bg-linear-to-r from-primary to-cyan bg-clip-text text-transparent">
              fog
            </span>
            .
          </h1>
          <p className="mt-5 max-w-md text-lg leading-7 text-muted-foreground">
            Compare visibility along your route and discover better times to travel.
          </p>
          <div className="mt-7">
            <JourneyForm />
          </div>
        </section>

        <section aria-label="Example route: Delhi to Agra" className="min-w-0">
          <LazyRouteMap
            className="h-[460px] rounded-[20px] border shadow-soft sm:h-[560px] lg:sticky lg:top-24 lg:h-[calc(100dvh-8rem)] lg:max-h-[900px] lg:min-h-[640px]"
            segments={candidate?.segments ?? []}
            routeKey={DEMO_JOURNEY.journey_id}
            timezone={DEMO_JOURNEY.timezone}
            selectedId={selectedId}
            onSelect={setSelectedId}
            demo
            wheelZoom={false}
            idleCard={
              original && recommended && candidate ? (
                <div className="w-52">
                  <p className="text-xs font-medium text-muted-foreground">
                    Delhi → Agra · leave at
                  </p>
                  <div
                    role="radiogroup"
                    aria-label="Departure time shown on the map"
                    className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg bg-secondary p-1"
                  >
                    {[original, recommended].map((option) => {
                      const checked = option.id === candidate.id;
                      return (
                        <button
                          key={option.id}
                          type="button"
                          role="radio"
                          aria-checked={checked}
                          onClick={() => setShowRecommended(option.id === recommended.id)}
                          className={cn(
                            "h-8 rounded-md text-xs font-semibold tabular-nums transition-colors",
                            checked ? "bg-card shadow-soft" : "text-muted-foreground",
                          )}
                        >
                          {formatTime(option.departure_time, DEMO_JOURNEY.timezone)}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-3 flex items-end justify-between gap-2">
                    <div>
                      <p className="text-[11px] text-muted-foreground">Lowest visibility</p>
                      <p className="text-2xl leading-7 font-semibold tracking-tight tabular-nums">
                        {formatVisibility(candidate.minimum_visibility_m)}
                      </p>
                    </div>
                    <RiskBadge level={candidate.risk_level} />
                  </div>
                </div>
              ) : null
            }
          />
        </section>
      </div>

      <ul className="mt-12 grid gap-6 border-t pt-8 sm:grid-cols-3 lg:mt-16">
        {POINTS.map((point) => (
          <li key={point.title} className="flex gap-3">
            <point.icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold">{point.title}</h2>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">{point.text}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
