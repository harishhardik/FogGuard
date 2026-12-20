import { ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

import { cn } from "@/lib/utils";

import type { RouteMapProps } from "./types";

// Leaflet touches `window` on import, so it only ever loads in the browser.
const RouteMap = lazy(() => import("./RouteMap"));

function MapSkeleton({ className }: { className?: string | undefined }) {
  return (
    <div
      className={cn(
        "flex items-center justify-center bg-muted text-sm text-muted-foreground",
        className,
      )}
      role="status"
    >
      Loading map…
    </div>
  );
}

export function LazyRouteMap(props: RouteMapProps) {
  const fallback = <MapSkeleton className={props.className} />;
  return (
    <ClientOnly fallback={fallback}>
      <Suspense fallback={fallback}>
        <RouteMap {...props} />
      </Suspense>
    </ClientOnly>
  );
}
