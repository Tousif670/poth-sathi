"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { TrainFront } from "lucide-react";
import { FareCalculator } from "@/components/fares/FareCalculator";
import { FareTable } from "@/components/fares/FareTable";
import { SelectedRouteFareCard } from "@/components/fares/SelectedRouteFareCard";
import { useLocale } from "@/context/LocaleProvider";
import { apiFetch } from "@/lib/api";
import {
  extractUniqueLocations,
  matchRoutesForSelection,
  sortRoutesByVehicle,
} from "@/lib/fareUtils";
import { type StaticTransportRoute, loadTier0Json } from "@/lib/staticData";
import { pickLocalized } from "@/lib/utils";

interface BackendFareItem {
  route_id: string;
  origin: string;
  origin_bilingual: { bn: string; en: string };
  destination: string;
  destination_bilingual: { bn: string; en: string };
  vehicle_type: StaticTransportRoute["vehicle_type"];
  fare_basis: StaticTransportRoute["fare_basis"];
  fare_min_bdt: number;
  fare_max_bdt: number;
  distance_km: number | null;
  notes: string | null;
  notes_bilingual: { bn: string; en: string } | null;
  data_source: string;
  is_verified: boolean;
  last_updated: string;
}

interface BackendFareListResponse {
  items: BackendFareItem[];
  count: number;
}

interface SearchedRoutePair {
  origin: string;
  destination: string;
}

