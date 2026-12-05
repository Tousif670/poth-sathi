"use client";

import { CheckCircle2, Info, MapPin, Navigation, Phone, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useLocale } from "@/context/LocaleProvider";
import { getAmenityLabel, getAreaLabel, getCategoryLabel } from "@/lib/hotelUtils";
import type { StaticHotel } from "@/lib/staticData";
import { formatBdt, formatLocaleNumber, pickLocalized } from "@/lib/utils";

interface HotelCardProps {
  hotel: StaticHotel;
  onSelect?: (hotel: StaticHotel) => void;
}

export function HotelCard({ hotel, onSelect }: HotelCardProps) {
  const { locale, messages, t } = useLocale();
  const areaLabel = getAreaLabel(hotel.area, locale, hotel.area_label);
  const categoryLabel = getCategoryLabel(hotel.category, locale);

  const matchPercent =
    hotel.match_score !== undefined ? Math.round(hotel.match_score * 100) : null;

  const visibleAmenities = hotel.amenities.slice(0, 6);
  const hiddenAmenityCount = Math.max(0, hotel.amenities.length - visibleAmenities.length);
  const showPhone = Boolean(hotel.phone && hotel.phone !== "EXAMPLE_PHONE");

  return (
    <Card
      className="flex flex-col justify-between border-border transition-all hover:border-feature-hotels-border hover:shadow-md"
      data-testid={`hotel-card-${hotel.hotel_id}`}
    >
      <CardHeader className="space-y-2 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-md border border-feature-hotels-border bg-feature-hotels-tint px-2.5 py-0.5 text-xs font-semibold text-feature-hotels dark:text-indigo-300">
              <MapPin className="h-3 w-3" />
              <span>{areaLabel}</span>
            </span>
            {categoryLabel && (
              <span className="inline-flex items-center rounded-md border border-border bg-muted/60 px-2 py-0.5 text-[11px] font-semibold text-foreground">
                {categoryLabel}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {matchPercent !== null && (
              <span className="rounded-full bg-feature-hotels px-2.5 py-0.5 text-xs font-bold text-white shadow-2xs">
                {formatLocaleNumber(matchPercent, locale)}% {t("মিল", "Match")}
              </span>
            )}
            {hotel.is_verified ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-feature-nearby-border bg-feature-nearby-tint px-2 py-0.5 text-[11px] font-semibold text-feature-nearby dark:text-emerald-200">
                <CheckCircle2 className="h-3 w-3" />
                <span>{messages.badges.verified}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-feature-fares-border bg-feature-fares-tint px-2 py-0.5 text-[11px] font-semibold text-feature-fares dark:text-amber-200">
                <Info className="h-3 w-3" />
                <span>{t("নির্দেশনামূলক", "Indicative")}</span>
              </span>
            )}
          </div>
        </div>

        <CardTitle className="text-lg font-bold text-foreground">
          {pickLocalized(hotel.name, locale)}
        </CardTitle>
        <CardDescription className="line-clamp-2 text-xs">
          {pickLocalized(hotel.description, locale)}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex items-baseline justify-between rounded-xl border border-feature-hotels-border/60 bg-feature-hotels-tint/50 px-3 py-2.5">
          <div>
            <p className="text-xs text-muted-foreground">{t("প্রতি রাতের ভাড়া", "Tariff per night")}</p>
            <p className="text-base font-bold text-feature-hotels dark:text-indigo-300">
              {formatBdt(hotel.price_min_bdt, locale)} – {formatBdt(hotel.price_max_bdt, locale)}
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-md border border-feature-fares-border bg-feature-fares-tint px-2 py-1 text-xs font-semibold text-feature-fares dark:text-amber-200">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
            <span>{formatLocaleNumber(hotel.rating.toFixed(1), locale)}</span>
            {hotel.review_count !== undefined && hotel.review_count > 0 && (
              <span className="text-[11px] font-normal opacity-80">
                ({formatLocaleNumber(hotel.review_count, locale)})
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {visibleAmenities.length > 0 ? (
            visibleAmenities.map((amenity) => (
              <span
                key={amenity}
                className="rounded-md border border-border bg-muted/60 px-2 py-0.5 text-xs text-muted-foreground"
              >
                {getAmenityLabel(amenity, locale)}
              </span>
            ))
          ) : (
            <span className="text-xs text-muted-foreground">
              {t("মৌলিক সুবিধা উপলব্ধ", "Standard stay")}
            </span>
          )}
          {hiddenAmenityCount > 0 && (
            <span className="rounded-md border border-border bg-muted/40 px-2 py-0.5 text-xs font-medium text-muted-foreground">
              +{formatLocaleNumber(hiddenAmenityCount, locale)}
            </span>
          )}
        </div>

        <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
          {showPhone ? (
            <span className="inline-flex items-center gap-1">
              <Phone className="h-3.5 w-3.5 text-feature-hotels dark:text-indigo-300" />
              <span>{hotel.phone}</span>
            </span>
          ) : hotel.distance_to_beach_km !== undefined && hotel.distance_to_beach_km !== null ? (
            <span className="inline-flex items-center gap-1">
              <Navigation className="h-3.5 w-3.5 text-feature-hotels dark:text-indigo-300" />
              <span>
                {formatLocaleNumber(hotel.distance_to_beach_km.toFixed(1), locale)}{" "}
                {t("কিমি সৈকত থেকে", "km to beach")}
              </span>
            </span>
          ) : (
            <span />
          )}
          {onSelect && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onSelect(hotel)}
              className="border-feature-hotels-border text-feature-hotels hover:bg-feature-hotels hover:text-white dark:text-indigo-300"
            >
              {t("বিস্তারিত দেখুন", "View Details")}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
