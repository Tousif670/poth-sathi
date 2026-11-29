import { afterEach, describe, expect, it, vi } from "vitest";
import { type StaticEmergencyContact, loadTier0Json } from "./staticData";

describe("loadTier0Json", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("returns parsed JSON array when response is 200 OK", async () => {
    const sample: StaticEmergencyContact[] = [
      {
        id: "em-999",
        service: { bn: "জাতীয় জরুরি সেবা", en: "National Emergency Service" },
        number: "999",
        status: "verified",
      },
    ];
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(sample), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", mockFetch);

    const result = await loadTier0Json<StaticEmergencyContact>("emergency.json");
    expect(result).toEqual(sample);
    expect(mockFetch).toHaveBeenCalledWith("/static/emergency.json");
  });

  it("logs a warning in dev mode and returns fallback [] on HTTP 404", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const mockFetch = vi.fn().mockResolvedValue(
      new Response("Not Found", {
        status: 404,
        statusText: "Not Found",
      }),
    );
    vi.stubGlobal("fetch", mockFetch);

    const result = await loadTier0Json<StaticEmergencyContact>("missing.json");
    expect(result).toEqual([]);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0]?.[0]).toContain("[Tier0] Failed to fetch");
  });

  it("logs a warning in dev mode and returns fallback [] on malformed JSON", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const mockFetch = vi.fn().mockResolvedValue(
      new Response("{malformed-json", {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", mockFetch);

    const result = await loadTier0Json<StaticEmergencyContact>("beach_status.json");
    expect(result).toEqual([]);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0]?.[0]).toContain("[Tier0] Error loading or parsing");
  });

  it("logs a warning in dev mode and returns fallback [] on network timeout or rejection", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const mockFetch = vi.fn().mockRejectedValue(new TypeError("Network timeout"));
    vi.stubGlobal("fetch", mockFetch);

    const result = await loadTier0Json<StaticEmergencyContact>("emergency.json");
    expect(result).toEqual([]);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0]?.[0]).toContain("[Tier0] Error loading or parsing");
  });

  it("returns custom typed fallback when payload is not an array", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ items: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", mockFetch);

    const fallback: StaticEmergencyContact[] = [
      {
        id: "fallback-999",
        service: { bn: "জরুরি সেবা", en: "Emergency Service" },
        number: "999",
        status: "verified",
      },
    ];
    const result = await loadTier0Json<StaticEmergencyContact>("emergency.json", fallback);
    expect(result).toEqual(fallback);
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });
});
