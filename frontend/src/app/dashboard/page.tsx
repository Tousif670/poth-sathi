"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Activity,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  CloudSun,
  Compass,
  Droplets,
  Hotel,
  Info,
  LogOut,
  MapPin,
  MessageSquare,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
  Sunset,
  TrainFront,
  UserCheck,
  Waves,
  Wind,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ApiError, apiFetch } from "@/lib/api";
import { useLocale } from "@/context/LocaleProvider";
import { useAuth } from "@/context/AuthProvider";
import {
  type StaticBeachStatus,
  type StaticEmergencyContact,
  loadTier0Json,
} from "@/lib/staticData";
import { pickLocalized, toBengaliDigits } from "@/lib/utils";

interface HealthResponse {
  status: string;
  app_env: string;
  firestore: string;
}

type HealthState =
  | { status: "loading" }
  | { status: "ok"; data: HealthResponse }
  | { status: "error"; messageEn: string; messageBn: string };

interface CoastalWeatherTideState {
  temperatureC: number;
  humidityPercent: number;
  windSpeedKmh: number;
  highTideWindowEn: string;
  highTideWindowBn: string;
  lowTideWindowEn: string;
  lowTideWindowBn: string;
  sunsetWindowEn: string;
  sunsetWindowBn: string;
  isLiveWeather: boolean;
}

const TIER0_COASTAL_WEATHER_TIDE: CoastalWeatherTideState = {
  temperatureC: 28,
  humidityPercent: 74,
  windSpeedKmh: 14,
  highTideWindowEn: "10:30 AM – 02:15 PM (EXAMPLE)",
  highTideWindowBn: "সকাল 10:30 – দুপুর 02:15 (নমুনা)",
  lowTideWindowEn: "04:45 PM – 08:30 PM (EXAMPLE)",
  lowTideWindowBn: "বিকাল 04:45 – রাত 08:30 (নমুনা)",
  sunsetWindowEn: "05:10 PM – 05:40 PM (Sugandha & Laboni)",
  sunsetWindowBn: "বিকাল 05:10 – 05:40 (সুগন্ধা ও লাবণী সৈকত)",
  isLiveWeather: false,
};

interface OpenMeteoCurrentResponse {
  current?: {
    temperature_2m?: number;
    relative_humidity_2m?: number;
    wind_speed_10m?: number;
  };
}

