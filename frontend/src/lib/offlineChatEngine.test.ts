import { describe, expect, it } from "vitest";
import { checkEmergencySafety, detectQueryLanguage } from "./offlineChatEngine";

describe("Pre-LLM Emergency Safety Check & Language Detection", () => {
  it("detects Bangla Unicode, English, and Banglish queries accurately", () => {
    expect(detectQueryLanguage("কলাতলী থেকে ইনানী ভাড়া কত?", "en")).toBe("bn");
    expect(detectQueryLanguage("Give me a 2-day Cox's Bazar travel plan", "bn")).toBe("en");
    expect(detectQueryLanguage("kolatoli theke inani bhara koto", "bn")).toBe("bn");
    expect(detectQueryLanguage("marin drive road e boudget er moddhe hotel khoje daw", "bn")).toBe("bn");
    expect(detectQueryLanguage("Suggest hotels in Marine Drive under 3000 BDT", "bn")).toBe("en");
  });

  it("triggers instant 999 SOS alert for drowning, heart attack, fire, theft, and 999 keywords", () => {
    const drowningEn = checkEmergencySafety("Someone is drowning at Kolatoli!", "en");
    expect(drowningEn).not.toBeNull();
    expect(drowningEn?.category).toBe("drowning_rip_current");
    expect(drowningEn?.emergency_number).toBe("999");
    expect(drowningEn?.message).toContain("999");

    const drowningBn = checkEmergencySafety("পানিতে ডুবে যাচ্ছে সাহায্য করুন", "bn");
    expect(drowningBn).not.toBeNull();
    expect(drowningBn?.category).toBe("drowning_rip_current");
    expect(drowningBn?.message).toContain("৯৯৯");

    const medical = checkEmergencySafety("Tourists having a heart attack near Laboni", "en");
    expect(medical?.category).toBe("medical_emergency");

    const fire = checkEmergencySafety("হোটেলে আগুন লেগেছে", "bn");
    expect(fire?.category).toBe("fire");

    const theft = checkEmergencySafety("My bag was stolen, theft at beach", "en");
    expect(theft?.category).toBe("theft_harassment");

    const sos999 = checkEmergencySafety("Need 999 emergency help now", "en");
    expect(sos999?.category).toBe("emergency_999");
  });

  it("returns null for normal travel, itinerary, fare, hotel, and location questions", () => {
    expect(checkEmergencySafety("Give me a 2-day Cox's Bazar travel plan", "en")).toBeNull();
    expect(checkEmergencySafety("কলাতলী থেকে ইনানী ভাড়া কত?", "bn")).toBeNull();
    expect(checkEmergencySafety("সুগন্ধা বিচ কোথায়?", "bn")).toBeNull();
    expect(checkEmergencySafety("হোটেল খুঁজতে সাহায্য করুন", "bn")).toBeNull();
  });
});
