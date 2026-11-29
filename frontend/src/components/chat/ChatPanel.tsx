"use client";

import Link from "next/link";
import { useState } from "react";
import { AlertTriangle, Bot, CheckCircle2, Send, ShieldAlert, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/context/AuthProvider";
import { useLocale } from "@/context/LocaleProvider";
import { ApiError } from "@/lib/api";
import { runOfflineGroundedChat } from "@/lib/offlineChatEngine";
import { formatLocaleNumber } from "@/lib/utils";

export interface ChatCardPayload {
  type: "hotel" | "place" | "fare" | "beach_status";
  data: Record<string, unknown>;
}

export interface ChatSourcePayload {
  label: string;
  source_id: string;
  is_verified: boolean;
}

export interface ChatApiPayload {
  answer_text: string;
  language: "bn" | "en";
  session_id?: string | null;
  cards: ChatCardPayload[];
  sources: ChatSourcePayload[];
  severity?: "info" | "warning" | "error" | null;
  tool_calls_used: string[];
  fallback_used: boolean;
  safety_triggered: boolean;
  is_ai_resting: boolean;
  status_note?: string;
}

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
  const [loading, setLoading] = useState(false);
  const [remainingLimit, setRemainingLimit] = useState<number>(50);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const samplePrompts = [
    t("কলাতলী থেকে লাবণী বিচে যেতে কত ভাড়া?", "What is the fare from Kolatoli to Laboni Beach?"),
    t("বাজেট ৩০০০ টাকার নিচে কলাতলীর হোটেল দেখান", "Hotels in Kolatoli under 3000 BDT with WiFi"),
    t("আজ সমুদ্র সৈকত কি নিরাপদ?", "Is the beach safe for swimming today?"),
    t("কাছের ফার্মেসি বা হাসপাতাল কোথায়?", "Where is the nearest pharmacy or hospital?"),
  ];

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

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
      const apiBase = (process.env.NEXT_PUBLIC_API_URL?.trim() || "http://localhost:8000").replace(
        /\/+$/,
        "",
      );
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        Accept: "application/json",
      };
      if (session?.idToken) {
        headers["Authorization"] = `Bearer ${session.idToken}`;
      }

      const resp = await fetch(`${apiBase}/api/v1/chat/messages`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          message: trimmed,
          language: locale,
        }),
      });

      const remHeader = resp.headers.get("X-RateLimit-Remaining");
      if (remHeader && !isNaN(Number(remHeader))) {
        setRemainingLimit(Number(remHeader));
      }

      if (!resp.ok) {
        const errBody = await resp.json().catch(() => null);
        const msg =
          locale === "bn"
            ? errBody?.error?.message_bn || "অনুরোধ ব্যর্থ হয়েছে।"
            : errBody?.error?.message_en || "Request failed.";
        throw new ApiError({
          code: errBody?.error?.code || "CHAT_ERROR",
          messageBn: msg,
          messageEn: msg,
          status: resp.status,
        });
      }

      const rawData = (await resp.json()) as Partial<ChatApiPayload>;
      const safeCards = Array.isArray(rawData.cards) ? rawData.cards : [];
      const safeSources = Array.isArray(rawData.sources) ? rawData.sources : [];
      const safeTools = Array.isArray(rawData.tool_calls_used) ? rawData.tool_calls_used : [];

      let chatData: ChatApiPayload = {
        answer_text:
          typeof rawData.answer_text === "string" && rawData.answer_text.trim()
            ? rawData.answer_text
            : "",
        language: rawData.language === "en" || rawData.language === "bn" ? rawData.language : locale,
        session_id: rawData.session_id ?? null,
        cards: safeCards,
        sources: safeSources,
        severity: rawData.severity ?? null,
        tool_calls_used: safeTools,
        fallback_used: Boolean(rawData.fallback_used),
        safety_triggered: Boolean(rawData.safety_triggered),
        is_ai_resting: Boolean(rawData.is_ai_resting),
      };

      // If backend returned an ungrounded AI resting stub without cards, enrich with Client-Side Tier 0 engine
      if (
        !chatData.answer_text ||
        (chatData.is_ai_resting && chatData.cards.length === 0 && !chatData.safety_triggered)
      ) {
        const offlineRes = await runOfflineGroundedChat(trimmed, locale);
        chatData = {
          ...offlineRes,
          session_id: chatData.session_id,
        };
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${prev.length + 1}`,
          role: "assistant",
          text: chatData.answer_text,
          meta: chatData,
        },
      ]);
    } catch (err: unknown) {
      if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
        setErrorBanner(locale === "bn" ? err.messageBn : err.messageEn);
      } else {
        // Offline / static hosting Tier 0 Grounded Intent Engine
        const offlineRes = await runOfflineGroundedChat(trimmed, locale);
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${prev.length + 1}`,
            role: "assistant",
            text: offlineRes.answer_text,
            meta: offlineRes,
          },
        ]);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="flex flex-col border-feature-chat-border">
      <CardHeader className="flex flex-row items-center justify-between border-b border-feature-chat-border/60 bg-feature-chat-tint/50 pb-4">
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

        <span
          className="rounded-full border border-feature-chat-border bg-feature-chat-tint px-3 py-1 text-xs font-bold text-feature-chat dark:text-violet-300"
          data-testid="daily-limit-badge"
        >
          {t("বাকি মেসেজ:", "Daily Remaining:")} {formatLocaleNumber(remainingLimit, locale)}/
          {formatLocaleNumber(50, locale)}
        </span>
      </CardHeader>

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
                        <span>{String(card.data?.name || card.data?.zone_name || card.data?.origin || "")}</span>
                        {card.data?.price_min_bdt !== undefined && (
                          <span className="ml-2 font-semibold text-feature-hotels">
                            ৳{String(card.data.price_min_bdt)}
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
                    {msg.meta.sources.map((src) => (
                      <span
                        key={src.source_id}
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
              "Ask about Cox's Bazar hotels, fares, safety, or nearby places...",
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
