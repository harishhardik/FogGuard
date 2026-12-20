import { useQuery } from "@tanstack/react-query";
import { Loader2, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import { ApiError, searchLocations } from "@/services/api";
import type { LocationResult } from "@/types/journey";

interface LocationFieldProps {
  id: string;
  label: string;
  placeholder: string;
  icon: ReactNode;
  value: LocationResult | null;
  onChange: (value: LocationResult | null) => void;
  /** Extra buttons shown at the right edge of the field. */
  actions?: ReactNode;
  invalid?: boolean;
}

function locationLabel(value: LocationResult | null): string {
  return value ? value.display_name || value.name : "";
}

function useDebounced<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);
  return debounced;
}

export function LocationField({
  id,
  label,
  placeholder,
  icon,
  value,
  onChange,
  actions,
  invalid = false,
}: LocationFieldProps) {
  const listId = useId();
  const [text, setText] = useState(() => locationLabel(value));
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrapper = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setText(locationLabel(value));
  }, [value]);

  const query = useDebounced(text.trim(), 250);
  const searching = open && !value && query.length >= 2;
  const search = useQuery({
    queryKey: ["locations", query],
    queryFn: ({ signal }) => searchLocations(query, signal),
    enabled: searching,
    retry: false,
    staleTime: 5 * 60_000,
  });
  const results = search.data?.results ?? [];

  useEffect(() => {
    setActive(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (wrapper.current && !wrapper.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    return () => document.removeEventListener("pointerdown", onPointer);
  }, [open]);

  const choose = (result: LocationResult) => {
    onChange(result);
    setText(locationLabel(result));
    setOpen(false);
  };

  const showPanel = open && !value && text.trim().length >= 2;

  return (
    <div ref={wrapper} className="relative">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div
        className={cn(
          "flex h-12 items-center gap-2 rounded-xl border bg-card pr-1.5 pl-3 transition-shadow focus-within:border-primary focus-within:ring-3 focus-within:ring-primary/15",
          invalid && "border-destructive",
        )}
      >
        <span className="shrink-0 text-muted-foreground">{icon}</span>
        <input
          id={id}
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-invalid={invalid}
          autoComplete="off"
          placeholder={placeholder}
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            if (value) onChange(null);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(event) => {
            if (event.key === "Escape") setOpen(false);
            if (!showPanel || results.length === 0) return;
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActive((index) => (index + 1) % results.length);
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActive((index) => (index - 1 + results.length) % results.length);
            } else if (event.key === "Enter") {
              const result = results[active];
              if (result) {
                event.preventDefault();
                choose(result);
              }
            }
          }}
          className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-hidden placeholder:text-muted-foreground"
        />
        {text && (
          <button
            type="button"
            aria-label={`Clear ${label.toLowerCase()}`}
            onClick={() => {
              setText("");
              onChange(null);
            }}
            className="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        )}
        {actions}
      </div>

      {showPanel && (
        <div
          id={listId}
          role="listbox"
          aria-label={`${label} suggestions`}
          className="absolute top-full right-0 left-0 z-30 mt-1.5 max-h-64 overflow-auto rounded-xl border bg-popover p-1 text-popover-foreground shadow-float"
        >
          {search.isFetching && (
            <p className="flex items-center gap-2 px-3 py-2.5 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Searching places…
            </p>
          )}
          {!search.isFetching && search.isError && (
            <p role="alert" className="px-3 py-2.5 text-sm text-muted-foreground">
              {search.error instanceof ApiError && search.error.kind === "timeout"
                ? "Place search timed out. Try again in a moment."
                : "Place search is unavailable because the analysis service can't be reached."}
            </p>
          )}
          {!search.isFetching && search.isSuccess && results.length === 0 && (
            <p className="px-3 py-2.5 text-sm text-muted-foreground">
              No places match “{text.trim()}”. Check the spelling or try a nearby town.
            </p>
          )}
          {!search.isFetching &&
            results.map((result, index) => (
              <button
                type="button"
                role="option"
                aria-selected={index === active}
                key={`${result.display_name}-${result.latitude}-${result.longitude}`}
                onMouseEnter={() => setActive(index)}
                onClick={() => choose(result)}
                className={cn(
                  "flex w-full flex-col rounded-lg px-3 py-2 text-left",
                  index === active && "bg-accent",
                )}
              >
                <span className="text-sm font-medium">{result.name}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {result.display_name}
                </span>
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