export default function DashboardPage() {
  const router = useRouter();
  const { locale, messages, t } = useLocale();
  const { user, session, signOut } = useAuth();
  const [health, setHealth] = useState<HealthState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [tier0Beaches, setTier0Beaches] = useState<StaticBeachStatus[]>([]);
  const [tier0Contacts, setTier0Contacts] = useState<StaticEmergencyContact[]>([]);
  const [isLoadingTier0, setIsLoadingTier0] = useState<boolean>(true);
  const [tier0Error, setTier0Error] = useState<boolean>(false);
  const [weatherTide, setWeatherTide] = useState<CoastalWeatherTideState>(
    TIER0_COASTAL_WEATHER_TIDE,
  );
  const [showSystemInfo, setShowSystemInfo] = useState(false);

  useEffect(() => {
    let isMounted = true;

    const beachesPromise = loadTier0Json<StaticBeachStatus>("beach_status.json").catch(
      () => [] as StaticBeachStatus[],
    );
    const contactsPromise = loadTier0Json<StaticEmergencyContact>("emergency.json").catch(
      () => [] as StaticEmergencyContact[],
    );

    Promise.allSettled([beachesPromise, contactsPromise])
      .then(([beachesResult, contactsResult]) => {
        if (!isMounted) {
          return;
        }
        const loadedBeaches =
          beachesResult.status === "fulfilled" ? beachesResult.value : [];
        const loadedContacts =
          contactsResult.status === "fulfilled" ? contactsResult.value : [];

        setTier0Beaches(loadedBeaches);
        setTier0Contacts(loadedContacts);
        setTier0Error(loadedBeaches.length === 0 && loadedContacts.length === 0);
      })
      .catch(() => {
        if (isMounted) {
          setTier0Error(true);
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoadingTier0(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const openMeteoUrl =
      "https://api.open-meteo.com/v1/forecast?latitude=21.4272&longitude=92.0058&current=temperature_2m,relative_humidity_2m,wind_speed_10m&timezone=Asia%2FDhaka";

    fetch(openMeteoUrl, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) {
          throw new Error("Weather fetch failed");
        }
        return res.json() as Promise<OpenMeteoCurrentResponse>;
      })
      .then((data) => {
        if (controller.signal.aborted || !data?.current) {
          return;
        }
        setWeatherTide((prev) => ({
          ...prev,
          temperatureC:
            typeof data.current?.temperature_2m === "number"
              ? Math.round(data.current.temperature_2m)
              : prev.temperatureC,
          humidityPercent:
            typeof data.current?.relative_humidity_2m === "number"
              ? Math.round(data.current.relative_humidity_2m)
              : prev.humidityPercent,
          windSpeedKmh:
            typeof data.current?.wind_speed_10m === "number"
              ? Math.round(data.current.wind_speed_10m)
              : prev.windSpeedKmh,
          isLiveWeather: true,
        }));
      })
      .catch(() => {
        // Seamlessly keep Tier 0 coastal weather & tide schedule fallback
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    apiFetch<HealthResponse>("/health", { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted) {
          setHealth({ status: "ok", data });
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        if (err instanceof ApiError) {
          setHealth({
            status: "error",
            messageEn: err.messageEn,
            messageBn: err.messageBn,
          });
        } else {
          setHealth({
            status: "error",
            messageEn: "Could not connect to the backend right now.",
            messageBn: "এই মুহূর্তে ব্যাকএন্ডের সাথে সংযোগ করা সম্ভব হয়নি।",
          });
        }
      });

    return () => controller.abort();
  }, [attempt]);

  const handleRecheck = () => {
    setHealth({ status: "loading" });
    setAttempt((n) => n + 1);
  };

  const handleLogout = () => {
    signOut();
    router.replace("/");
  };

  const quickActions = [
    {
      href: "/chat",
      title: t("এআই ভ্রমণ সহকারী", "AI Travel Assistant"),
      badge: t("এআই চ্যাট", "AI Chat"),
      desc: t(
        "বাংলা বা ইংরেজিতে প্রশ্ন করুন — রুল ইঞ্জিন, ফাংশন টুলস ও RAG ভিত্তিক উত্তর",
        "Ask questions in Bengali or English — grounded in rules, tools & RAG",
      ),
      icon: MessageSquare,
      iconBg: "bg-feature-chat text-white",
      cardBorder: "border-feature-chat-border hover:border-feature-chat",
      badgeStyle:
        "bg-feature-chat-tint text-feature-chat border-feature-chat-border dark:text-violet-300",
      accentText: "text-feature-chat dark:text-violet-300",
    },
    {
      href: "/hotels",
      title: messages.nav.hotels,
      badge: t("হোটেল গাইড", "Hotels Guide"),
      desc: t(
        "কলাতলী, সুগন্ধা ও লাবণীর যাচাইকৃত হোটেল, বাজেট ফিল্টার ও রেকমেন্ডার",
        "Browse verified hotels by area, max budget & amenity recommender",
      ),
      icon: Hotel,
      iconBg: "bg-feature-hotels text-white",
      cardBorder: "border-feature-hotels-border hover:border-feature-hotels",
      badgeStyle:
        "bg-feature-hotels-tint text-feature-hotels border-feature-hotels-border dark:text-indigo-300",
      accentText: "text-feature-hotels dark:text-indigo-300",
    },
    {
      href: "/nearby",
      title: messages.nav.nearby,
      badge: t("কাছাকাছি স্থান", "Nearby Places"),
      desc: t(
        "হাসপাতাল, ফার্মেসি, পুলিশ, মসজিদ ও এটিএম — ওপেনস্ট্রিটম্যাপে দেখুন",
        "Hospitals, pharmacies, police, mosques & ATMs on OpenStreetMap",
      ),
      icon: MapPin,
      iconBg: "bg-feature-nearby text-white",
      cardBorder: "border-feature-nearby-border hover:border-feature-nearby",
      badgeStyle:
        "bg-feature-nearby-tint text-feature-nearby border-feature-nearby-border dark:text-emerald-300",
      accentText: "text-feature-nearby dark:text-emerald-300",
    },
    {
      href: "/fares",
      title: messages.nav.fares,
      badge: t("ভাড়া ও ক্যালকুলেটর", "Transport Fares"),
      desc: t(
        "সিএনজি, টমটম ও রিকশার ন্যায্য ভাড়ার তালিকা এবং কাস্টম রুট ক্যালকুলেটর",
        "CNG, Tomtom & Rickshaw verified fare ranges and route calculator",
      ),
      icon: TrainFront,
      iconBg: "bg-feature-fares text-white",
      cardBorder: "border-feature-fares-border hover:border-feature-fares",
      badgeStyle:
        "bg-feature-fares-tint text-feature-fares border-feature-fares-border dark:text-amber-300",
      accentText: "text-feature-fares dark:text-amber-300",
    },
    {
      href: "/safety",
      title: messages.nav.safety,
      badge: t("সৈকত নিরাপত্তা", "Beach Safety"),
      desc: t(
        "কলাতলী, সুগন্ধা ও লাবণী সৈকতের লাইভ পতাকা ও জোয়ার-ভাটার সতর্কতা",
        "Live beach flag status & swimming safety advisories across 3 zones",
      ),
      icon: ShieldAlert,
      iconBg: "bg-feature-safety text-white",
      cardBorder: "border-feature-safety-border hover:border-feature-safety",
      badgeStyle:
        "bg-feature-safety-tint text-feature-safety border-feature-safety-border dark:text-sky-300",
      accentText: "text-feature-safety dark:text-sky-300",
    },
    {
      href: "/emergency",
      title: messages.nav.emergency,
      badge: t("জরুরি SOS", "Emergency 999"),
      desc: t(
        "জাতীয় জরুরি সেবা ৯৯৯, ফায়ার সার্ভিস ও ট্যুরিস্ট পুলিশের ওয়ান-ট্যাপ কল",
        "One-tap call & WhatsApp SOS for National Emergency 999 & Tourist Police",
      ),
      icon: PhoneCall,
      iconBg: "bg-feature-emergency text-white",
      cardBorder: "border-feature-emergency-border hover:border-feature-emergency",
      badgeStyle:
        "bg-feature-emergency-tint text-feature-emergency border-feature-emergency-border dark:text-red-300",
      accentText: "text-feature-emergency dark:text-red-300",
    },
  ];

  const verifiedContactBadge =
    session?.email || session?.phone || user?.auth_provider || "verified";

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-8" data-feature="dashboard">
      {/* 2nd Page Main App Welcome Header */}
      <section className="relative overflow-hidden rounded-2xl border border-feature-home-border bg-feature-home-tint p-6 shadow-sm sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-feature-home-border bg-card px-3.5 py-1 text-xs font-bold text-feature-home shadow-2xs dark:text-teal-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{t("যাচাইকৃত পর্যটক ড্যাশবোর্ড", "Verified Tourist Dashboard")}</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-feature-nearby-border bg-feature-nearby-tint px-3 py-1 text-xs font-semibold text-feature-nearby dark:text-emerald-300">
                <Compass className="h-3.5 w-3.5" />
                <span>{verifiedContactBadge}</span>
              </span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {t(
                `স্বাগতম, ${user?.display_name || messages.auth.guest}!`,
                `Welcome, ${user?.display_name || messages.auth.guest}!`,
              )}
            </h1>

            <p className="text-sm leading-relaxed text-muted-foreground">
              {t(
                "আপনার অ্যাকাউন্ট সফলভাবে যাচাইকৃত। নিচে কক্সবাজারের হোটেল গাইড, ট্রান্সপোর্ট ভাড়া ক্যালকুলেটর, কাছাকাছি জরুরি ম্যাপ, সৈকত নিরাপত্তা পতাকা ও এআই চ্যাট ব্যবহার করুন।",
                "Your session is active and verified. Access all Cox's Bazar travel modules below — Hotels, Nearby Map, Fare Calculator, Beach Safety, Emergency 999, and AI Chat.",
              )}
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link href="/chat">
                <Button
                  size="lg"
                  className="gap-2 bg-feature-home text-white shadow-xs hover:bg-feature-home-hover px-5 py-2.5 h-10"
                >
                  <MessageSquare className="h-4 w-4" />
                  <span>{t("এআই চ্যাট শুরু করুন", "Start AI Chat")}</span>
                </Button>
              </Link>
              <Link href="/emergency">
                <Button
                  size="lg"
                  variant="destructive"
                  className="gap-2 bg-feature-emergency text-white shadow-xs hover:bg-feature-emergency-hover px-5 py-2.5 h-10"
                >
                  <PhoneCall className="h-4 w-4" />
                  <span>
                    {t(
                      `জরুরি কল (${toBengaliDigits("999")})`,
                      "Emergency SOS (999)",
                    )}
                  </span>
                </Button>
              </Link>
            </div>
          </div>

          {/* Account Quick Actions Box */}
          <div className="flex flex-col gap-2.5 rounded-xl border border-feature-home-border bg-card/90 p-4 shadow-2xs sm:min-w-[240px]">
            <div className="space-y-0.5">
              <p className="text-[11px] font-semibold uppercase text-muted-foreground">
                {messages.auth.signedInAs}
              </p>
              <p className="text-sm font-bold text-foreground truncate">
                {user?.display_name || messages.auth.guest}
              </p>
              <p className="text-xs text-feature-home dark:text-teal-300 truncate">
                {session?.email || session?.phone || t("অতিথি সেশন", "Guest Session")}
              </p>
            </div>
            <div className="flex gap-2 pt-1">
              <Link href="/auth" className="flex-1">
                <Button variant="outline" size="sm" className="w-full gap-1.5">
                  <UserCheck className="h-3.5 w-3.5" />
                  <span>{t("প্রোফাইল", "Profile")}</span>
                </Button>
              </Link>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleLogout}
                data-testid="dashboard-logout-btn"
                className="gap-1.5 border-feature-emergency-border text-feature-emergency hover:bg-feature-emergency hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{messages.auth.signOut}</span>
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Feature-Coded Dashboard Cards (All 6 Main App Features) */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            {t("মূল অ্যাপ্লিকেশন মডিউলসমূহ", "Main Application Modules")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t(
              "যেকোনো কার্ডে ক্লিক করে সরাসরি সংশ্লিষ্ট সেবায় প্রবেশ করুন",
              "Select any module below to explore verified Cox's Bazar travel data",
            )}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {quickActions.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href} className="group block">
                <Card
                  className={`h-full border transition-all duration-200 group-hover:-translate-y-0.5 group-hover:shadow-md ${item.cardBorder}`}
                >
                  <CardHeader className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-xl shadow-xs ${item.iconBg}`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${item.badgeStyle}`}
                      >
                        {item.badge}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <CardTitle className="flex items-center justify-between text-base font-bold">
                        <span>{item.title}</span>
                        <ArrowRight
                          className={`h-4 w-4 transition-transform group-hover:translate-x-1 ${item.accentText}`}
                        />
                      </CardTitle>
                      <CardDescription className="text-xs leading-relaxed">
                        {item.desc}
                      </CardDescription>
                    </div>
                  </CardHeader>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Tier 0 Beach Snapshot & Backend Connection Status */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="border-feature-safety-border">
          <CardHeader className="border-b border-feature-safety-border/60 bg-feature-safety-tint/60">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-feature-safety dark:text-sky-300">
                <ShieldAlert className="h-5 w-5" />
                <span>
                  {t(
                    "সৈকত নিরাপত্তা সংক্ষেপ (Tier 0)",
                    "Beach Status Snapshot (Tier 0)",
                  )}
                </span>
              </CardTitle>
              <Link
                href="/safety"
                className="text-xs font-semibold text-feature-safety hover:underline dark:text-sky-300"
              >
                {t("বিস্তারিত →", "View All →")}
              </Link>
            </div>
            <CardDescription>
              {t(
                "কলাতলী, সুগন্ধা ও লাবণী সৈকতের সর্বশেষ পতাকা",
                "Latest flags for Kolatoli, Sugandha & Laboni",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-4">
            {isLoadingTier0 && (
              <div
                role="status"
                data-testid="tier0-loading"
                className="rounded-xl border border-feature-safety-border/60 bg-feature-safety-tint/30 p-3.5 text-xs text-muted-foreground"
              >
                {t(
                  "সৈকত নিরাপত্তা ও জরুরি তথ্য লোড হচ্ছে...",
                  "Loading offline beach status & emergency snapshot...",
                )}
              </div>
            )}

            {!isLoadingTier0 &&
              tier0Beaches.map((zone) => (
                <div
                  key={zone.zone_id}
                  className="flex items-center justify-between rounded-xl border border-border bg-background/60 p-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-foreground">
                      {pickLocalized(zone.zone_name, locale)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {pickLocalized(zone.note, locale)}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-0.5 text-xs font-bold uppercase ${
                      zone.flag_colour === "green"
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                        : zone.flag_colour === "yellow"
                          ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"
                          : "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200"
                    }`}
                  >
                    {zone.flag_colour}
                  </span>
                </div>
              ))}

            {!isLoadingTier0 && (tier0Error || tier0Beaches.length === 0) && (
              <div
                role="alert"
                data-testid="tier0-fallback-error"
                className="rounded-xl border border-feature-emergency-border bg-feature-emergency-tint/60 p-3.5 text-xs text-foreground"
              >
                <p className="font-semibold text-feature-emergency dark:text-red-300">
                  {t(
                    "তথ্য লোড করা সম্ভব হয়নি, জরুরি প্রয়োজনে সরাসরি ৯৯৯-এ কল করুন",
                    "Could not load offline snapshot; call 999 directly in an emergency",
                  )}
                </p>
              </div>
            )}

            {!isLoadingTier0 && tier0Contacts.length > 0 && (
              <p className="text-xs text-muted-foreground pt-1">
                {t("জরুরি হটলাইন:", "Emergency Hotline:")}{" "}
                <strong className="text-feature-emergency">
                  {locale === "bn"
                    ? toBengaliDigits(tier0Contacts[0].number)
                    : tier0Contacts[0].number}
                </strong>{" "}
                ({messages.badges.sample})
              </p>
            )}
          </CardContent>
        </Card>

        {/* Today's Weather & Tide Schedule Card */}
        <Card className="border-feature-home-border" data-testid="weather-tide-card">
          <CardHeader className="border-b border-feature-home-border/60 bg-feature-home-tint/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-feature-home dark:text-teal-300">
                <CloudSun className="h-5 w-5" />
                <span>
                  {t(
                    "আজকের আবহাওয়া ও জোয়ার-ভাটার সময়",
                    "Today's Weather & Tide Schedule",
                  )}
                </span>
              </CardTitle>
              <span className="inline-flex items-center rounded-full border border-feature-home-border bg-card px-2.5 py-0.5 text-[11px] font-semibold text-feature-home dark:text-teal-300">
                {weatherTide.isLiveWeather
                  ? t("লাইভ আবহাওয়া + Tier 0 জোয়ার", "Live Weather + Tier 0 Tide")
                  : t("নির্দেশক (Tier 0)", "Indicative (Tier 0)")}
              </span>
            </div>
            <CardDescription>
              {t(
                "কক্সবাজার উপকূলের আবহাওয়া, জোয়ার-ভাটা ও সূর্যাস্ত দেখার সময়সূচি",
                "Cox's Bazar coastal weather, tide timings & sunset viewing window",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3.5 pt-4">
            {/* Top metrics row: Temp, Humidity, Wind */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-feature-home-border/70 bg-feature-home-tint/40 p-2.5 text-center">
                <div className="flex items-center justify-center gap-1 text-xs font-medium text-muted-foreground">
                  <CloudSun className="h-3.5 w-3.5 text-feature-home dark:text-teal-300" />
                  <span>{t("তাপমাত্রা", "Temp")}</span>
                </div>
                <p className="mt-1 text-base font-bold text-foreground sm:text-lg">
                  {locale === "bn"
                    ? `${toBengaliDigits(String(weatherTide.temperatureC))}°C`
                    : `${weatherTide.temperatureC}°C`}
                </p>
              </div>

              <div className="rounded-xl border border-feature-safety-border/70 bg-feature-safety-tint/40 p-2.5 text-center">
                <div className="flex items-center justify-center gap-1 text-xs font-medium text-muted-foreground">
                  <Droplets className="h-3.5 w-3.5 text-feature-safety dark:text-sky-300" />
                  <span>{t("আর্দ্রতা", "Humidity")}</span>
                </div>
                <p className="mt-1 text-base font-bold text-foreground sm:text-lg">
                  {locale === "bn"
                    ? `${toBengaliDigits(String(weatherTide.humidityPercent))}%`
                    : `${weatherTide.humidityPercent}%`}
                </p>
              </div>

              <div className="rounded-xl border border-feature-home-border/70 bg-feature-home-tint/40 p-2.5 text-center">
                <div className="flex items-center justify-center gap-1 text-xs font-medium text-muted-foreground">
                  <Wind className="h-3.5 w-3.5 text-feature-home dark:text-teal-300" />
                  <span>{t("বাতাস", "Wind")}</span>
                </div>
                <p className="mt-1 text-base font-bold text-foreground sm:text-lg">
                  {locale === "bn"
                    ? `${toBengaliDigits(String(weatherTide.windSpeedKmh))} কিমি/ঘ`
                    : `${weatherTide.windSpeedKmh} km/h`}
                </p>
              </div>
            </div>

            {/* Tide & Sunset schedule list */}
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between rounded-xl border border-border bg-background/60 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <Waves className="h-4 w-4 text-feature-safety dark:text-sky-300" />
                  <span className="font-semibold text-foreground">
                    {t("জোয়ার (High Tide)", "High Tide")}
                  </span>
                </div>
                <span className="text-xs font-medium text-muted-foreground">
                  {locale === "bn"
                    ? toBengaliDigits(weatherTide.highTideWindowBn)
                    : weatherTide.highTideWindowEn}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-border bg-background/60 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <Waves className="h-4 w-4 text-feature-fares dark:text-amber-300" />
                  <span className="font-semibold text-foreground">
                    {t("ভাটা (Low Tide)", "Low Tide")}
                  </span>
                </div>
                <span className="text-xs font-medium text-muted-foreground">
                  {locale === "bn"
                    ? toBengaliDigits(weatherTide.lowTideWindowBn)
                    : weatherTide.lowTideWindowEn}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-border bg-background/60 px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <Sunset className="h-4 w-4 text-feature-home dark:text-teal-300" />
                  <span className="font-semibold text-foreground">
                    {t("সূর্যাস্তের সেরা সময়", "Best Sunset Window")}
                  </span>
                </div>
                <span className="text-xs font-medium text-muted-foreground">
                  {locale === "bn"
                    ? toBengaliDigits(weatherTide.sunsetWindowBn)
                    : weatherTide.sunsetWindowEn}
                </span>
              </div>
            </div>

            {/* Subtle Disclaimer Badge linking to /safety */}
            <div className="flex items-start justify-between gap-2 rounded-xl border border-feature-safety-border/70 bg-feature-safety-tint/50 px-3 py-2 text-xs text-muted-foreground">
              <div className="flex items-start gap-2">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-feature-safety dark:text-sky-300" />
                <span>
                  {t(
                    "জোয়ার-ভাটা ও আবহাওয়ার সময়সূচি নির্দেশক। সমুদ্রে নামার আগে সর্বদা লাইভ সৈকত পতাকা অনুসরণ করুন।",
                    "Tide & weather timings are indicative. Always follow live beach flags before entering the sea.",
                  )}
                </span>
              </div>
              <Link
                href="/safety"
                className="shrink-0 font-semibold text-feature-safety hover:underline dark:text-sky-300"
              >
                {t("পতাকা দেখুন →", "Check Flags →")}
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Collapsible Developer / System Info Dropdown Bar (Collapsed by Default) */}
      <section className="rounded-xl border border-feature-home-border/70 bg-card/70 shadow-2xs">
        <button
          type="button"
          onClick={() => setShowSystemInfo((prev) => !prev)}
          aria-expanded={showSystemInfo}
          data-testid="system-info-toggle"
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <Activity className="h-4 w-4 text-feature-home dark:text-teal-300" />
            <span className="font-bold text-foreground">
              {t("ডেভেলপার / সিস্টেম তথ্য", "Developer / System Info")}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px] font-medium">
              <span
                className={`h-2 w-2 rounded-full ${
                  health.status === "ok"
                    ? "bg-emerald-500"
                    : health.status === "loading"
                      ? "bg-sky-500 animate-pulse"
                      : "bg-amber-500"
                }`}
              />
              <span>
                {health.status === "ok"
                  ? t("অনলাইন (Online)", "Online")
                  : health.status === "loading"
                    ? t("পরীক্ষা করা হচ্ছে...", "Checking...")
                    : messages.badges.tier0Fallback}
              </span>
            </span>
          </div>
          <div className="flex items-center gap-1 text-feature-home dark:text-teal-300">
            <span>
              {showSystemInfo
                ? t("সংক্ষিপ্ত করুন", "Hide")
                : t("বিস্তারিত দেখুন", "Details")}
            </span>
            {showSystemInfo ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </div>
        </button>

        {showSystemInfo && (
          <div className="border-t border-feature-home-border/60 bg-feature-home-tint/20 p-4">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-feature-home dark:text-teal-300">
                  {t("সিস্টেম সংযোগ স্ট্যাটাস", "System Connection Status")}
                </h3>
                <p className="text-xs text-muted-foreground">
                  {t(
                    "ফাস্টএপিআই ব্যাকএন্ড ও ফায়ারস্টোর সংযোগ পরীক্ষা",
                    "Checking connection to FastAPI backend",
                  )}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="border-feature-home-border text-feature-home hover:bg-feature-home-tint dark:text-teal-300"
                onClick={handleRecheck}
                disabled={health.status === "loading"}
              >
                {t("পুনরায় পরীক্ষা করুন", "Recheck Status")}
              </Button>
            </div>

            <div className="mt-3">
              {health.status === "loading" && (
                <p className="text-sm text-muted-foreground">
                  {t("ব্যাকএন্ড স্ট্যাটাস পরীক্ষা করা হচ্ছে...", "Checking backend status...")}
                </p>
              )}

              {health.status === "ok" && (
                <div className="space-y-1.5 rounded-xl border border-feature-home-border bg-feature-home-tint p-3.5 text-sm text-foreground">
                  <p className="font-semibold text-feature-home dark:text-teal-300">
                    Backend: {health.data.status}
                  </p>
                  <p>
                    Environment:{" "}
                    <span className="font-mono font-medium">{health.data.app_env}</span>
                  </p>
                  <p>
                    Firestore:{" "}
                    <span className="font-mono font-medium">{health.data.firestore}</span>
                  </p>
                </div>
              )}

              {health.status === "error" && (
                <div
                  role="alert"
                  className="space-y-1.5 rounded-xl border border-feature-fares-border bg-feature-fares-tint p-3.5 text-sm text-foreground"
                >
                  <p className="font-semibold text-feature-fares dark:text-amber-300">
                    {messages.badges.tier0Fallback}
                  </p>
                  <p className="text-muted-foreground">
                    {locale === "bn" ? health.messageBn : health.messageEn}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
