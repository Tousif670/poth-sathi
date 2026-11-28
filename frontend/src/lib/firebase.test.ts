import { afterEach, describe, expect, it, vi } from "vitest";
import {
  registerWithEmailViaAuth,
  signInAnonymouslyViaAuth,
  signInWithEmailViaAuth,
  signInWithGoogleViaAuth,
} from "./firebase";

describe("Firebase Auth REST Helpers", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("signs in anonymously via IdentityToolkit signUp endpoint", async () => {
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
    });
    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("identitytoolkit.googleapis.com/v1/accounts:signUp");
  });

  it("registers a new user with email, password, and display name", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          localId: "email-uid-456",
          idToken: "email-jwt-token",
          email: "tourist@example.com",
          displayName: "Cox Tourist",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", mockFetch);

    const session = await registerWithEmailViaAuth(
      "tourist@example.com",
      "secret123",
      "Cox Tourist",
    );
    expect(session).toEqual({
      uid: "email-uid-456",
      idToken: "email-jwt-token",
      authProvider: "email",
      email: "tourist@example.com",
      displayName: "Cox Tourist",
    });
  });

  it("signs in an existing user with email and password", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          localId: "email-uid-456",
          idToken: "email-login-token",
          email: "tourist@example.com",
          displayName: "Cox Tourist",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", mockFetch);

    const session = await signInWithEmailViaAuth("tourist@example.com", "secret123");
    expect(session.uid).toBe("email-uid-456");
    expect(session.authProvider).toBe("email");
    const [url] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("accounts:signInWithPassword");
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
    const [url] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("accounts:signInWithIdp");
  });
});
