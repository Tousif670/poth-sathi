"use client";

import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  Bike,
  Bus,
  Calculator,
  Car,
  MapPin,
  Minus,
  Navigation,
  Plus,
  RotateCcw,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocale } from "@/context/LocaleProvider";
import {
  VEHICLE_META,
  calculateRouteFare,
  extractPopularPairs,
  extractUniqueLocations,
  type RouteMatchType,
} from "@/lib/fareUtils";
import type { StaticTransportRoute } from "@/lib/staticData";
import { cn, formatBdt, formatLocaleNumber, pickLocalized } from "@/lib/utils";

interface FareCalculatorProps {
  routes: StaticTransportRoute[];
  originKey: string;
  destinationKey: string;
  onOriginChange: (value: string) => void;
  onDestinationChange: (value: string) => void;
  onSwap: () => void;
  onReset: () => void;
  matchedRoutes: StaticTransportRoute[];
  matchType: RouteMatchType;
}

function VehicleIcon({ vehicleType }: { vehicleType: StaticTransportRoute["vehicle_type"] }) {
  switch (vehicleType) {
    case "cng_auto":
      return <Car className="h-4 w-4 text-feature-fares dark:text-amber-300" />;
    case "tomtom":
      return <Bus className="h-4 w-4 text-feature-fares dark:text-amber-300" />;
    case "rickshaw":
      return <Bike className="h-4 w-4 text-feature-fares dark:text-amber-300" />;
  }
}

