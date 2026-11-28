"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  HelpCircle,
  Hotel,
  Layers,
  LogIn,
  MapPin,
  MessageSquare,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrainFront,
  UserCheck,
  UserPlus,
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
import { formatLocaleNumber, pickLocalized, toBengaliDigits } from "@/lib/utils";

interface HealthResponse {
  status: string;
  app_env: string;
  firestore: string;
}

type HealthState =
  | { status: "loading" }
  | { status: "ok"; data: HealthResponse }
  | { status: "error"; messageEn: string; messageBn: string };

export default function HomePage() {
  const { locale, messages, t } = useLocale();
  const { user, loading: authLoading, signInAsGuest } = useAuth();
  const [health, setHealth] = useState<HealthState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [tier0Beaches, setTier0Beaches] = useState<StaticBeachStatus[]>([]);
  const [tier0Contacts, setTier0Contacts] = useState<StaticEmergencyContact[]>([]);

  useEffect(() => {
    loadTier0Json<StaticBeachStatus>("beach_status.json").then(setTier0Beaches);
    loadTier0Json<StaticEmergencyContact>("emergency.json").then(setTier0Contacts);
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

  const quickActions = [
    {
      href: "/chat",
      title: t("এআই ভ্রমণ সহকারী", "AI Travel Assistant"),
      badge: t("এআই চ্যাট", "AI Chat"),
      desc: t(
        "বাংলা বা ইংরেজিতে প্রশ্ন করুন — রুল ইঞ্জিন, ফাংশন টুলস ও RAG ভিত্তিক উত্তর",
        "Ask in Bengali or English — grounded in rules, live tools & RAG",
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

  const statsHighlights = [
    {
      value: formatLocaleNumber(20, locale) + "+",
      label: t("যাচাইকৃত হোটেল প্রোফাইল", "Verified Hotels"),
      sub: t("কলাতলী, সুগন্ধা ও লাবণী", "Kolatoli, Sugandha & Laboni"),
    },
    {
      value: formatLocaleNumber(35, locale) + "+",
      label: t("জরুরি স্থান ও ম্যাপ পিন", "Essential Map Pins"),
      sub: t("হাসপাতাল, ফার্মেসি, এটিএম ও পুলিশ", "Hospitals, Pharmacies & Police"),
    },
    {
      value: formatLocaleNumber(15, locale) + "+",
      label: t("ট্রান্সপোর্ট রুট ভাড়া", "Verified Fare Routes"),
      sub: t("সিএনজি, টমটম ও রিকশা", "CNG Auto, Tomtom & Rickshaw"),
    },
    {
      value: formatLocaleNumber(3, locale),
      label: t("সৈকত নিরাপত্তা জোন", "Beach Safety Zones"),
      sub: t("রিয়েল-টাইম পতাকা ও সতর্কতা", "Live Flag Status & Alerts"),
    },
  ];

  const problemSolutions = [
    {
      problem: t("অতিরিক্ত সিএনজি ও অটো ভাড়া", "Inflated Transport Fares"),
      solution: t(
        "যাত্রার আগেই সিএনজি, টমটম ও রিকশার নির্ধারিত ভাড়ার রেঞ্জ ও ক্যালকুলেটর দেখে নিন।",
        "Check verified per-vehicle and per-person fare ranges before boarding any CNG or Tomtom.",
      ),
      href: "/fares",
      accent: "border-feature-fares-border bg-feature-fares-tint/50",
    },
    {
      problem: t("হোটেল ভাড়া নিয়ে বিভ্রান্তি", "Misleading Hotel Tariffs"),
      solution: t(
        "বাজেট ও এলাকা অনুযায়ী যাচাইকৃত হোটেল খুঁজুন; প্রতিটি তথ্যের উৎস ও যাচাই স্ট্যাটাস স্পষ্টভাবে উল্লেখ থাকে।",
        "Filter hotels by max budget and area with transparent data sources and verification badges.",
      ),
      href: "/hotels",
      accent: "border-feature-hotels-border bg-feature-hotels-tint/50",
    },
    {
      problem: t("সমুদ্রের বিপজ্জনক স্রোত ও জোয়ার", "Unseen Rip Currents & Tide Hazards"),
      solution: t(
        "সৈকতে নামার আগে কলাতলী, সুগন্ধা ও লাবণীর বর্তমান পতাকা (সবুজ/হলুদ/লাল) দেখে নিন।",
        "View admin-updated beach flags across Kolatoli, Sugandha, and Laboni with freshness alerts.",
      ),
      href: "/safety",
      accent: "border-feature-safety-border bg-feature-safety-tint/50",
    },
    {
      problem: t("জরুরি মুহূর্তে তথ্যের অভাব", "Hard-to-Find Emergency Help"),
      solution: t(
        "রাতে কাছের ফার্মেসি, হাসপাতাল ও ৯৯৯ জরুরি হটলাইন এক ক্লিকেই অফলাইনেও (Tier 0) পাওয়া যায়।",
        "Access 999 SOS contacts and nearby hospitals/pharmacies instantly, even when offline (Tier 0).",
      ),
      href: "/emergency",
      accent: "border-feature-emergency-border bg-feature-emergency-tint/50",
    },
  ];

  const faqs = [
    {
      q: t(
        "পথসাথী ব্যবহার করতে কি অ্যাকাউন্ট খোলা বাধ্যতামূলক?",
        "Do I have to create an account to use PothSathi?",
      ),
      a: t(
        "না। আপনি 'অতিথি হিসেবে শুরু করুন' বোতামে ক্লিক করে বা সরাসরি সব ফিচার ব্যবহার করতে পারেন। তবে ইমেইল বা গুগল দিয়ে লগইন করলে আপনার পছন্দের ভাষা, হোটেল রিভিউ এবং ৩০ দিনের চ্যাট হিস্ট্রি সংরক্ষিত থাকে।",
        "No. You can browse all guides or click 'Continue as Guest' immediately. Creating an Email or Google account lets you save your language preference, post hotel reviews, and keep 30-day chat history.",
      ),
    },
    {
      q: t(
        "ইন্টারনেট বা ব্যাকএন্ড সার্ভার বন্ধ থাকলে কি জরুরি তথ্য পাওয়া যাবে?",
        "What happens if the backend server or AI quota is unavailable?",
      ),
      a: t(
        "পথসাথীতে ৩-স্তরের (Tier 0 → Tier 1 → Tier 2) গ্রেসফুল ডিগ্রেডেশন রয়েছে। সার্ভার বা এআই বন্ধ থাকলেও Tier 0 স্ট্যাটিক ডেটা থেকে জরুরি নম্বর ৯৯৯, হোটেল তালিকা, ভাড়ার চার্ট ও সৈকত নিরাপত্তা তথ্য সবসময় কাজ করে।",
        "PothSathi uses 3-tier graceful degradation (Tier 0 Static → Tier 1 Live API → Tier 2 Gemini AI). Even if the backend is offline, Tier 0 static data keeps emergency numbers, hotels, fares, and beach flags working.",
      ),
    },
    {
      q: t(
        "এআই চ্যাট কি কখনো কাল্পনিক হোটেল বা ভাড়ার তথ্য তৈরি করে?",
        "Does the AI ever invent hotel names, phone numbers, or fares?",
      ),
      a: t(
        "কখনোই না (D9 Data Truth)। এআই শুধুমাত্র আমাদের যাচাইকৃত ডাটাবেস ও নলেজ বেস থেকে তথ্য দেয় এবং প্রতিটি উত্তরের সাথে সূত্র উল্লেখ করে।",
        "Never (D9 Data Truth). Our AI pipeline answers strictly from verified seed records and knowledge base chunks, citing its sources on every reply.",
      ),
    },
  ];

  return (
    <main className="mx-auto max-w-6xl space-y-10 px-4 py-8" data-feature="home">
      {/* Hero Landing Section + Quick Auth Card */}
      <section className="relative overflow-hidden rounded-2xl border border-feature-home-border bg-feature-home-tint p-6 shadow-sm sm:p-8">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 lg:col-span-7">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-feature-home-border bg-card px-3.5 py-1 text-xs font-bold text-feature-home shadow-2xs dark:text-teal-300">
                <Compass className="h-3.5 w-3.5" />
                <span>{t("কক্সবাজার পর্যটন গাইড", "Cox's Bazar Tourism Guide")}</span>
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-feature-chat-border bg-feature-chat-tint px-3 py-1 text-xs font-semibold text-feature-chat dark:text-violet-300">
                <Sparkles className="h-3 w-3" />
                <span>{t("দ্বিভাষিক এআই (বাংলা ও English)", "Bilingual AI (bn & en)")}</span>
              </span>
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-[2.5rem] lg:leading-tight">
              {messages.app.name} — {messages.app.tagline}
            </h1>

            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              {t(
                "কক্সবাজার ভ্রমণে অতিরিক্ত ভাড়া, হোটেল বিভ্রান্তি ও সৈকতের ঝুঁকি এড়িয়ে চলুন। যাচাইকৃত হোটেল ভাড়া, লোকাল ট্রান্সপোর্ট ক্যালকুলেটর, সৈকত নিরাপত্তা পতাকা এবং জরুরি ৯৯৯ সেবার নির্ভরযোগ্য তথ্য—সবই এক প্ল্যাটফর্মে।",
                "Navigate Cox's Bazar with confidence. Verified hotel tariffs, local transport fare calculator, real-time beach safety flags, nearby essentials map, and instant 999 emergency support — grounded in verified local facts.",
              )}
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link href="/chat">
                <Button
                  size="lg"
                  className="gap-2 bg-feature-home text-white shadow-xs hover:bg-feature-home-hover px-5 py-2.5 h-10"
                >
                  <MessageSquare className="h-4 w-4" />
                  <span>{t("এআই চ্যাট শুরু করুন", "Start AI Chat")}</span>
                </Button>
              </Link>
              <Link href="/auth">
                <Button
                  size="lg"
                  variant="outline"
                  className="gap-2 border-feature-home-border bg-card text-feature-home hover:bg-feature-home hover:text-white px-5 py-2.5 h-10 dark:text-teal-300"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>
                    {user
                      ? t("আপনার প্রোফাইল দেখুন", "View Your Profile")
                      : t("লগইন / রেজিস্ট্রেশন", "Login / Register")}
                  </span>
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

          {/* Embedded Quick Access / Auth Onboarding Card on Landing Hero */}
          <div className="lg:col-span-5">
            <Card className="border-feature-home-border bg-card/95 shadow-md">
              <CardHeader className="space-y-1 border-b border-border pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base font-bold text-foreground">
                    {user
                      ? t("স্বাগতম, পর্যটক!", "Welcome back, Explorer!")
                      : t("পর্যটক অ্যাকাউন্ট ও দ্রুত প্রবেশ", "Tourist Access & Account")}
                  </CardTitle>
                  <ShieldCheck className="h-5 w-5 text-feature-home" />
                </div>
                <CardDescription className="text-xs">
                  {user
                    ? t(
                        "আপনি সফলভাবে লগইন অবস্থায় আছেন।",
                        "Your tourist session is active and synced.",
                      )
                    : t(
                        "ফ্রি অ্যাকাউন্ট খুলুন অথবা ১ ক্লিকে অতিথি হিসেবে শুরু করুন",
                        "Sign in, create a free account, or continue as guest in 1 click",
                      )}
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-3 pt-4">
                {user ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between rounded-xl border border-feature-home-border bg-feature-home-tint p-3">
                      <div className="space-y-0.5">
                        <p className="text-xs text-muted-foreground">
                          {messages.auth.signedInAs}
                        </p>
                        <p className="text-sm font-bold text-feature-home dark:text-teal-300">
                          {user.display_name || messages.auth.guest}
                        </p>
                      </div>
                      <span className="rounded-full bg-card px-2.5 py-0.5 text-[11px] font-bold uppercase text-feature-home border border-feature-home-border">
                        {user.auth_provider}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Link href="/auth">
                        <Button variant="outline" size="sm" className="w-full gap-1.5">
                          <UserCheck className="h-3.5 w-3.5" />
                          <span>{t("প্রোফাইল সেটিংস", "Profile Settings")}</span>
                        </Button>
                      </Link>
                      <Link href="/chat">
                        <Button
                          size="sm"
                          className="w-full gap-1.5 bg-feature-chat text-white hover:bg-feature-chat-hover"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          <span>{messages.nav.chat}</span>
                        </Button>
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2">
                      <Link href="/auth" data-testid="hero-login-btn">
                        <Button className="w-full gap-1.5 bg-feature-home text-white hover:bg-feature-home-hover">
                          <LogIn className="h-4 w-4" />
                          <span>{messages.auth.loginTab}</span>
                        </Button>
                      </Link>
                      <Link href="/auth" data-testid="hero-register-btn">
                        <Button
                          variant="outline"
                          className="w-full gap-1.5 border-feature-home-border text-feature-home hover:bg-feature-home-tint dark:text-teal-300"
                        >
                          <UserPlus className="h-4 w-4" />
                          <span>{messages.auth.registerTab}</span>
                        </Button>
                      </Link>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={authLoading}
                      onClick={() => signInAsGuest(locale)}
                      data-testid="hero-guest-btn"
                      className="w-full gap-2 border border-border bg-muted/70 text-foreground hover:bg-muted"
                    >
                      <UserCheck className="h-4 w-4 text-feature-home" />
                      <span>{messages.auth.signInGuest}</span>
                    </Button>
                    <p className="text-[11px] text-center text-muted-foreground">
                      {t(
                        "ইমেইল, গুগল ও অতিথি লগইন সমর্থিত • কোনো পেমেন্ট কার্ড লাগে না",
                        "Supports Email, Google & Guest Auth • 100% Free Tier",
                      )}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Key Dataset & Zone Metrics */}
        <div className="mt-8 grid grid-cols-2 gap-3 border-t border-feature-home-border/60 pt-6 sm:grid-cols-4">
          {statsHighlights.map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-feature-home-border/70 bg-card/80 p-3.5 shadow-2xs"
            >
              <p className="text-2xl font-extrabold text-feature-home dark:text-teal-300">
                {stat.value}
              </p>
              <p className="mt-0.5 text-xs font-bold text-foreground">{stat.label}</p>
              <p className="text-[11px] text-muted-foreground">{stat.sub}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Feature-Coded Dashboard Cards */}
      <section className="space-y-4">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {t("কক্সবাজার ভ্রমণের সব সেবা এক জায়গায়", "Explore All PothSathi Modules")}
            </h2>
            <p className="text-sm text-muted-foreground">
              {t(
                "আপনার প্রয়োজনীয় সেবাটি বেছে নিন — প্রতিটি তথ্য যাচাইকৃত ও দ্বিভাষিক",
                "Select a module below — every record carries verification metadata and bilingual support",
              )}
            </p>
          </div>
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

      {/* Why PothSathi: Solving Cox's Bazar's 4 Core Tourist Problems */}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
            {t(
              "কেন পথসাথী ব্যবহার করবেন? (৪টি প্রধান সমস্যার সমাধান)",
              "Why PothSathi? Solving 4 Core Tourist Challenges",
            )}
          </h2>
          <p className="text-sm text-muted-foreground">
            {t(
              "কক্সবাজারে নতুন পর্যটকরা যেসব সমস্যার মুখোমুখি হন, পথসাথী সেগুলোর যাচাইকৃত সমাধান দেয়",
              "Built specifically to protect domestic and international visitors in Kolatoli, Sugandha, and Laboni",
            )}
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {problemSolutions.map((item) => (
            <Link key={item.href} href={item.href} className="block group">
              <div
                className={`h-full rounded-xl border p-5 transition-all group-hover:shadow-sm ${item.accent}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-bold text-foreground">{item.problem}</h3>
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-feature-home" />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                  {item.solution}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* How the 3-Layer AI & 3-Tier Graceful Degradation Work */}
      <section className="rounded-2xl border border-feature-chat-border bg-feature-chat-tint/40 p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase text-feature-chat dark:text-violet-300">
              <Layers className="h-4 w-4" />
              <span>
                {t("৩-স্তরের এআই ও নির্ভরযোগ্যতা", "3-Layer AI Pipeline & Tier 0 Resilience")}
              </span>
            </span>
            <h2 className="mt-1 text-xl font-bold text-foreground">
              {t(
                "পথসাথী কীভাবে নির্ভুল ও নিরাপদ তথ্য নিশ্চিত করে?",
                "How PothSathi Guarantees Grounded, Hallucination-Free Answers",
              )}
            </h2>
          </div>
          <Link href="/chat">
            <Button
              size="sm"
              className="gap-1.5 bg-feature-chat text-white hover:bg-feature-chat-hover"
            >
              <MessageSquare className="h-4 w-4" />
              <span>{t("এআই পরীক্ষা করুন", "Try AI Assistant")}</span>
            </Button>
          </Link>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-border bg-card p-4">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-feature-emergency-tint text-xs font-bold text-feature-emergency">
              {formatLocaleNumber(1, locale)}
            </span>
            <h3 className="mt-2.5 text-sm font-bold text-foreground">
              {t("সেফটি রুল ইঞ্জিন (জিরো ল্যাটেন্সি)", "1. Safety Rule Engine (Instant)")}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {t(
                "বাংলা, ইংরেজি বা বাংলিশে যেকোনো জরুরি বিপদের কথা লিখলে LLM ছাড়াই তাৎক্ষণিক ৯৯৯ ও পুলিশ সহায়তা দেখায়।",
                "Detects emergency keywords in Bengali, English, and Banglish and responds immediately without waiting for the LLM.",
              )}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-feature-chat-tint text-xs font-bold text-feature-chat">
              {formatLocaleNumber(2, locale)}
            </span>
            <h3 className="mt-2.5 text-sm font-bold text-foreground">
              {t("জেমিনি ফাংশন টুলস ও RAG", "2. Gemini Function Calling & RAG")}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {t(
                "হোটেল, ভাড়া, কাছের স্থান ও সৈকত স্ট্যাটাস সরাসরি ডাটাবেস টুল এবং কিউরেটেড নলেজ বেস থেকে যাচাই করে উত্তর দেয়।",
                "Queries live tools (search_hotels, calculate_fare, find_nearby, get_beach_status, search_knowledge) with source citations.",
              )}
            </p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-feature-home-tint text-xs font-bold text-feature-home">
              {formatLocaleNumber(3, locale)}
            </span>
            <h3 className="mt-2.5 text-sm font-bold text-foreground">
              {t("অফলাইন ও কোটা ফলব্যাক (Tier 0)", "3. Graceful Fallback & Tier 0")}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {t(
                "এআই কোটা শেষ হলে কীওয়ার্ড রাউটার কাজ করে, আর ব্যাকএন্ড অফলাইন থাকলেও Tier 0 স্ট্যাটিক গাইড সবসময় সচল থাকে।",
                "Falls back to deterministic keyword + RAG search when AI quota rests, and Tier 0 static JSON if the backend is offline.",
              )}
            </p>
          </div>
        </div>
      </section>

      {/* Tier 0 Beach Snapshot (Sky Cyan) & System Connection Status (Ocean Teal) */}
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
            {tier0Beaches.map((zone) => (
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
            {tier0Contacts.length > 0 && (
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

        <Card className="border-feature-home-border">
          <CardHeader className="border-b border-feature-home-border/60 bg-feature-home-tint/60">
            <CardTitle className="text-feature-home dark:text-teal-300">
              {t("সিস্টেম সংযোগ স্ট্যাটাস", "System Connection Status")}
            </CardTitle>
            <CardDescription>
              {t(
                "ফাস্টএপিআই ব্যাকএন্ড ও ফায়ারস্টোর সংযোগ পরীক্ষা",
                "Checking connection to FastAPI backend",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-4">
            {health.status === "loading" && (
              <p className="text-sm text-muted-foreground">
                {t("ব্যাকএন্ড স্ট্যাটাস পরীক্ষা করা হচ্ছে...", "Checking backend status...")}
              </p>
            )}

            {health.status === "ok" && (
              <div className="space-y-2 rounded-xl border border-feature-home-border bg-feature-home-tint p-3.5 text-sm text-foreground">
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
                className="space-y-2 rounded-xl border border-feature-fares-border bg-feature-fares-tint p-3.5 text-sm text-foreground"
              >
                <p className="font-semibold text-feature-fares dark:text-amber-300">
                  {messages.badges.tier0Fallback}
                </p>
                <p className="text-muted-foreground">
                  {locale === "bn" ? health.messageBn : health.messageEn}
                </p>
              </div>
            )}

            <Button
              type="button"
              variant="outline"
              className="w-full border-feature-home-border text-feature-home hover:bg-feature-home-tint dark:text-teal-300"
              onClick={handleRecheck}
              disabled={health.status === "loading"}
            >
              {t("পুনরায় পরীক্ষা করুন", "Recheck Status")}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Frequently Asked Questions (FAQ) */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <HelpCircle className="h-5 w-5 text-feature-home" />
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            {t("সচরাচর জিজ্ঞাসিত প্রশ্ন (FAQ)", "Frequently Asked Questions")}
          </h2>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {faqs.map((item) => (
            <Card key={item.q} className="border-border">
              <CardHeader>
                <CardTitle className="text-sm font-bold leading-snug text-foreground">
                  {item.q}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs leading-relaxed text-muted-foreground">
                {item.a}
              </CardContent>
            </Card>
          ))}
        </div>
      </section>
    </main>
  );
}
