import type { ReactNode } from "react";

import type { RouteSegment } from "@/types/journey";

export interface RouteMapProps {
  segments: RouteSegment[];
  /** Changes when a different route is shown, so the map refits. */
  routeKey: string;
  timezone: string;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  demo: boolean;
  /** Scroll-wheel zoom. Off where the map sits inside a scrolling page. */
  wheelZoom?: boolean;
  /** Shown in the floating card when no segment is selected. */
  idleCard?: ReactNode;
  floatingCardClassName?: string;
  className?: string;
}
