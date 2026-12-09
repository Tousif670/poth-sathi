"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Flag, Hotel, MessageSquarePlus, Navigation, Search, Star } from "lucide-react";
import { HotelCard } from "@/components/hotels/HotelCard";
import { HotelFilters, type HotelFilterState } from "@/components/hotels/HotelFilters";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthProvider";
import { useLocale } from "@/context/LocaleProvider";
import { apiFetch } from "@/lib/api";
import {
  DEFAULT_HOTEL_FILTERS,
  filterAndSortHotels,
  getAmenityLabel,
  getAreaLabel,
  getCategoryLabel,
} from "@/lib/hotelUtils";
import { type HotelArea, type StaticHotel, loadTier0Json } from "@/lib/staticData";
import { type BilingualText, formatBdt, formatLocaleNumber, pickLocalized } from "@/lib/utils";

interface BackendHotelItem {
  hotel_id: string;
  name: string;
  name_bilingual: BilingualText;
  area: HotelArea;
  area_label?: BilingualText | null;
  category?: string | null;
  description: string | null;
  description_bilingual: BilingualText | null;
  address: string | null;
  address_bilingual: BilingualText | null;
  price_min_bdt: number;
  price_max_bdt: number;
  price_range?: string | null;
  budget_friendly?: boolean | null;
  distance_to_beach_km?: number | null;
  review_count?: number;
  amenities: string[];
  rating: number;
  phone: string | null;
  lat: number | null;
  lon: number | null;
  image_url: string;
  data_source: string;
  is_verified: boolean;
  is_indicative?: boolean;
  last_updated: string;
  match_score: number;
}

interface BackendHotelResponse {
  items: BackendHotelItem[];
  total: number;
}

const PAGE_SIZE = 18;

