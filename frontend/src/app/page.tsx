"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { AuthVerificationPanel } from "@/components/auth/AuthVerificationPanel";
import { ScenicBackground } from "@/components/landing/ScenicBackground";
import { useLocale } from "@/context/LocaleProvider";
import { useAuth } from "@/context/AuthProvider";

export default function LandingEntryPage() {
  const router = useRouter();
  const { locale, t } = useLocale();
  const { isVerified } = useAuth();

  // Verified users skip the landing gate and go straight to the dashboard.
  useEffect(() => {
    if (isVerified) {
      router.replace("/dashboard");
    }
  }, [isVerified, router]);

  return (
    <main
      className="relative isolate flex min-h-screen w-full items-center overflow-hidden"
      data-feature="landing-gate"
    >
      {/* Full-page 3-panel Cox's Bazar background with coastal overlay */}
      <ScenicBackground locale={locale} />

      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 lg:grid-cols-2 lg:items-center lg:gap-14 lg:py-16">
        {/* Left: Brand */}
        <section className="flex flex-col gap-5 text-white">
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-teal-100 backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-teal-300" />
            {t("কক্সবাজার", "Cox's Bazar")}
          </span>
          <h1 className="text-6xl font-bold tracking-tight text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.45)] sm:text-7xl">
            পথসাথী
          </h1>
          <div className="h-1 w-16 rounded-full bg-gradient-to-r from-teal-300 to-cyan-400" />
          <p className="max-w-md text-base leading-relaxed text-white/85 drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)] sm:text-lg">
            {t(
              "কক্সবাজার ভ্রমণে আপনার নির্ভরযোগ্য দ্বিভাষিক সঙ্গী।",
              "Your trusted bilingual travel companion for Cox's Bazar.",
            )}
          </p>
        </section>

        {/* Right: Login / Registration / OTP + Guest (frosted glass) */}
        <section className="w-full lg:max-w-md lg:justify-self-end">
          <AuthVerificationPanel redirectPath="/dashboard" variant="glass" />
        </section>
      </div>
    </main>
  );
}
