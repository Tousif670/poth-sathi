"use client";

import { RotateCcw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/context/LocaleProvider";
import {
  HOTEL_AREA_OPTIONS,
  HOTEL_CATEGORY_OPTIONS,
  type HotelFilterState,
  KEY_FILTER_AMENITIES,
} from "@/lib/hotelUtils";
import { formatBdt, formatLocaleNumber } from "@/lib/utils";

export type { HotelFilterState };

interface HotelFiltersProps {
  filters: HotelFilterState;
  onChange: (next: HotelFilterState) => void;
  onSearch: () => void;
  onReset: () => void;
}

export function HotelFilters({ filters, onChange, onSearch, onReset }: HotelFiltersProps) {
  const { locale, t } = useLocale();

  const toggleAmenity = (id: string) => {
    const exists = filters.amenities.includes(id);
    const nextAmenities = exists
      ? filters.amenities.filter((a) => a !== id)
      : [...filters.amenities, id];
    onChange({ ...filters, amenities: nextAmenities });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSearch();
      }}
      className="rounded-xl border border-feature-hotels-border bg-card p-4 space-y-4 shadow-sm"
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* Search */}
        <div className="space-y-1.5">
          <label htmlFor="hotel-search-input" className="text-xs font-semibold text-foreground">
            {t("হোটেল বা এলাকা খুঁজুন", "Search Hotel or Area")}
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              id="hotel-search-input"
              type="text"
              value={filters.search}
              onChange={(e) => onChange({ ...filters, search: e.target.value })}
              placeholder={t("হোটেলের নাম বা এলাকা...", "Hotel name or zone...")}
              className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm focus:border-feature-hotels focus:outline-none"
            />
          </div>
        </div>

        {/* Area / Location (all 11 zones) */}
        <div className="space-y-1.5">
          <label htmlFor="area-select" className="text-xs font-semibold text-foreground">
            {t("এলাকা / লোকেশন (১১টি জোন)", "Area / Location (11 Zones)")}
          </label>
          <select
            id="area-select"
            value={filters.area}
            onChange={(e) =>
              onChange({
                ...filters,
                area: e.target.value as HotelFilterState["area"],
              })
            }
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-feature-hotels focus:outline-none"
          >
            <option value="">{t("সব এলাকা (১১টি জোন)", "All 11 Zones")}</option>
            {HOTEL_AREA_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {locale === "bn" ? `${opt.bn} (${opt.en})` : opt.en}
              </option>
            ))}
          </select>
        </div>

        {/* Category */}
        <div className="space-y-1.5">
          <label htmlFor="category-select" className="text-xs font-semibold text-foreground">
            {t("হোটেল ক্যাটাগরি", "Hotel Category")}
          </label>
          <select
            id="category-select"
            value={filters.category}
            onChange={(e) =>
              onChange({
                ...filters,
                category: e.target.value as HotelFilterState["category"],
              })
            }
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-feature-hotels focus:outline-none"
          >
            <option value="">{t("সব ক্যাটাগরি", "All Categories")}</option>
            {HOTEL_CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {locale === "bn" ? `${opt.bn} (${opt.en})` : opt.en}
              </option>
            ))}
          </select>
        </div>

        {/* Max Budget Slider + Input */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold">
            <label htmlFor="budget-slider" className="text-foreground">
              {t("সর্বোচ্চ বাজেট (প্রতি রাত)", "Max Budget (BDT/night)")}
            </label>
            <span className="rounded-md bg-feature-hotels-tint px-2 py-0.5 font-bold text-feature-hotels dark:text-indigo-300">
              {formatBdt(filters.maxPriceBdt, locale)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              id="budget-slider"
              type="range"
              min={1000}
              max={50000}
              step={500}
              value={filters.maxPriceBdt}
              onChange={(e) =>
                onChange({
                  ...filters,
                  maxPriceBdt: Number(e.target.value),
                })
              }
              className="flex-1 accent-feature-hotels"
            />
            <input
              aria-label={t("সর্বোচ্চ বাজেট ইনপুট", "Max budget input")}
              type="number"
              min={800}
              max={110000}
              step={500}
              value={filters.maxPriceBdt}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (!Number.isNaN(val)) {
                  onChange({
                    ...filters,
                    maxPriceBdt: Math.max(0, Math.min(110000, val)),
                  });
                }
              }}
              className="w-24 rounded-lg border border-border bg-background px-2 py-1 text-xs font-semibold focus:border-feature-hotels focus:outline-none"
            />
          </div>
        </div>

        {/* Minimum Rating */}
        <div className="space-y-1.5">
          <label htmlFor="min-rating-select" className="text-xs font-semibold text-foreground">
            {t("ন্যূনতম রেটিং", "Minimum Rating")}
          </label>
          <select
            id="min-rating-select"
            value={filters.minRating}
            onChange={(e) =>
              onChange({
                ...filters,
                minRating: Number(e.target.value),
              })
            }
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-feature-hotels focus:outline-none"
          >
            <option value={0}>{t("যেকোনো রেটিং", "Any Rating")}</option>
            <option value={3}>{formatLocaleNumber("3.0", locale)}+ ★</option>
            <option value={3.5}>{formatLocaleNumber("3.5", locale)}+ ★</option>
            <option value={4}>{formatLocaleNumber("4.0", locale)}+ ★</option>
            <option value={4.5}>{formatLocaleNumber("4.5", locale)}+ ★</option>
          </select>
        </div>

        {/* Sort By */}
        <div className="space-y-1.5">
          <label htmlFor="sort-select" className="text-xs font-semibold text-foreground">
            {t("সাজানোর ক্রম", "Sort By")}
          </label>
          <select
            id="sort-select"
            value={filters.sort}
            onChange={(e) =>
              onChange({
                ...filters,
                sort: e.target.value as HotelFilterState["sort"],
              })
            }
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-feature-hotels focus:outline-none"
          >
            <option value="recommended">{t("প্রস্তাবিত (সেরা মিল)", "Recommended")}</option>
            <option value="price_asc">{t("ভাড়া (কম থেকে বেশি)", "Price: Low to High")}</option>
            <option value="rating">{t("সর্বোচ্চ রেটিং", "Highest Rated")}</option>
            <option value="beach_dist">{t("সৈকতের সবচেয়ে কাছে", "Closest to Beach")}</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground">
            {t("মূল সুবিধাসমূহ:", "Key Amenities:")}
          </span>
          {KEY_FILTER_AMENITIES.map((item) => {
            const active = filters.amenities.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleAmenity(item.id)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? "border-feature-hotels bg-feature-hotels text-white shadow-2xs"
                    : "border-border bg-background text-muted-foreground hover:border-feature-hotels-border hover:bg-feature-hotels-tint hover:text-feature-hotels"
                }`}
              >
                {locale === "bn" ? item.bn : item.en}
              </button>
            );
          })}
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onReset}
            className="gap-1.5 border-border text-muted-foreground hover:border-feature-hotels-border hover:bg-feature-hotels-tint hover:text-feature-hotels dark:hover:text-indigo-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{t("রিসেট", "Reset")}</span>
          </Button>
          <Button
            type="submit"
            size="sm"
            className="gap-1.5 bg-feature-hotels px-5 font-semibold text-white shadow-xs hover:bg-feature-hotels-hover"
          >
            <Search className="h-4 w-4" />
            <span>{t("হোটেল খুঁজুন", "Search Hotels")}</span>
          </Button>
        </div>
      </div>
    </form>
  );
}
