"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { AuthVerificationPanel } from "@/components/auth/AuthVerificationPanel";
import { useAuth } from "@/context/AuthProvider";
import { useLocale } from "@/context/LocaleProvider";
import type { Locale } from "@/lib/utils";

export default function AuthPage() {
  const router = useRouter();
  const { locale, setLocale, messages, t } = useLocale();
  const {
    user,
    session,
    isVerified,
    loading,
    updateProfile,
    deleteAccount,
    signOut,
  } = useAuth();

  const [editName, setEditName] = useState(user?.display_name || "");
  const [preferredLang, setPreferredLang] = useState<Locale>(locale);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setStatusMessage(null);
    if (editName.trim().length > 50) {
      setFormError(
        t(
          "নাম সর্বোচ্চ ৫০ অক্ষরের মধ্যে হতে হবে।",
          "Display name must be at most 50 characters.",
        ),
      );
      return;
    }
    await updateProfile({
      display_name: editName.trim() || null,
      preferred_language: preferredLang,
    });
    if (preferredLang !== locale) {
      setLocale(preferredLang);
    }
    setStatusMessage(
      t("প্রোফাইল তথ্য আপডেট করা হয়েছে।", "Your profile settings have been saved."),
    );
  };

  const handleDeleteAccount = async () => {
    await deleteAccount();
    setConfirmDelete(false);
    router.replace("/");
  };

  const handleSignOut = () => {
    signOut();
    router.replace("/");
  };

  return (
    <main className="mx-auto max-w-5xl space-y-8 px-4 py-8" data-feature="auth">
      {/* Header Banner */}
      <section className="rounded-2xl border border-feature-home-border bg-feature-home-tint p-6 shadow-xs sm:p-8">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-feature-home-border bg-card px-3 py-1 text-xs font-bold text-feature-home dark:text-teal-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>
                {t("নিরাপদ পর্যটক অ্যাকাউন্ট", "Privacy-First Tourist Account")}
              </span>
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {isVerified && user
                ? messages.auth.profileTitle
                : t(
                    "পথসাথীতে লগইন বা রেজিস্ট্রেশন করুন",
                    "Sign In or Create Your PothSathi Account",
                  )}
            </h1>
            <p className="max-w-2xl text-sm text-muted-foreground">
              {isVerified && user
                ? t(
                    "আপনার যাচাইকৃত প্রোফাইল, ভাষা পছন্দ এবং সেশন সেটিংস পরিচালনা করুন।",
                    "Manage your verified tourist profile, language preferences, and active session.",
                  )
                : t(
                    "জিমেইল অথবা বাংলাদেশি মোবাইল নম্বর (+880) দিয়ে রেজিস্ট্রেশন ও ৬-ডিজিট ওটিপি যাচাই সম্পন্ন করে মূল অ্যাপ্লিকেশনে প্রবেশ করুন।",
                    "Register with Gmail or Bangladesh Phone (+880) and verify the 6-digit OTP code to access the Main Dashboard.",
                  )}
            </p>
          </div>
          <Link href={isVerified ? "/dashboard" : "/"}>
            <Button variant="outline" className="gap-2 border-feature-home-border">
              {isVerified ? (
                <>
                  <LayoutDashboard className="h-4 w-4 text-feature-home" />
                  <span>{t("ড্যাশবোর্ডে ফিরুন", "Back to Main Dashboard")}</span>
                </>
              ) : (
                <>
                  <Compass className="h-4 w-4 text-feature-home" />
                  <span>{t("ল্যান্ডিং পেজে ফিরুন", "Back to Landing Page")}</span>
                </>
              )}
            </Button>
          </Link>
        </div>
      </section>

      {statusMessage && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-feature-nearby-border bg-feature-nearby-tint p-4 text-sm font-medium text-feature-nearby dark:text-emerald-300"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-xl border border-feature-emergency-border bg-feature-emergency-tint p-4 text-sm font-medium text-feature-emergency dark:text-red-300"
        >
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      {isVerified && user ? (
        <div className="grid gap-6 md:grid-cols-3">
          <Card className="border-feature-home-border md:col-span-2">
            <CardHeader className="border-b border-feature-home-border/60 bg-feature-home-tint/60">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-feature-home dark:text-teal-300">
                  <UserCheck className="h-5 w-5" />
                  <span>{t("অ্যাকাউন্টের বিবরণ ও সেটিংস", "Account Details & Preferences")}</span>
                </CardTitle>
                <span className="rounded-full border border-feature-home-border bg-card px-3 py-0.5 text-xs font-bold uppercase text-feature-home dark:text-teal-300">
                  {session?.contactChannel || user.auth_provider} • Verified
                </span>
              </div>
              <CardDescription>
                {t(
                  "আপনার প্রদর্শিত নাম ও পছন্দের ভাষা পরিবর্তন করুন (PATCH /api/v1/me)",
                  "Update your display name and preferred language (synced with /api/v1/me)",
                )}
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-6">
              <form onSubmit={handleProfileSave} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-xl border border-border bg-muted/40 p-3 text-xs">
                    <span className="text-muted-foreground">
                      {t("ইউজার আইডি (UID):", "User ID (UID):")}
                    </span>
                    <p className="mt-0.5 font-mono font-semibold text-foreground break-all">
                      {user.uid}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-muted/40 p-3 text-xs">
                    <span className="text-muted-foreground">
                      {t("যাচাইকৃত মাধ্যম:", "Verified Contact:")}
                    </span>
                    <p className="mt-0.5 font-semibold text-feature-home dark:text-teal-300">
                      {session?.email || session?.phone || t("অতিথি সেশন", "Guest Session")}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-display-name"
                    className="block text-sm font-semibold text-foreground"
                  >
                    {messages.auth.displayNameLabel}
                  </label>
                  <input
                    id="profile-display-name"
                    type="text"
                    maxLength={50}
                    placeholder={
                      user.display_name || t("উদাহরণ: তৌসিফ রহমান", "e.g., Cox's Bazar Explorer")
                    }
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full rounded-lg border border-input bg-background px-3.5 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-language"
                    className="block text-sm font-semibold text-foreground"
                  >
                    {t("পছন্দের ভাষা (Preferred Language)", "Preferred Language")}
                  </label>
                  <select
                    id="profile-language"
                    value={preferredLang}
                    onChange={(e) => setPreferredLang(e.target.value as Locale)}
                    className="w-full rounded-lg border border-input bg-background px-3.5 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
                  >
                    <option value="bn">বাংলা (Bengali)</option>
                    <option value="en">English (ইংরেজি)</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <Button
                    type="submit"
                    disabled={loading}
                    className="bg-feature-home text-white hover:bg-feature-home-hover"
                  >
                    {t("প্রোফাইল সংরক্ষণ করুন", "Save Profile Changes")}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleSignOut}
                    className="gap-1.5"
                    data-testid="auth-page-signout-btn"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>{messages.auth.signOut}</span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card className="border-feature-chat-border">
              <CardHeader className="border-b border-feature-chat-border/60 bg-feature-chat-tint/60">
                <CardTitle className="flex items-center gap-2 text-sm font-bold text-feature-chat dark:text-violet-300">
                  <Sparkles className="h-4 w-4" />
                  <span>{t("দ্রুত নেভিগেশন", "Quick Destinations")}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 pt-4">
                <Link href="/dashboard" className="block">
                  <Button
                    variant="outline"
                    className="w-full justify-start gap-2 border-feature-home-border text-feature-home hover:bg-feature-home-tint dark:text-teal-300"
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    <span>{t("মূল ড্যাশবোর্ডে যান", "Open Main Dashboard")}</span>
                  </Button>
                </Link>
                <Link href="/chat" className="block">
                  <Button
                    variant="outline"
                    className="w-full justify-start gap-2 border-feature-chat-border text-feature-chat hover:bg-feature-chat-tint dark:text-violet-300"
                  >
                    <MessageSquare className="h-4 w-4" />
                    <span>{t("এআই ভ্রমণ সহকারীর সাথে কথা বলুন", "Open AI Travel Chat")}</span>
                  </Button>
                </Link>
              </CardContent>
            </Card>

            <Card className="border-feature-emergency-border">
              <CardHeader className="border-b border-feature-emergency-border/60 bg-feature-emergency-tint/60">
                <CardTitle className="flex items-center gap-2 text-sm font-bold text-feature-emergency dark:text-red-300">
                  <Trash2 className="h-4 w-4" />
                  <span>{t("অ্যাকাউন্ট মুছে ফেলুন", "Delete Account & Data")}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-4 text-xs text-muted-foreground">
                <p>
                  {t(
                    "আপনি যেকোনো সময় আপনার প্রোফাইল ও ব্যবহারের রেকর্ড স্থায়ীভাবে মুছে ফেলতে পারেন (DELETE /api/v1/me)।",
                    "You can permanently delete your profile and daily usage counter at any time (DELETE /api/v1/me).",
                  )}
                </p>
                {!confirmDelete ? (
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    className="w-full"
                    onClick={() => setConfirmDelete(true)}
                  >
                    {t("অ্যাকাউন্ট ডিলিট করুন", "Delete My Account")}
                  </Button>
                ) : (
                  <div className="space-y-2 rounded-lg border border-feature-emergency-border bg-feature-emergency-tint p-2.5">
                    <p className="font-semibold text-feature-emergency">
                      {t("আপনি কি নিশ্চিত?", "Are you sure?")}
                    </p>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="destructive"
                        size="xs"
                        onClick={handleDeleteAccount}
                      >
                        {t("হ্যাঁ, মুছে ফেলুন", "Yes, Delete")}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => setConfirmDelete(false)}
                      >
                        {t("বাতিল", "Cancel")}
                      </Button>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        <div className="mx-auto max-w-xl">
          <AuthVerificationPanel redirectPath="/dashboard" />
        </div>
      )}
    </main>
  );
}
