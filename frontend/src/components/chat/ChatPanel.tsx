"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  KeyRound,
  PhoneCall,
  Send,
  Settings,
  ShieldAlert,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/context/AuthProvider";
import { useLocale } from "@/context/LocaleProvider";
import { ApiError } from "@/lib/api";
import {
  type ChatApiPayload,
  type ChatCardPayload,
  type ChatHistoryTurn,
  type ChatSourcePayload,
  DirectGeminiError,
  type EmergencySafetyAlert,
  MissingGeminiKeyError,
  checkBackendHealth,
  checkEmergencySafety,
  detectQueryLanguage,
  getConfiguredBackendUrl,
  getStoredGeminiApiKey,
  resolveClientGeminiApiKey,
  sendChatMessage,
  setStoredGeminiApiKey,
} from "@/lib/chatService";
import { formatLocaleNumber } from "@/lib/utils";

export type { ChatApiPayload, ChatCardPayload, ChatSourcePayload };

interface ConversationMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  meta?: ChatApiPayload;
}

function EmergencySosBanner({
  alert,
  t,
}: {
  alert: EmergencySafetyAlert;
  t: (bn: string, en: string) => string;
}) {
  return (
    <div
      role="alert"
      data-testid="emergency-sos-banner"
      className="flex flex-col gap-2.5 rounded-xl border-2 border-feature-emergency bg-feature-emergency-tint p-3.5 text-xs text-foreground shadow-2xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-bold text-feature-emergency">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>🚨 {alert.title}</span>
        </div>
        <div className="flex items-center gap-2">
          <a
            href="tel:999"
            className="inline-flex items-center gap-1 rounded-full bg-feature-emergency px-3 py-1 text-[11px] font-bold text-white shadow-2xs transition-opacity hover:opacity-90"
          >
            <PhoneCall className="h-3 w-3" />
            <span>{t("কল ৯৯৯", "Call 999")}</span>
          </a>
          <Link
            href="/emergency"
            className="rounded-full border border-feature-emergency-border bg-card px-2.5 py-1 text-[11px] font-semibold text-feature-emergency hover:underline"
          >
            {t("জরুরি নির্দেশিকা", "SOS Directory")}
          </Link>
        </div>
      </div>
      <p className="leading-relaxed text-foreground/90">{alert.message}</p>
    </div>
  );
}

