import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { RiskDot } from "@/components/RiskBadge";
import { RISK_META, RISK_ORDER } from "@/lib/risk";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/methodology")({
  head: () => ({
    meta: [
      { title: "How FogGuard works — methodology" },
      {
        name: "description",
        content:
          "How FogGuard finds your route, collects time-aware forecasts, scores fog risk and compares departure times.",
      },
      { property: "og:title", content: "How FogGuard works — methodology" },
      {
        property: "og:description",
        content:
          "How FogGuard finds your route, collects time-aware forecasts, scores fog risk and compares departure times.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: MethodologyPage,
});

const STAGES = [
  {
    number: "01",
    title: "Route identification",
    text: "Your start and destination are matched to a road route. The route is split into stretches, each with a checkpoint, and the travel time to every checkpoint is estimated for your travel mode.",
  },
  {
    number: "02",
    title: "Time-aware weather collection",
    text: "For every checkpoint, the forecast is read for the hour you're expected to be there. Leave Delhi at 6 AM and reach Mathura at 8 AM, and it's Mathura's 8 AM forecast that counts, not its weather right now.",
  },
  {
    number: "03",
    title: "Risk calculation",
    text: "Visibility drives the score from 0 to 100. Humidity, the temperature–dew point spread and fog weather codes can add up to 10 points. The stretch scores are then combined into one score for the journey.",
  },
  {
    number: "04",
    title: "Departure-time optimization",
    text: "The same calculation is repeated for a series of later departures. Times that would miss your arrival deadline are marked as unsuitable, and the remaining ones are compared to find a recommended window.",
  },
] as const;

/** Checkpoint positions along the illustrative route. */
const NODES = [
  { x: 40, y: 150, time: "06:00", level: "moderate" },
  { x: 130, y: 96, time: "06:50", level: "severe" },
  { x: 230, y: 124, time: "07:45", level: "high" },
  { x: 330, y: 66, time: "08:35", level: "moderate" },
  { x: 420, y: 92, time: "09:15", level: "lower" },
] as const;

const BARS = [78, 70, 58, 40, 24, 18, 17];

function Illustration({ stage }: { stage: number }) {
  return (
    <svg
      viewBox={stage === 3 ? "0 0 460 262" : "0 0 460 200"}
      className="w-full"
      role="img"
      aria-label={`Illustration of stage ${stage + 1}: ${STAGES[stage]?.title ?? ""}`}
    >
      {/* Route */}
      {NODES.slice(0, -1).map((node, index) => {
        const next = NODES[index + 1];
        if (!next) return null;
        return (
          <line
            key={node.time}
            x1={node.x}
            y1={node.y}
            x2={next.x}
            y2={next.y}
            strokeWidth="7"
            strokeLinecap="round"
            stroke={stage >= 2 ? RISK_META[node.level].cssVar : "var(--primary)"}
            opacity={stage === 3 ? 0.35 : 1}
            style={{ transition: "stroke 0.4s ease, opacity 0.4s ease" }}
          />
        );
      })}
      {NODES.map((node, index) => (
        <g key={node.time}>
          <circle
            cx={node.x}
            cy={node.y}
            r={index === 0 || index === NODES.length - 1 ? 9 : 6}
            fill="var(--card)"
            stroke="var(--foreground)"
            strokeWidth="2.5"
          />
          {stage >= 1 && stage < 3 && (
            <g>
              <rect
                x={node.x - 23}
                y={node.y - 34}
                width="46"
                height="19"
                rx="9.5"
                fill="var(--card)"
                stroke="var(--border)"
              />
              <text
                x={node.x}
                y={node.y - 20.5}
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="var(--foreground)"
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {node.time}
              </text>
            </g>
          )}
        </g>
      ))}
      <text x="40" y="178" textAnchor="middle" fontSize="11" fill="var(--muted-foreground)">
        Start
      </text>
      <text x="420" y="120" textAnchor="middle" fontSize="11" fill="var(--muted-foreground)">
        Destination
      </text>

      {/* Departure comparison */}
      {stage === 3 && (
        <g>
          {BARS.map((value, index) => {
            const height = value * 0.6;
            const level =
              value < 25 ? "lower" : value < 50 ? "moderate" : value < 75 ? "high" : "severe";
            return (
              <rect
                key={index}
                x={150 + index * 24}
                y={250 - height}
                width="16"
                height={height}
                rx="3"
                fill={RISK_META[level].cssVar}
                stroke={index === 4 ? "var(--foreground)" : "none"}
                strokeWidth="2"
              />
            );
          })}
          <text
            x="254"
            y="192"
            textAnchor="middle"
            fontSize="11"
            fontWeight="600"
            fill="var(--foreground)"
          >
            Recommended
          </text>
          <text x="140" y="248" textAnchor="end" fontSize="11" fill="var(--muted-foreground)">
            Earlier
          </text>
          <text x="324" y="248" fontSize="11" fill="var(--muted-foreground)">
            Later
          </text>
        </g>
      )}
    </svg>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="border-t pt-8">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      <div className="mt-3 space-y-3 text-[15px] leading-7 text-muted-foreground">{children}</div>
    </section>
  );
}

function MethodologyPage() {
  const [stage, setStage] = useState(0);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:py-14">
      <p className="text-sm font-medium text-primary">How it works</p>
      <h1 className="mt-2 max-w-2xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
        A forecast for where you'll be, when you'll be there.
      </h1>
      <p className="mt-4 max-w-2xl text-lg leading-8 text-muted-foreground">
        FogGuard looks at conditions along your whole route at your estimated arrival times, then
        compares departure times so you can choose when to leave.
      </p>

      <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
        <ol className="space-y-2" aria-label="Stages">
          {STAGES.map((item, index) => {
            const active = index === stage;
            return (
              <li key={item.number}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStage(index)}
                  className={cn(
                    "w-full rounded-2xl border p-4 text-left transition-colors",
                    active ? "bg-card shadow-soft" : "border-transparent hover:bg-secondary",
                  )}
                >
                  <span className="flex items-baseline gap-3">
                    <span
                      className={cn(
                        "font-mono text-sm tabular-nums",
                        active ? "text-primary" : "text-muted-foreground",
                      )}
                    >
                      {item.number}
                    </span>
                    <span className="text-base font-semibold">{item.title}</span>
                  </span>
                  {active && (
                    <span className="mt-2 block pl-9 text-sm leading-6 text-muted-foreground">
                      {item.text}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>
        <div className="surface p-4 sm:p-6 lg:sticky lg:top-24">
          <Illustration stage={stage} />
          <p className="mt-2 text-center text-xs text-muted-foreground">
            Illustration only. Times and colours are examples, not a forecast.
          </p>
        </div>
      </div>

      <div className="mt-14 grid gap-10 lg:grid-cols-2">
        <Section title="Risk categories">
          <p>
            The score is an experimental planning indicator for comparing departure times. It is not
            a probability of an accident.
          </p>
          <ul className="space-y-2 text-foreground">
            {RISK_ORDER.map((level) => (
              <li key={level} className="flex items-center gap-3 text-sm">
                <RiskDot level={level} className="size-2.5" />
                <span className="w-20 font-medium">{RISK_META[level].label}</span>
                <span className="text-muted-foreground tabular-nums">
                  {level === "unknown"
                    ? "Forecast missing for this stretch"
                    : RISK_META[level].range}
                </span>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Data sources">
          <p>
            Routes, place search and forecasts come from the FogGuard analysis service. Every
            analysis lists the sources it used and when the forecast was retrieved, at the bottom of
            the journey page.
          </p>
          <p>
            Map tiles are from OpenStreetMap, © OpenStreetMap contributors. The sample journey uses
            a fixed dataset bundled with the app and is always labelled “Demo data”.
          </p>
        </Section>

        <Section title="Where analysis runs">
          <p>
            The analysis runs in a separate Python service. It can run locally or be deployed on AWS
            using Lambda, API Gateway and an optional DynamoDB forecast cache. This app sends it
            your journey details over a REST API and receives the route, the forecast for every
            checkpoint and the compared departure times in one reply, so moving the time slider
            needs no further requests.
          </p>
          <p>
            The status indicator in the top bar shows whether the service can be reached. If it
            can't, live analysis is paused. Sample data is never shown in its place.
          </p>
        </Section>

        <Section title="Forecast limitations">
          <p>
            Fog is local and hard to predict. It can form or lift within minutes and vary over a few
            hundred metres, which weather models can't fully resolve. Model forecasts are labelled
            separately from measured observations.
          </p>
          <p>
            Arrival times are estimates and don't account for traffic, stops or closures. Where a
            forecast is missing, the stretch is shown as “No data” rather than filled in.
          </p>
        </Section>

        <Section title="Privacy">
          <p>
            No account is needed. Saved trips and your theme choice stay in this browser's storage
            and can be deleted from Saved Trips at any time.
          </p>
          <p>
            Your start, destination and travel times are sent to the analysis service only when you
            search for a place or analyse a journey. Your current location is read only when you
            press “Use current location”.
          </p>
        </Section>

        <Section title="Disclaimer">
          <p className="rounded-2xl border bg-card p-4 text-foreground">
            FogGuard provides forecast-based planning estimates. Conditions may change rapidly.
            Always follow official weather advisories, road restrictions and actual driving
            conditions.
          </p>
        </Section>
      </div>
    </div>
  );
}
