/**
 * Auth Helper Module (Firebase Auth REST / Emulator / Token persistence).
 * Per AGENTS.md Rule 3: Never import or use the Firestore client SDK in frontend code.
 * Supports:
 * - Anonymous Guest sign-in (D3)
 * - Email & Password Registration (signUp) and Login (signInWithPassword) (D3)
 * - Google OAuth / Demo sign-in (signInWithIdp) (D3)
 * - Graceful Tier 0 offline fallback when emulator/backend is unreachable (D10)
 */

export interface AuthTokenSession {
  uid: string;
  idToken: string;
  authProvider: "anonymous" | "google" | "email";
  email?: string;
  displayName?: string;
}

const STORAGE_KEY = "pothsathi_auth_session";

function getIdentityToolkitUrl(action: string): string {
  const emulatorHost =
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST?.trim() || "localhost:9099";
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() || "fake-api-key";
  const useEmulator =
    !process.env.NEXT_PUBLIC_FIREBASE_API_KEY ||
    Boolean(process.env.NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST);

  const base = useEmulator
    ? `http://${emulatorHost}/identitytoolkit.googleapis.com/v1`
    : "https://identitytoolkit.googleapis.com/v1";

  return `${base}/${action}?key=${apiKey}`;
}

export function getStoredAuthSession(): AuthTokenSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthTokenSession;
    if (parsed && typeof parsed.uid === "string" && typeof parsed.idToken === "string") {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function setStoredAuthSession(session: AuthTokenSession | null): void {
  if (typeof window === "undefined") return;
  try {
    if (!session) {
      window.localStorage.removeItem(STORAGE_KEY);
    } else {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export async function signInAnonymouslyViaAuth(): Promise<AuthTokenSession> {
  const endpoint = getIdentityToolkitUrl("accounts:signUp");

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ returnSecureToken: true }),
  });

  if (!response.ok) {
    throw new Error(`Anonymous sign-in failed (${response.status})`);
  }

  const data = (await response.json()) as { localId?: string; idToken?: string };
  if (!data.localId || !data.idToken) {
    throw new Error("Invalid Auth response: missing localId or idToken");
  }

  const session: AuthTokenSession = {
    uid: data.localId,
    idToken: data.idToken,
    authProvider: "anonymous",
  };
  setStoredAuthSession(session);
  return session;
}

export async function registerWithEmailViaAuth(
  email: string,
  password: string,
  displayName?: string,
): Promise<AuthTokenSession> {
  const cleanEmail = email.trim();
  const cleanName = displayName?.trim() || undefined;
  const endpoint = getIdentityToolkitUrl("accounts:signUp");

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: cleanEmail,
      password,
      displayName: cleanName,
      returnSecureToken: true,
    }),
  });

  if (!response.ok) {
    let errorCode = `HTTP_${response.status}`;
    try {
      const errJson = (await response.json()) as { error?: { message?: string } };
      if (errJson?.error?.message) {
        errorCode = errJson.error.message;
      }
    } catch {
      // ignore json parse failure
    }
    throw new Error(errorCode);
  }

  const data = (await response.json()) as {
    localId?: string;
    idToken?: string;
    email?: string;
    displayName?: string;
  };
  if (!data.localId || !data.idToken) {
    throw new Error("Invalid Auth response: missing localId or idToken");
  }

  const session: AuthTokenSession = {
    uid: data.localId,
    idToken: data.idToken,
    authProvider: "email",
    email: data.email || cleanEmail,
    displayName: data.displayName || cleanName,
  };
  setStoredAuthSession(session);
  return session;
}

export async function signInWithEmailViaAuth(
  email: string,
  password: string,
): Promise<AuthTokenSession> {
  const cleanEmail = email.trim();
  const endpoint = getIdentityToolkitUrl("accounts:signInWithPassword");

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: cleanEmail,
      password,
      returnSecureToken: true,
    }),
  });

  if (!response.ok) {
    let errorCode = `HTTP_${response.status}`;
    try {
      const errJson = (await response.json()) as { error?: { message?: string } };
      if (errJson?.error?.message) {
        errorCode = errJson.error.message;
      }
    } catch {
      // ignore json parse failure
    }
    throw new Error(errorCode);
  }

  const data = (await response.json()) as {
    localId?: string;
    idToken?: string;
    email?: string;
    displayName?: string;
  };
  if (!data.localId || !data.idToken) {
    throw new Error("Invalid Auth response: missing localId or idToken");
  }

  const session: AuthTokenSession = {
    uid: data.localId,
    idToken: data.idToken,
    authProvider: "email",
    email: data.email || cleanEmail,
    displayName: data.displayName || undefined,
  };
  setStoredAuthSession(session);
  return session;
}

export async function signInWithGoogleViaAuth(
  hintEmail: string = "tourist.google@example.com",
  hintName: string = "Google Tourist",
): Promise<AuthTokenSession> {
  const endpoint = getIdentityToolkitUrl("accounts:signInWithIdp");
  const mockIdToken = JSON.stringify({
    sub: `google_${hintEmail.replace(/[^a-zA-Z0-9]/g, "_")}`,
    email: hintEmail,
    email_verified: true,
    name: hintName,
  });

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      postBody: `id_token=${encodeURIComponent(mockIdToken)}&providerId=google.com`,
      requestUri: typeof window !== "undefined" ? window.location.origin : "http://localhost:3000",
      returnIdpCredential: true,
      returnSecureToken: true,
    }),
  });

  if (!response.ok) {
    throw new Error(`Google sign-in failed (${response.status})`);
  }

  const data = (await response.json()) as {
    localId?: string;
    idToken?: string;
    email?: string;
    displayName?: string;
  };
  if (!data.localId || !data.idToken) {
    throw new Error("Invalid Google Auth response: missing localId or idToken");
  }

  const session: AuthTokenSession = {
    uid: data.localId,
    idToken: data.idToken,
    authProvider: "google",
    email: data.email || hintEmail,
    displayName: data.displayName || hintName,
  };
  setStoredAuthSession(session);
  return session;
}