export function ChatPanel() {
  const { locale, t } = useLocale();
  const { session } = useAuth();
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [remainingLimit, setRemainingLimit] = useState<number>(50);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [pendingEmergencyAlert, setPendingEmergencyAlert] =
    useState<EmergencySafetyAlert | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [keyOverrideVersion, setKeyOverrideVersion] = useState(0);
  const [keyStatusMsg, setKeyStatusMsg] = useState<string | null>(null);

  const [backendState, setBackendState] = useState<{
    checked: boolean;
    active: boolean;
  }>({ checked: false, active: false });

  const isClientHydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const keySource =
    isClientHydrated && keyOverrideVersion >= 0 ? resolveClientGeminiApiKey().source : "none";

  useEffect(() => {
    let cancelled = false;
    const configuredUrl = getConfiguredBackendUrl();
    if (!configuredUrl) {
      Promise.resolve().then(() => {
        if (!cancelled) {
          setBackendState({ checked: true, active: false });
          if (resolveClientGeminiApiKey().source === "none") {
            setSettingsOpen(true);
          }
        }
      });
      return () => {
        cancelled = true;
      };
    }

    checkBackendHealth().then((active) => {
      if (cancelled) return;
      setBackendState({ checked: true, active });
      if (!active && resolveClientGeminiApiKey().source === "none") {
        setSettingsOpen(true);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [keyOverrideVersion]);

  const isGeminiOnline = keySource !== "none" || backendState.active;
  const showMissingKeyPrompt =
    isClientHydrated && backendState.checked && !isGeminiOnline;

  const handleSaveApiKey = () => {
    setStoredGeminiApiKey(apiKeyInput);
    setKeyOverrideVersion((v) => v + 1);
    const resolved = resolveClientGeminiApiKey();
    if (resolved.key) {
      setErrorBanner(null);
      setKeyStatusMsg(
        t(
          "Gemini API Key সফলভাবে সংরক্ষিত হয়েছে — Gemini AI Online!",
          "Gemini API key saved in your browser — Gemini AI Online!",
        ),
      );
    } else {
      setKeyStatusMsg(t("সংরক্ষিত কী মুছে ফেলা হয়েছে।", "Custom API key cleared."));
    }
    setTimeout(() => setKeyStatusMsg(null), 3500);
  };

  const handleClearApiKey = () => {
    setApiKeyInput("");
    setStoredGeminiApiKey("");
    setKeyOverrideVersion((v) => v + 1);
    setKeyStatusMsg(
      t("ব্রাউজারে সংরক্ষিত API Key মুছে ফেলা হয়েছে।", "Removed custom browser API key."),
    );
    setTimeout(() => setKeyStatusMsg(null), 3500);
  };

  const samplePrompts = [
    t("কলাতলী থেকে ইনানী ভাড়া কত?", "What is the fare from Kolatoli to Inani?"),
    t("কক্সবাজারে ২ দিনের ভ্রমণ পরিকল্পনা দাও", "Give me a 2-day Cox's Bazar travel plan"),
    t(
      "কলাতলীতে ৩০০০ টাকার মধ্যে সি-ভিউ হোটেল সাজেশন দাও",
      "Suggest sea-view hotels in Kolatoli under 3000 BDT",
    ),
    t("সুগন্ধা বিচ কোথায়?", "Where is Sugandha Beach located?"),
  ];

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    const detectedLang = detectQueryLanguage(trimmed, locale);
    const immediateSafetyAlert = checkEmergencySafety(trimmed, detectedLang);
    setPendingEmergencyAlert(immediateSafetyAlert);

    const history: ChatHistoryTurn[] = messages.map((m) => ({
      role: m.role,
      content: m.text,
    }));

    setMessages((prev) => [
      ...prev,
      {
        id: `u_${prev.length + 1}`,
        role: "user",
        text: trimmed,
      },
    ]);
    setInput("");
    setLoading(true);
    setErrorBanner(null);

    try {
      const result = await sendChatMessage({
        message: trimmed,
        locale,
        history,
        sessionId,
        idToken: session?.idToken ?? null,
      });

      if (result.rateLimitRemaining !== undefined) {
        setRemainingLimit(result.rateLimitRemaining);
      }
      if (result.payload.session_id) {
        setSessionId(result.payload.session_id);
      }

      setPendingEmergencyAlert(null);
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${prev.length + 1}`,
          role: "assistant",
          text: result.payload.answer_text,
          meta: {
            ...result.payload,
            emergency_alert: result.payload.emergency_alert ?? immediateSafetyAlert ?? undefined,
            safety_triggered: Boolean(result.payload.safety_triggered || immediateSafetyAlert),
          },
        },
      ]);
    } catch (err: unknown) {
      if (err instanceof MissingGeminiKeyError) {
        setApiKeyInput(getStoredGeminiApiKey());
        setSettingsOpen(true);
        setErrorBanner(locale === "bn" ? err.messageBn : err.messageEn);
      } else if (err instanceof DirectGeminiError) {
        if (err.status === 400 || err.status === 401 || err.status === 403) {
          setApiKeyInput(getStoredGeminiApiKey());
          setSettingsOpen(true);
        }
        setErrorBanner(err.apiMessage);
      } else if (err instanceof ApiError) {
        const apiMsg = locale === "bn" ? err.messageBn : err.messageEn;
        setErrorBanner(`${apiMsg} (HTTP ${err.status})`);
      } else if (err instanceof Error && err.message) {
        setErrorBanner(err.message);
      } else {
        setErrorBanner(
          t(
            "Gemini API-এর সাথে সংযোগ করা যায়নি। অনুগ্রহ করে আপনার API Key ও ইন্টারনেট সংযোগ যাচাই করুন।",
            "Unable to reach Gemini AI. Please check your API key and internet connection.",
          ),
        );
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="flex flex-col border-feature-chat-border">
      <CardHeader className="flex flex-col gap-3 border-b border-feature-chat-border/60 bg-feature-chat-tint/50 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-lg text-feature-chat dark:text-violet-300">
            <Bot className="h-5 w-5" />
            <span>{t("পথসাথী এআই ভ্রমণ সহকারী", "PothSathi AI Travel Companion")}</span>
          </CardTitle>
          <CardDescription className="text-xs">
            {t(
              "রিয়েল-টাইম Gemini AI সহকারী। ব্যক্তিগত তথ্য (নাম, ফোন, ইমেইল) পাঠাবেন না।",
              "Real-time online Gemini AI assistant. Do not share personal info (name, email, phone).",
            )}
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isGeminiOnline ? (
            <span
              data-testid="gemini-online-badge"
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:border-violet-400/40 dark:bg-violet-500/15 dark:text-emerald-300"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500 ring-2 ring-emerald-500/30" />
              <Sparkles className="h-3 w-3 text-feature-chat dark:text-violet-300" />
              <span>Gemini AI Online</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => {
                setApiKeyInput(getStoredGeminiApiKey());
                setSettingsOpen(true);
              }}
              data-testid="gemini-key-required-badge"
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/50 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-700 transition-colors hover:bg-amber-500/20 dark:text-amber-300"
            >
              <KeyRound className="h-3 w-3" />
              <span>{t("API Key প্রয়োজন", "API Key Required")}</span>
            </button>
          )}

          <span
            className="rounded-full border border-feature-chat-border bg-feature-chat-tint px-3 py-1 text-xs font-bold text-feature-chat dark:text-violet-300"
            data-testid="daily-limit-badge"
          >
            {t("বাকি মেসেজ:", "Daily Remaining:")} {formatLocaleNumber(remainingLimit, locale)}/
            {formatLocaleNumber(50, locale)}
          </span>

          <button
            type="button"
            onClick={() => {
              if (!settingsOpen) {
                setApiKeyInput(getStoredGeminiApiKey());
              }
              setSettingsOpen((prev) => !prev);
            }}
            title={t("Gemini API সেটিংস", "Gemini API Settings")}
            aria-label={t("Gemini API সেটিংস", "Gemini API Settings")}
            data-testid="chat-ai-settings-btn"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-feature-chat-border bg-card text-feature-chat transition-colors hover:bg-feature-chat hover:text-white dark:text-violet-300"
          >
            {settingsOpen ? <X className="h-4 w-4" /> : <Settings className="h-4 w-4" />}
          </button>
        </div>
      </CardHeader>

      {settingsOpen && (
        <div
          data-testid="gemini-settings-modal"
          className="border-b border-feature-chat-border/60 bg-muted/40 px-6 py-3.5 text-xs"
        >
          <div className="flex items-center gap-1.5 font-semibold text-feature-chat dark:text-violet-300">
            <KeyRound className="h-3.5 w-3.5" />
            <span>
              {t(
                "⚙️ Gemini API Key সেটিংস (অনলাইন রিয়েল-টাইম চ্যাট)",
                "⚙️ Gemini API Key Settings (Online Real-Time Chat)",
              )}
            </span>
          </div>
          <p className="mt-1 text-muted-foreground">
            {t(
              "রিয়েল-টাইম Gemini AI ব্যবহারের জন্য আপনার Google AI Studio API Key পেস্ট করুন। কী শুধুমাত্র আপনার ব্রাউজারের localStorage-এ সুরক্ষিত থাকে।",
              "Paste your Google AI Studio Gemini API key to chat directly with real-time Gemini AI. Stored locally in your browser only.",
            )}
          </p>
          <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
            <input
              type="password"
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder={
                keySource === "env"
                  ? t(
                      "এনভায়রনমেন্ট API Key সক্রিয় আছে (ওভাররাইড করতে নতুন কী দিন)...",
                      "Environment API key active (paste key here to override)...",
                    )
                  : "AIzaSy..."
              }
              className="flex-1 rounded-lg border border-feature-chat-border bg-background px-3 py-1.5 text-xs focus:border-feature-chat focus:outline-none"
              data-testid="gemini-api-key-input"
            />
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                onClick={handleSaveApiKey}
                className="h-8 bg-feature-chat px-3 text-xs text-white hover:bg-feature-chat-hover"
              >
                {t("সংরক্ষণ", "Save Key")}
              </Button>
              {getStoredGeminiApiKey() && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleClearApiKey}
                  className="h-8 gap-1 px-2.5 text-xs"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t("মুছুন", "Clear")}</span>
                </Button>
              )}
            </div>
          </div>
          {keyStatusMsg && (
            <p className="mt-2 font-medium text-emerald-600 dark:text-emerald-400">
              {keyStatusMsg}
            </p>
          )}
        </div>
      )}

      <CardContent className="space-y-4 pt-4">
        {showMissingKeyPrompt && (
          <div
            data-testid="api-key-prompt-card"
            className="flex flex-col gap-2.5 rounded-xl border border-feature-chat-border bg-feature-chat-tint/60 p-4 text-xs"
          >
            <div className="flex items-center gap-2 font-semibold text-feature-chat dark:text-violet-300">
              <KeyRound className="h-4 w-4 shrink-0" />
              <span>
                {t(
                  "অনলাইন Gemini AI চালু করতে আপনার API Key সংযুক্ত করুন",
                  "Connect Your Gemini API Key to Start Chatting",
                )}
              </span>
            </div>
            <p className="text-muted-foreground">
              {t(
                "কোনো সক্রিয় ব্যাকএন্ড বা NEXT_PUBLIC_GEMINI_API_KEY পাওয়া যায়নি। চ্যাট শুরু করতে উপরের ⚙️ সেটিংস প্যানেলে আপনার ফ্রি Gemini API Key পেস্ট করে সংরক্ষণ করুন।",
                "Neither NEXT_PUBLIC_GEMINI_API_KEY, a saved browser API key, nor an active backend was detected. Paste your Gemini API key in the ⚙️ settings panel above to enable real-time AI responses.",
              )}
            </p>
            {!settingsOpen && (
              <div>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setApiKeyInput(getStoredGeminiApiKey());
                    setSettingsOpen(true);
                  }}
                  className="h-8 gap-1.5 bg-feature-chat px-3 text-xs text-white hover:bg-feature-chat-hover"
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span>{t("⚙️ API Key সেট করুন", "Open ⚙️ API Key Settings")}</span>
                </Button>
              </div>
            )}
          </div>
        )}

        {messages.length === 0 && (
          <div className="space-y-3 rounded-xl border border-feature-chat-border/70 bg-feature-chat-tint/40 p-4">
            <p className="text-xs font-semibold text-feature-chat dark:text-violet-300">
              {t("দ্রুত প্রশ্ন নির্বাচন করুন:", "Try asking a common question:")}
            </p>
            <div className="flex flex-wrap gap-2">
              {samplePrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  className="rounded-lg border border-feature-chat-border bg-card px-3 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:bg-feature-chat hover:text-white"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="max-h-[460px] space-y-4 overflow-y-auto pr-1">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col gap-2 ${
                msg.role === "user" ? "items-end" : "items-start"
              }`}
            >
              {msg.role === "assistant" && msg.meta?.emergency_alert && (
                <div className="w-full max-w-[85%]">
                  <EmergencySosBanner alert={msg.meta.emergency_alert} t={t} />
                </div>
              )}

              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                  msg.role === "user"
                    ? "bg-feature-chat text-white shadow-xs"
                    : "border border-feature-chat-border bg-feature-chat-tint/50 text-foreground"
                }`}
              >
                <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold opacity-90">
                  {msg.role === "user" ? (
                    <>
                      <User className="h-3 w-3" />
                      <span>{t("আপনি", "You")}</span>
                    </>
                  ) : (
                    <>
                      <Bot className="h-3.5 w-3.5 text-feature-chat dark:text-violet-300" />
                      <span className="text-feature-chat dark:text-violet-300">
                        {t("পথসাথী এআই", "PothSathi AI")}
                      </span>
                    </>
                  )}
                </div>

                <p className="whitespace-pre-line">{msg.text}</p>

                {msg.meta && Array.isArray(msg.meta.cards) && msg.meta.cards.length > 0 && (
                  <div className="mt-3 grid gap-2">
                    {msg.meta.cards.map((card, idx) => (
                      <div
                        key={`${card.type}-${idx}`}
                        className="rounded-lg border border-feature-chat-border bg-card p-2.5 text-xs text-foreground shadow-2xs"
                      >
                        <span className="font-bold uppercase text-feature-chat dark:text-violet-300">
                          {card.type}:{" "}
                        </span>
                        <span>
                          {String(card.data?.name || card.data?.zone_name || card.data?.origin || "")}
                        </span>
                        {card.data?.area !== undefined && (
                          <span className="ml-1.5 text-muted-foreground">
                            • {String(card.data.area)}
                          </span>
                        )}
                        {card.data?.category !== undefined && Boolean(card.data.category) && (
                          <span className="ml-1.5 rounded bg-feature-hotels-tint px-1.5 py-0.5 text-[10px] font-semibold text-feature-hotels">
                            {String(card.data.category)}
                          </span>
                        )}
                        {card.data?.address !== undefined && (
                          <span className="ml-1.5 text-muted-foreground">
                            ({String(card.data.address)})
                          </span>
                        )}
                        {card.data?.price_min_bdt !== undefined && (
                          <span className="ml-2 font-semibold text-feature-hotels">
                            ৳{String(card.data.price_min_bdt)}
                            {card.data?.price_max_bdt !== undefined
                              ? `–৳${String(card.data.price_max_bdt)}`
                              : ""}
                          </span>
                        )}
                        {card.data?.rating !== undefined && (
                          <span className="ml-2 font-semibold text-amber-600 dark:text-amber-400">
                            ★ {String(card.data.rating)}
                          </span>
                        )}
                        {card.data?.distance_to_beach_km !== undefined &&
                          card.data.distance_to_beach_km !== null && (
                            <span className="ml-2 text-muted-foreground">
                              ({String(card.data.distance_to_beach_km)} km)
                            </span>
                          )}
                        {card.data?.min_fare_bdt !== undefined && (
                          <span className="ml-2 font-semibold text-feature-fares">
                            ৳{String(card.data.min_fare_bdt)}–৳{String(card.data.max_fare_bdt)}
                          </span>
                        )}
                        {card.data?.flag !== undefined && (
                          <span className="ml-2 rounded bg-feature-fares-tint px-1.5 py-0.5 font-bold uppercase text-feature-fares">
                            {String(card.data.flag)}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {msg.meta && Array.isArray(msg.meta.sources) && msg.meta.sources.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-feature-chat-border/50 pt-2">
                    {msg.meta.sources.map((src, sIdx) => (
                      <span
                        key={`${src.source_id}-${sIdx}`}
                        className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground shadow-2xs"
                      >
                        <CheckCircle2 className="h-3 w-3 text-feature-nearby" />
                        <span>
                          {src.label} ({src.source_id})
                        </span>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {pendingEmergencyAlert && (
            <div className="w-full max-w-[85%]">
              <EmergencySosBanner alert={pendingEmergencyAlert} t={t} />
            </div>
          )}

          {loading && (
            <p className="text-xs italic text-feature-chat dark:text-violet-300">
              {t("পথসাথী উত্তর প্রস্তুত করছে...", "PothSathi Gemini AI is thinking...")}
            </p>
          )}
        </div>

        {errorBanner && (
          <div
            role="alert"
            data-testid="chat-error-banner"
            className="flex items-center gap-2 rounded-lg border border-feature-emergency-border bg-feature-emergency-tint p-3 text-xs font-medium text-feature-emergency"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{errorBanner}</span>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="flex gap-2 pt-2"
        >
          <input
            type="text"
            maxLength={2000}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t(
              "বাংলা বা ইংরেজিতে আপনার প্রশ্ন লিখুন (সর্বোচ্চ ২০০০ অক্ষর)...",
              "Ask Gemini AI about Cox's Bazar itineraries, locations, fares, hotels, or safety...",
            )}
            className="flex-1 rounded-xl border border-feature-chat-border bg-background px-4 py-2.5 text-sm focus:border-feature-chat focus:outline-none"
            data-testid="chat-input"
          />
          <Button
            type="submit"
            disabled={loading || !input.trim()}
            className="h-10 gap-1.5 bg-feature-chat px-4 text-white shadow-xs hover:bg-feature-chat-hover"
          >
            <Send className="h-4 w-4" />
            <span>{t("পাঠান", "Send")}</span>
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
