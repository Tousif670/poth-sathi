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
  Hotel,
  LogOut,
  MapPin,
  MessageSquare,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
  Sunset,
  TrainFront,
  Waves,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ApiError, apiFetch } from "@/lib/api";
import { useLocale } from "@/context/LocaleProvider";
import { useAuth } from "@/context/AuthProvider";
import {
  type StaticBeachStatus,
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

interface BackendZoneItem {
  zone_id: "kolatoli" | "sugandha" | "laboni";
  zone_name_bilingual: { bn: string; en: string };
  flag_colour: "green" | "yellow" | "red";
  flag_meaning: string;
  note_bilingual: { bn: string; en: string } | null;
  updated_by: string;
  data_source: string;
  is_verified: boolean;
  last_updated: string;
  is_outdated: boolean;
}

interface BackendBeachStatusResponse {
  zones: BackendZoneItem[];
}

const BEACH_SHORT_NAMES: Record<
  StaticBeachStatus["zone_id"],
  { bn: string; en: string }
> = {
  kolatoli: { bn: "কলাতলী", en: "Kolatoli" },
  sugandha: { bn: "সুগন্ধা", en: "Sugandha" },
  laboni: { bn: "লাবণী", en: "Laboni" },
};

const FLAG_PILL_STYLES: Record<
  StaticBeachStatus["flag_colour"],
  { dot: string; pill: string; labelBn: string; labelEn: string }
> = {
  green: {
    dot: "bg-emerald-500",
    pill: "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-200",
    labelBn: "সবুজ পতাকা",
    labelEn: "Green flag",
  },
  yellow: {
    dot: "bg-amber-500",
    pill: "border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-200",
    labelBn: "হলুদ পতাকা",
    labelEn: "Yellow flag",
  },
  red: {
    dot: "bg-red-500",
    pill: "border-red-200 bg-red-50 text-red-800 dark:border-red-800/60 dark:bg-red-950/60 dark:text-red-200",
    labelBn: "লাল পতাকা",
    labelEn: "Red flag",
  },
};

interface CoastalWeatherTideState {
  temperatureC: number;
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
  highTideWindowEn: "10:30 AM–2:15 PM",
  highTideWindowBn: "সকাল 10:30–2:15",
  lowTideWindowEn: "4:45–8:30 PM",
  lowTideWindowBn: "বিকাল 4:45–8:30",
  sunsetWindowEn: "5:10–5:40 PM",
  sunsetWindowBn: "বিকাল 5:10–5:40",
  isLiveWeather: false,
};

interface OpenMeteoCurrentResponse {
  current?: {
    temperature_2m?: number;
  };
}

export default function DashboardPage() {
  const router = useRouter();
  const { locale, messages, t } = useLocale();
  const { user, signOut } = useAuth();
  const [health, setHealth] = useState<HealthState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [beaches, setBeaches] = useState<StaticBeachStatus[]>([]);
  const [isLoadingBeaches, setIsLoadingBeaches] = useState<boolean>(true);
  const [tier0Error, setTier0Error] = useState<boolean>(false);
  const [weatherTide, setWeatherTide] = useState<CoastalWeatherTideState>(
    TIER0_COASTAL_WEATHER_TIDE,
  );
  const [showSystemInfo, setShowSystemInfo] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    apiFetch<BackendBeachStatusResponse>(`/safety/beach-status?lang=${locale}`, {
      signal: controller.signal,
    })
      .then((res) => {
        if (controller.signal.aborted) {
          return;
        }
        const mapped: StaticBeachStatus[] = res.zones.map((z) => ({
          id: z.zone_id,
          zone_id: z.zone_id,
          zone_name: z.zone_name_bilingual,
          flag_colour: z.flag_colour,
          note: z.note_bilingual ?? { bn: z.flag_meaning, en: z.flag_meaning },
          set_by: z.updated_by,
          data_source: z.data_source,
          is_verified: z.is_verified,
          last_updated: z.last_updated,
          is_outdated: z.is_outdated,
        }));
        setBeaches(mapped);
        setTier0Error(mapped.length === 0);
      })
      .catch(async () => {
        if (controller.signal.aborted) {
          return;
        }
        const fallbackBeaches = await loadTier0Json<StaticBeachStatus>(
          "beach_status.json",
        ).catch(() => [] as StaticBeachStatus[]);
        if (controller.signal.aborted) {
          return;
        }
        setBeaches(fallbackBeaches);
        setTier0Error(fallbackBeaches.length === 0);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingBeaches(false);
        }
      });

    return () => controller.abort();
  }, [locale]);

  useEffect(() => {
    const controller = new AbortController();
    const openMeteoUrl =
      "https://api.open-meteo.com/v1/forecast?latitude=21.4272&longitude=92.0058&current=temperature_2m&timezone=Asia%2FDhaka";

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
      title: messages.nav.chat,
      desc: t(
        "ভ্রমণ, হোটেল বা জরুরি যেকোনো প্রশ্ন বাংলা বা ইংরেজিতে করুন।",
        "Ask anything about Cox's Bazar in Bengali or English.",
      ),
      icon: MessageSquare,
      iconClass: "bg-feature-chat-tint text-feature-chat dark:text-violet-300",
    },
    {
      href: "/hotels",
      title: messages.nav.hotels,
      desc: t(
        "কলাতলী, সুগন্ধা ও লাবণীর পছন্দের হোটেল বাজেট অনুযায়ী খুঁজুন।",
        "Find trusted hotels near Kolatoli, Sugandha, and Laboni by budget.",
      ),
      icon: Hotel,
      iconClass: "bg-feature-hotels-tint text-feature-hotels dark:text-indigo-300",
    },
    {
      href: "/nearby",
      title: messages.nav.nearby,
      desc: t(
        "মানচিত্রে কাছাকাছি হাসপাতাল, ফার্মেসি, পুলিশ, মসজিদ ও এটিএম দেখুন।",
        "Locate nearby hospitals, pharmacies, police, mosques, and ATMs.",
      ),
      icon: MapPin,
      iconClass: "bg-feature-nearby-tint text-feature-nearby dark:text-emerald-300",
    },
    {
      href: "/fares",
      title: messages.nav.fares,
      desc: t(
        "সিএনজি, টমটম ও রিকশার ন্যায্য ভাড়া সহজে হিসাব করুন।",
        "Check fair CNG, Tomtom, and rickshaw fares for local routes.",
      ),
      icon: TrainFront,
      iconClass: "bg-feature-fares-tint text-feature-fares dark:text-amber-300",
    },
    {
      href: "/safety",
      title: messages.nav.safety,
      desc: t(
        "নামার আগে সৈকতের লাইভ পতাকা ও সাঁতারের সতর্কতা জানুন।",
        "Check live beach flags and swimming advisories before entering the sea.",
      ),
      icon: ShieldAlert,
      iconClass: "bg-feature-safety-tint text-feature-safety dark:text-sky-300",
    },
    {
      href: "/emergency",
      title: messages.nav.emergency,
      desc: t(
        "জরুরি প্রয়োজনে ৯৯৯ ও ট্যুরিস্ট পুলিশে এক ট্যাপে কল করুন।",
        "Call 999 or Tourist Police in one tap whenever you need help.",
      ),
      icon: PhoneCall,
      iconClass: "bg-feature-emergency-tint text-feature-emergency dark:text-red-300",
    },
  ];

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6" data-feature="dashboard">
      {/* Slim Professional Top Header Bar */}
      <section
        aria-label={t("ড্যাশবোর্ড শিরোনাম", "Dashboard header")}
        className="flex flex-col gap-3 rounded-xl border border-border/70 bg-card px-5 py-4 shadow-2xs sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <h1 className="truncate text-lg font-bold tracking-tight text-foreground sm:text-xl">
            {t(
              `স্বাগতম, ${user?.display_name || messages.auth.guest}`,
              `Welcome, ${user?.display_name || messages.auth.guest}`,
            )}
          </h1>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-feature-home-border bg-feature-home-tint px-2.5 py-0.5 text-xs font-semibold text-feature-home dark:text-teal-300">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("যাচাইকৃত", "Verified")}</span>
          </span>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Link href="/chat">
            <Button
              size="sm"
              className="h-8 gap-1.5 bg-feature-home px-3 text-white shadow-xs hover:bg-feature-home-hover"
            >
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t("AI চ্যাট", "AI Chat")}</span>
            </Button>
          </Link>
          <Link href="/emergency">
            <Button
              size="sm"
              variant="destructive"
              className="h-8 gap-1.5 bg-feature-emergency px-3 text-white shadow-xs hover:bg-feature-emergency-hover"
            >
              <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t(`SOS ${toBengaliDigits("999")}`, "SOS 999")}</span>
            </Button>
          </Link>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            data-testid="dashboard-logout-btn"
            aria-label={messages.auth.signOut}
            title={messages.auth.signOut}
            className="h-8 gap-1.5 px-2.5 text-muted-foreground hover:bg-feature-emergency-tint hover:text-feature-emergency dark:hover:text-red-300"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">{messages.auth.signOut}</span>
          </Button>
        </div>
      </section>

      {/* Compact Live Beach & Weather Strip */}
      <section
        aria-label={t(
          "লাইভ সৈকত ও আবহাওয়া স্ট্যাটাস",
          "Live beach and weather status",
        )}
        data-testid="live-status-strip"
        className="flex flex-col gap-2.5 rounded-xl border border-border/70 bg-card px-4 py-2.5 shadow-2xs lg:flex-row lg:items-center lg:justify-between lg:gap-4"
      >
        <div className="flex flex-wrap items-center gap-2">
          <ShieldAlert
            className="h-4 w-4 shrink-0 text-feature-safety dark:text-sky-300"
            aria-hidden="true"
          />

          {isLoadingBeaches && (
            <span
              role="status"
              data-testid="tier0-loading"
              className="text-xs text-muted-foreground"
            >
              {t("সৈকত স্ট্যাটাস লোড হচ্ছে...", "Loading beach flags...")}
            </span>
          )}

          {!isLoadingBeaches &&
            beaches.map((zone) => {
              const style =
                FLAG_PILL_STYLES[zone.flag_colour] ?? FLAG_PILL_STYLES.yellow;
              const shortName = pickLocalized(
                BEACH_SHORT_NAMES[zone.zone_id] ?? zone.zone_name,
                locale,
              );
              const fullName = pickLocalized(zone.zone_name, locale);
              const note = pickLocalized(zone.note, locale);
              const flagLabel = locale === "bn" ? style.labelBn : style.labelEn;

              return (
                <span
                  key={zone.zone_id}
                  title={`${fullName} (${flagLabel})${note ? ` — ${note}` : ""}`}
                  aria-label={`${fullName}: ${flagLabel}`}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style.pill}`}
                >
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${style.dot}`}
                    aria-hidden="true"
                  />
                  <span>{shortName}</span>
                </span>
              );
            })}

          {!isLoadingBeaches && (tier0Error || beaches.length === 0) && (
            <span
              role="alert"
              data-testid="tier0-fallback-error"
              className="text-xs font-medium text-feature-emergency dark:text-red-300"
            >
              {t(
                "সৈকত তথ্য লোড হয়নি — জরুরি প্রয়োজনে ৯৯৯",
                "Beach status unavailable — call 999 for emergencies",
              )}
            </span>
          )}

          <Link
            href="/safety"
            className="ml-0.5 inline-flex items-center whitespace-nowrap text-xs font-semibold text-feature-safety hover:underline dark:text-sky-300"
          >
            {t("বিস্তারিত →", "Details →")}
          </Link>
        </div>

        <div
          className="hidden h-4 w-px shrink-0 bg-border lg:block"
          aria-hidden="true"
        />

        <div
          data-testid="weather-tide-strip"
          className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs text-muted-foreground"
        >
          <span className="inline-flex items-center gap-1">
            <CloudSun
              className="h-3.5 w-3.5 text-feature-home dark:text-teal-300"
              aria-hidden="true"
            />
            <span className="font-semibold text-foreground">
              {locale === "bn"
                ? `${toBengaliDigits(String(weatherTide.temperatureC))}°C`
                : `${weatherTide.temperatureC}°C`}
            </span>
          </span>

          <span className="inline-flex items-center gap-1">
            <Waves
              className="h-3.5 w-3.5 text-feature-safety dark:text-sky-300"
              aria-hidden="true"
            />
            <span>{t("জোয়ার", "High")}:</span>
            <span className="font-medium text-foreground">
              {locale === "bn"
                ? toBengaliDigits(weatherTide.highTideWindowBn)
                : weatherTide.highTideWindowEn}
            </span>
          </span>

          <span className="inline-flex items-center gap-1">
            <Waves
              className="h-3.5 w-3.5 text-feature-fares dark:text-amber-300"
              aria-hidden="true"
            />
            <span>{t("ভাটা", "Low")}:</span>
            <span className="font-medium text-foreground">
              {locale === "bn"
                ? toBengaliDigits(weatherTide.lowTideWindowBn)
                : weatherTide.lowTideWindowEn}
            </span>
          </span>

          <span className="inline-flex items-center gap-1">
            <Sunset
              className="h-3.5 w-3.5 text-feature-home dark:text-teal-300"
              aria-hidden="true"
            />
            <span>{t("সূর্যাস্ত", "Sunset")}:</span>
            <span className="font-medium text-foreground">
              {locale === "bn"
                ? toBengaliDigits(weatherTide.sunsetWindowBn)
                : weatherTide.sunsetWindowEn}
            </span>
          </span>

          <span className="rounded-full border border-border/70 bg-muted/50 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
            {weatherTide.isLiveWeather
              ? t("লাইভ · নমুনা জোয়ার", "Live · Sample tide")
              : t("নমুনা", "Indicative")}
          </span>
        </div>
      </section>

      {/* Unified Minimal Module Cards (All 6 Main App Features) */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            {t("ভ্রমণ সেবাসমূহ", "Explore Services")}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t(
              "কক্সবাজার ভ্রমণের প্রয়োজনীয় সব তথ্য এক জায়গায়",
              "Everything you need for a safe, effortless trip to Cox's Bazar",
            )}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {quickActions.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group block h-full focus:outline-none"
              >
                <Card className="h-full bg-card border border-border/70 hover:border-primary/40 hover:shadow-md group-focus-visible:border-primary/40 group-focus-visible:ring-2 group-focus-visible:ring-primary/20 transition-all duration-200">
                  <CardHeader className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div
                        className={`flex h-10 w-10 items-center justify-center rounded-lg ${item.iconClass}`}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <ArrowRight
                        className="h-4 w-4 text-muted-foreground/60 transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-foreground"
                        aria-hidden="true"
                      />
                    </div>
                    <div className="space-y-1">
                      <CardTitle className="text-base font-semibold tracking-tight text-foreground">
                        {item.title}
                      </CardTitle>
                      <CardDescription className="text-xs leading-relaxed text-muted-foreground">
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

      {/* Minimal Collapsed Developer Footer Bar */}
      <footer className="pt-2">
        <div className="overflow-hidden rounded-lg border border-border/60 bg-muted/30">
          <button
            type="button"
            onClick={() => setShowSystemInfo((prev) => !prev)}
            aria-expanded={showSystemInfo}
            data-testid="system-info-toggle"
            className="flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`h-2 w-2 rounded-full ${
                  health.status === "ok"
                    ? "bg-emerald-500"
                    : health.status === "loading"
                      ? "animate-pulse bg-sky-500"
                      : "bg-amber-500"
                }`}
                aria-hidden="true"
              />
              <Activity className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="font-medium text-foreground/80">
                {t("সিস্টেম স্ট্যাটাস", "System Status")}
              </span>
              <span className="text-[11px] text-muted-foreground">
                ·{" "}
                {health.status === "ok"
                  ? t("অনলাইন", "Online")
                  : health.status === "loading"
                    ? t("পরীক্ষা করা হচ্ছে...", "Checking...")
                    : messages.badges.tier0Fallback}
              </span>
            </div>
            {showSystemInfo ? (
              <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            )}
          </button>

          {showSystemInfo && (
            <div className="flex flex-col justify-between gap-3 border-t border-border/60 bg-card/60 px-3.5 py-3 text-xs sm:flex-row sm:items-center">
              <div className="min-w-0">
                {health.status === "loading" && (
                  <p className="text-muted-foreground">
                    {t(
                      "ব্যাকএন্ড স্ট্যাটাস পরীক্ষা করা হচ্ছে...",
                      "Checking backend status...",
                    )}
                  </p>
                )}

                {health.status === "ok" && (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
                    <span>
                      Backend:{" "}
                      <span className="font-mono font-medium text-foreground">
                        {health.data.status}
                      </span>
                    </span>
                    <span>
                      app_env:{" "}
                      <span className="font-mono font-medium text-foreground">
                        {health.data.app_env}
                      </span>
                    </span>
                    <span>
                      firestore:{" "}
                      <span className="font-mono font-medium text-foreground">
                        {health.data.firestore}
                      </span>
                    </span>
                  </div>
                )}

                {health.status === "error" && (
                  <div role="alert" className="space-y-0.5 text-muted-foreground">
                    <p className="font-medium text-feature-fares dark:text-amber-300">
                      {messages.badges.tier0Fallback}
                    </p>
                    <p>{locale === "bn" ? health.messageBn : health.messageEn}</p>
                  </div>
                )}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 shrink-0 px-2.5 text-xs"
                onClick={handleRecheck}
                disabled={health.status === "loading"}
              >
                {t("পুনরায় পরীক্ষা করুন", "Recheck Status")}
              </Button>
            </div>
          )}
        </div>
      </footer>
    </main>
  );
}
