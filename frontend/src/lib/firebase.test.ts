import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  generateSixDigitOtp,
  isValidBdPhone,
  isValidEmailAddress,
  normalizeBdPhone,
  registerWithEmailViaAuth,
  resendRegistrationOtp,
  setPendingVerification,
  signInAnonymouslyViaAuth,
  signInWithContactViaAuth,
  signInWithEmailViaAuth,
  signInWithGoogleViaAuth,
  startRegistrationVerification,
  toFirebaseAuthEmail,
  tryDeliverVerificationEmail,
  verifyOtpAndCompleteRegistration,
} from "./firebase";
import { toBengaliDigits } from "./utils";
import { isPublicRoute } from "../components/layout/RouteGuard";

function createMemoryStorage(): Storage {
  let store: Record<string, string> = {};
  return {
    get length() {
      return Object.keys(store).length;
    },
    clear() {
      store = {};
    },
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(store, key) ? store[key] : null;
    },
    key(index: number) {
      return Object.keys(store)[index] ?? null;
    },
    removeItem(key: string) {
      delete store[key];
    },
    setItem(key: string, value: string) {
      store[key] = value;
    },
  };
}

describe("Firebase Auth, Phone (+880), 6-Digit OTP Verification & Route Protection", () => {
  beforeEach(() => {
    const localStore = createMemoryStorage();
    const sessionStore = createMemoryStorage();
    vi.stubGlobal("window", {
      localStorage: localStore,
      sessionStorage: sessionStore,
      location: { origin: "http://localhost:3000" },
    });
  });

  afterEach(() => {
    setPendingVerification(null);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("normalizes and validates Bangladesh (+880) mobile numbers including Bengali digits", () => {
    expect(normalizeBdPhone("01712345678")).toBe("+8801712345678");
    expect(normalizeBdPhone("+8801812345678")).toBe("+8801812345678");
    expect(normalizeBdPhone("০১৯১২৩৪৫৬৭৮")).toBe("+8801912345678");
    expect(isValidBdPhone("01712345678")).toBe(true);
    expect(isValidBdPhone("12345")).toBe(false);
    expect(isValidEmailAddress("tourist@gmail.com")).toBe(true);
    expect(isValidEmailAddress("invalid-email")).toBe(false);
    expect(toFirebaseAuthEmail("01712345678", "phone")).toBe(
      "phone_8801712345678@phone.pothsathi.local",
    );
  });

  it("identifies public vs protected routes accurately", () => {
    expect(isPublicRoute("/")).toBe(true);
    expect(isPublicRoute("/auth")).toBe(true);
    expect(isPublicRoute("/auth/")).toBe(true);
    expect(isPublicRoute("/dashboard")).toBe(false);
    expect(isPublicRoute("/hotels")).toBe(false);
    expect(isPublicRoute("/nearby")).toBe(false);
    expect(isPublicRoute("/fares")).toBe(false);
    expect(isPublicRoute("/safety")).toBe(false);
    expect(isPublicRoute("/emergency")).toBe(false);
    expect(isPublicRoute("/chat")).toBe(false);
  });

  it("generates a 6-digit OTP and verifies registration for Gmail or Phone", async () => {
    const otp = generateSixDigitOtp();
    expect(otp).toMatch(/^\d{6}$/);

    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          localId: "verified-uid-101",
          idToken: "verified-jwt-101",
          displayName: "Rahim Uddin",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", mockFetch);

    const pending = startRegistrationVerification({
      contact: "01712345678",
      channel: "phone",
      displayName: "Rahim Uddin",
      password: "secretPassword",
    });

    expect(pending.contact).toBe("+8801712345678");
    expect(pending.otpCode).toMatch(/^\d{6}$/);

    // Reject wrong OTP code
    await expect(verifyOtpAndCompleteRegistration("000000")).rejects.toThrow(
      "INVALID_OTP_CODE",
    );

    // Resend generates a fresh 6-digit OTP
    const resent = resendRegistrationOtp();
    expect(resent.otpCode).toMatch(/^\d{6}$/);

    // Accept valid OTP and mark session isVerified = true
    const verifiedSession = await verifyOtpAndCompleteRegistration(resent.otpCode);
    expect(verifiedSession.isVerified).toBe(true);
    expect(verifiedSession.phone).toBe("+8801712345678");
    expect(verifiedSession.displayName).toBe("Rahim Uddin");
  });

  it("signs in anonymously via IdentityToolkit signUp endpoint with isVerified=true", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          localId: "anon-uid-123",
          idToken: "anon-jwt-token",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", mockFetch);

    const session = await signInAnonymouslyViaAuth();
    expect(session).toEqual({
      uid: "anon-uid-123",
      idToken: "anon-jwt-token",
      authProvider: "anonymous",
      isVerified: true,
    });
  });

  it("registers and signs in with email or phone via IdentityToolkit", async () => {
    const mockFetch = vi.fn().mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            localId: "email-uid-456",
            idToken: "email-jwt-token",
            email: "tourist@gmail.com",
            displayName: "Cox Tourist",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
    );
    vi.stubGlobal("fetch", mockFetch);

    const registered = await registerWithEmailViaAuth(
      "tourist@gmail.com",
      "secret123",
      "Cox Tourist",
    );
    expect(registered.isVerified).toBe(true);
    expect(registered.email).toBe("tourist@gmail.com");

    const signedIn = await signInWithContactViaAuth(
      "tourist@gmail.com",
      "email",
      "secret123",
    );
    expect(signedIn.uid).toBe("email-uid-456");
    expect(signedIn.isVerified).toBe(true);
  });

  it("propagates IdentityToolkit error codes on failed login", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { message: "INVALID_LOGIN_CREDENTIALS" },
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", mockFetch);

    await expect(
      signInWithEmailViaAuth("wrong@example.com", "badpass"),
    ).rejects.toThrow("INVALID_LOGIN_CREDENTIALS");
  });

  it("signs in via Google OAuth IdP endpoint", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          localId: "google-uid-789",
          idToken: "google-jwt-token",
          email: "tourist.google@example.com",
          displayName: "Google Tourist",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", mockFetch);

    const session = await signInWithGoogleViaAuth();
    expect(session.uid).toBe("google-uid-789");
    expect(session.authProvider).toBe("google");
    expect(session.isVerified).toBe(true);
  });

  it("verifies OTP entered with Bengali digits and whitespace", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline")));

    const pending = startRegistrationVerification({
      contact: "bengali.user@gmail.com",
      channel: "email",
      displayName: "Bengali Tourist",
      password: "password123",
    });

    const bengaliOtp = ` ${toBengaliDigits(pending.otpCode.slice(0, 3))} ${toBengaliDigits(pending.otpCode.slice(3))} `;
    const session = await verifyOtpAndCompleteRegistration(bengaliOtp);
    expect(session.isVerified).toBe(true);
    expect(session.email).toBe("bengali.user@gmail.com");
    expect(session.displayName).toBe("Bengali Tourist");
  });

  it("falls back to in-memory pending OTP when sessionStorage is cleared", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline")));

    const pending = startRegistrationVerification({
      contact: "memory.fallback@gmail.com",
      channel: "email",
      displayName: "Memory User",
      password: "password123",
    });

    window.sessionStorage.clear();

    const session = await verifyOtpAndCompleteRegistration(pending.otpCode);
    expect(session.isVerified).toBe(true);
    expect(session.email).toBe("memory.fallback@gmail.com");
  });

  it("rejects an expired OTP with OTP_EXPIRED", async () => {
    const pending = startRegistrationVerification({
      contact: "expired.user@gmail.com",
      channel: "email",
      displayName: "Expired User",
      password: "password123",
    });

    setPendingVerification({
      ...pending,
      expiresAt: Date.now() - 1000,
    });

    await expect(verifyOtpAndCompleteRegistration(pending.otpCode)).rejects.toThrow(
      "OTP_EXPIRED",
    );
  });

  it("completes verification offline for GitHub Pages when fetch rejects", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Network unreachable")));

    const pending = startRegistrationVerification({
      contact: "ghpages.user@gmail.com",
      channel: "email",
      displayName: "Static Tourist",
      password: "password123",
    });

    const session = await verifyOtpAndCompleteRegistration(pending.otpCode);
    expect(session.isVerified).toBe(true);
    expect(session.email).toBe("ghpages.user@gmail.com");

    const storedRaw = window.localStorage.getItem("pothsathi_auth_session");
    expect(storedRaw).toBeTruthy();
    expect(JSON.parse(storedRaw as string).isVerified).toBe(true);
  });

  it("returns in_app delivery method cleanly when EmailJS is not configured", async () => {
    const pending = startRegistrationVerification({
      contact: "inapp.user@gmail.com",
      channel: "email",
      displayName: "In-App User",
      password: "password123",
    });

    const method = await tryDeliverVerificationEmail(pending);
    expect(method).toBe("in_app");
  });
});
