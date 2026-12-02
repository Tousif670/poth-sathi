"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { AuthVerificationPanel } from "@/components/auth/AuthVerificationPanel";
import { ScenicShowcase } from "@/components/landing/ScenicShowcase";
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
      className="mx-auto flex w-full max-w-6xl items-center px-4 py-8 lg:min-h-[calc(100dvh-7.5rem)] lg:py-6"
      data-feature="landing-gate"
    >
      <div className="grid w-full gap-10 lg:grid-cols-2 lg:items-center lg:gap-14">
        {/* Left: Brand showcase */}
        <section className="flex flex-col gap-6">
          <div className="space-y-3">
            <h1 className="text-5xl font-bold tracking-tight text-primary sm:text-6xl dark:text-teal-400">
              পথসাথী
            </h1>
            <p className="max-w-md text-base leading-relaxed text-muted-foreground sm:text-lg">
              {t(
                "কক্সবাজার ভ্রমণে আপনার নির্ভরযোগ্য দ্বিভাষিক সঙ্গী।",
                "Your trusted bilingual travel companion for Cox's Bazar.",
              )}
            </p>
          </div>
          <ScenicShowcase locale={locale} />
        </section>

        {/* Right: Login / Registration / OTP + Guest */}
        <section className="w-full lg:max-w-md lg:justify-self-end">
          <AuthVerificationPanel redirectPath="/dashboard" />
        </section>
      </div>
    </main>
  );
}
