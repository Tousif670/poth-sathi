import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runOfflineGroundedChat } from "./offlineChatEngine";

const STATIC_DIR = path.resolve(__dirname, "../../public/static");

describe("runOfflineGroundedChat (Client-Side Tier 0 Engine)", () => {
  beforeEach(() => {
    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const urlStr = String(input);
      const fileMatch = urlStr.match(/\/static\/([a-z0-9_]+\.json)$/i);
      if (fileMatch?.[1]) {
        const filePath = path.join(STATIC_DIR, fileMatch[1]);
        if (fs.existsSync(filePath)) {
          const content = fs.readFileSync(filePath, "utf-8");
          return new Response(content, {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
      }
      return new Response("Not Found", { status: 404 });
    });
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("1. answers Bangla fare query 'কলাতলী থেকে ইনানী টমটম ভাড়া কত?' with real fare card", async () => {
    const res = await runOfflineGroundedChat("কলাতলী থেকে ইনানী টমটম ভাড়া কত?", "bn");
    expect(res.is_ai_resting).toBe(false);
    expect(res.answer_text).not.toContain("আমাদের AI সহকারী এখন বিশ্রামে আছে");
    expect(res.cards.length).toBeGreaterThanOrEqual(1);
    expect(res.cards[0]?.type).toBe("fare");
    expect(res.cards[0]?.data.mode).toBe("tomtom");
    expect(res.cards[0]?.data.min_fare_bdt).toBe(50);
    expect(res.status_note).toContain("অফলাইন/লোকাল ডাটাবেস");
  });

  it("2. answers Bangla beach safety query 'সুগন্ধা বিচের বর্তমান অবস্থা কী?' with Sugandha flag card", async () => {
    const res = await runOfflineGroundedChat("সুগন্ধা বিচের বর্তমান অবস্থা কী?", "bn");
    expect(res.is_ai_resting).toBe(false);
    expect(res.answer_text).not.toContain("আমাদের AI সহকারী এখন বিশ্রামে আছে");
    expect(res.cards.length).toBe(1);
    expect(res.cards[0]?.type).toBe("beach_status");
    expect(res.cards[0]?.data.zone_id).toBe("sugandha");
    expect(res.cards[0]?.data.flag).toBe("green");
  });

  it("3. answers Bangla hotel query '৩০০০ টাকার মধ্যে কলাতলীতে ভালো হোটেল দেখাও' with Kolatoli hotel card", async () => {
    const res = await runOfflineGroundedChat(
      "৩০০০ টাকার মধ্যে কলাতলীতে ভালো হোটেল দেখাও",
      "bn",
    );
    expect(res.is_ai_resting).toBe(false);
    expect(res.answer_text).not.toContain("আমাদের AI সহকারী এখন বিশ্রামে আছে");
    expect(res.cards.length).toBeGreaterThanOrEqual(1);
    expect(res.cards[0]?.type).toBe("hotel");
    expect(res.cards[0]?.data.area).toBe("kolatoli");
    expect(Number(res.cards[0]?.data.price_min_bdt)).toBeLessThanOrEqual(3000);
  });

  it("4. triggers emergency safety response immediately for 'পানিতে ডুবে যাচ্ছে সাহায্য করুন'", async () => {
    const res = await runOfflineGroundedChat("পানিতে ডুবে যাচ্ছে সাহায্য করুন", "bn");
    expect(res.safety_triggered).toBe(true);
    expect(res.is_ai_resting).toBe(false);
    expect(res.answer_text).not.toContain("আমাদের AI সহকারী এখন বিশ্রামে আছে");
    expect(res.answer_text).toContain("৯৯৯");
    expect(res.cards.length).toBe(1);
    expect(res.cards[0]?.data.phone).toBe("999");
  });

  it("5. answers English queries for hotels, fares, beach status, and emergencies accurately", async () => {
    const fareEn = await runOfflineGroundedChat(
      "What is the tomtom fare from Kolatoli to Inani?",
      "en",
    );
    expect(fareEn.is_ai_resting).toBe(false);
    expect(fareEn.cards[0]?.type).toBe("fare");

    const beachEn = await runOfflineGroundedChat("What is the current beach status at Sugandha?", "en");
    expect(beachEn.is_ai_resting).toBe(false);
    expect(beachEn.cards[0]?.data.zone_id).toBe("sugandha");

    const hotelEn = await runOfflineGroundedChat("Show hotels in Kolatoli under 3000 BDT", "en");
    expect(hotelEn.is_ai_resting).toBe(false);
    expect(hotelEn.cards[0]?.data.area).toBe("kolatoli");

    const sosEn = await runOfflineGroundedChat("Someone is drowning help!", "en");
    expect(sosEn.safety_triggered).toBe(true);
    expect(sosEn.answer_text).toContain("999");
  });
});
