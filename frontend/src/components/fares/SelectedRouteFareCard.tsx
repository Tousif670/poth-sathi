"use client";

import {
  ArrowRight,
  Bike,
  Bus,
  Car,
  Minus,
  Plus,
  RotateCcw,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocale } from "@/context/LocaleProvider";
import {
  VEHICLE_META,
  calculateRouteFare,
  type RouteMatchType,
} from "@/lib/fareUtils";
import type { StaticTransportRoute } from "@/lib/staticData";
import { formatBdt, formatLocaleNumber, pickLocalized } from "@/lib/utils";

interface SelectedRouteFareCardProps {
  originLabel: string;
  destinationLabel: string;
  matchedRoutes: StaticTransportRoute[];
  matchType: RouteMatchType;
  passengers: number;
  onPassengersChange: (next: number) => void;
  onReset: () => void;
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

export function SelectedRouteFareCard({
  originLabel,
  destinationLabel,
  matchedRoutes,
  matchType,
  passengers,
  onPassengersChange,
  onReset,
}: SelectedRouteFareCardProps) {
  const { locale, messages, t } = useLocale();

  return (
    <Card
      className="border-2 border-feature-fares bg-card shadow-sm"
      aria-live="polite"
    >
      <CardHeader className="flex flex-col gap-3 border-b border-feature-fares-border bg-feature-fares-tint/80 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full border border-feature-fares-border bg-card px-2.5 py-0.5 text-[11px] font-bold text-feature-fares dark:text-amber-300">
              {t("নির্বাচিত রুটের ভাড়া", "Selected Route Fare")}
            </span>
            {matchedRoutes.length > 0 && (
              <>
                <span className="rounded-md border border-feature-fares-border bg-card px-2 py-0.5 text-xs font-semibold text-foreground">
                  ~{formatLocaleNumber(matchedRoutes[0].distance_km, locale)} {t("কিমি", "km")}
                </span>
                <span className="rounded-md border border-feature-fares-border bg-card px-2 py-0.5 text-xs font-semibold text-foreground">
                  {formatLocaleNumber(matchedRoutes.length, locale)}{" "}
                  {t(
                    "টি যানবাহন",
                    matchedRoutes.length === 1 ? "vehicle" : "vehicles",
                  )}
                </span>
              </>
            )}
          </div>

          <CardTitle className="flex flex-wrap items-center gap-2 text-lg font-bold text-foreground sm:text-xl">
            <span>{originLabel}</span>
            <ArrowRight className="h-4 w-4 shrink-0 text-feature-fares dark:text-amber-300" />
            <span>{destinationLabel}</span>
          </CardTitle>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Compact Passengers Stepper (D22: multiplies per_person only) */}
          <div className="flex items-center gap-1.5 rounded-xl border border-feature-fares-border bg-card px-2 py-1 shadow-2xs">
            <Users className="h-3.5 w-3.5 text-feature-fares dark:text-amber-300" />
            <span className="text-xs font-semibold text-muted-foreground">
              {t("যাত্রী:", "Passengers:")}
            </span>
            <button
              type="button"
              onClick={() => onPassengersChange(Math.max(1, passengers - 1))}
              disabled={passengers <= 1}
              aria-label={t("যাত্রী কমান", "Decrease passengers")}
              className="flex h-6 w-6 items-center justify-center rounded-md text-foreground transition-colors hover:bg-feature-fares-tint hover:text-feature-fares disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Minus className="h-3 w-3" />
            </button>
            <span className="min-w-[2.5rem] text-center text-xs font-bold text-foreground">
              {formatLocaleNumber(passengers, locale)} {t("জন", "")}
            </span>
            <button
              type="button"
              onClick={() => onPassengersChange(Math.min(10, passengers + 1))}
              disabled={passengers >= 10}
              aria-label={t("যাত্রী বাড়ান", "Increase passengers")}
              className="flex h-6 w-6 items-center justify-center rounded-md text-foreground transition-colors hover:bg-feature-fares-tint hover:text-feature-fares disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus className="h-3 w-3" />
            </button>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onReset}
            className="h-8 border-feature-fares-border bg-card text-feature-fares hover:bg-feature-fares-tint hover:text-feature-fares dark:text-amber-300"
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            {t("সব রুট দেখুন", "Reset")}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-5">
        {matchType === "zone" && matchedRoutes.length > 0 && (
          <p className="rounded-lg border border-feature-fares-border bg-feature-fares-tint/50 px-3 py-2 text-xs font-medium text-feature-fares dark:text-amber-300">
            {t(
              `একই জোন রুটের ভাড়া দেখানো হচ্ছে: ${pickLocalized(matchedRoutes[0].origin, locale)} → ${pickLocalized(matchedRoutes[0].destination, locale)}`,
              `Showing fare for matching zone route: ${pickLocalized(matchedRoutes[0].origin, locale)} → ${pickLocalized(matchedRoutes[0].destination, locale)}`,
            )}
          </p>
        )}

        {matchedRoutes.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {matchedRoutes.map((route) => {
              const calc = calculateRouteFare(route, passengers);
              const vehicleShort = VEHICLE_META[route.vehicle_type]
                ? pickLocalized(VEHICLE_META[route.vehicle_type].short, locale)
                : route.vehicle_type;
              const isPerPerson = route.fare_basis === "per_person";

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
                      {isPerPerson ? (
                        <span className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                          <Users className="h-3 w-3" />
                          {t("জনপ্রতি (Per Person)", "Per Person")}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md border border-feature-fares-border bg-feature-fares-tint px-2 py-0.5 text-[11px] font-semibold text-feature-fares dark:text-amber-300">
                          <Car className="h-3 w-3" />
                          {t("রিজার্ভ (পুরো গাড়ি)", "Reserve (Full Vehicle)")}
                        </span>
                      )}

                      {isPerPerson && (
                        <span className="text-xs text-muted-foreground">
                          ({formatBdt(calc.unitMin, locale)}–{formatBdt(calc.unitMax, locale)} /{" "}
                          {t("জন", "person")})
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-muted-foreground">
                      {isPerPerson
                        ? passengers > 1
                          ? t(
                              `${formatLocaleNumber(passengers, locale)} জনের মোট ভাড়া`,
                              `Total for ${passengers} passengers`,
                            )
                          : t("১ জনের জনপ্রতি ভাড়া", "Per-person rate for 1 passenger")
                        : t(
                            "পুরো গাড়ির রিজার্ভ ভাড়া (যাত্রী সংখ্যায় অপরিবর্তিত)",
                            "Flat full-vehicle reserve fare (unchanged by passenger count)",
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
        ) : (
          <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-feature-fares-border bg-feature-fares-tint/40 p-4 sm:flex-row sm:items-center">
            <p className="text-sm text-foreground">
              {t(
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
              {t("সব রুট দেখুন", "Reset")}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
