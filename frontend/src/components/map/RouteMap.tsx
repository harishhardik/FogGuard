import "leaflet/dist/leaflet.css";

import L from "leaflet";
import { Maximize2, Minimize2, Minus, Plus, Route, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from "react-leaflet";

import { SegmentSummary } from "@/components/journey/SegmentDetails";
import { DemoBadge } from "@/components/RiskBadge";
import { formatVisibility } from "@/lib/format";
import { RISK_META, RISK_ORDER, riskMeta } from "@/lib/risk";
import { cn } from "@/lib/utils";
import type { RouteSegment } from "@/types/journey";

import type { RouteMapProps } from "./types";

type LatLng = [number, number];

/** GeoJSON is [lng, lat]; Leaflet wants [lat, lng]. */
function toLatLngs(segment: RouteSegment): LatLng[] {
  return segment.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
}

const ORIGIN_ICON = L.divIcon({
  className: "fg-marker",
  iconSize: [28, 28],
  iconAnchor: [14, 14],
  html: `<span class="flex size-7 items-center justify-center rounded-full border-2 border-card bg-foreground shadow-md"><span class="block size-2 rounded-full bg-background"></span></span>`,
});

const DESTINATION_ICON = L.divIcon({
  className: "fg-marker fg-destination-marker",
  iconSize: [32, 40],
  iconAnchor: [16, 38],
  html: `<svg viewBox="0 0 32 40" width="32" height="40" aria-hidden="true"><path d="M16 39c7-9.5 12-15.6 12-22.5C28 9.6 22.6 4 16 4S4 9.6 4 16.5C4 23.400 9 29.500 16 39Z" fill="var(--primary)" stroke="var(--card)" stroke-width="2"/><circle cx="16" cy="16.500" r="4.500" fill="var(--card)"/></svg>`,
});

/** Room for the chips above, the legend below and the labels to the right of the route. */
const FIT: L.FitBoundsOptions = { paddingTopLeft: [36, 56], paddingBottomRight: [84, 56] };

function checkpointIcon(segment: RouteSegment, selected: boolean) {
  const size = selected ? "size-5 ring-4 ring-primary/30" : "size-3.5";
  return L.divIcon({
    className: "fg-marker fg-checkpoint-marker",
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    html: `<span class="flex size-6 items-center justify-center"><span class="block rounded-full border-2 border-card shadow transition-all ${size} ${riskMeta(segment.risk_level).bg}"></span></span>`,
  });
}

function SegmentLine({
  segment,
  index,
  selected,
  timezone,
  onSelect,
}: {
  segment: RouteSegment;
  index: number;
  selected: boolean;
  timezone: string;
  onSelect: (id: string) => void;
}) {
  const ref = useRef<L.Polyline>(null);
  const positions = useMemo(() => toLatLngs(segment), [segment.geometry]);

  useEffect(() => {
    const element = ref.current?.getElement();
    if (!(element instanceof SVGElement)) return;
    element.setAttribute("pathLength", "1");
    element.setAttribute("data-risk", segment.risk_level);
    element.style.setProperty("--fg-delay", `${index * 55}ms`);
  }, [segment.risk_level, index]);

  if (positions.length < 2) return null;

  return (
    <>
      <Polyline
        positions={positions}
        interactive={false}
        pathOptions={{ className: "fg-casing", weight: selected ? 14 : 10, lineCap: "round" }}
      />
      <Polyline
        ref={ref}
        positions={positions}
        pathOptions={{
          className: "fg-seg fg-draw",
          weight: selected ? 9 : 6,
          lineCap: "round",
          lineJoin: "round",
        }}
        eventHandlers={{ click: () => onSelect(segment.id) }}
      >
        <Tooltip sticky className="fg-tooltip" opacity={1}>
          <SegmentSummary segment={segment} timezone={timezone} />
        </Tooltip>
      </Polyline>
    </>
  );
}

/**
 * Visibility labels that fit at the current zoom. The lowest readings are placed
 * first, so the stretches with the poorest visibility always keep their label.
 */
function pickLabels(map: L.Map, segments: RouteSegment[]): Set<string> {
  const placed: L.Point[] = [];
  const ids = new Set<string>();
  const ranked = segments
    .filter((segment) => segment.visibility_m !== null)
    .sort((a, b) => (a.visibility_m ?? 0) - (b.visibility_m ?? 0));
  for (const segment of ranked) {
    const point = map.latLngToContainerPoint([segment.latitude, segment.longitude]);
    const clashes = placed.some(
      (other) => Math.abs(other.y - point.y) < 26 && Math.abs(other.x - point.x) < 72,
    );
    if (clashes) continue;
    placed.push(point);
    ids.add(segment.id);
  }
  return ids;
}

function MapBridge({
  onReady,
  bounds,
  routeKey,
  focus,
}: {
  onReady: (map: L.Map) => void;
  bounds: L.LatLngBounds | null;
  routeKey: string;
  focus: LatLng | null;
}) {
  const map = useMap();

  useEffect(() => {
    onReady(map);
  }, [map, onReady]);

  useEffect(() => {
    if (bounds) map.fitBounds(bounds, FIT);
    // Refit only when a different route is shown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, routeKey]);

  useEffect(() => {
    if (!focus) return;
    const point = L.latLng(focus[0], focus[1]);
    if (!map.getBounds().pad(-0.12).contains(point)) map.panTo(point);
  }, [map, focus]);

  useEffect(() => {
    const container = map.getContainer();
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(container);
    return () => observer.disconnect();
  }, [map]);

  return null;
}

function ControlButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="flex size-10 items-center justify-center text-foreground transition-colors hover:bg-accent focus-visible:bg-accent"
    >
      {children}
    </button>
  );
}

export default function RouteMap({
  segments,
  routeKey,
  timezone,
  selectedId,
  onSelect,
  demo,
  wheelZoom = true,
  idleCard,
  floatingCardClassName,
  caption,
  className,
}: RouteMapProps) {
  const [map, setMap] = useState<L.Map | null>(null);
  const [fullscreen, setFullscreen] = useState(false);

  const bounds = useMemo(() => {
    const points = segments.flatMap(toLatLngs);
    return points.length > 0 ? L.latLngBounds(points) : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKey]);

  const first = segments[0];
  const last = segments[segments.length - 1];
  const origin = first ? (toLatLngs(first)[0] ?? null) : null;
  const lastPoints = last ? toLatLngs(last) : [];
  const destination = lastPoints[lastPoints.length - 1] ?? null;

  const selected = segments.find((segment) => segment.id === selectedId) ?? null;
  const focus = useMemo<LatLng | null>(
    () => (selected ? [selected.latitude, selected.longitude] : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [selected?.id],
  );

  const fitRoute = useCallback(() => {
    if (map && bounds) map.fitBounds(bounds, FIT);
  }, [map, bounds]);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      // Escape closes the topmost layer first: let an open drawer/dialog handle it.
      if (
        document.querySelector(
          '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]',
        )
      ) {
        return;
      }
      setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);

  const [labelIds, setLabelIds] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    if (!map) return;
    const update = () => setLabelIds(pickLabels(map, segments));
    update();
    map.on("zoomend resize", update);
    return () => {
      map.off("zoomend resize", update);
    };
  }, [map, segments]);

  const icons = useMemo(
    () => segments.map((segment) => checkpointIcon(segment, segment.id === selectedId)),
    [segments, selectedId],
  );

  return (
    <div
      className={cn(
        "relative isolate overflow-hidden bg-muted",
        fullscreen ? "fixed inset-0 z-[60] h-dvh w-screen rounded-none" : className,
      )}
    >
      <MapContainer
        center={[28, 77.6]}
        zoom={8}
        {...(bounds ? { bounds, boundsOptions: FIT } : {})}
        zoomControl={false}
        scrollWheelZoom={wheelZoom || fullscreen}
        className="h-full w-full"
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors'
          maxZoom={18}
        />
        <MapBridge onReady={setMap} bounds={bounds} routeKey={routeKey} focus={focus} />

        {segments.map((segment, index) => (
          <SegmentLine
            key={segment.id}
            segment={segment}
            index={index}
            selected={segment.id === selectedId}
            timezone={timezone}
            onSelect={onSelect}
          />
        ))}

        {segments.map((segment, index) => {
          const icon = icons[index];
          if (index === 0 || !icon) return null;
          return (
            <Marker
              key={segment.id}
              position={[segment.latitude, segment.longitude]}
              icon={icon}
              title={segment.name}
              alt={`Checkpoint: ${segment.name}`}
              zIndexOffset={500 + (segment.id === selectedId ? 100 : 0)}
              eventHandlers={{ click: () => onSelect(segment.id) }}
            >
              {labelIds.has(segment.id) && (
                <Tooltip
                  permanent
                  direction="right"
                  offset={[8, 0]}
                  className="fg-label"
                  opacity={1}
                >
                  {formatVisibility(segment.visibility_m)}
                </Tooltip>
              )}
            </Marker>
          );
        })}

        {origin && first && (
          <Marker
            position={origin}
            icon={ORIGIN_ICON}
            title={`Start: ${first.name}`}
            alt={`Start: ${first.name}`}
            zIndexOffset={0}
            eventHandlers={{ click: () => onSelect(first.id) }}
          >
            {labelIds.has(first.id) && (
              <Tooltip
                permanent
                direction="right"
                offset={[12, 0]}
                className="fg-label"
                opacity={1}
              >
                {formatVisibility(first.visibility_m)}
              </Tooltip>
            )}
          </Marker>
        )}
        {destination && (
          <Marker
            position={destination}
            icon={DESTINATION_ICON}
            title="Destination"
            alt="Destination"
            zIndexOffset={-500}
            interactive={false}
            keyboard={false}
          />
        )}
      </MapContainer>

      {/* Floating overlays */}
      <div className="pointer-events-none absolute inset-0 z-[1000] p-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col items-start gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {demo && <DemoBadge className="glass pointer-events-auto border-risk-moderate/40" />}
              {caption && (
                <p className="glass pointer-events-auto rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums">
                  {caption}
                </p>
              )}
            </div>
            {(selected || idleCard) && (
              <div
                className={cn("glass pointer-events-auto rounded-2xl p-3", floatingCardClassName)}
              >
                {selected ? (
                  <div className="relative">
                    <SegmentSummary segment={selected} timezone={timezone} className="pr-5" />
                    <button
                      type="button"
                      aria-label="Clear selection"
                      onClick={() => onSelect(null)}
                      className="absolute -top-1 -right-1 flex size-6 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ) : (
                  idleCard
                )}
              </div>
            )}
          </div>

          <div className="pointer-events-auto flex flex-col gap-2">
            <div className="glass flex flex-col divide-y divide-border overflow-hidden rounded-xl">
              <ControlButton label="Zoom in" onClick={() => map?.zoomIn()}>
                <Plus className="size-4" />
              </ControlButton>
              <ControlButton label="Zoom out" onClick={() => map?.zoomOut()}>
                <Minus className="size-4" />
              </ControlButton>
            </div>
            <div className="glass flex flex-col divide-y divide-border overflow-hidden rounded-xl">
              <ControlButton label="Fit route" onClick={fitRoute}>
                <Route className="size-4" />
              </ControlButton>
              <ControlButton
                label={fullscreen ? "Exit fullscreen map" : "Fullscreen map"}
                onClick={() => setFullscreen((value) => !value)}
              >
                {fullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
              </ControlButton>
            </div>
          </div>
        </div>

        <ul
          aria-label="Risk legend"
          className="glass pointer-events-auto absolute bottom-3 left-3 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-x-3 gap-y-1 rounded-xl px-3 py-2 text-xs font-medium"
        >
          {RISK_ORDER.filter(
            (level) =>
              level !== "unknown" || segments.some((segment) => segment.risk_level === "unknown"),
          ).map((level) => (
            <li key={level} className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={cn(
                  "block h-1 w-4 rounded-full",
                  level === "unknown"
                    ? "border-t-2 border-dashed border-risk-unknown"
                    : RISK_META[level].bg,
                )}
              />
              {RISK_META[level].label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