export default function HotelsPage() {
  const { locale, messages, t } = useLocale();
  const { session } = useAuth();
  const [draftFilters, setDraftFilters] = useState<HotelFilterState>(DEFAULT_HOTEL_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<HotelFilterState>(DEFAULT_HOTEL_FILTERS);
  const [hasSearched, setHasSearched] = useState<boolean>(false);
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const resultsRef = useRef<HTMLElement | null>(null);
  const [hotels, setHotels] = useState<StaticHotel[]>([]);
  const [isTier0Fallback, setIsTier0Fallback] = useState(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<boolean>(false);
  const [selectedHotel, setSelectedHotel] = useState<StaticHotel | null>(null);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewRating, setReviewRating] = useState(5);
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);

  const handleFiltersChange = (next: HotelFilterState) => {
    setDraftFilters(next);
  };

  const handleSearch = () => {
    setAppliedFilters({ ...draftFilters, amenities: [...draftFilters.amenities] });
    setVisibleCount(PAGE_SIZE);
    setHasSearched(true);
    requestAnimationFrame(() => {
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  };

  const handleResetFilters = () => {
    setDraftFilters(DEFAULT_HOTEL_FILTERS);
    setAppliedFilters(DEFAULT_HOTEL_FILTERS);
    setVisibleCount(PAGE_SIZE);
    setHasSearched(false);
  };

  const handleShowAllHotels = () => {
    setDraftFilters(DEFAULT_HOTEL_FILTERS);
    setAppliedFilters(DEFAULT_HOTEL_FILTERS);
    setVisibleCount(PAGE_SIZE);
    setHasSearched(true);
  };

  const handleReportWrongInfo = async (hotel: StaticHotel) => {
    try {
      const res = await apiFetch<{ message_bn: string; message_en: string }>("/reports", {
        method: "POST",
        token: session?.idToken,
        body: {
          entity_type: "hotel",
          entity_id: hotel.hotel_id,
          issue_description: "User flagged hotel tariff or details for verification.",
        },
      });
      setFeedbackNotice(locale === "bn" ? res.message_bn : res.message_en);
    } catch {
      setFeedbackNotice(
        t(
          "ধন্যবাদ। আপনার প্রতিবেদনটি পর্যালোচনার জন্য নোট করা হয়েছে।",
          "Thank you. Your report has been noted for review.",
        ),
      );
    }
  };

  const handleSubmitReview = async (hotel: StaticHotel) => {
    if (!reviewComment.trim()) return;
    try {
      const res = await apiFetch<{ sentiment: { overall: string } }>(
        `/hotels/${hotel.hotel_id}/reviews`,
        {
          method: "POST",
          token: session?.idToken,
          body: {
            rating: reviewRating,
            comment: reviewComment.trim(),
            lang: locale,
          },
        },
      );
      setReviewComment("");
      setFeedbackNotice(
        t(
          `রিভিউ জমা হয়েছে! সেন্টিমেন্ট: ${res.sentiment.overall}`,
          `Review submitted! Detected sentiment: ${res.sentiment.overall}`,
        ),
      );
    } catch {
      setFeedbackNotice(
        t(
          "রিভিউ জমা দিতে উপরে 'অতিথি হিসেবে শুরু করুন' বাটনে ক্লিক করুন।",
          "Please click 'Continue as Guest' in the top bar before posting a review.",
        ),
      );
    }
  };

  useEffect(() => {
    const controller = new AbortController();

    apiFetch<BackendHotelResponse>(`/hotels?limit=400&lang=${locale}`, {
      signal: controller.signal,
    })
      .then((res) => {
        if (controller.signal.aborted) return;
        const mapped: StaticHotel[] = res.items.map((item) => ({
          id: item.hotel_id,
          hotel_id: item.hotel_id,
          name: item.name_bilingual,
          area: item.area,
          area_label: item.area_label ?? undefined,
          category: item.category ?? undefined,
          description: item.description_bilingual ?? { bn: item.name, en: item.name },
          address: item.address_bilingual ?? { bn: "", en: "" },
          price_min_bdt: item.price_min_bdt,
          price_max_bdt: item.price_max_bdt,
          price_range: item.price_range ?? undefined,
          budget_friendly: item.budget_friendly ?? undefined,
          distance_to_beach_km: item.distance_to_beach_km ?? null,
          review_count: item.review_count ?? 0,
          amenities: item.amenities,
          rating: item.rating,
          phone: item.phone ?? null,
          lat: item.lat ?? null,
          lon: item.lon ?? null,
          image_url: item.image_url,
          data_source: item.data_source,
          is_verified: item.is_verified,
          is_indicative: item.is_indicative ?? !item.is_verified,
          last_updated: item.last_updated,
          match_score: item.match_score,
        }));
        setHotels(mapped);
        setIsTier0Fallback(false);
        setLoadError(false);
        setIsLoading(false);
      })
      .catch(async () => {
        if (controller.signal.aborted) return;
        const staticHotels = await loadTier0Json<StaticHotel>("hotels.json").catch(
          () => [] as StaticHotel[],
        );
        if (controller.signal.aborted) return;
        setHotels(staticHotels);
        setIsTier0Fallback(true);
        setLoadError(staticHotels.length === 0);
        setIsLoading(false);
      });

    return () => controller.abort();
  }, [locale]);

  const displayedHotels = useMemo(
    () => (hasSearched ? filterAndSortHotels(hotels, appliedFilters) : []),
    [hasSearched, hotels, appliedFilters],
  );

  const visibleHotels = useMemo(
    () => displayedHotels.slice(0, visibleCount),
    [displayedHotels, visibleCount],
  );

  const hasMore = visibleCount < displayedHotels.length;

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8" data-feature="hotels">
      {/* Feature Header Banner — Royal Indigo (#4F46E5) & Soft Tint (#EEF2FF) */}
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-feature-hotels-border bg-feature-hotels-tint p-5 shadow-2xs sm:p-6">
        <div className="flex items-start gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-feature-hotels text-white shadow-xs">
            <Hotel className="h-6 w-6" />
          </div>
          <div className="space-y-1">
            <span className="inline-flex items-center rounded-full border border-feature-hotels-border bg-card px-2.5 py-0.5 text-[11px] font-bold text-feature-hotels dark:text-indigo-300">
              {t("হোটেল গাইড ও রেকমেন্ডার", "Hotels Guide & Recommender")}
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {t("কক্সবাজার হোটেল এক্সপ্লোরার ও রেকমেন্ডার", "Cox's Bazar Hotel Explorer & Recommender")}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t(
                "১১টি জোনের ৪০০টি হোটেল থেকে এলাকা, ক্যাটাগরি, বাজেট ও সুবিধার ভিত্তিতে সেরা হোটেল খুঁজুন",
                "Explore 400 Cox's Bazar hotels across 11 zones ranked by budget, area, rating, and amenities",
              )}
            </p>
          </div>
        </div>

        {isTier0Fallback && (
          <span className="rounded-full border border-feature-fares-border bg-feature-fares-tint px-3 py-1 text-xs font-semibold text-feature-fares dark:text-amber-300">
            {messages.badges.tier0Fallback}
          </span>
        )}
      </section>

      <HotelFilters
        filters={draftFilters}
        onChange={handleFiltersChange}
        onSearch={handleSearch}
        onReset={handleResetFilters}
      />

      <section ref={resultsRef} className="space-y-4 scroll-mt-6" aria-live="polite">
        {!hasSearched ? (
          <div className="rounded-2xl border border-dashed border-feature-hotels-border bg-feature-hotels-tint/35 px-6 py-12 text-center shadow-2xs">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-feature-hotels-border bg-feature-hotels-tint text-feature-hotels dark:text-indigo-300">
              <Search className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-bold text-foreground">
              {t("পছন্দের হোটেল খুঁজতে ফিল্টার নির্বাচন করুন", "Find Your Ideal Stay in Cox's Bazar")}
            </h2>
            <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">
              {t(
                "আপনার পছন্দের এলাকা, বাজেট বা সুবিধা নির্বাচন করে 'হোটেল খুঁজুন' বাটনে ক্লিক করুন",
                "Select your preferred area, budget, or amenities and click 'Search Hotels' to view matching stays",
              )}
            </p>
            {!isLoading && hotels.length > 0 && (
              <span className="mt-4 inline-flex items-center rounded-full border border-feature-hotels-border bg-card px-3 py-1 text-xs font-semibold text-feature-hotels dark:text-indigo-300">
                {t(
                  `${formatLocaleNumber(hotels.length, locale)}টি হোটেল অনুসন্ধানের জন্য প্রস্তুত`,
                  `${hotels.length} hotels ready to search`,
                )}
              </span>
            )}
          </div>
        ) : (
          <>
            {isLoading && (
              <div
                role="status"
                className="rounded-xl border border-feature-hotels-border bg-feature-hotels-tint/40 p-4 text-sm text-muted-foreground"
              >
                {t("হোটেল তথ্য লোড হচ্ছে...", "Loading Cox's Bazar hotels dataset...")}
              </div>
            )}

            {!isLoading && loadError && (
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

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-feature-hotels-border bg-feature-hotels-tint px-3 py-1 font-medium text-feature-hotels dark:text-indigo-300">
                {t("দেখানো হচ্ছে:", "Showing:")}{" "}
                <strong>
                  {formatLocaleNumber(visibleHotels.length, locale)} /{" "}
                  {formatLocaleNumber(displayedHotels.length, locale)}
                </strong>{" "}
                {t("টি হোটেল", "hotels")}
                {displayedHotels.length !== hotels.length && (
                  <span className="opacity-80">
                    ({t("মোট", "of")} {formatLocaleNumber(hotels.length, locale)})
                  </span>
                )}
              </span>
            </div>

            {!isLoading && displayedHotels.length === 0 ? (
              <div className="rounded-xl border border-dashed border-feature-hotels-border bg-feature-hotels-tint/30 p-10 text-center space-y-3">
                <p className="font-medium text-foreground">
                  {t("এই বাজেট বা ফিল্টারে কোনো হোটেল পাওয়া যায়নি।", "No hotels match the selected filters.")}
                </p>
                <Button
                  type="button"
                  size="sm"
                  onClick={handleShowAllHotels}
                  className="bg-feature-hotels text-white hover:bg-feature-hotels-hover"
                >
                  {t("সব হোটেল দেখুন", "Show All Hotels")}
                </Button>
              </div>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleHotels.map((hotel) => (
                    <HotelCard key={hotel.hotel_id} hotel={hotel} onSelect={setSelectedHotel} />
                  ))}
                </div>

                {hasMore && (
                  <div className="flex justify-center pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                      className="border-feature-hotels-border px-8 font-semibold text-feature-hotels hover:bg-feature-hotels hover:text-white dark:text-indigo-300"
                    >
                      {t(
                        `আরও দেখুন (${formatLocaleNumber(displayedHotels.length - visibleHotels.length, locale)}টি বাকি)`,
                        `Load More (${displayedHotels.length - visibleHotels.length} remaining)`,
                      )}
                    </Button>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </section>

      {selectedHotel && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-feature-hotels-border bg-card p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center rounded-md border border-feature-hotels-border bg-feature-hotels-tint px-2 py-0.5 text-[11px] font-semibold text-feature-hotels dark:text-indigo-300">
                    {getAreaLabel(selectedHotel.area, locale, selectedHotel.area_label)}
                  </span>
                  {selectedHotel.category && (
                    <span className="inline-flex items-center rounded-md border border-border bg-muted/60 px-2 py-0.5 text-[11px] font-semibold text-foreground">
                      {getCategoryLabel(selectedHotel.category, locale)}
                    </span>
                  )}
                </div>
                <h2 className="text-xl font-bold text-foreground">
                  {pickLocalized(selectedHotel.name, locale)}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {pickLocalized(selectedHotel.address, locale)}
                </p>
              </div>
              <Button type="button" variant="ghost" size="sm" onClick={() => setSelectedHotel(null)}>
                ✕
              </Button>
            </div>

            <p className="text-sm text-foreground">{pickLocalized(selectedHotel.description, locale)}</p>

            <div className="rounded-xl border border-feature-hotels-border bg-feature-hotels-tint/60 p-3.5 text-sm space-y-1.5">
              <p>
                <strong>{t("ভাড়ার সীমা:", "Tariff Range:")}</strong>{" "}
                <span className="font-bold text-feature-hotels dark:text-indigo-300">
                  {formatBdt(selectedHotel.price_min_bdt, locale)} –{" "}
                  {formatBdt(selectedHotel.price_max_bdt, locale)}
                </span>
              </p>
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                  <span>
                    {formatLocaleNumber(selectedHotel.rating.toFixed(1), locale)}
                    {selectedHotel.review_count
                      ? ` (${formatLocaleNumber(selectedHotel.review_count, locale)} ${t("রিভিউ", "reviews")})`
                      : ""}
                  </span>
                </span>
                {selectedHotel.distance_to_beach_km !== undefined &&
                  selectedHotel.distance_to_beach_km !== null && (
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      <Navigation className="h-3.5 w-3.5 text-feature-hotels" />
                      <span>
                        {formatLocaleNumber(selectedHotel.distance_to_beach_km.toFixed(1), locale)}{" "}
                        {t("কিমি সৈকত থেকে", "km from beach")}
                      </span>
                    </span>
                  )}
              </div>
              {selectedHotel.phone && selectedHotel.phone !== "EXAMPLE_PHONE" && (
                <p>
                  <strong>{t("ফোন:", "Phone:")}</strong> {selectedHotel.phone}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                {t("তথ্যসূত্র:", "Source:")} {selectedHotel.data_source} •{" "}
                {t("সর্বশেষ আপডেট:", "Last Updated:")} {selectedHotel.last_updated}
              </p>
            </div>

            {selectedHotel.amenities.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-foreground">
                  {t("উপলব্ধ সুবিধাসমূহ:", "Available Facilities:")}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {selectedHotel.amenities.map((amenity) => (
                    <span
                      key={amenity}
                      className="rounded-md border border-border bg-muted/60 px-2.5 py-1 text-xs text-foreground"
                    >
                      {getAmenityLabel(amenity, locale)}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2 border-t border-border pt-3">
              <p className="text-xs font-semibold flex items-center gap-1.5 text-feature-hotels dark:text-indigo-300">
                <MessageSquarePlus className="h-3.5 w-3.5" />
                <span>{t("রিভিউ ও সেন্টিমেন্ট যোগ করুন (P1)", "Write a Review with Sentiment Analysis (P1)")}</span>
              </p>
              <div className="flex gap-2">
                <select
                  aria-label="Rating"
                  value={reviewRating}
                  onChange={(e) => setReviewRating(Number(e.target.value))}
                  className="rounded-lg border border-border bg-background px-2 py-1.5 text-xs"
                >
                  {[5, 4, 3, 2, 1].map((r) => (
                    <option key={r} value={r}>
                      {r} ★
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder={t("যেমন: ঘর পরিষ্কার এবং সুন্দর...", "e.g. Room was clean and great...")}
                  className="flex-1 rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={() => handleSubmitReview(selectedHotel)}
                  className="bg-feature-hotels text-white hover:bg-feature-hotels-hover"
                >
                  {t("জমা দিন", "Post")}
                </Button>
              </div>
            </div>

            {feedbackNotice && (
              <p className="rounded-lg border border-feature-nearby-border bg-feature-nearby-tint p-2.5 text-xs font-medium text-feature-nearby dark:text-emerald-200">
                {feedbackNotice}
              </p>
            )}

            <div className="flex items-center justify-between pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleReportWrongInfo(selectedHotel)}
                className="gap-1.5 text-xs"
              >
                <Flag className="h-3.5 w-3.5 text-feature-fares" />
                <span>{t("ভুল তথ্য রিপোর্ট করুন", "Report Wrong Info")}</span>
              </Button>
              <Button
                type="button"
                className="bg-feature-hotels text-white hover:bg-feature-hotels-hover"
                onClick={() => {
                  setSelectedHotel(null);
                  setFeedbackNotice(null);
                }}
              >
                {t("বন্ধ করুন", "Close")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
