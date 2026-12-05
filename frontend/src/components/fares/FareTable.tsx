"use client";

import { ArrowRight, Car, RotateCcw, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocale } from "@/context/LocaleProvider";
import { VEHICLE_META } from "@/lib/fareUtils";
import type { StaticTransportRoute } from "@/lib/staticData";
import { cn, formatBdt, formatLocaleNumber, pickLocalized } from "@/lib/utils";

interface FareTableProps {
  routes: StaticTransportRoute[];
  filteredRoutes?: StaticTransportRoute[];
  hasActiveFilter?: boolean;
  activeFilterLabel?: { from: string; to: string } | null;
  onResetFilter?: () => void;
  onSelectRoute?: (route: StaticTransportRoute) => void;
}

export function FareTable({
  routes,
  filteredRoutes,
  hasActiveFilter = false,
  activeFilterLabel = null,
  onResetFilter,
  onSelectRoute,
}: FareTableProps) {
  const { locale, messages, t } = useLocale();
  const displayRoutes = filteredRoutes ?? routes;

  return (
    <Card className="border-feature-fares-border">
      <CardHeader className="flex flex-col gap-3 border-b border-feature-fares-border/60 bg-feature-fares-tint/40 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-foreground">
            {t("স্থানীয় যাতায়াত ভাড়ার তালিকা", "Local Transport Fare Table")}
          </CardTitle>
          <CardDescription className="mt-1">
            {t(
              "কলাতলী, সুগন্ধা ও লাবণী রুটের নির্ধারিত ভাড়ার পরিসর (D22)",
              "Reference fare ranges across Kolatoli, Sugandha, and Laboni routes (D22)",
            )}
          </CardDescription>
        </div>

        {hasActiveFilter && (
          <div className="flex flex-wrap items-center gap-2">
            {activeFilterLabel && (
              <span className="inline-flex items-center gap-1 rounded-full border border-feature-fares-border bg-card px-3 py-1 text-xs font-semibold text-foreground">
                {activeFilterLabel.from && activeFilterLabel.to ? (
                  <>
                    <span>{activeFilterLabel.from}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-feature-fares" />
                    <span>{activeFilterLabel.to}</span>
                  </>
                ) : (
                  <span>{activeFilterLabel.from || activeFilterLabel.to}</span>
                )}
                <span className="ml-1 rounded-full bg-feature-fares-tint px-1.5 py-0.5 text-[11px] font-bold text-feature-fares dark:text-amber-300">
                  {formatLocaleNumber(displayRoutes.length, locale)}
                </span>
              </span>
            )}

            {onResetFilter && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onResetFilter}
                className="border-feature-fares-border bg-card text-feature-fares hover:bg-feature-fares-tint dark:text-amber-300"
              >
                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                {t("সব রুট দেখুন", "Reset")}
              </Button>
            )}
          </div>
        )}
      </CardHeader>

      <CardContent className="pt-4">
        <div className="overflow-x-auto rounded-xl border border-feature-fares-border/70">
          {hasActiveFilter && displayRoutes.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 px-4 py-8 text-center">
              <p className="text-sm text-muted-foreground">
                {t(
                  "নির্বাচিত রুটের জন্য তালিকায় কোনো ম্যাচিং ভাড়া পাওয়া যায়নি।",
                  "No matching fare rows found for the selected route.",
                )}
              </p>
              {onResetFilter && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onResetFilter}
                  className="border-feature-fares-border bg-card text-feature-fares hover:bg-feature-fares-tint dark:text-amber-300"
                >
                  <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                  {t("সব রুট দেখুন", "Reset")}
                </Button>
              )}
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-feature-fares-border bg-feature-fares-tint text-xs font-bold uppercase text-feature-fares dark:text-amber-300">
                  <th className="py-3 pl-4 pr-3">
                    {t("রুট (শুরু → গন্তব্য)", "Route (Origin → Destination)")}
                  </th>
                  <th className="py-3 px-3">{t("যানবাহন", "Vehicle")}</th>
                  <th className="py-3 px-3">{t("ভাড়ার ধরন", "Fare Basis")}</th>
                  <th className="py-3 px-3">{t("ভাড়ার পরিসর", "Fare Range")}</th>
                  <th className="py-3 pl-3 pr-4">{t("স্ট্যাটাস", "Status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {displayRoutes.map((route) => {
                  const vehicleLabel = VEHICLE_META[route.vehicle_type]
                    ? pickLocalized(VEHICLE_META[route.vehicle_type].full, locale)
                    : route.vehicle_type;

                  return (
                    <tr
                      key={route.route_id}
                      onClick={onSelectRoute ? () => onSelectRoute(route) : undefined}
                      className={cn(
                        "transition-colors hover:bg-feature-fares-tint/40",
                        hasActiveFilter &&
                          "border-l-4 border-l-feature-fares bg-feature-fares-tint/50",
                        onSelectRoute && "cursor-pointer",
                      )}
                    >
                      <td className="py-3 pl-4 pr-3">
                        <div className="flex flex-wrap items-center gap-1.5 font-semibold text-foreground">
                          <span>{pickLocalized(route.origin, locale)}</span>
                          <ArrowRight className="inline h-3.5 w-3.5 shrink-0 text-feature-fares" />
                          <span>{pickLocalized(route.destination, locale)}</span>
                          {hasActiveFilter && (
                            <span className="ml-1 rounded-full border border-feature-fares-border bg-card px-2 py-0.5 text-[10px] font-bold text-feature-fares dark:text-amber-300">
                              {t("নির্বাচিত", "Matched")}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {pickLocalized(route.notes, locale)} (
                          {formatLocaleNumber(route.distance_km, locale)} {t("কিমি", "km")})
                        </p>
                      </td>
                      <td className="py-3 px-3 text-xs font-medium text-foreground">
                        {vehicleLabel}
                      </td>
                      <td className="py-3 px-3 text-xs">
                        {route.fare_basis === "per_person" ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                            <Users className="h-3 w-3" />
                            {t("জনপ্রতি (Per Person)", "Per Person")}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md border border-feature-fares-border bg-feature-fares-tint px-2.5 py-0.5 font-semibold text-feature-fares dark:text-amber-300">
                            <Car className="h-3 w-3" />
                            {t("রিজার্ভ (Per Vehicle)", "Reserve (Per Vehicle)")}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-bold text-feature-fares dark:text-amber-300">
                        {formatBdt(route.fare_min_bdt, locale)} –{" "}
                        {formatBdt(route.fare_max_bdt, locale)}
                      </td>
                      <td className="py-3 pl-3 pr-4 text-xs">
                        <span className="rounded-full border border-feature-fares-border bg-feature-fares-tint px-2.5 py-0.5 text-[11px] font-semibold text-feature-fares dark:text-amber-200">
                          {route.is_verified ? messages.badges.verified : messages.badges.sample}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
