import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearTier0GroundingCache,
  sendChatMessage,
  stripClientPii,
} from "./chatService";

const STATIC_DIR = path.resolve(__dirname, "../../public/static");

describe("chatService (Backend -> Direct Gemini 2.5 Flash -> Smart Offline Fallback)", () => {
  const originalEnvKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;

  beforeEach(() => {
    clearTier0GroundingCache();
  });

  afterEach(() => {
    process.env.NEXT_PUBLIC_GEMINI_API_KEY = originalEnvKey;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("redacts emails and phone numbers before sending to Gemini", () => {
    const redacted = stripClientPii("Contact me at tourist@example.com or +8801712345678");
    expect(redacted).not.toContain("tourist@example.com");
    expect(redacted).not.toContain("01712345678");
    expect(redacted).toContain("[REDACTED_EMAIL]");
    expect(redacted).toContain("[REDACTED_PHONE]");
  });

  it("calls Direct Gemini 2.5 Flash REST API with Tier 0 grounding when backend is unreachable", async () => {
    process.env.NEXT_PUBLIC_GEMINI_API_KEY = "AIzaSyTestDirectGeminiKey123456789";

    let geminiCalledUrl = "";
    let geminiRequestPayload: Record<string, unknown> | null = null;

    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = String(input);

      // 1. Simulate unreachable FastAPI backend (e.g. GitHub Pages static hosting)
      if (urlStr.includes("/api/v1/chat/messages")) {
        throw new TypeError("Failed to fetch backend");
      }

      // 2. Serve static Tier 0 JSON files
      const fileMatch = urlStr.match(/\/static\/([a-z0-9_]+\.json)$/i);
      if (fileMatch?.[1]) {
        const filePath = path.join(STATIC_DIR, fileMatch[1]);
        if (fs.existsSync(filePath)) {
          return new Response(fs.readFileSync(filePath, "utf-8"), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
      }

      // 3. Intercept Direct Gemini 2.5 Flash REST API call
      if (urlStr.includes("generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent")) {
        geminiCalledUrl = urlStr;
        geminiRequestPayload = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: "কলাতলী মোড় থেকে ইনানী সৈকতে শেয়ার্ড টমটমে জনপ্রতি ভাড়া আনুমানিক ৫০–৮০ টাকা এবং রিজার্ভ সিএনজিতে ৫০০–৭০০ টাকা।",
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }

      return new Response("Not Found", { status: 404 });
    });

    vi.stubGlobal("fetch", mockFetch);

    const res = await sendChatMessage({
      message: "কলাতলী থেকে ইনানী ভাড়া কত? আমার ফোন 01711223344",
      locale: "bn",
      history: [{ role: "user", content: "হ্যালো" }],
    });

    expect(geminiCalledUrl).toContain("gemini-2.5-flash:generateContent");
    expect(res.payload.fallback_used).toBe(false);
    expect(res.payload.is_ai_resting).toBe(false);
    expect(res.payload.answer_text).toContain("৫০–৮০ টাকা");
    expect(res.payload.cards.some((c) => c.type === "fare")).toBe(true);

    // Ensure PII was stripped from contents sent to Gemini
    const serializedBody = JSON.stringify(geminiRequestPayload);
    expect(serializedBody).not.toContain("01711223344");
    expect(serializedBody).toContain("POTHSATHI TIER 0 COX'S BAZAR REFERENCE DATA");
  });

  it("intercepts emergencies via pre-LLM safety rules without calling Gemini", async () => {
    process.env.NEXT_PUBLIC_GEMINI_API_KEY = "AIzaSyTestDirectGeminiKey123456789";

    let geminiCalls = 0;
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const urlStr = String(input);
      if (urlStr.includes("/api/v1/chat/messages")) {
        throw new TypeError("Backend offline");
      }
      if (urlStr.includes("generativelanguage.googleapis.com")) {
        geminiCalls += 1;
      }
      return new Response("Not Found", { status: 404 });
    });
    vi.stubGlobal("fetch", mockFetch);

    const res = await sendChatMessage({
      message: "Someone is drowning at Kolatoli help!",
      locale: "en",
    });

    expect(res.payload.safety_triggered).toBe(true);
    expect(res.payload.answer_text).toContain("999");
    expect(geminiCalls).toBe(0);
  });
});
