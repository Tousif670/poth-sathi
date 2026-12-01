"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  KeyRound,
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

export function ChatPanel() {
  const { locale, t } = useLocale();
  const { session } = useAuth();
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [remainingLimit, setRemainingLimit] = useState<number>(50);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [keyOverrideVersion, setKeyOverrideVersion] = useState(0);
  const [keyStatusMsg, setKeyStatusMsg] = useState<string | null>(null);

  const isClientHydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  const keySource =
    isClientHydrated && keyOverrideVersion >= 0 ? resolveClientGeminiApiKey().source : "none";

  const handleSaveApiKey = () => {
    setStoredGeminiApiKey(apiKeyInput);
    setKeyOverrideVersion((v) => v + 1);
    const resolved = resolveClientGeminiApiKey();
    setKeyStatusMsg(
      resolved.key
        ? t(
            "Gemini API Key সফলভাবে আপনার ব্রাউজারে সংরক্ষিত হয়েছে।",
            "Gemini API key saved safely in your browser.",
          )
        : t("সংরক্ষিত কী মুছে ফেলা হয়েছে।", "Custom API key cleared."),
    );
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
    t("হোটেল সাজেশন দাও", "Suggest hotels in Cox's Bazar"),
    t("সুগন্ধা বিচ কোথায়?", "Where is Sugandha Beach located?"),
  ];

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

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

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${prev.length + 1}`,
          role: "assistant",
          text: result.payload.answer_text,
          meta: result.payload,
        },
      ]);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        setErrorBanner(locale === "bn" ? err.messageBn : err.messageEn);
      } else {
        setErrorBanner(
          t(
            "বার্তা পাঠাতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।",
            "Unable to process your message right now. Please try again.",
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
              "যাচাইকৃত তথ্যের ভিত্তিতে উত্তর দেয়। ব্যক্তিগত তথ্য (নাম, ফোন, ইমেইল) পাঠাবেন না।",
              "Grounded in verified local data. Do not share personal info (name, email, phone).",
            )}
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
              keySource !== "none"
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-feature-chat-border bg-card text-muted-foreground"
            }`}
          >
            <Sparkles className="h-3 w-3" />
            <span>
              {keySource !== "none"
                ? t("Gemini AI সক্রিয়", "Gemini AI Ready")
                : t("অফলাইন/ব্যাকএন্ড মোড", "Backend / Offline Mode")}
            </span>
          </span>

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
        <div className="border-b border-feature-chat-border/60 bg-muted/40 px-6 py-3.5 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-feature-chat dark:text-violet-300">
            <KeyRound className="h-3.5 w-3.5" />
            <span>
              {t(
                "Gemini API Key সেটিংস (স্ট্যাটিক/অফলাইন হোস্টিংয়ের জন্য)",
                "Gemini API Key Settings (for GitHub Pages / standalone mode)",
              )}
            </span>
          </div>
          <p className="mt-1 text-muted-foreground">
            {t(
              "ব্যাকএন্ড সার্ভার বন্ধ থাকলে সরাসরি Gemini 2.5 Flash ব্যবহারের জন্য আপনার ফ্রি Google AI Studio API Key দিন। কী শুধুমাত্র আপনার ব্রাউজারের localStorage-এ সংরক্ষিত থাকে।",
              "Enter a free Google AI Studio API key to connect directly to Gemini 2.5 Flash when the FastAPI backend isn't running. Stored locally in your browser only.",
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
                      "এনভায়রনমেন্ট কী সক্রিয় আছে (ওভাররাইড করতে নতুন কী দিন)...",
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
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm ${
                  msg.role === "user"
                    ? "bg-feature-chat text-white shadow-xs"
                    : msg.meta?.safety_triggered
                      ? "border-2 border-feature-emergency bg-feature-emergency-tint text-foreground"
                      : "border border-feature-chat-border bg-feature-chat-tint/50 text-foreground"
                }`}
              >
                <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold opacity-90">
                  {msg.role === "user" ? (
                    <>
                      <User className="h-3 w-3" />
                      <span>{t("আপনি", "You")}</span>
                    </>
                  ) : msg.meta?.safety_triggered ? (
                    <>
                      <ShieldAlert className="h-3.5 w-3.5 text-feature-emergency" />
                      <span className="text-feature-emergency">
                        {t("জরুরি নিরাপত্তা সতর্কবার্তা", "Emergency Safety Response")}
                      </span>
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

                {msg.meta?.status_note && (
                  <p className="mt-2 text-[11px] italic text-muted-foreground">
                    ℹ️ {msg.meta.status_note}
                  </p>
                )}

                {msg.meta?.is_ai_resting && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-feature-chat-border/50 pt-2 text-xs">
                    <Link href="/hotels" className="underline font-semibold text-feature-hotels">
                      {t("হোটেল তালিকা", "Hotels")}
                    </Link>
                    <span>•</span>
                    <Link href="/fares" className="underline font-semibold text-feature-fares">
                      {t("ভাড়া ক্যালকুলেটর", "Fares")}
                    </Link>
                    <span>•</span>
                    <Link href="/safety" className="underline font-semibold text-feature-safety">
                      {t("সৈকত পতাকা", "Beach Flags")}
                    </Link>
                    <span>•</span>
                    <Link href="/emergency" className="underline font-semibold text-feature-emergency">
                      {t("জরুরি ৯৯৯", "Emergency 999")}
                    </Link>
                  </div>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <p className="text-xs italic text-feature-chat dark:text-violet-300">
              {t("পথসাথী উত্তর প্রস্তুত করছে...", "PothSathi is thinking...")}
            </p>
          )}
        </div>

        {errorBanner && (
          <div
            role="alert"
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
              "Ask about Cox's Bazar hotels, fares, locations, itineraries, or safety...",
            )}
            className="flex-1 rounded-xl border border-feature-chat-border bg-background px-4 py-2.5 text-sm focus:border-feature-chat focus:outline-none"
            data-testid="chat-input"
          />
          <Button
            type="submit"
            disabled={loading || !input.trim()}
            className="gap-1.5 bg-feature-chat text-white hover:bg-feature-chat-hover shadow-xs h-10 px-4"
          >
            <Send className="h-4 w-4" />
            <span>{t("পাঠান", "Send")}</span>
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
