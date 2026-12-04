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
  isValidEmailAddress,
} from "@/lib/firebase";
import { cn, type Locale, toBengaliDigits } from "@/lib/utils";

type AuthMode = "login" | "register";

// Email (Gmail) is the sole sign-in / registration method on this form.
const AUTH_CHANNEL: ContactChannel = "email";

function sanitizeOtpInput(raw: string): string {
  return raw.replace(/[^0-9\u09E6-\u09EF]/g, "").slice(0, 6);
}

function formatCountdown(totalSeconds: number, locale: Locale): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  const formatted = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  return locale === "bn" ? toBengaliDigits(formatted) : formatted;
}

export function AuthVerificationPanel({
  redirectPath = "/dashboard",
  variant = "default",
}: {
  redirectPath?: string;
  /** "glass" renders a frosted-glass card for use over photo backgrounds. */
  variant?: "default" | "glass";
}) {
  const cardClassName = cn(
    "border-feature-home-border shadow-md",
    variant === "glass"
      ? "border-white/40 bg-white/90 shadow-2xl shadow-black/30 backdrop-blur-md dark:border-white/10 dark:bg-slate-900/85"
      : "bg-card",
  );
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
  } = useAuth();

  const [mode, setMode] = useState<AuthMode>("login");
  const [emailInput, setEmailInput] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [preferredLang, setPreferredLang] = useState<Locale>(locale);
  const [otpInput, setOtpInput] = useState("");
  const [cooldown, setCooldown] = useState<number>(0);
  const [otpSecondsLeft, setOtpSecondsLeft] = useState<number>(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Sync resend cooldown & OTP expiry countdown timers whenever pendingVerification is active
  useEffect(() => {
    if (!pendingVerification) {
      return;
    }
    const updateTimers = () => {
      const now = Date.now();
      const remainingResend = Math.max(
        0,
        Math.ceil((pendingVerification.resendAvailableAt - now) / 1000),
      );
      const remainingExpiry = Math.max(
        0,
        Math.ceil((pendingVerification.expiresAt - now) / 1000),
      );
      setCooldown(remainingResend);
      setOtpSecondsLeft(remainingExpiry);
    };
    updateTimers();
    const interval = window.setInterval(updateTimers, 1000);
    return () => window.clearInterval(interval);
  }, [pendingVerification]);

  const mapAuthError = (raw: string): string => {
    if (raw.includes("ACCOUNT_ALREADY_EXISTS") || raw.includes("EMAIL_EXISTS")) {
      return t(
        "এই ইমেইল দিয়ে ইতিমধ্যে একটি অ্যাকাউন্ট খোলা হয়েছে। লগইন ট্যাবে চেষ্টা করুন।",
        "An account with this email already exists. Please sign in instead.",
      );
    }
    if (raw.includes("NO_PENDING_VERIFICATION")) {
      return t(
        "সক্রিয় কোনো যাচাইকরণ সেশন পাওয়া যায়নি। অনুগ্রহ করে আবার রেজিস্ট্রেশন ফর্ম সাবমিট করুন।",
        "No active verification session found. Please submit the registration form again.",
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
        "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়। আবার যাচাই করুন।",
        "Incorrect email or password. Please check your credentials.",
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

    const activeContact = emailInput.trim();

    if (!isValidEmailAddress(activeContact)) {
      setFormError(
        t(
          "অনুগ্রহ করে একটি সঠিক জিমেইল বা ইমেইল ঠিকানা লিখুন (যেমন: tourist@gmail.com)।",
          "Please enter a valid Gmail or email address (e.g., tourist@gmail.com).",
        ),
      );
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
          channel: AUTH_CHANNEL,
          password,
          displayName: displayName.trim(),
        });
        setOtpInput("");
        setCooldown(OTP_RESEND_COOLDOWN_SECONDS);
        setOtpSecondsLeft(Math.max(0, Math.ceil((pending.expiresAt - Date.now()) / 1000)));
        setStatusMessage(
          t(
            `আপনার ${pending.contact} অ্যাকাউন্টের জন্য ৬-ডিজিটের যাচাইকরণ কোড তৈরি হয়েছে। নিচের নোটিফিকেশন থেকে কোডটি দেখুন বা অটো-ফিল করুন।`,
            `Your 6-digit verification code for ${pending.contact} is ready. Check the notification banner below or click Auto-Fill Code.`,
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
      await signInWithContact(activeContact, AUTH_CHANNEL, password, locale);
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

    const cleanedOtp = sanitizeOtpInput(otpInput);
    if (cleanedOtp.length < 6) {
      setFormError(
        t(
          "অনুগ্রহ করে সম্পূর্ণ ৬-ডিজিটের ওটিপি কোডটি লিখুন।",
          "Please enter the complete 6-digit verification code.",
        ),
      );
      return;
    }

    try {
      await verifyRegistrationOtp(cleanedOtp, preferredLang);
      if (preferredLang !== locale) {
        setLocale(preferredLang);
      }
      router.replace(redirectPath);
    } catch (err: unknown) {
      const raw = err instanceof Error ? err.message : "";
      setFormError(mapAuthError(raw));
    }
  };

  const handleAutoFillOtp = () => {
    if (!pendingVerification) return;
    setOtpInput(pendingVerification.otpCode);
    setFormError(null);
    setStatusMessage(
      t(
        "৬-ডিজিটের কোডটি স্বয়ংক্রিয়ভাবে পূরণ করা হয়েছে। এখন নিচের যাচাই বাটনে ক্লিক করুন।",
        "6-digit code auto-filled! Click Verify Code below to enter the dashboard.",
      ),
    );
  };

  const handleResendOtp = () => {
    if (cooldown > 0) return;
    setFormError(null);
    try {
      const updated = resendOtp();
      setOtpInput("");
      setCooldown(OTP_RESEND_COOLDOWN_SECONDS);
      setOtpSecondsLeft(Math.max(0, Math.ceil((updated.expiresAt - Date.now()) / 1000)));
      setStatusMessage(
        t(
          `নতুন ৬-ডিজিটের কোড (${updated.contact})-এ পাঠানো হয়েছে ও উপরে প্রদর্শিত হলো।`,
          `A new 6-digit verification code for ${updated.contact} is ready above.`,
        ),
      );
    } catch (err: unknown) {
      const raw = err instanceof Error ? err.message : "";
      setFormError(mapAuthError(raw));
    }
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
        className={cardClassName}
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
          {/* Prominent In-App OTP Notification Banner / Toast (always available on GitHub Pages & static hosts) */}
          <div
            role="status"
            aria-live="polite"
            data-testid="demo-otp-toast"
            className="rounded-xl border-2 border-feature-home/40 bg-feature-home-tint p-4 text-xs shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-feature-home dark:text-teal-300">
                <BellRing className="h-4 w-4 shrink-0 animate-pulse" />
                <span>
                  {pendingVerification.deliveryMethod === "emailjs"
                    ? t(
                        "যাচাইকরণ কোড ইমেইলে পাঠানো হয়েছে ও ইন-অ্যাপে দেখানো হলো",
                        "Verification Code Sent (Email + Instant In-App)",
                      )
                    : t(
                        "তাৎক্ষণিক ইন-অ্যাপ যাচাইকরণ কোড (OTP)",
                        "Instant In-App Verification Code (OTP)",
                      )}
                </span>
              </div>
              <Button
                type="button"
                variant="default"
                size="xs"
                data-testid="autofill-otp-btn"
                onClick={handleAutoFillOtp}
                className="bg-feature-home text-white hover:bg-feature-home-hover font-semibold shadow-xs"
              >
                {t("কোড অটো-ফিল করুন", "Auto-Fill Code")}
              </Button>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-feature-home-border bg-card px-3 py-2">
              <div className="space-y-0.5">
                <p className="text-[11px] font-medium text-muted-foreground">
                  {t("আপনার ৬-ডিজিটের যাচাইকরণ কোড:", "Your 6-digit verification code:")}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {otpSecondsLeft > 0
                    ? t(
                        `মেয়াদ বাকি: ${formatCountdown(otpSecondsLeft, locale)}`,
                        `Expires in ${formatCountdown(otpSecondsLeft, locale)}`,
                      )
                    : t(
                        "কোডের মেয়াদ শেষ — অনুগ্রহ করে নতুন কোড পাঠান।",
                        "Code expired — please click Resend Verification Code.",
                      )}
                </p>
              </div>
              <strong
                data-testid="demo-otp-code"
                className="rounded-md border border-feature-home-border bg-feature-home-tint px-3 py-1 font-mono text-lg font-extrabold tracking-[0.25em] text-feature-home dark:text-teal-300 select-all"
              >
                {pendingVerification.otpCode}
              </strong>
            </div>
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
                autoComplete="one-time-code"
                maxLength={6}
                required
                placeholder={t("যেমন: ১২৩৪৫৬ বা 123456", "e.g., 123456")}
                value={otpInput}
                onChange={(e) => setOtpInput(sanitizeOtpInput(e.target.value))}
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

  // Step 1: Login & Registration Form (email only)
  return (
    <Card className={cardClassName} data-testid="auth-gate-card">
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
                  "আপনার ইমেইল ও পাসওয়ার্ড দিয়ে মূল অ্যাপে প্রবেশ করুন",
                  "Sign in with your email and password to unlock all features",
                )
              : t(
                  "ইমেইল দিয়ে রেজিস্ট্রেশন করুন — ৬-ডিজিট ওটিপি যাচাইয়ের পর মূল অ্যাপ খুলে যাবে",
                  "Register with your email and verify with a 6-digit OTP code",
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
              autoComplete="email"
              placeholder="tourist@gmail.com"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
            />
          </div>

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
                <span>{t("সাইন ইন", "Sign In")}</span>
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

        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={loading}
          onClick={handleGuestSignIn}
          data-testid="auth-guest-btn"
          className="h-9 w-full gap-1.5 border border-feature-home-border bg-feature-home-tint text-feature-home font-semibold hover:bg-feature-home hover:text-white dark:text-teal-300"
        >
          <UserCheck className="h-4 w-4" />
          <span>{messages.auth.signInGuest}</span>
        </Button>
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
