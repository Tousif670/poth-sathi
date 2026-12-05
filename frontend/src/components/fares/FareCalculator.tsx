"use client";

import { type FormEvent, useMemo } from "react";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  Calculator,
  MapPin,
  Navigation,
  RotateCcw,
  Search,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocale } from "@/context/LocaleProvider";
import {
  extractPopularPairs,
  extractUniqueLocations,
  getDestinationOptions,
} from "@/lib/fareUtils";
import type { StaticTransportRoute } from "@/lib/staticData";
import { cn, pickLocalized } from "@/lib/utils";

interface FareCalculatorProps {
  routes: StaticTransportRoute[];
  originKey: string;
  destinationKey: string;
  hasSearched: boolean;
  hasPendingChanges: boolean;
  onOriginChange: (value: string) => void;
  onDestinationChange: (value: string) => void;
  onSwap: () => void;
  onSearch: () => void;
  onReset: () => void;
}

export function FareCalculator({
  routes,
  originKey,
  destinationKey,
  hasSearched,
  hasPendingChanges,
  onOriginChange,
  onDestinationChange,
  onSwap,
  onSearch,
  onReset,
}: FareCalculatorProps) {
  const { locale, t } = useLocale();

  const locationOptions = useMemo(() => extractUniqueLocations(routes), [routes]);
  const destinationOptions = useMemo(
    () => getDestinationOptions(locationOptions, originKey),
    [locationOptions, originKey],
  );
  const popularPairs = useMemo(() => extractPopularPairs(routes), [routes]);

  const hasSelection = Boolean(originKey || destinationKey);
  const isSameEndpoint =
    Boolean(originKey && destinationKey) &&
    originKey.trim().toLowerCase() === destinationKey.trim().toLowerCase();
  const canSearch = Boolean(originKey && destinationKey && !isSameEndpoint);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (canSearch) {
      onSearch();
    }
  };

  let helperPrompt: string | null = null;
  let isReadyPrompt = false;

  if (!originKey && !destinationKey) {
    helperPrompt = t(
      "ভাড়া দেখতে শুরু এবং গন্তব্য স্থান নির্বাচন করে 'ভাড়া দেখুন' বাটনে ক্লিক করুন।",
      "Select both origin and destination, then click 'Search Fare' to calculate fares.",
    );
  } else if (!originKey) {
    helperPrompt = t(
      "অনুগ্রহ করে শুরুর স্থান (From) নির্বাচন করুন।",
      "Please select an origin (From) location.",
    );
  } else if (!destinationKey) {
    helperPrompt = t(
      "এবার গন্তব্য স্থান (To) নির্বাচন করে 'ভাড়া দেখুন' বাটনে ক্লিক করুন।",
      "Now select a destination (To) location and click 'Search Fare'.",
    );
  } else if (isSameEndpoint) {
    helperPrompt = t(
      "শুরু এবং গন্তব্যের জন্য ভিন্ন দুটি স্থান নির্বাচন করুন।",
      "Please select different origin and destination locations.",
    );
  } else if (!hasSearched || hasPendingChanges) {
    isReadyPrompt = true;
    helperPrompt = t(
      "নির্বাচিত রুটের ভাড়া দেখতে 'ভাড়া দেখুন' বাটনে ক্লিক করুন।",
      "Click 'Search Fare' to calculate and display fares for this route.",
    );
  }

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
              "শুরু → গন্তব্য নির্বাচন করে 'ভাড়া দেখুন' বাটনে ক্লিক করলে সিএনজি, টমটম ও রিকশার ভাড়া দেখাবে",
              "Choose From → To and click 'Search Fare' to view CNG, Tomtom, and Rickshaw fares",
            )}
          </CardDescription>
        </div>

        {(hasSearched || hasSelection) && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onReset}
            className="w-fit shrink-0 border-feature-fares-border bg-card text-feature-fares hover:bg-feature-fares-tint hover:text-feature-fares dark:text-amber-300"
          >
            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
            {t("সব রুট দেখুন", "Reset")}
          </Button>
        )}
      </CardHeader>

      <CardContent className="space-y-4 pt-5">
        {/* Horizontal [ From ] -> [ To ] [ Search ] Form */}
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 items-end gap-3 md:grid-cols-[1fr_auto_1fr_auto]"
        >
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
              {destinationOptions.map((loc) => (
                <option key={`to-${loc.key}`} value={loc.key}>
                  {pickLocalized(loc.label, locale)}
                </option>
              ))}
            </select>
          </div>

          {/* Explicit Search Button */}
          <Button
            type="submit"
            disabled={!canSearch}
            className="h-10 w-full rounded-xl bg-feature-fares px-5 text-sm font-semibold text-white shadow-xs hover:bg-feature-fares-hover focus-visible:ring-feature-fares/40 md:w-auto"
          >
            <Search className="h-4 w-4" />
            <span>{t("ভাড়া দেখুন", "Search Fare")}</span>
          </Button>
        </form>

        {/* Helper Prompt */}
        {helperPrompt && (
          <p
            role="status"
            className={cn(
              "text-xs font-medium",
              isReadyPrompt
                ? "text-feature-fares dark:text-amber-300"
                : "text-muted-foreground",
            )}
          >
            {helperPrompt}
          </p>
        )}

        {/* Quick Popular Route Pills (populate draft selectors without triggering search) */}
        {popularPairs.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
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
      </CardContent>
    </Card>
  );
}