export function FareCalculator({
  routes,
  originKey,
  destinationKey,
  onOriginChange,
  onDestinationChange,
  onSwap,
  onReset,
  matchedRoutes,
  matchType,
}: FareCalculatorProps) {
  const { locale, messages, t } = useLocale();
  const [passengers, setPassengers] = useState<number>(2);

  const locationOptions = useMemo(() => extractUniqueLocations(routes), [routes]);
  const popularPairs = useMemo(() => extractPopularPairs(routes), [routes]);

  const locationLabelByKey = useMemo(() => {
    const map = new Map<string, string>();
    for (const loc of locationOptions) {
      map.set(loc.key.toLowerCase(), pickLocalized(loc.label, locale));
    }
    return map;
  }, [locationOptions, locale]);

  const hasSelection = Boolean(originKey || destinationKey);
  const hasBothEndpoints = Boolean(originKey && destinationKey);
  const isSameEndpoint =
    hasBothEndpoints && originKey.trim().toLowerCase() === destinationKey.trim().toLowerCase();

  const originDisplay = locationLabelByKey.get(originKey.trim().toLowerCase()) ?? originKey;
  const destinationDisplay =
    locationLabelByKey.get(destinationKey.trim().toLowerCase()) ?? destinationKey;

  return (
    <Card className="border-feature-fares-border shadow-xs">
      <CardHeader className="flex flex-col gap-3 border-b border-feature-fares-border/60 bg-feature-fares-tint/60 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-feature-fares dark:text-amber-300">
            <Calculator className="h-5 w-5 shrink-0" />
            <span>{t("রুট সিলেক্টর ও ভাড়া ক্যালকুলেটর", "Route Selector & Fare Calculator")}</span>
          </CardTitle>
          <CardDescription className="mt-1">
            {t(
              "শুরু ও গন্তব্য নির্বাচন করুন — সিএনজি, টমটম ও রিকশার ন্যায্য ভাড়া তাৎক্ষণিক দেখুন",
              "Pick origin and destination for instant CNG, Tomtom, and Rickshaw fare ranges",
            )}
          </CardDescription>
        </div>

        {hasSelection && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onReset}
            className="w-fit shrink-0 border-feature-fares-border bg-card text-feature-fares hover:bg-feature-fares-tint hover:text-feature-fares dark:text-amber-300"
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            {t("সব রুট দেখুন", "Show All")}
          </Button>
        )}
      </CardHeader>

      <CardContent className="space-y-5 pt-5">
        {/* Horizontal From -> To Route Selector */}
        <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-[1fr_auto_1fr_auto]">
          {/* From (Origin) */}
          <div className="space-y-1.5">
            <label
              htmlFor="fare-origin-select"
              className="flex items-center gap-1.5 text-xs font-semibold text-foreground"
            >
              <MapPin className="h-3.5 w-3.5 text-feature-fares" />
              <span>{t("শুরু (From)", "From (Origin)")}</span>
            </label>
            <select
              id="fare-origin-select"
              value={originKey}
              onChange={(e) => onOriginChange(e.target.value)}
              className="h-10 w-full rounded-xl border border-feature-fares-border/80 bg-background px-3 text-sm font-medium text-foreground shadow-2xs transition-colors focus:border-feature-fares focus:outline-none focus:ring-2 focus:ring-feature-fares/20"
            >
              <option value="">{t("শুরুর স্থান বেছে নিন", "Select origin")}</option>
              {locationOptions.map((loc) => (
                <option key={`from-${loc.key}`} value={loc.key}>
                  {pickLocalized(loc.label, locale)}
                </option>
              ))}
            </select>
          </div>

          {/* Center Arrow (->) & Swap Button */}
          <div className="flex items-center justify-center gap-3 md:pb-0">
            <div className="h-px flex-1 bg-feature-fares-border/70 md:hidden" aria-hidden="true" />
            <button
              type="button"
              onClick={onSwap}
              disabled={!hasSelection}
              aria-label={t("শুরু ও গন্তব্য অদলবদল করুন", "Swap origin and destination")}
              title={t("অদলবদল করুন (Swap)", "Swap origin & destination")}
              className={cn(
                "group relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-feature-fares-border bg-feature-fares-tint text-feature-fares shadow-xs transition-all",
                "hover:border-feature-fares hover:bg-feature-fares hover:text-white",
                "focus:outline-none focus:ring-2 focus:ring-feature-fares/40",
                "disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-feature-fares-border disabled:hover:bg-feature-fares-tint disabled:hover:text-feature-fares",
              )}
            >
              <ArrowRight
                className={cn(
                  "hidden h-5 w-5 transition-transform duration-200 md:block",
                  hasSelection && "group-hover:scale-0 group-focus-visible:scale-0",
                )}
              />
              <ArrowDown
                className={cn(
                  "h-5 w-5 transition-transform duration-200 md:hidden",
                  hasSelection && "group-hover:scale-0 group-focus-visible:scale-0",
                )}
              />
              {hasSelection && (
                <ArrowLeftRight className="absolute h-4 w-4 scale-0 transition-transform duration-200 group-hover:scale-100 group-focus-visible:scale-100" />
              )}
            </button>
            <div className="h-px flex-1 bg-feature-fares-border/70 md:hidden" aria-hidden="true" />
          </div>

          {/* To (Destination) */}
          <div className="space-y-1.5">
            <label
              htmlFor="fare-destination-select"
              className="flex items-center gap-1.5 text-xs font-semibold text-foreground"
            >
              <Navigation className="h-3.5 w-3.5 text-feature-fares" />
              <span>{t("গন্তব্য (To)", "To (Destination)")}</span>
            </label>
            <select
              id="fare-destination-select"
              value={destinationKey}
              onChange={(e) => onDestinationChange(e.target.value)}
              className="h-10 w-full rounded-xl border border-feature-fares-border/80 bg-background px-3 text-sm font-medium text-foreground shadow-2xs transition-colors focus:border-feature-fares focus:outline-none focus:ring-2 focus:ring-feature-fares/20"
            >
              <option value="">{t("গন্তব্য বেছে নিন", "Select destination")}</option>
              {locationOptions.map((loc) => (
                <option key={`to-${loc.key}`} value={loc.key}>
                  {pickLocalized(loc.label, locale)}
                </option>
              ))}
            </select>
          </div>

          {/* Passengers Stepper */}
          <div className="space-y-1.5">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Users className="h-3.5 w-3.5 text-feature-fares" />
              <span>{t("যাত্রী", "Passengers")}</span>
            </span>
            <div className="flex h-10 items-center justify-between gap-2 rounded-xl border border-feature-fares-border/80 bg-background px-2 shadow-2xs">
              <button
                type="button"
                onClick={() => setPassengers((prev) => Math.max(1, prev - 1))}
                disabled={passengers <= 1}
                aria-label={t("যাত্রী কমান", "Decrease passengers")}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-feature-fares-tint hover:text-feature-fares disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span
                aria-live="polite"
                className="min-w-[3rem] text-center text-sm font-bold text-foreground"
              >
                {formatLocaleNumber(passengers, locale)} {t("জন", "")}
              </span>
              <button
                type="button"
                onClick={() => setPassengers((prev) => Math.min(10, prev + 1))}
                disabled={passengers >= 10}
                aria-label={t("যাত্রী বাড়ান", "Increase passengers")}
                className="flex h-7 w-7 items-center justify-center rounded-lg text-foreground transition-colors hover:bg-feature-fares-tint hover:text-feature-fares disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Quick Popular Route Pills */}
        {popularPairs.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-muted-foreground">
              {t("জনপ্রিয় রুট:", "Popular routes:")}
            </span>
            {popularPairs.map((pair) => {
              const isActive =
                originKey.trim().toLowerCase() === pair.origin.key.toLowerCase() &&
                destinationKey.trim().toLowerCase() === pair.destination.key.toLowerCase();

              return (
                <button
                  key={`${pair.origin.key}->${pair.destination.key}`}
                  type="button"
                  onClick={() => {
                    onOriginChange(pair.origin.key);
                    onDestinationChange(pair.destination.key);
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                    isActive
                      ? "border-feature-fares bg-feature-fares text-white shadow-2xs"
                      : "border-feature-fares-border/80 bg-feature-fares-tint/50 text-foreground hover:border-feature-fares hover:bg-feature-fares-tint",
                  )}
                >
                  <span>{pickLocalized(pair.origin.label, locale)}</span>
                  <ArrowRight className="h-3 w-3 shrink-0" />
                  <span>{pickLocalized(pair.destination.label, locale)}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Instant Fare Breakdown */}
        {hasBothEndpoints && (
          <div className="space-y-3 pt-1">
            {matchedRoutes.length > 0 ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-feature-fares-border bg-feature-fares-tint/60 px-4 py-3">
                  <div className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-foreground">
                    <span>{originDisplay}</span>
                    <ArrowRight className="h-4 w-4 text-feature-fares dark:text-amber-300" />
                    <span>{destinationDisplay}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="rounded-md border border-feature-fares-border bg-card px-2 py-0.5 font-semibold text-foreground">
                      {formatLocaleNumber(passengers, locale)} {t("জন যাত্রী", "passenger(s)")}
                    </span>
                    <span className="rounded-md border border-feature-fares-border bg-card px-2 py-0.5 font-semibold text-foreground">
                      ~{formatLocaleNumber(matchedRoutes[0].distance_km, locale)} {t("কিমি", "km")}
                    </span>
                  </div>
                </div>

                {matchType === "zone" && (
                  <p className="text-xs font-medium text-feature-fares dark:text-amber-300">
                    {t(
                      `একই জোন রুটের ভাড়া দেখানো হচ্ছে: ${pickLocalized(matchedRoutes[0].origin, locale)} → ${pickLocalized(matchedRoutes[0].destination, locale)}`,
                      `Showing fare for matching zone route: ${pickLocalized(matchedRoutes[0].origin, locale)} → ${pickLocalized(matchedRoutes[0].destination, locale)}`,
                    )}
                  </p>
                )}

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {matchedRoutes.map((route) => {
                    const calc = calculateRouteFare(route, passengers);
                    const vehicleShort = VEHICLE_META[route.vehicle_type]
                      ? pickLocalized(VEHICLE_META[route.vehicle_type].short, locale)
                      : route.vehicle_type;

                    return (
                      <div
                        key={route.route_id}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-feature-fares-border bg-card p-4 shadow-2xs"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-feature-fares-tint">
                                <VehicleIcon vehicleType={route.vehicle_type} />
                              </span>
                              <span className="text-sm font-bold text-foreground">
                                {vehicleShort}
                              </span>
                            </div>
                            <span className="rounded-full border border-feature-fares-border bg-feature-fares-tint px-2.5 py-0.5 text-[11px] font-semibold text-feature-fares dark:text-amber-200">
                              {route.is_verified ? messages.badges.verified : messages.badges.sample}
                            </span>
                          </div>

                          <p className="text-2xl font-bold tracking-tight text-feature-fares dark:text-amber-300">
                            {formatBdt(calc.minTotal, locale)} – {formatBdt(calc.maxTotal, locale)}
                          </p>
                        </div>

                        <div className="space-y-1.5 border-t border-border/60 pt-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-md border border-feature-fares-border bg-feature-fares-tint px-2 py-0.5 text-[11px] font-semibold text-feature-fares dark:text-amber-300">
                              {route.fare_basis === "per_person"
                                ? t("জনপ্রতি", "Per Person")
                                : t("রিজার্ভ / পুরো গাড়ি", "Reserve / Full Vehicle")}
                            </span>
                            {route.fare_basis === "per_person" && (
                              <span className="text-xs text-muted-foreground">
                                ({formatBdt(calc.unitMin, locale)}–{formatBdt(calc.unitMax, locale)} /{" "}
                                {t("জন", "person")})
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {route.fare_basis === "per_person"
                              ? passengers > 1
                                ? t(
                                    `${formatLocaleNumber(passengers, locale)} জনের মোট ভাড়া`,
                                    `Total for ${passengers} passengers`,
                                  )
                                : t("১ জনের জনপ্রতি ভাড়া", "Per-person rate for 1 passenger")
                              : t(
                                  "পুরো গাড়ির ভাড়া (যাত্রী সংখ্যায় অপরিবর্তিত)",
                                  "Flat vehicle rate regardless of passengers",
                                )}
                          </p>
                          {pickLocalized(route.notes, locale) && (
                            <p className="text-xs text-muted-foreground">
                              {pickLocalized(route.notes, locale)}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-feature-fares-border bg-feature-fares-tint/40 p-4 sm:flex-row sm:items-center">
                <p className="text-sm text-foreground">
                  {isSameEndpoint
                    ? t(
                        "শুরু এবং গন্তব্য ভিন্ন স্থান বেছে নিন।",
                        "Please choose different origin and destination locations.",
                      )
                    : t(
                        "এই রুটের জন্য এখনো যাচাইকৃত ভাড়ার তথ্য যুক্ত হয়নি। নিচের তালিকা বা জনপ্রিয় রুট থেকে দেখুন।",
                        "No verified fare data is available for this route pair yet. Try a popular route or view all routes.",
                      )}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onReset}
                  className="shrink-0 border-feature-fares-border bg-card text-feature-fares hover:bg-feature-fares-tint dark:text-amber-300"
                >
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                  {t("সব রুট দেখুন", "Show All")}
                </Button>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
