"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import {
  CheckCircle2,
  Compass,
  HelpCircle,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AuthVerificationPanel } from "@/components/auth/AuthVerificationPanel";
import { useLocale } from "@/context/LocaleProvider";
import { useAuth } from "@/context/AuthProvider";
import { formatLocaleNumber } from "@/lib/utils";

export default function LandingEntryPage() {
  const router = useRouter();
  const { locale, messages, t } = useLocale();
  const { isVerified } = useAuth();

  // Automatically redirect verified users from 1st Page (Landing) to 2nd Page (/dashboard)
  useEffect(() => {
    if (isVerified) {
      router.replace("/dashboard");
    }
  }, [isVerified, router]);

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
      accent: "border-feature-fares-border bg-feature-fares-tint/50",
    },
    {
      problem: t("হোটেল ভাড়া নিয়ে বিভ্রান্তি", "Misleading Hotel Tariffs"),
      solution: t(
        "বাজেট ও এলাকা অনুযায়ী যাচাইকৃত হোটেল খুঁজুন; প্রতিটি তথ্যের উৎস ও যাচাই স্ট্যাটাস স্পষ্টভাবে উল্লেখ থাকে।",
        "Filter hotels by max budget and area with transparent data sources and verification badges.",
      ),
      accent: "border-feature-hotels-border bg-feature-hotels-tint/50",
    },
    {
      problem: t("সমুদ্রের বিপজ্জনক স্রোত ও জোয়ার", "Unseen Rip Currents & Tide Hazards"),
      solution: t(
        "সৈকতে নামার আগে কলাতলী, সুগন্ধা ও লাবণীর বর্তমান পতাকা (সবুজ/হলুদ/লাল) দেখে নিন।",
        "View admin-updated beach flags across Kolatoli, Sugandha, and Laboni with freshness alerts.",
      ),
      accent: "border-feature-safety-border bg-feature-safety-tint/50",
    },
    {
      problem: t("জরুরি মুহূর্তে তথ্যের অভাব", "Hard-to-Find Emergency Help"),
      solution: t(
        "রাতে কাছের ফার্মেসি, হাসপাতাল ও ৯৯৯ জরুরি হটলাইন এক ক্লিকেই অফলাইনেও (Tier 0) পাওয়া যায়।",
        "Access 999 SOS contacts and nearby hospitals/pharmacies instantly after signing in.",
      ),
      accent: "border-feature-emergency-border bg-feature-emergency-tint/50",
    },
  ];

  const faqs = [
    {
      q: t(
        "পথসাথীতে কীভাবে রেজিস্ট্রেশন ও ওটিপি যাচাই করব?",
        "How do I register and verify my account on PothSathi?",
      ),
      a: t(
        "ডান পাশের ফর্মে আপনার নাম, জিমেইল অথবা বাংলাদেশি মোবাইল নম্বর (+880) ও পাসওয়ার্ড দিয়ে সাবমিট করলে একটি ৬-ডিজিটের ওটিপি (OTP) স্ক্রিন আসবে। কোডটি ভেরিফাই করলেই সরাসরি ২য় পেজে (মূল ড্যাশবোর্ড) চলে যাবেন।",
        "Enter your Full Name, Gmail OR Bangladesh Phone (+880), and Password in the registration form. A 6-digit OTP verification screen will appear; once verified, you are automatically redirected to the 2nd Page (Main Dashboard).",
      ),
    },
    {
      q: t(
        "লগইন করার পর ২য় পেজে কী কী ফিচার আনলক হবে?",
        "What features unlock on the 2nd Page after Login / Verification?",
      ),
      a: t(
        "লগইন ও ভেরিফিকেশন সম্পন্ন হলে হোটেল এক্সপ্লোরার, কাছাকাছি জরুরি ম্যাপ, ভাড়া ক্যালকুলেটর, সৈকত নিরাপত্তা পতাকা, জরুরি ৯৯৯ এসওএস এবং দ্বিভাষিক এআই চ্যাট আনলক হয়।",
        "Once authenticated and verified, you unlock the Main Dashboard with Hotel Explorer, Nearby Essentials Map, Fare Calculator, Beach Safety Status, Emergency SOS 999, and Bilingual AI Chat.",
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
    <main className="mx-auto max-w-6xl space-y-10 px-4 py-8" data-feature="landing-gate">
      {/* 1st Page Hero Section + Embedded Login / Registration / 6-Digit OTP Gate */}
      <section className="relative overflow-hidden rounded-2xl border border-feature-home-border bg-feature-home-tint p-6 shadow-sm sm:p-8">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left Column: Landing Presentation */}
          <div className="space-y-5 lg:col-span-6">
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

            <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl lg:text-[2.4rem] lg:leading-tight">
              {messages.app.name} — {messages.app.tagline}
            </h1>

            <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
              {t(
                "কক্সবাজার ভ্রমণে অতিরিক্ত ভাড়া, হোটেল বিভ্রান্তি ও সৈকতের ঝুঁকি এড়িয়ে চলুন। যাচাইকৃত হোটেল ভাড়া, লোকাল ট্রান্সপোর্ট ক্যালকুলেটর, সৈকত নিরাপত্তা পতাকা এবং জরুরি ৯৯৯ সেবার নির্ভরযোগ্য তথ্য পেতে লগইন বা রেজিস্ট্রেশন করুন।",
                "Navigate Cox's Bazar with confidence. Sign in or register with your Gmail or Bangladesh Phone (+880) to unlock verified hotel tariffs, transport fare calculator, real-time beach safety flags, nearby essentials map, and AI chat.",
              )}
            </p>

            {/* Locked Feature Notice Box */}
            <div className="rounded-xl border border-feature-home-border bg-card/90 p-4 space-y-2.5 shadow-2xs">
              <div className="flex items-center gap-2 text-xs font-bold text-feature-home dark:text-teal-300">
                <Lock className="h-4 w-4 shrink-0" />
                <span>
                  {t(
                    "লগইন ও ওটিপি যাচাইয়ের পর যেসব ফিচার আনলক হবে (২য় পেজ):",
                    "Features Unlocked on the 2nd Page After Verification:",
                  )}
                </span>
              </div>
              <ul className="grid grid-cols-2 gap-2 text-xs text-foreground font-medium">
                <li className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-feature-home shrink-0" />
                  <span>{t("দ্বিভাষিক এআই চ্যাট", "Bilingual AI Chat")}</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-feature-hotels shrink-0" />
                  <span>{t("যাচাইকৃত হোটেল গাইড", "Verified Hotel Explorer")}</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-feature-nearby shrink-0" />
                  <span>{t("কাছাকাছি জরুরি ম্যাপ", "Nearby Essentials Map")}</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-feature-fares shrink-0" />
                  <span>{t("ভাড়া ও ক্যালকুলেটর", "Transport Fare Calculator")}</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-feature-safety shrink-0" />
                  <span>{t("সৈকত নিরাপত্তা পতাকা", "Live Beach Safety Flags")}</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-feature-emergency shrink-0" />
                  <span>{t("জরুরি সেবা ৯৯৯ (SOS)", "Emergency 999 & SOS")}</span>
                </li>
              </ul>
            </div>

            {/* Dataset Highlights */}
            <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
              {statsHighlights.map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-xl border border-feature-home-border/70 bg-card/80 p-3 shadow-2xs"
                >
                  <p className="text-xl font-extrabold text-feature-home dark:text-teal-300">
                    {stat.value}
                  </p>
                  <p className="mt-0.5 text-[11px] font-bold text-foreground">{stat.label}</p>
                  <p className="text-[10px] text-muted-foreground">{stat.sub}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Right Column: Registration, Gmail/Phone OTP Verification & Login Panel */}
          <div className="lg:col-span-6">
            <AuthVerificationPanel redirectPath="/dashboard" />
          </div>
        </div>
      </section>

      {/* Why PothSathi: Solving Cox's Bazar's 4 Core Tourist Problems (Informational Preview Only) */}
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
            <div
              key={item.problem}
              className={`h-full rounded-xl border p-5 ${item.accent}`}
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-base font-bold text-foreground">{item.problem}</h3>
                <CheckCircle2 className="h-5 w-5 shrink-0 text-feature-home" />
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {item.solution}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* How the 3-Layer AI & 3-Tier Graceful Degradation Work */}
      <section className="rounded-2xl border border-feature-chat-border bg-feature-chat-tint/40 p-6">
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
