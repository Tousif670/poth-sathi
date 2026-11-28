"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  BellRing,
  CheckCircle2,
  Globe,
  KeyRound,
  LogIn,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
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
import {
  type ContactChannel,
  OTP_RESEND_COOLDOWN_SECONDS,
  isValidBdPhone,
  isValidEmailAddress,
  normalizeBdPhone,
} from "@/lib/firebase";
import { type Locale, toBengaliDigits } from "@/lib/utils";

type AuthMode = "login" | "register";

export function AuthVerificationPanel({
  redirectPath = "/dashboard",
}: {
  redirectPath?: string;
}) {
  const router = useRouter();
  const { locale, setLocale, messages, t } = useLocale();
  const {
    pendingVerification,
    loading,
    signInAsGuest,
    signInWithContact,
    initiateRegistration,
    resendOtp,
    cancelPendingVerification,
    verifyRegistrationOtp,
    signInWithGoogle,
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>("login");
  const [channel, setChannel] = useState<ContactChannel>("email");
  const [emailInput, setEmailInput] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [preferredLang, setPreferredLang] = useState<Locale>(locale);
  const [otpInput, setOtpInput] = useState("");
  const [cooldown, setCooldown] = useState<number>(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Sync 30s resend countdown timer whenever pendingVerification is active
  useEffect(() => {
    if (!pendingVerification) {
      return;
    }
    const updateTimer = () => {
      const remaining = Math.max(
        0,
        Math.ceil((pendingVerification.resendAvailableAt - Date.now()) / 1000),
      );
      setCooldown(remaining);
    };
    updateTimer();
    const interval = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(interval);
  }, [pendingVerification]);

  const mapAuthError = (raw: string): string => {
    if (raw.includes("ACCOUNT_ALREADY_EXISTS") || raw.includes("EMAIL_EXISTS")) {
      return t(
        "এই ইমেইল বা ফোন নম্বর দিয়ে ইতিমধ্যে একটি অ্যাকাউন্ট খোলা হয়েছে। লগইন ট্যাবে চেষ্টা করুন।",
        "An account with this Gmail or Phone number already exists. Please sign in instead.",
      );
    }
    if (raw.includes("INVALID_OTP_CODE")) {
      return t(
        "প্রদত্ত ৬-ডিজিটের যাচাইকরণ কোড (OTP) সঠিক নয়। উপরে প্রদর্শিত কোডটি মিলিয়ে দেখুন।",
        "Invalid 6-digit verification code (OTP). Please check the code and try again.",
      );
    }
    if (raw.includes("OTP_EXPIRED")) {
      return t(
        "ওটিপি কোডের মেয়াদ শেষ হয়েছে। অনুগ্রহ করে নতুন কোড পাঠান।",
        "Verification code has expired. Please click Resend Code.",
      );
    }
    if (
      raw.includes("INVALID_PASSWORD") ||
      raw.includes("EMAIL_NOT_FOUND") ||
      raw.includes("INVALID_LOGIN_CREDENTIALS")
    ) {
      return t(
        "ইমেইল/ফোন নম্বর অথবা পাসওয়ার্ড সঠিক নয়। আবার যাচাই করুন।",
        "Incorrect Gmail/Phone or password. Please check your credentials.",
      );
    }
    return t(
      "অথেনটিকেশন সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।",
      "Authentication failed. Please try again.",
    );
  };

  const handleRegistrationOrLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setStatusMessage(null);

    const activeContact = channel === "email" ? emailInput.trim() : phoneInput.trim();

    if (channel === "email") {
      if (!isValidEmailAddress(activeContact)) {
        setFormError(
          t(
            "অনুগ্রহ করে একটি সঠিক জিমেইল বা ইমেইল ঠিকানা লিখুন (যেমন: tourist@gmail.com)।",
            "Please enter a valid Gmail or email address (e.g., tourist@gmail.com).",
          ),
        );
        return;
      }
    } else {
      if (!isValidBdPhone(activeContact)) {
        setFormError(
          t(
            "অনুগ্রহ করে সঠিক বাংলাদেশি মোবাইল নম্বর লিখুন (যেমন: +8801712345678 বা 01712345678)।",
            "Please enter a valid Bangladesh mobile number (e.g., +8801712345678 or 01712345678).",
          ),
        );
        return;
      }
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
          t("অনুগ্রহ করে আপনার পূর্ণ নাম লিখুন।", "Please enter your full name."),
        );
        return;
      }
      if (displayName.trim().length > 50) {
        setFormError(
          t(
            "নাম সর্বোচ্চ ৫০ অক্ষরের মধ্যে হতে হবে।",
            "Full name must be at most 50 characters.",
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
        const pending = initiateRegistration({
          contact: activeContact,
          channel,
          password,
          displayName: displayName.trim(),
        });
        setOtpInput("");
        setCooldown(OTP_RESEND_COOLDOWN_SECONDS);
        setStatusMessage(
          channel === "email"
            ? t(
                `আপনার ইমেইলে (${pending.contact}) ৬-ডিজিটের যাচাইকরণ কোড পাঠানো হয়েছে।`,
                `A 6-digit verification code has been sent to ${pending.contact}.`,
              )
            : t(
                `আপনার মোবাইল নম্বরে (${pending.contact}) ৬-ডিজিটের ওটিপি কোড পাঠানো হয়েছে।`,
                `A 6-digit SMS verification code has been sent to ${pending.contact}.`,
              ),
        );
      } catch (err: unknown) {
        const raw = err instanceof Error ? err.message : "";
        setFormError(mapAuthError(raw));
      }
      return;
    }

    // Login Mode for existing verified users
    try {
      await signInWithContact(activeContact, channel, password, locale);
      router.push(redirectPath);
    } catch (err: unknown) {
      const raw = err instanceof Error ? err.message : "";
      setFormError(mapAuthError(raw));
    }
  };

  const handleVerifyOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setStatusMessage(null);

    if (otpInput.trim().length < 6) {
      setFormError(
        t(
          "অনুগ্রহ করে সম্পূর্ণ ৬-ডিজিটের ওটিপি কোডটি লিখুন।",
          "Please enter the complete 6-digit verification code.",
        ),
      );
      return;
    }

    try {
      await verifyRegistrationOtp(otpInput, preferredLang);
      if (preferredLang !== locale) {
        setLocale(preferredLang);
      }
      router.push(redirectPath);
    } catch (err: unknown) {
      const raw = err instanceof Error ? err.message : "";
      setFormError(mapAuthError(raw));
    }
  };

  const handleResendOtp = () => {
    if (cooldown > 0) return;
    setFormError(null);
    try {
      const updated = resendOtp();
      setOtpInput("");
      setCooldown(OTP_RESEND_COOLDOWN_SECONDS);
      setStatusMessage(
        t(
          `নতুন ৬-ডিজিটের কোড (${updated.contact})-এ পুনরায় পাঠানো হয়েছে।`,
          `A new 6-digit verification code has been sent to ${updated.contact}.`,
        ),
      );
    } catch (err: unknown) {
      const raw = err instanceof Error ? err.message : "";
      setFormError(mapAuthError(raw));
    }
  };

  const handleGoogleSignIn = async () => {
    setFormError(null);
    setStatusMessage(null);
    await signInWithGoogle(locale);
    router.push(redirectPath);
  };

  const handleGuestSignIn = async () => {
    setFormError(null);
    setStatusMessage(null);
    await signInAsGuest(locale);
    router.push(redirectPath);
  };

  // Step 2: 6-Digit Verification Code (OTP) Screen
  if (pendingVerification) {
    return (
      <Card
        className="border-feature-home-border bg-card shadow-md"
        data-testid="otp-verification-card"
      >
        <CardHeader className="space-y-2 border-b border-feature-home-border/60 bg-feature-home-tint/60">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-feature-home-border bg-card px-3 py-1 text-xs font-bold text-feature-home dark:text-teal-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>
                {t("ধাপ ২/২: অ্যাকাউন্ট যাচাইকরণ (OTP)", "Step 2/2: Verify Your Account (OTP)")}
              </span>
            </span>
            <button
              type="button"
              onClick={() => {
                cancelPendingVerification();
                setFormError(null);
                setStatusMessage(null);
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>{t("তথ্য পরিবর্তন", "Edit Info")}</span>
            </button>
          </div>
          <CardTitle className="text-xl font-bold text-foreground">
            {pendingVerification.channel === "email"
              ? t("জিমেইল / ইমেইল যাচাইকরণ কোড", "Enter Gmail Verification Code")
              : t("মোবাইল নম্বর যাচাইকরণ কোড (SMS OTP)", "Enter Phone SMS Verification Code")}
          </CardTitle>
          <CardDescription className="text-xs leading-relaxed">
            {t(
              `আমরা ${pendingVerification.contact} ঠিকানায় একটি ৬-ডিজিটের ওটিপি কোড পাঠিয়েছি। অ্যাকাউন্ট সক্রিয় করতে নিচে কোডটি লিখুন।`,
              `We sent a 6-digit verification code to ${pendingVerification.contact}. Enter it below to verify your account and open the Main Dashboard.`,
            )}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4 pt-5">
          {/* Simulated Live OTP Toast / Banner for GitHub Pages & Demo Testing */}
          <div
            role="status"
            data-testid="demo-otp-toast"
            className="rounded-xl border border-feature-home-border bg-feature-home-tint p-3.5 text-xs shadow-2xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-feature-home dark:text-teal-300">
                <BellRing className="h-4 w-4 shrink-0" />
                <span>
                  {pendingVerification.channel === "email"
                    ? t("ইনবক্স ওটিপি নোটিফিকেশন (ডেমো/স্ট্যাটিক মোড)", "Simulated Gmail OTP Notification")
                    : t("এসএমএস ওটিপি নোটিফিকেশন (ডেমো/স্ট্যাটিক মোড)", "Simulated SMS (+880) OTP Notification")}
                </span>
              </div>
              <Button
                type="button"
                variant="outline"
                size="xs"
                data-testid="autofill-otp-btn"
                onClick={() => setOtpInput(pendingVerification.otpCode)}
                className="border-feature-home-border text-feature-home hover:bg-feature-home hover:text-white"
              >
                {t("কোড কপি/বসান", "Auto-fill Code")}
              </Button>
            </div>
            <p className="mt-1.5 text-muted-foreground">
              {t("আপনার ৬-ডিজিটের যাচাইকরণ কোড:", "Your 6-digit verification code is:")}{" "}
              <strong
                data-testid="demo-otp-code"
                className="rounded bg-card px-2 py-0.5 font-mono text-sm font-extrabold tracking-widest text-feature-home border border-feature-home-border"
              >
                {pendingVerification.otpCode}
              </strong>
            </p>
          </div>

          {statusMessage && (
            <div className="flex items-center gap-2 rounded-lg border border-feature-nearby-border bg-feature-nearby-tint p-3 text-xs font-medium text-feature-nearby dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-feature-emergency-border bg-feature-emergency-tint p-3 text-xs font-medium text-feature-emergency dark:text-red-300"
            >
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleVerifyOtpSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="otp-code-input"
                className="block text-sm font-semibold text-foreground"
              >
                {t("৬-ডিজিটের ওটিপি কোড (6-Digit OTP)", "6-Digit Verification Code")}
              </label>
              <input
                id="otp-code-input"
                data-testid="input-otp-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                placeholder={t("যেমন: ১২৩৪৫৬ বা 123456", "e.g., 123456")}
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                className="w-full rounded-xl border border-input bg-background px-4 py-3 text-center font-mono text-xl font-bold tracking-[0.35em] text-foreground focus:border-primary focus:outline-none"
              />
            </div>

            <Button
              type="submit"
              size="lg"
              disabled={loading}
              data-testid="verify-otp-submit-btn"
              className="w-full gap-2 bg-feature-home text-white hover:bg-feature-home-hover h-10"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>
                {t(
                  "যাচাই সম্পন্ন করুন ও ড্যাশবোর্ডে প্রবেশ করুন",
                  "Verify Code & Continue to Main Dashboard",
                )}
              </span>
            </Button>
          </form>

          <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
            <span className="text-muted-foreground">
              {t("কোড পাননি?", "Didn't receive the code?")}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              disabled={cooldown > 0}
              onClick={handleResendOtp}
              data-testid="resend-otp-btn"
              className="gap-1.5 font-semibold text-feature-home dark:text-teal-300"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>
                {cooldown > 0
                  ? t(
                      `পুনরায় পাঠান (${toBengaliDigits(cooldown)} সেকেন্ড)`,
                      `Resend Code in ${cooldown}s`,
                    )
                  : t("নতুন কোড পাঠান", "Resend Verification Code")}
              </span>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Step 1: Login & Registration Form with Gmail / BD Phone (+880) Toggle
  return (
    <Card className="border-feature-home-border bg-card shadow-md" data-testid="auth-gate-card">
      <CardHeader className="space-y-4 border-b border-border bg-muted/30">
        {/* Login vs Registration Tab Switch */}
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted p-1">
          <button
            type="button"
            data-testid="tab-login"
            onClick={() => {
              setMode("login");
              setFormError(null);
              setStatusMessage(null);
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
              setStatusMessage(null);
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

        <div className="space-y-1">
          <CardTitle className="text-lg font-bold text-foreground sm:text-xl">
            {mode === "login"
              ? t("যাচাইকৃত অ্যাকাউন্টে লগইন করুন", "Sign In to PothSathi")
              : t(
                  "নতুন পর্যটক অ্যাকাউন্ট খুলুন (ওটিপি যাচাইসহ)",
                  "Create Tourist Account (with OTP Verification)",
                )}
          </CardTitle>
          <CardDescription className="text-xs">
            {mode === "login"
              ? t(
                  "আপনার জিমেইল অথবা বাংলাদেশি ফোন নম্বর (+880) ও পাসওয়ার্ড দিয়ে মূল অ্যাপে প্রবেশ করুন",
                  "Sign in with your verified Gmail or BD Phone (+880) and password to unlock all features",
                )
              : t(
                  "জিমেইল অথবা মোবাইল নম্বর (+880) দিয়ে রেজিস্ট্রেশন করুন — ৬-ডিজিট ওটিপি যাচাইয়ের পর মূল অ্যাপ খুলে যাবে",
                  "Register with Gmail or Bangladesh Phone (+880) and verify with a 6-digit OTP code",
                )}
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-5">
        {formError && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-lg border border-feature-emergency-border bg-feature-emergency-tint p-3 text-xs font-medium text-feature-emergency dark:text-red-300"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        {/* Contact Channel Toggle: Gmail (Email) vs Bangladesh Phone (+880) */}
        <div className="space-y-1.5">
          <span className="block text-xs font-semibold text-muted-foreground">
            {t("লগইন / যাচাইকরণের মাধ্যম বেছে নিন:", "Choose Verification Method:")}
          </span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="channel-email-btn"
              onClick={() => {
                setChannel("email");
                setFormError(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition-all ${
                channel === "email"
                  ? "border-feature-home bg-feature-home-tint text-feature-home dark:text-teal-300"
                  : "border-border bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              <Mail className="h-3.5 w-3.5" />
              <span>{t("জিমেইল / ইমেইল", "Gmail / Email")}</span>
            </button>
            <button
              type="button"
              data-testid="channel-phone-btn"
              onClick={() => {
                setChannel("phone");
                setFormError(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition-all ${
                channel === "phone"
                  ? "border-feature-home bg-feature-home-tint text-feature-home dark:text-teal-300"
                  : "border-border bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              <Phone className="h-3.5 w-3.5" />
              <span>{t("মোবাইল নম্বর (+880)", "Phone (+880)")}</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleRegistrationOrLoginSubmit} className="space-y-3.5" data-testid="auth-form">
          {mode === "register" && (
            <div className="space-y-1">
              <label
                htmlFor="auth-display-name"
                className="flex items-center gap-1.5 text-xs font-semibold text-foreground"
              >
                <User className="h-3.5 w-3.5 text-feature-home" />
                <span>{messages.auth.displayNameLabel}</span>
              </label>
              <input
                id="auth-display-name"
                data-testid="input-display-name"
                type="text"
                maxLength={50}
                required
                placeholder={t("আপনার পূর্ণ নাম লিখুন", "Enter your full name")}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
              />
            </div>
          )}

          {channel === "email" ? (
            <div className="space-y-1">
              <label
                htmlFor="auth-email"
                className="flex items-center gap-1.5 text-xs font-semibold text-foreground"
              >
                <Mail className="h-3.5 w-3.5 text-feature-home" />
                <span>{t("জিমেইল / ইমেইল ঠিকানা", "Gmail / Email Address")}</span>
              </label>
              <input
                id="auth-email"
                data-testid="input-email"
                type="email"
                required
                placeholder="tourist@gmail.com"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
              />
            </div>
          ) : (
            <div className="space-y-1">
              <label
                htmlFor="auth-phone"
                className="flex items-center gap-1.5 text-xs font-semibold text-foreground"
              >
                <Phone className="h-3.5 w-3.5 text-feature-home" />
                <span>{t("বাংলাদেশি মোবাইল নম্বর (+880)", "BD Mobile Number (+880)")}</span>
              </label>
              <div className="flex items-center gap-1.5">
                <span className="inline-flex h-9 items-center rounded-lg border border-border bg-muted px-2.5 font-mono text-xs font-bold text-foreground">
                  +880
                </span>
                <input
                  id="auth-phone"
                  data-testid="input-phone"
                  type="tel"
                  required
                  placeholder={t("01712345678", "01712345678")}
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  onBlur={() => {
                    if (phoneInput.trim()) {
                      setPhoneInput(normalizeBdPhone(phoneInput));
                    }
                  }}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="space-y-1">
            <label
              htmlFor="auth-password"
              className="flex items-center gap-1.5 text-xs font-semibold text-foreground"
            >
              <KeyRound className="h-3.5 w-3.5 text-feature-home" />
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
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
            />
          </div>

          {mode === "register" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label
                  htmlFor="auth-confirm-password"
                  className="flex items-center gap-1.5 text-xs font-semibold text-foreground"
                >
                  <KeyRound className="h-3.5 w-3.5 text-feature-home" />
                  <span>{t("পাসওয়ার্ড নিশ্চিত করুন", "Confirm Password")}</span>
                </label>
                <input
                  id="auth-confirm-password"
                  data-testid="input-confirm-password"
                  type="password"
                  required
                  minLength={6}
                  placeholder={t("পুনরায় পাসওয়ার্ড দিন", "Re-enter password")}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="auth-language"
                  className="flex items-center gap-1.5 text-xs font-semibold text-foreground"
                >
                  <Globe className="h-3.5 w-3.5 text-feature-home" />
                  <span>{t("পছন্দের ভাষা", "Preferred Language")}</span>
                </label>
                <select
                  id="auth-language"
                  value={preferredLang}
                  onChange={(e) => setPreferredLang(e.target.value as Locale)}
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
                >
                  <option value="bn">বাংলা (Bengali)</option>
                  <option value="en">English (ইংরেজি)</option>
                </select>
              </div>
            </div>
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
                <span>
                  {t(
                    "লগইন করুন ও ড্যাশবোর্ডে যান",
                    "Sign In & Open Main Dashboard",
                  )}
                </span>
              </>
            ) : (
              <>
                <ShieldCheck className="h-4 w-4" />
                <span>
                  {t(
                    "ওটিপি কোড পাঠান (Send 6-Digit OTP)",
                    "Send 6-Digit Verification Code (OTP)",
                  )}
                </span>
              </>
            )}
          </Button>
        </form>

        <div className="relative flex items-center justify-center py-0.5">
          <div className="w-full border-t border-border" />
          <span className="bg-card px-2.5 text-[11px] font-medium text-muted-foreground whitespace-nowrap">
            {t("অথবা দ্রুত প্রবেশ", "OR QUICK ACCESS")}
          </span>
          <div className="w-full border-t border-border" />
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={loading}
            onClick={handleGoogleSignIn}
            data-testid="google-signin-btn"
            className="h-9 gap-2 border-border font-semibold"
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
            size="sm"
            disabled={loading}
            onClick={handleGuestSignIn}
            data-testid="auth-guest-btn"
            className="h-9 gap-1.5 border border-feature-home-border bg-feature-home-tint text-feature-home font-semibold hover:bg-feature-home hover:text-white dark:text-teal-300"
          >
            <UserCheck className="h-4 w-4" />
            <span>{messages.auth.signInGuest}</span>
          </Button>
        </div>
      </CardContent>

      <CardFooter className="text-[11px] text-muted-foreground">
        {t(
          "গোপনীয়তা নোট (D14): আপনার নাম, ইমেইল বা ফোন নম্বর কখনোই Gemini AI-তে পাঠানো হয় না।",
          "Privacy guarantee (D14): Your name, Gmail, and phone number are never sent to Gemini AI.",
        )}
      </CardFooter>
    </Card>
  );
}
