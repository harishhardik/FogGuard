import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { addDays, format, isSameDay, startOfDay } from "date-fns";
import {
  ArrowRight,
  ArrowUpDown,
  Bike,
  CalendarDays,
  Car,
  CircleDot,
  Footprints,
  LocateFixed,
  Loader2,
  MapPin,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import {
  buildJourneyRequest,
  deadlineError,
  departureRangeError,
  isValidTime,
  latestForecastDate,
  sameLocation,
  valuesFromRequest,
  type PlannerValues,
} from "@/lib/journeyRequest";
import { analysisQueryKey, useJourneySession, type JourneySession } from "@/lib/journeySession";
import { useApiHealth } from "@/lib/useApiHealth";
import { useStartDemo } from "@/lib/useStartDemo";
import { cn } from "@/lib/utils";
import type { TravelMode } from "@/types/journey";

import { LocationField } from "./LocationField";

const placeSchema = z.object({
  name: z.string(),
  display_name: z.string(),
  latitude: z.number(),
  longitude: z.number(),
});

const schema = z
  .object({
    origin: placeSchema.nullable(),
    destination: placeSchema.nullable(),
    date: z.date().nullable(),
    departTime: z.string(),
    arriveBy: z.string(),
    arriveNextDay: z.boolean(),
    mode: z.enum(["car", "motorcycle", "walking"]),
  })
  .superRefine((values, ctx) => {
    if (!values.origin) {
      ctx.addIssue({
        code: "custom",
        path: ["origin"],
        message: "Choose a starting location from the list.",
      });
    }
    if (!values.destination) {
      ctx.addIssue({
        code: "custom",
        path: ["destination"],
        message: "Choose a destination from the list.",
      });
    }
    if (sameLocation(values.origin, values.destination)) {
      ctx.addIssue({
        code: "custom",
        path: ["destination"],
        message: "The destination must differ from the start.",
      });
    }
    if (!values.date) {
      ctx.addIssue({ code: "custom", path: ["date"], message: "Pick a journey date." });
    }
    if (!isValidTime(values.departTime)) {
      ctx.addIssue({ code: "custom", path: ["departTime"], message: "Enter a departure time." });
    }
    const deadline = deadlineError(values);
    if (deadline) ctx.addIssue({ code: "custom", path: ["arriveBy"], message: deadline });
    const range = departureRangeError(values);
    if (range) ctx.addIssue({ code: "custom", path: [range.path], message: range.message });
  });

const MODES: { value: TravelMode; label: string; icon: typeof Car }[] = [
  { value: "car", label: "Car", icon: Car },
  { value: "motorcycle", label: "Motorcycle", icon: Bike },
  { value: "walking", label: "Walking", icon: Footprints },
];

const EMPTY: PlannerValues = {
  origin: null,
  destination: null,
  date: null,
  departTime: "06:00",
  arriveBy: "",
  arriveNextDay: false,
  mode: "car",
};

function FieldError({ message }: { message: string | undefined }) {
  if (!message) return null;
  return (
    <p role="alert" className="mt-1.5 text-xs font-medium text-destructive">
      {message}
    </p>
  );
}

const timeInputClass =
  "h-11 w-full rounded-xl border bg-card px-3 text-[15px] tabular-nums outline-hidden transition-shadow focus:border-primary focus:ring-3 focus:ring-primary/15";

export function JourneyForm() {
  const { session, ready, setSession } = useJourneySession();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const startDemo = useStartDemo();
  const { health } = useApiHealth();
  const supportedModes: TravelMode[] = health?.travel_modes ?? ["car"];

  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState<string | null>(null);
  const [dateOpen, setDateOpen] = useState(false);

  const form = useForm<PlannerValues>({
    resolver: zodResolver(schema),
    defaultValues: EMPTY,
  });
  const { control, handleSubmit, setValue, getValues, watch, reset, formState } = form;
  const errors = formState.errors;

  // Dates depend on the visitor's clock, so they are filled in after the page loads.
  useEffect(() => {
    if (!ready) return;
    if (session) reset(valuesFromRequest(session.request));
    else reset({ ...EMPTY, date: addDays(startOfDay(new Date()), 1) });
  }, [ready, session, reset]);

  const date = watch("date");
  const arriveBy = watch("arriveBy");
  const today = startOfDay(new Date());
  const maxDate = latestForecastDate();
  const unavailableModes = MODES.filter((mode) => !supportedModes.includes(mode.value)).map(
    (mode) => mode.label.toLowerCase(),
  );

  // A next-day deadline only makes sense while a deadline time is entered.
  useEffect(() => {
    if (!arriveBy) setValue("arriveNextDay", false);
  }, [arriveBy, setValue]);

  const useCurrentLocation = () => {
    setLocationMessage(null);
    if (!("geolocation" in navigator)) {
      setLocationMessage("This browser can't share your location. Type a starting point instead.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        const { latitude, longitude } = position.coords;
        setValue(
          "origin",
          {
            name: "Current location",
            display_name: `Current location (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`,
            latitude,
            longitude,
          },
          { shouldValidate: formState.isSubmitted },
        );
      },
      (error) => {
        setLocating(false);
        setLocationMessage(
          error.code === error.PERMISSION_DENIED
            ? "Location permission was denied. Allow it in your browser settings, or type a starting point."
            : "Your location couldn't be determined. Type a starting point instead.",
        );
      },
      { timeout: 10_000, maximumAge: 60_000 },
    );
  };

  const swap = () => {
    const { origin, destination } = getValues();
    setValue("origin", destination, { shouldValidate: formState.isSubmitted });
    setValue("destination", origin, { shouldValidate: formState.isSubmitted });
  };

  const onSubmit = (values: PlannerValues) => {
    if (!supportedModes.includes(values.mode)) {
      form.setError("mode", { message: "Choose a supported travel mode." });
      return;
    }
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const next: JourneySession = {
      mode: "live",
      request: buildJourneyRequest(values, timezone),
      savedId: null,
    };
    // Always ask for a fresh forecast when a journey is submitted.
    queryClient.removeQueries({ queryKey: analysisQueryKey(next) });
    setSession(next);
    void navigate({ to: "/journey" });
  };

  return (
    <form
      onSubmit={(event) => void handleSubmit(onSubmit)(event)}
      noValidate
      aria-label="Plan a journey"
      className="surface p-4 sm:p-5"
    >
      <div className="relative space-y-2">
        <Controller
          control={control}
          name="origin"
          render={({ field }) => (
            <LocationField
              id="origin"
              label="Starting location"
              placeholder="Starting location"
              icon={<CircleDot className="size-4.5" />}
              value={field.value}
              onChange={field.onChange}
              invalid={!!errors.origin}
              actions={
                <button
                  type="button"
                  onClick={useCurrentLocation}
                  disabled={locating}
                  aria-label="Use current location"
                  title="Use current location"
                  className="flex size-9 shrink-0 items-center justify-center rounded-lg text-primary hover:bg-accent disabled:opacity-60"
                >
                  {locating ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <LocateFixed className="size-4" />
                  )}
                </button>
              }
            />
          )}
        />
        <Controller
          control={control}
          name="destination"
          render={({ field }) => (
            <LocationField
              id="destination"
              label="Destination"
              placeholder="Destination"
              icon={<MapPin className="size-4.5" />}
              value={field.value}
              onChange={field.onChange}
              invalid={!!errors.destination}
              actions={
                <button
                  type="button"
                  onClick={swap}
                  aria-label="Swap start and destination"
                  title="Swap start and destination"
                  className="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <ArrowUpDown className="size-4" />
                </button>
              }
            />
          )}
        />
        <FieldError message={errors.origin?.message ?? errors.destination?.message} />
        {locationMessage && (
          <p role="alert" className="text-xs font-medium text-risk-high">
            {locationMessage}
          </p>
        )}
      </div>

      <div className="mt-4">
        <span id="date-label" className="text-xs font-medium text-muted-foreground">
          Journey date
        </span>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <Popover open={dateOpen} onOpenChange={setDateOpen}>
            <PopoverTrigger asChild>
              <button
                type="button"
                aria-labelledby="date-label"
                aria-describedby="date-range-hint"
                className={cn(
                  "flex h-11 w-full min-w-0 items-center gap-2 rounded-xl border bg-card px-3 text-left text-[15px] transition-shadow focus-visible:border-primary sm:w-auto sm:flex-1",
                  errors.date && "border-destructive",
                )}
              >
                <CalendarDays className="size-4 shrink-0 text-muted-foreground" />
                <span className={cn("truncate", !date && "text-muted-foreground")}>
                  {date ? format(date, "EEE, d MMM yyyy") : "Select a date"}
                </span>
              </button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-auto p-0">
              <Calendar
                mode="single"
                {...(date ? { selected: date, defaultMonth: date } : {})}
                onSelect={(day) => {
                  if (day) {
                    setValue("date", startOfDay(day), { shouldValidate: formState.isSubmitted });
                    setDateOpen(false);
                  }
                }}
                disabled={{ before: today, after: maxDate }}
              />
            </PopoverContent>
          </Popover>
          {[
            { label: "Today", day: today },
            { label: "Tomorrow", day: addDays(today, 1) },
          ].map((shortcut) => {
            const selected = !!date && isSameDay(date, shortcut.day);
            return (
              <button
                key={shortcut.label}
                type="button"
                aria-pressed={selected}
                onClick={() =>
                  setValue("date", shortcut.day, { shouldValidate: formState.isSubmitted })
                }
                className={cn(
                  "h-11 flex-1 rounded-xl border px-3 text-sm font-medium transition-colors sm:flex-none",
                  selected
                    ? "border-primary bg-primary/10 text-foreground"
                    : "bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {shortcut.label}
              </button>
            );
          })}
        </div>
        <p id="date-range-hint" className="mt-1.5 text-xs text-muted-foreground">
          Forecasts cover today through {format(maxDate, "d MMM yyyy")}.
        </p>
        <FieldError message={errors.date?.message} />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="departTime" className="text-xs font-medium text-muted-foreground">
            Earliest departure
          </label>
          <input
            id="departTime"
            type="time"
            {...form.register("departTime")}
            aria-invalid={!!errors.departTime}
            className={cn(timeInputClass, "mt-1.5", errors.departTime && "border-destructive")}
          />
        </div>
        <div>
          <label htmlFor="arriveBy" className="text-xs font-medium text-muted-foreground">
            Arrive by <span className="font-normal">(optional)</span>
          </label>
          <input
            id="arriveBy"
            type="time"
            {...form.register("arriveBy")}
            aria-invalid={!!errors.arriveBy}
            className={cn(timeInputClass, "mt-1.5", errors.arriveBy && "border-destructive")}
          />
        </div>
      </div>
      {arriveBy && (
        <label className="mt-2 flex items-center justify-end gap-2 text-xs font-medium text-muted-foreground">
          Deadline is on the next day
          <Controller
            control={control}
            name="arriveNextDay"
            render={({ field }) => (
              <Switch
                checked={field.value}
                onCheckedChange={(checked) => {
                  field.onChange(checked);
                  if (formState.isSubmitted) void form.trigger("arriveBy");
                }}
                aria-label="Deadline is on the next day"
              />
            )}
          />
        </label>
      )}
      <FieldError message={errors.mode?.message} />
      <FieldError message={errors.departTime?.message ?? errors.arriveBy?.message} />

      <Controller
        control={control}
        name="mode"
        render={({ field }) => (
          <div className="mt-4">
            <span id="mode-label" className="text-xs font-medium text-muted-foreground">
              Travel mode
            </span>
            <div
              role="radiogroup"
              aria-labelledby="mode-label"
              aria-describedby={unavailableModes.length > 0 ? "mode-hint" : undefined}
              className="mt-1.5 grid grid-cols-3 gap-1 rounded-xl bg-secondary p-1"
            >
              {MODES.map((mode) => {
                const available = supportedModes.includes(mode.value);
                const checked = field.value === mode.value;
                return (
                  <button
                    key={mode.value}
                    type="button"
                    role="radio"
                    aria-checked={checked}
                    disabled={!available}
                    title={
                      available ? mode.label : `${mode.label} isn't supported by the service yet`
                    }
                    onClick={() => field.onChange(mode.value)}
                    className={cn(
                      "flex h-10 items-center justify-center gap-1.5 rounded-lg text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45",
                      checked
                        ? "bg-card text-foreground shadow-soft"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    <mode.icon className="size-4" aria-hidden="true" />
                    <span className="truncate">{mode.label}</span>
                  </button>
                );
              })}
            </div>
            {unavailableModes.length > 0 && (
              <p id="mode-hint" className="mt-1.5 text-xs leading-5 text-muted-foreground">
                Live analysis currently supports car journeys only; {unavailableModes.join(" and ")}{" "}
                routing isn't available yet.
              </p>
            )}
          </div>
        )}
      />

      <Button type="submit" size="lg" className="mt-5 h-12 w-full rounded-xl text-[15px]">
        Analyze Journey
        <ArrowRight />
      </Button>
      <button
        type="button"
        onClick={startDemo}
        className="mx-auto mt-3 flex min-h-10 items-center gap-1 rounded-md px-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Explore Delhi → Agra demo
      </button>
    </form>
  );
}
