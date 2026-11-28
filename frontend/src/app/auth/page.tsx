"use client";

import Link from "next/link";
import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Compass,
  Globe,
  KeyRound,
  LogIn,
  LogOut,
  Mail,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/context/AuthProvider";
import { useLocale } from "@/context/LocaleProvider";
import type { Locale } from "@/lib/utils";

type AuthMode = "login" | "register";

export default function AuthPage() {
  const { locale, setLocale, messages, t } = useLocale();
  const {
    user,
    session,
    loading,
    signInAsGuest,
    signInWithEmail,
    registerWithEmail,
    signInWithGoogle,
    updateProfile,
    deleteAccount,
    signOut,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [preferredLang, setPreferredLang] = useState<Locale>(locale);
  const [formError, setFormError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Profile editor state when user is logged in
  const [editName, setEditName] = useState(user?.display_name || "");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const mapAuthErrorMessage = (raw: string): string => {
    if (raw.includes("EMAIL_EXISTS")) {
      return t(
        "এই ইমেইল দিয়ে ইতিমধ্যে একটি অ্যাকাউন্ট খোলা হয়েছে। লগইন ট্যাবে চেষ্টা করুন।",
        "An account with this email already exists. Please sign in instead.",
      );
    }
    if (raw.includes("INVALID_EMAIL")) {
      return t("সঠিক ইমেইল ঠিকানা লিখুন।", "Please enter a valid email address.");
    }
    if (raw.includes("WEAK_PASSWORD")) {
      return t(
        "পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।",
        "Password must be at least 6 characters long.",
      );
    }
    if (
      raw.includes("INVALID_PASSWORD") ||
      raw.includes("EMAIL_NOT_FOUND") ||
      raw.includes("INVALID_LOGIN_CREDENTIALS")
    ) {
      return t(
        "ইমেইল বা পাসওয়ার্ড সঠিক নয়। আবার যাচাই করুন।",
        "Incorrect email or password. Please check your credentials.",
      );
    }
    return t(
      "অথেনটিকেশন সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।",
      "Authentication failed. Please try again.",
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setStatusMessage(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setFormError(t("অনুগ্রহ করে সঠিক ইমেইল ঠিকানা দিন।", "Please enter a valid email address."));
      return;
    }

    if (password.length < 6) {
      setFormError(
        t(
          "পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।",
          "Password must be at least 6 characters long.",
        ),
      );
      return;
    }

    if (mode === "register") {
      if (!displayName.trim()) {
        setFormError(
          t("অনুগ্রহ করে আপনার নাম লিখুন।", "Please enter your display name."),
        );
        return;
      }
      if (displayName.trim().length > 50) {
        setFormError(
          t(
            "নাম সর্বোচ্চ ৫০ অক্ষরের মধ্যে হতে হবে।",
            "Display name must be at most 50 characters.",
          ),
        );
        return;
      }
      if (password !== confirmPassword) {
        setFormError(
          t(
            "পাসওয়ার্ড ও কনফার্ম পাসওয়ার্ড মিলছে না।",
            "Passwords do not match.",
          ),
        );
        return;
      }

      try {
        await registerWithEmail(cleanEmail, password, displayName.trim(), preferredLang);
        if (preferredLang !== locale) {
          setLocale(preferredLang);
        }
        setEditName(displayName.trim());
        setStatusMessage(
          t(
            "অভিনন্দন! আপনার অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে।",
            "Welcome! Your tourist account has been created.",
          ),
        );
      } catch (err: unknown) {
        const raw = err instanceof Error ? err.message : "";
        setFormError(mapAuthErrorMessage(raw));
      }
      return;
    }

    try {
      await signInWithEmail(cleanEmail, password, locale);
      setStatusMessage(
        t("সফলভাবে লগইন সম্পন্ন হয়েছে!", "Signed in successfully!"),
      );
    } catch (err: unknown) {
      const raw = err instanceof Error ? err.message : "";
      setFormError(mapAuthErrorMessage(raw));
    }
  };

  const handleGoogleSignIn = async () => {
    setFormError(null);
    setStatusMessage(null);
    await signInWithGoogle(locale);
    setStatusMessage(
      t("গুগল অ্যাকাউন্ট দিয়ে লগইন সম্পন্ন হয়েছে!", "Signed in with Google!"),
    );
  };

  const handleGuestSignIn = async () => {
    setFormError(null);
    setStatusMessage(null);
    await signInAsGuest(locale);
    setStatusMessage(
      t(
        "অতিথি হিসেবে প্রবেশ করেছেন। আপনি চাইলে যেকোনো সময় পূর্ণ অ্যাকাউন্ট খুলতে পারেন।",
        "Continuing as Guest Tourist. You can register a full account anytime.",
      ),
    );
  };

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
    setStatusMessage(
      t(
        "আপনার অ্যাকাউন্ট ও ডেটা মুছে ফেলা হয়েছে।",
        "Your account and usage records have been deleted.",
      ),
    );
  };

  return (
    <main className="mx-auto max-w-5xl space-y-8 px-4 py-8" data-feature="auth">
      {/* Top Banner */}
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
              {user
                ? messages.auth.profileTitle
                : t(
                    "পথসাথীতে লগইন বা রেজিস্ট্রেশন করুন",
                    "Sign In or Create Your PothSathi Account",
                  )}
            </h1>
            <p className="max-w-2xl text-sm text-muted-foreground">
              {t(
                "অতিথি হিসেবে এক ক্লিকেই ব্যবহার শুরু করতে পারেন, অথবা ইমেইল ও গুগল দিয়ে রেজিস্ট্রেশন করে আপনার ভাষা পছন্দ, হোটেল রিভিউ ও ৩০ দিনের এআই চ্যাট হিস্ট্রি সংরক্ষণ করুন।",
                "Start immediately with one-tap Guest mode, or sign in with Email / Google to save your language preference, submit hotel reviews, and keep 30-day AI chat sessions.",
              )}
            </p>
          </div>
          <Link href="/">
            <Button variant="outline" className="gap-2 border-feature-home-border">
              <Compass className="h-4 w-4 text-feature-home" />
              <span>{t("ল্যান্ডিং পেজে ফিরুন", "Back to Landing Page")}</span>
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

      {user ? (
        /* Authenticated User Profile & Account Settings View */
        <div className="grid gap-6 md:grid-cols-3">
          <Card className="border-feature-home-border md:col-span-2">
            <CardHeader className="border-b border-feature-home-border/60 bg-feature-home-tint/60">
              <div className="flex items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-feature-home dark:text-teal-300">
                  <UserCheck className="h-5 w-5" />
                  <span>{t("অ্যাকাউন্টের বিবরণ ও সেটিংস", "Account Details & Preferences")}</span>
                </CardTitle>
                <span className="rounded-full border border-feature-home-border bg-card px-3 py-0.5 text-xs font-bold uppercase text-feature-home dark:text-teal-300">
                  {user.auth_provider}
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
                      {t("অ্যাকাউন্টের ধরন / রোল:", "Account Role:")}
                    </span>
                    <p className="mt-0.5 font-semibold uppercase text-feature-home dark:text-teal-300">
                      {user.role === "admin"
                        ? t("অ্যাডমিন (Admin)", "Admin")
                        : t("পর্যটক (Tourist)", "Tourist")}
                    </p>
                  </div>
                </div>

                {session?.email && (
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-muted-foreground">
                      {messages.auth.emailLabel}
                    </label>
                    <input
                      type="email"
                      value={session.email}
                      disabled
                      className="w-full rounded-lg border border-border bg-muted px-3.5 py-2 text-sm text-muted-foreground"
                    />
                  </div>
                )}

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
                    onClick={signOut}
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
                <Link href="/chat" className="block">
                  <Button
                    variant="outline"
                    className="w-full justify-start gap-2 border-feature-chat-border text-feature-chat hover:bg-feature-chat-tint dark:text-violet-300"
                  >
                    <MessageSquare className="h-4 w-4" />
                    <span>{t("এআই ভ্রমণ সহকারীর সাথে কথা বলুন", "Open AI Travel Chat")}</span>
                  </Button>
                </Link>
                <Link href="/hotels" className="block">
                  <Button variant="outline" className="w-full justify-start gap-2">
                    <Compass className="h-4 w-4 text-feature-hotels" />
                    <span>{t("যাচাইকৃত হোটেল খুঁজুন", "Explore Verified Hotels")}</span>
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
        /* Unauthenticated Login / Registration / Guest View */
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <Card className="border-feature-home-border shadow-sm">
              <CardHeader className="space-y-4 border-b border-border bg-muted/30">
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-1">
                  <button
                    type="button"
                    data-testid="tab-login"
                    onClick={() => {
                      setMode("login");
                      setFormError(null);
                    }}
                    className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-bold transition-all ${
                      mode === "login"
                        ? "bg-card text-feature-home shadow-xs dark:text-teal-300"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <LogIn className="h-4 w-4" />
                    <span>{messages.auth.loginTab}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="tab-register"
                    onClick={() => {
                      setMode("register");
                      setFormError(null);
                    }}
                    className={`flex items-center justify-center gap-2 rounded-lg py-2 text-sm font-bold transition-all ${
                      mode === "register"
                        ? "bg-card text-feature-home shadow-xs dark:text-teal-300"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>{messages.auth.registerTab}</span>
                  </button>
                </div>

                <div>
                  <CardTitle className="text-xl font-bold">
                    {mode === "login"
                      ? t("আপনার অ্যাকাউন্টে লগইন করুন", "Sign In to Your Account")
                      : t("নতুন পর্যটক অ্যাকাউন্ট খুলুন", "Create a New Tourist Account")}
                  </CardTitle>
                  <CardDescription>
                    {mode === "login"
                      ? t(
                          "ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন অথবা নিচে অতিথি/গুগল অপশন বেছে নিন",
                          "Enter your email and password, or choose Google / Guest access below",
                        )
                      : t(
                          "মাত্র কয়েকটি তথ্যেই ফ্রি অ্যাকাউন্ট তৈরি করুন — কোনো পেমেন্ট কার্ড প্রয়োজন নেই",
                          "Register in seconds for free — no payment card ever required",
                        )}
                  </CardDescription>
                </div>
              </CardHeader>

              <CardContent className="space-y-5 pt-6">
                <form onSubmit={handleSubmit} className="space-y-4" data-testid="auth-form">
                  {mode === "register" && (
                    <div className="space-y-1.5">
                      <label
                        htmlFor="auth-display-name"
                        className="flex items-center gap-1.5 text-sm font-semibold text-foreground"
                      >
                        <User className="h-4 w-4 text-feature-home" />
                        <span>{messages.auth.displayNameLabel}</span>
                      </label>
                      <input
                        id="auth-display-name"
                        data-testid="input-display-name"
                        type="text"
                        maxLength={50}
                        required
                        placeholder={t("আপনার নাম লিখুন", "Enter your full name")}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label
                      htmlFor="auth-email"
                      className="flex items-center gap-1.5 text-sm font-semibold text-foreground"
                    >
                      <Mail className="h-4 w-4 text-feature-home" />
                      <span>{messages.auth.emailLabel}</span>
                    </label>
                    <input
                      id="auth-email"
                      data-testid="input-email"
                      type="email"
                      required
                      placeholder="tourist@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="auth-password"
                      className="flex items-center gap-1.5 text-sm font-semibold text-foreground"
                    >
                      <KeyRound className="h-4 w-4 text-feature-home" />
                      <span>{messages.auth.passwordLabel}</span>
                    </label>
                    <input
                      id="auth-password"
                      data-testid="input-password"
                      type="password"
                      required
                      minLength={6}
                      placeholder={t("অন্তত ৬ অক্ষরের পাসওয়ার্ড", "At least 6 characters")}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none"
                    />
                  </div>

                  {mode === "register" && (
                    <>
                      <div className="space-y-1.5">
                        <label
                          htmlFor="auth-confirm-password"
                          className="flex items-center gap-1.5 text-sm font-semibold text-foreground"
                        >
                          <KeyRound className="h-4 w-4 text-feature-home" />
                          <span>
                            {t("পাসওয়ার্ড নিশ্চিত করুন", "Confirm Password")}
                          </span>
                        </label>
                        <input
                          id="auth-confirm-password"
                          data-testid="input-confirm-password"
                          type="password"
                          required
                          minLength={6}
                          placeholder={t("পুনরায় পাসওয়ার্ড লিখুন", "Re-enter your password")}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label
                          htmlFor="auth-language"
                          className="flex items-center gap-1.5 text-sm font-semibold text-foreground"
                        >
                          <Globe className="h-4 w-4 text-feature-home" />
                          <span>{t("পছন্দের ভাষা", "Preferred Language")}</span>
                        </label>
                        <select
                          id="auth-language"
                          value={preferredLang}
                          onChange={(e) => setPreferredLang(e.target.value as Locale)}
                          className="w-full rounded-lg border border-input bg-background px-3.5 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none"
                        >
                          <option value="bn">বাংলা (Bengali — ডিফল্ট)</option>
                          <option value="en">English (ইংরেজি)</option>
                        </select>
                      </div>
                    </>
                  )}

                  <Button
                    type="submit"
                    size="lg"
                    disabled={loading}
                    data-testid="auth-submit-btn"
                    className="w-full gap-2 bg-feature-home text-white hover:bg-feature-home-hover h-10"
                  >
                    {mode === "login" ? (
                      <>
                        <LogIn className="h-4 w-4" />
                        <span>{t("ইমেইল দিয়ে লগইন করুন", "Sign In with Email")}</span>
                      </>
                    ) : (
                      <>
                        <UserPlus className="h-4 w-4" />
                        <span>{t("অ্যাকাউন্ট তৈরি করুন", "Create Tourist Account")}</span>
                      </>
                    )}
                  </Button>
                </form>

                <div className="relative flex items-center justify-center py-1">
                  <div className="w-full border-t border-border" />
                  <span className="bg-card px-3 text-xs font-medium text-muted-foreground whitespace-nowrap">
                    {t("অথবা এক ক্লিকে শুরু করুন", "OR CONTINUE INSTANTLY")}
                  </span>
                  <div className="w-full border-t border-border" />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    disabled={loading}
                    onClick={handleGoogleSignIn}
                    data-testid="google-signin-btn"
                    className="h-10 gap-2 border-border font-semibold"
                  >
                    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.08.72-2.45 1.16-4.22 1.16-3.25 0-6-2.19-6.98-5.14H1.01v3.14C3.02 21.14 7.21 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.02 14.01c-.25-.72-.39-1.5-.39-2.31s.14-1.59.39-2.31V6.25H1.01A11.98 11.98 0 0 0 0 11.7c0 1.93.46 3.75 1.01 5.45l4.01-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.21 0 3.02 2.86 1.01 6.85l4.01 3.14c.98-2.95 3.73-5.24 6.98-5.24Z"
                      />
                    </svg>
                    <span>{messages.auth.googleSignIn}</span>
                  </Button>

                  <Button
                    type="button"
                    variant="secondary"
                    size="lg"
                    disabled={loading}
                    onClick={handleGuestSignIn}
                    data-testid="auth-guest-btn"
                    className="h-10 gap-2 border border-feature-home-border bg-feature-home-tint text-feature-home font-semibold hover:bg-feature-home hover:text-white dark:text-teal-300"
                  >
                    <UserCheck className="h-4 w-4" />
                    <span>{messages.auth.signInGuest}</span>
                  </Button>
                </div>
              </CardContent>

              <CardFooter className="text-xs text-muted-foreground">
                {t(
                  "গোপনীয়তা নোট (D14): আপনার নাম বা ইমেইল কখনোই Gemini AI-তে পাঠানো হয় না।",
                  "Privacy guarantee (D14): Your name and email are never sent to Gemini AI.",
                )}
              </CardFooter>
            </Card>
          </div>

          {/* Side Benefits & Privacy Info */}
          <div className="space-y-4 lg:col-span-5">
            <Card className="border-feature-chat-border">
              <CardHeader className="border-b border-feature-chat-border/60 bg-feature-chat-tint/60">
                <CardTitle className="text-base font-bold text-feature-chat dark:text-violet-300">
                  {t("অ্যাকাউন্ট খুললে কী কী সুবিধা পাবেন?", "Why Create a Tourist Account?")}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3.5 pt-4 text-sm">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-feature-nearby" />
                  <div>
                    <p className="font-semibold text-foreground">
                      {t("এআই চ্যাট সেশন সংরক্ষণ", "Saved AI Chat History (30 Days)")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t(
                        "কক্সবাজার ভ্রমণের পরিকল্পনা ও এআই উত্তরগুলো ৩০ দিন পর্যন্ত সংরক্ষিত থাকে।",
                        "Keep your travel questions and verified AI answers for up to 30 days.",
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-feature-nearby" />
                  <div>
                    <p className="font-semibold text-foreground">
                      {t("হোটেল রিভিউ ও ভুল তথ্য রিপোর্ট", "Hotel Reviews & Data Reporting")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t(
                        "হোটেলের অভিজ্ঞতা শেয়ার করুন এবং যেকোনো ভুল ভাড়া বা তথ্যের রিপোর্ট করুন।",
                        "Post verified hotel reviews with sentiment tags and flag outdated fares.",
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-feature-nearby" />
                  <div>
                    <p className="font-semibold text-foreground">
                      {t("দৈনিক ৫০টি ফ্রি এআই প্রশ্ন", "50 Free AI Queries Per Day")}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t(
                        "লগইনকৃত পর্যটকদের জন্য প্রতিদিন ৫০টি যাচাইকৃত এআই চ্যাট কোটা বরাদ্দ থাকে।",
                        "Registered and guest users receive a dedicated daily quota of 50 AI messages.",
                      )}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="border-feature-safety-border">
              <CardHeader className="border-b border-feature-safety-border/60 bg-feature-safety-tint/60">
                <CardTitle className="text-sm font-bold text-feature-safety dark:text-sky-300">
                  {t("অফলাইন Tier 0 গ্যারান্টি", "Always-On Tier 0 Access")}
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-3 text-xs leading-relaxed text-muted-foreground">
                {t(
                  "লগইন ছাড়াই জরুরি সেবা ৯৯৯, সৈকতের পতাকা, হোটেল তালিকা ও সিএনজি ভাড়ার চার্ট সবসময় অফলাইনেও কাজ করে।",
                  "Even without signing in, Emergency 999 contacts, beach safety flags, hotel directories, and transport fare charts are always accessible.",
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </main>
  );
}