export default function FaresPage() {
  const { locale, messages, t } = useLocale();
  const [routes, setRoutes] = useState<StaticTransportRoute[]>([]);
  const [isTier0Fallback, setIsTier0Fallback] = useState(false);
  const [isLoadingTier0, setIsLoadingTier0] = useState<boolean>(false);
  const [tier0Error, setTier0Error] = useState<boolean>(false);

  const [draftOrigin, setDraftOrigin] = useState<string>("");
  const [draftDestination, setDraftDestination] = useState<string>("");
  const [searchedRoute, setSearchedRoute] = useState<SearchedRoutePair | null>(null);
  const [passengers, setPassengers] = useState<number>(1);

  useEffect(() => {
    const controller = new AbortController();

    apiFetch<BackendFareListResponse>(`/transport/fares?lang=${locale}`, {
      signal: controller.signal,
    })
      .then((res) => {
        if (controller.signal.aborted) return;
        const mapped: StaticTransportRoute[] = res.items.map((item) => ({
          id: item.route_id,
          route_id: item.route_id,
          origin: item.origin_bilingual,
          destination: item.destination_bilingual,
          vehicle_type: item.vehicle_type,
          fare_basis: item.fare_basis,
          fare_min_bdt: item.fare_min_bdt,
          fare_max_bdt: item.fare_max_bdt,
          distance_km: item.distance_km ?? 2.0,
          notes: item.notes_bilingual ?? { bn: "", en: "" },
          data_source: item.data_source,
          is_verified: item.is_verified,
          last_updated: item.last_updated,
        }));
        setRoutes(mapped);
        setIsTier0Fallback(false);
        setTier0Error(false);
      })
      .catch(async () => {
        if (controller.signal.aborted) return;
        setIsLoadingTier0(true);
        const staticRoutes = await loadTier0Json<StaticTransportRoute>("fares.json").catch(
          () => [] as StaticTransportRoute[],
        );
        if (controller.signal.aborted) return;
        setRoutes(staticRoutes);
        setIsTier0Fallback(true);
        setTier0Error(staticRoutes.length === 0);
        setIsLoadingTier0(false);
      });

    return () => controller.abort();
  }, [locale]);

  const searchResult = useMemo(() => {
    if (!searchedRoute) {
      return { matched: routes, matchType: "all" as const };
    }
    return matchRoutesForSelection(routes, searchedRoute.origin, searchedRoute.destination);
  }, [routes, searchedRoute]);

  const sortedMatchedRoutes = useMemo(
    () => (searchedRoute ? sortRoutesByVehicle(searchResult.matched) : routes),
    [routes, searchResult.matched, searchedRoute],
  );

  const activeSearchLabel = useMemo(() => {
    if (!searchedRoute) return null;
    const locations = extractUniqueLocations(routes);
    const labelMap = new Map<string, string>();
    for (const loc of locations) {
      labelMap.set(loc.key.toLowerCase(), pickLocalized(loc.label, locale));
    }
    return {
      from: labelMap.get(searchedRoute.origin.trim().toLowerCase()) ?? searchedRoute.origin,
      to:
        labelMap.get(searchedRoute.destination.trim().toLowerCase()) ??
        searchedRoute.destination,
    };
  }, [searchedRoute, routes, locale]);

  const hasPendingChanges = useMemo(() => {
    if (!searchedRoute) return false;
    return (
      draftOrigin.trim().toLowerCase() !== searchedRoute.origin.trim().toLowerCase() ||
      draftDestination.trim().toLowerCase() !== searchedRoute.destination.trim().toLowerCase()
    );
  }, [draftOrigin, draftDestination, searchedRoute]);

  const handleOriginChange = useCallback(
    (nextOrigin: string) => {
      setDraftOrigin(nextOrigin);
      if (
        nextOrigin &&
        draftDestination &&
        nextOrigin.trim().toLowerCase() === draftDestination.trim().toLowerCase()
      ) {
        setDraftDestination("");
      }
    },
    [draftDestination],
  );

  const handleDestinationChange = useCallback((nextDest: string) => {
    setDraftDestination(nextDest);
  }, []);

  const handleSwap = useCallback(() => {
    setDraftOrigin(draftDestination);
    setDraftDestination(draftOrigin);
  }, [draftOrigin, draftDestination]);

  const handleSearch = useCallback(() => {
    const from = draftOrigin.trim();
    const to = draftDestination.trim();
    if (!from || !to || from.toLowerCase() === to.toLowerCase()) return;
    setSearchedRoute({ origin: draftOrigin, destination: draftDestination });
  }, [draftOrigin, draftDestination]);

  const handleReset = useCallback(() => {
    setDraftOrigin("");
    setDraftDestination("");
    setSearchedRoute(null);
    setPassengers(1);
  }, []);

  const handleSelectRoute = useCallback((route: StaticTransportRoute) => {
    setDraftOrigin(route.origin.en.trim());
    setDraftDestination(route.destination.en.trim());
  }, []);

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8" data-feature="fares">
      {/* Feature Header Banner — Warm Amber (#D97706) & Soft Tint (#FFFBEB) */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-feature-fares-border bg-feature-fares-tint p-5 shadow-2xs sm:p-6">
        <div className="flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-feature-fares text-white shadow-xs">
            <TrainFront className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <span className="inline-flex items-center rounded-full border border-feature-fares-border bg-card px-2.5 py-0.5 text-[11px] font-bold text-feature-fares dark:text-amber-300">
              {t("যাতায়াত ভাড়া ও ক্যালকুলেটর", "Transport Fares & Calculator")}
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {t("যাতায়াত ভাড়া গাইড ও ক্যালকুলেটর", "Transport Fare Guide & Calculator")}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t(
                "সিএনজি অটো, টমটম (ইজিবাইক) ও রিকশার ন্যায্য ভাড়ার তালিকা এবং হিসাব",
                "Fair fare guide and trip calculator for CNG autos, Tomtoms, and Rickshaws",
              )}
            </p>
          </div>
        </div>

        {isTier0Fallback && (
          <span className="rounded-full border border-feature-fares-border bg-card px-3 py-1 text-xs font-semibold text-feature-fares dark:text-amber-300">
            {messages.badges.tier0Fallback}
          </span>
        )}
      </section>

      {isLoadingTier0 && (
        <div
          role="status"
          className="rounded-xl border border-feature-fares-border bg-feature-fares-tint/40 p-4 text-sm text-muted-foreground"
        >
          {t("ভাড়ার তালিকা লোড হচ্ছে...", "Loading offline fare snapshot...")}
        </div>
      )}

      {!isLoadingTier0 && tier0Error && (
        <div
          role="alert"
          className="rounded-xl border border-feature-emergency-border bg-feature-emergency-tint/60 p-4 text-sm text-foreground"
        >
          <p className="font-semibold text-feature-emergency dark:text-red-300">
            {t(
              "তথ্য লোড করা সম্ভব হয়নি, জরুরি প্রয়োজনে সরাসরি ৯৯৯-এ কল করুন",
              "Could not load offline snapshot; call 999 directly in an emergency",
            )}
          </p>
        </div>
      )}

      {routes.length > 0 && (
        <FareCalculator
          routes={routes}
          originKey={draftOrigin}
          destinationKey={draftDestination}
          hasSearched={Boolean(searchedRoute)}
          hasPendingChanges={hasPendingChanges}
          onOriginChange={handleOriginChange}
          onDestinationChange={handleDestinationChange}
          onSwap={handleSwap}
          onSearch={handleSearch}
          onReset={handleReset}
        />
      )}

      {searchedRoute && activeSearchLabel && (
        <SelectedRouteFareCard
          originLabel={activeSearchLabel.from}
          destinationLabel={activeSearchLabel.to}
          matchedRoutes={sortedMatchedRoutes}
          matchType={searchResult.matchType}
          passengers={passengers}
          onPassengersChange={setPassengers}
          onReset={handleReset}
        />
      )}

      <FareTable
        routes={routes}
        filteredRoutes={sortedMatchedRoutes}
        hasActiveFilter={Boolean(searchedRoute)}
        activeFilterLabel={activeSearchLabel}
        onResetFilter={handleReset}
        onSelectRoute={handleSelectRoute}
      />
    </main>
  );
}
