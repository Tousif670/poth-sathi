import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DirectGeminiError,
  GEMINI_REQUEST_TIMEOUT_MS,
  MissingGeminiKeyError,
  clearTier0GroundingCache,
  formatAssistantMessage,
  sendChatMessage,
  stripClientPii,
} from "./chatService";

const STATIC_DIR = path.resolve(__dirname, "../../public/static");

describe("chatService (Online Gemini AI Primary Engine)", () => {
  const originalEnvKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  const originalApiUrl = process.env.NEXT_PUBLIC_API_URL;

  beforeEach(() => {
    clearTier0GroundingCache();
  });

  afterEach(() => {
    process.env.NEXT_PUBLIC_GEMINI_API_KEY = originalEnvKey;
    process.env.NEXT_PUBLIC_API_URL = originalApiUrl;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("redacts emails and phone numbers before sending to Gemini", () => {
    const redacted = stripClientPii("Contact me at tourist@example.com or +8801712334455");
    expect(redacted).not.toContain("tourist@example.com");
    expect(redacted).not.toContain("01712334455");
    expect(redacted).toContain("[REDACTED_EMAIL]");
    expect(redacted).toContain("[REDACTED_PHONE]");
  });

  it("sends user messages and history directly to Gemini (gemini-2.5-flash) with Cox's Bazar system context", async () => {
    process.env.NEXT_PUBLIC_GEMINI_API_KEY = "AIzaSyTestDirectGeminiKey123456789";
    process.env.NEXT_PUBLIC_API_URL = "";

    let geminiCalledUrl = "";
    let geminiRequestPayload: Record<string, unknown> | null = null;

    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = String(input);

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

      if (
        urlStr.includes(
          "generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
        )
      ) {
        geminiCalledUrl = urlStr;
        geminiRequestPayload = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: "কলাতলী মোড় থেকে ইনানী সৈকতে শেয়ার্ড টমটমে জনপ্রতি আনুমানিক ৫০–৮০ টাকা এবং রিজার্ভ সিএনজিতে ৫০০–৭০০ টাকা (নমুনা তথ্য)।",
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
      history: [
        { role: "user", content: "হ্যালো" },
        { role: "assistant", content: "স্বাগতম! কীভাবে সাহায্য করতে পারি?" },
      ],
    });

    expect(geminiCalledUrl).toContain("gemini-2.5-flash:generateContent");
    expect(res.payload.fallback_used).toBe(false);
    expect(res.payload.answer_text).toContain("৫০–৮০ টাকা");
    expect(res.payload.answer_text).not.toContain(
      "Showing verified travel data from the offline/local Tier 0 database",
    );

    const serializedBody = JSON.stringify(geminiRequestPayload);
    expect(serializedBody).not.toContain("01711223344");
    expect(serializedBody).toContain("POTHSATHI COX'S BAZAR REFERENCE CONTEXT");
    expect(serializedBody).toContain("Kolatoli More");
    expect(serializedBody).toContain("Inani Beach");
    expect(serializedBody).not.toContain("MATCHED HOTELS (TOP 5 FROM");
    expect(serializedBody).toContain("COX'S BAZAR HOTEL DATASET OVERVIEW");
  });

  it("retrieves at most 5 matching hotels formatted as compact single lines for hotel queries without dumping all 400", async () => {
    process.env.NEXT_PUBLIC_GEMINI_API_KEY = "AIzaSyTestDirectGeminiKey123456789";
    process.env.NEXT_PUBLIC_API_URL = "";

    let geminiRequestPayload: Record<string, unknown> | null = null;

    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = String(input);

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

      if (urlStr.includes("generativelanguage.googleapis.com")) {
        geminiRequestPayload = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: "মেরিন ড্রাইভ রোডে বাজেটের মধ্যে সেরা কিছু হোটেল হলো...",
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
      message: "marin drive road e boudget er moddhe hotel khoje daw",
      locale: "bn",
    });

    const systemText = String(
      (
        geminiRequestPayload as {
          systemInstruction?: { parts?: Array<{ text?: string }> };
        } | null
      )?.systemInstruction?.parts?.[0]?.text ?? "",
    );

    expect(systemText).toContain("MATCHED HOTELS (TOP 5 FROM 400-HOTEL DATASET");
    expect(systemText).not.toContain('"hotel_id"');
    expect(systemText).not.toContain('"id":');
    expect(systemText).not.toContain("POTHSATHI COX'S BAZAR REFERENCE CONTEXT");
    expect(systemText.length).toBeLessThan(2500);

    const hotelLines = systemText
      .split("\n")
      .filter((line) => line.startsWith("- ") && line.includes("Marine Drive Road"));
    expect(hotelLines.length).toBeGreaterThan(0);
    expect(hotelLines.length).toBeLessThanOrEqual(5);

    expect(res.payload.tool_calls_used).toContain("hotel_rag_400");
    expect(res.payload.cards.length).toBeGreaterThan(0);
    expect(res.payload.cards.length).toBeLessThanOrEqual(4);
    expect(res.payload.cards[0]?.type).toBe("hotel");
    expect(res.payload.sources[0]?.source_id).toBe("hotels.json");
  });

  it("uses 60s timeout and retries once automatically on transient AbortError before succeeding", async () => {
    expect(GEMINI_REQUEST_TIMEOUT_MS).toBe(60_000);
    process.env.NEXT_PUBLIC_GEMINI_API_KEY = "AIzaSyTestDirectGeminiKey123456789";
    process.env.NEXT_PUBLIC_API_URL = "";

    let geminiAttempts = 0;
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const urlStr = String(input);
      if (urlStr.includes("generativelanguage.googleapis.com")) {
        geminiAttempts += 1;
        if (geminiAttempts === 1) {
          const abortErr = new Error("Aborted");
          abortErr.name = "AbortError";
          throw abortErr;
        }
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "Marine Drive hotel reply after retry." }] } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
    });
    vi.stubGlobal("fetch", mockFetch);

    const res = await sendChatMessage({
      message: "Where is Sugandha Beach?",
      locale: "en",
    });

    expect(geminiAttempts).toBe(2);
    expect(res.payload.answer_text).toBe("Marine Drive hotel reply after retry.");
  });

  it("retries once automatically on transient network error and succeeds on 2nd attempt", async () => {
    process.env.NEXT_PUBLIC_GEMINI_API_KEY = "AIzaSyTestDirectGeminiKey123456789";
    process.env.NEXT_PUBLIC_API_URL = "";

    let geminiAttempts = 0;
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const urlStr = String(input);
      if (urlStr.includes("generativelanguage.googleapis.com")) {
        geminiAttempts += 1;
        if (geminiAttempts === 1) {
          throw new TypeError("Failed to fetch");
        }
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: "Recovered after transient network error." }] } }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
    });
    vi.stubGlobal("fetch", mockFetch);

    const res = await sendChatMessage({
      message: "Where is Sugandha Beach?",
      locale: "en",
    });

    expect(geminiAttempts).toBe(2);
    expect(res.payload.answer_text).toBe("Recovered after transient network error.");
  });

  it("throws 60s timeout error only after 1 automatic retry fails", async () => {
    process.env.NEXT_PUBLIC_GEMINI_API_KEY = "AIzaSyTestDirectGeminiKey123456789";
    process.env.NEXT_PUBLIC_API_URL = "";

    let geminiAttempts = 0;
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const urlStr = String(input);
      if (urlStr.includes("generativelanguage.googleapis.com")) {
        geminiAttempts += 1;
        const abortErr = new Error("Aborted");
        abortErr.name = "AbortError";
        throw abortErr;
      }
      return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
    });
    vi.stubGlobal("fetch", mockFetch);

    await expect(
      sendChatMessage({
        message: "Where is Sugandha Beach?",
        locale: "en",
      }),
    ).rejects.toThrowError(new DirectGeminiError("Request to Gemini API timed out (60s).", 0));
    expect(geminiAttempts).toBe(2);
  });

  it("attaches an instant 999 SOS emergency_alert alongside the online Gemini AI response", async () => {
    process.env.NEXT_PUBLIC_GEMINI_API_KEY = "AIzaSyTestDirectGeminiKey123456789";
    process.env.NEXT_PUBLIC_API_URL = "";

    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const urlStr = String(input);
      if (urlStr.includes("generativelanguage.googleapis.com")) {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: "Call 999 immediately and alert the nearest lifeguard at Kolatoli Beach.",
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
    });
    vi.stubGlobal("fetch", mockFetch);

    const res = await sendChatMessage({
      message: "Someone is drowning at Kolatoli help!",
      locale: "en",
    });

    expect(res.payload.safety_triggered).toBe(true);
    expect(res.payload.emergency_alert?.emergency_number).toBe("999");
    expect(res.payload.answer_text).toContain("Call 999 immediately");
  });

  it("throws MissingGeminiKeyError instead of dumping offline text when no key or backend exists", async () => {
    process.env.NEXT_PUBLIC_GEMINI_API_KEY = "";
    process.env.NEXT_PUBLIC_API_URL = "";

    await expect(
      sendChatMessage({
        message: "Give me a 2-day Cox's Bazar travel plan",
        locale: "en",
      }),
    ).rejects.toBeInstanceOf(MissingGeminiKeyError);
  });

  it("surfaces the exact Gemini API error message when API key is rejected or rate-limited", async () => {
    process.env.NEXT_PUBLIC_GEMINI_API_KEY = "AIzaInvalidKey123";
    process.env.NEXT_PUBLIC_API_URL = "";

    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const urlStr = String(input);
      if (urlStr.includes("generativelanguage.googleapis.com")) {
        return new Response(
          JSON.stringify({
            error: {
              code: 400,
              message: "API key not valid. Please pass a valid API key.",
              status: "INVALID_ARGUMENT",
            },
          }),
          { status: 400, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("[]", { status: 200, headers: { "Content-Type": "application/json" } });
    });
    vi.stubGlobal("fetch", mockFetch);

    await expect(
      sendChatMessage({
        message: "Where is Sugandha Beach?",
        locale: "en",
      }),
    ).rejects.toThrowError(
      new DirectGeminiError(
        "Gemini API Error (400): API key not valid. Please pass a valid API key.",
        400,
      ),
    );
  });

  it("strips raw markdown markers and converts leading * bullets to clean bullets idempotently", () => {
    const raw = [
      "### সুগন্ধা বিচের কাছে সেরা হোটেল",
      "",
      "## উল্লেখযোগ্য তালিকা",
      "* **EXAMPLE Hotel 001** — ৳2000–৳4000, রেটিং 4.5★",
      "  * *সৈকতের কাছে* (`Sugandha`)",
      "* __EXAMPLE Hotel 002__ — পরিষ্কার রুম।",
      "",
      "1. প্রথম পছন্দ",
      "- সাধারণ ড্যাশ তালিকা",
      "***বিশেষ দ্রষ্টব্য***: নির্দেশনামূলক তথ্য।",
    ].join("\n");

    const cleaned = formatAssistantMessage(raw);
    expect(cleaned).not.toContain("**");
    expect(cleaned).not.toContain("###");
    expect(cleaned).not.toContain("## ");
    expect(cleaned).not.toContain("`");
    expect(cleaned).not.toContain("__");
    expect(cleaned).not.toMatch(/^\s*\*\s+/m);
    expect(cleaned).toContain("সুগন্ধা বিচের কাছে সেরা হোটেল");
    expect(cleaned).toContain("• EXAMPLE Hotel 001 — ৳2000–৳4000, রেটিং 4.5★");
    expect(cleaned).toContain("  • সৈকতের কাছে (Sugandha)");
    expect(cleaned).toContain("• EXAMPLE Hotel 002 — পরিষ্কার রুম।");
    expect(cleaned).toContain("1. প্রথম পছন্দ");
    expect(cleaned).toContain("- সাধারণ ড্যাশ তালিকা");
    expect(cleaned).toContain("বিশেষ দ্রষ্টব্য: নির্দেশনামূলক তথ্য।");
    expect(formatAssistantMessage(cleaned)).toBe(cleaned);
  });

  it("instructs Gemini to avoid markdown syntax and strips raw ** from Sugandha hotel replies", async () => {
    process.env.NEXT_PUBLIC_GEMINI_API_KEY = "AIzaSyTestDirectGeminiKey123456789";
    process.env.NEXT_PUBLIC_API_URL = "";

    let geminiRequestPayload: Record<string, unknown> | null = null;

    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const urlStr = String(input);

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

      if (urlStr.includes("generativelanguage.googleapis.com")) {
        geminiRequestPayload = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: "### সুগন্ধা বিচের কাছে সেরা হোটেল\n\n* **EXAMPLE Hotel 001** — ৳২০০০–৳৪০০০\n* **EXAMPLE Hotel 002** — *সৈকতের কাছে*",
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
      message: "সুগন্ধা বিচের কাছে ভালো হোটেল দেখাও",
      locale: "bn",
    });

    const systemText = String(
      (
        geminiRequestPayload as {
          systemInstruction?: { parts?: Array<{ text?: string }> };
        } | null
      )?.systemInstruction?.parts?.[0]?.text ?? "",
    );

    expect(systemText).toContain("Write in clean, plain conversational text");
    expect(systemText).toContain("**");
    expect(systemText).toContain("###");
    expect(systemText.length).toBeLessThan(2500);

    expect(res.payload.answer_text).not.toContain("**");
    expect(res.payload.answer_text).not.toContain("###");
    expect(res.payload.answer_text).not.toMatch(/^\s*\*\s+/m);
    expect(res.payload.answer_text).toContain("সুগন্ধা বিচের কাছে সেরা হোটেল");
    expect(res.payload.answer_text).toContain("• EXAMPLE Hotel 001 — ৳২০০০–৳৪০০০");
    expect(res.payload.answer_text).toContain("• EXAMPLE Hotel 002 — সৈকতের কাছে");
  });
});
