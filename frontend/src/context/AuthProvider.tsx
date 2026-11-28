"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import {
  type AuthTokenSession,
  getStoredAuthSession,
  registerWithEmailViaAuth,
  setStoredAuthSession,
  signInAnonymouslyViaAuth,
  signInWithEmailViaAuth,
  signInWithGoogleViaAuth,
} from "@/lib/firebase";
import type { Locale } from "@/lib/utils";

export interface UserProfile {
  uid: string;
  role: "tourist" | "admin";
  display_name: string | null;
  auth_provider: "anonymous" | "google" | "email";
  preferred_language: Locale;
  created_at: string;
  last_login: string;
}

interface AuthContextValue {
  session: AuthTokenSession | null;
  user: UserProfile | null;
  loading: boolean;
  error: string | null;
  signInAsGuest: (preferredLanguage?: Locale) => Promise<void>;
  signInWithEmail: (email: string, password: string, preferredLanguage?: Locale) => Promise<void>;
  registerWithEmail: (
    email: string,
    password: string,
    displayName: string,
    preferredLanguage?: Locale,
  ) => Promise<void>;
  signInWithGoogle: (preferredLanguage?: Locale) => Promise<void>;
  updateProfile: (payload: {
    display_name?: string | null;
    preferred_language?: Locale;
  }) => Promise<void>;
  deleteAccount: () => Promise<void>;
  signOut: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthTokenSession | null>(() => getStoredAuthSession());
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(() => Boolean(getStoredAuthSession()));
  const [error, setError] = useState<string | null>(null);

  const fetchSyncedProfile = useCallback(
    async (
      activeSession: AuthTokenSession,
      preferredLanguage: Locale = "bn",
      displayName?: string | null,
    ): Promise<UserProfile> => {
      try {
        const body: Record<string, string> = { preferred_language: preferredLanguage };
        const effectiveName = displayName ?? activeSession.displayName;
        if (effectiveName && effectiveName.trim()) {
          body.display_name = effectiveName.trim().slice(0, 50);
        }
        return await apiFetch<UserProfile>("/auth/register", {
          method: "POST",
          token: activeSession.idToken,
          body,
        });
      } catch {
        // Fallback profile when backend/emulator is offline (Tier 0 degradation)
        return {
          uid: activeSession.uid,
          role: "tourist",
          display_name: displayName ?? activeSession.displayName ?? null,
          auth_provider: activeSession.authProvider,
          preferred_language: preferredLanguage,
          created_at: new Date().toISOString(),
          last_login: new Date().toISOString(),
        };
      }
    },
    [],
  );

  useEffect(() => {
    const existing = getStoredAuthSession();
    if (!existing) {
      return;
    }
    let active = true;
    fetchSyncedProfile(existing)
      .then((profile) => {
        if (active) {
          setUser(profile);
          setError(null);
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [fetchSyncedProfile]);

  const signInAsGuest = useCallback(
    async (preferredLanguage: Locale = "bn") => {
      setLoading(true);
      setError(null);
      try {
        const newSession = await signInAnonymouslyViaAuth();
        setSession(newSession);
        const profile = await fetchSyncedProfile(newSession, preferredLanguage);
        setUser(profile);
      } catch {
        // Offline local guest session fallback so UI stays usable in Tier 0
        const fallbackSession: AuthTokenSession = {
          uid: `guest_${Date.now()}`,
          idToken: "offline-guest-token",
          authProvider: "anonymous",
        };
        setStoredAuthSession(fallbackSession);
        setSession(fallbackSession);
        setUser({
          uid: fallbackSession.uid,
          role: "tourist",
          display_name: null,
          auth_provider: "anonymous",
          preferred_language: preferredLanguage,
          created_at: new Date().toISOString(),
          last_login: new Date().toISOString(),
        });
      } finally {
        setLoading(false);
      }
    },
    [fetchSyncedProfile],
  );

  const registerWithEmail = useCallback(
    async (
      email: string,
      password: string,
      displayName: string,
      preferredLanguage: Locale = "bn",
    ) => {
      setLoading(true);
      setError(null);
      try {
        const newSession = await registerWithEmailViaAuth(email, password, displayName);
        setSession(newSession);
        const profile = await fetchSyncedProfile(newSession, preferredLanguage, displayName);
        setUser(profile);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "";
        if (
          msg.includes("EMAIL_EXISTS") ||
          msg.includes("INVALID_EMAIL") ||
          msg.includes("WEAK_PASSWORD")
        ) {
          setError(msg);
          throw err;
        }
        // Offline Tier 0 fallback when Auth emulator is not running
        const cleanName = displayName.trim().slice(0, 50) || email.split("@")[0] || "Tourist";
        const fallbackSession: AuthTokenSession = {
          uid: `email_${Date.now()}`,
          idToken: "offline-email-token",
          authProvider: "email",
          email: email.trim(),
          displayName: cleanName,
        };
        setStoredAuthSession(fallbackSession);
        setSession(fallbackSession);
        setUser({
          uid: fallbackSession.uid,
          role: "tourist",
          display_name: cleanName,
          auth_provider: "email",
          preferred_language: preferredLanguage,
          created_at: new Date().toISOString(),
          last_login: new Date().toISOString(),
        });
      } finally {
        setLoading(false);
      }
    },
    [fetchSyncedProfile],
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string, preferredLanguage: Locale = "bn") => {
      setLoading(true);
      setError(null);
      try {
        const newSession = await signInWithEmailViaAuth(email, password);
        setSession(newSession);
        const profile = await fetchSyncedProfile(newSession, preferredLanguage);
        setUser(profile);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "";
        if (
          msg.includes("INVALID_PASSWORD") ||
          msg.includes("EMAIL_NOT_FOUND") ||
          msg.includes("INVALID_LOGIN_CREDENTIALS") ||
          msg.includes("USER_DISABLED")
        ) {
          setError(msg);
          throw err;
        }
        // Offline Tier 0 fallback when Auth emulator is not running
        const fallbackName = email.split("@")[0] || "Tourist";
        const fallbackSession: AuthTokenSession = {
          uid: `email_${Date.now()}`,
          idToken: "offline-email-token",
          authProvider: "email",
          email: email.trim(),
          displayName: fallbackName,
        };
        setStoredAuthSession(fallbackSession);
        setSession(fallbackSession);
        setUser({
          uid: fallbackSession.uid,
          role: "tourist",
          display_name: fallbackName,
          auth_provider: "email",
          preferred_language: preferredLanguage,
          created_at: new Date().toISOString(),
          last_login: new Date().toISOString(),
        });
      } finally {
        setLoading(false);
      }
    },
    [fetchSyncedProfile],
  );

  const signInWithGoogle = useCallback(
    async (preferredLanguage: Locale = "bn") => {
      setLoading(true);
      setError(null);
      try {
        const newSession = await signInWithGoogleViaAuth();
        setSession(newSession);
        const profile = await fetchSyncedProfile(
          newSession,
          preferredLanguage,
          newSession.displayName || "Google Tourist",
        );
        setUser(profile);
      } catch {
        // Offline Tier 0 fallback when Auth emulator is not running
        const fallbackSession: AuthTokenSession = {
          uid: `google_${Date.now()}`,
          idToken: "offline-google-token",
          authProvider: "google",
          email: "tourist.google@example.com",
          displayName: "Google Tourist",
        };
        setStoredAuthSession(fallbackSession);
        setSession(fallbackSession);
        setUser({
          uid: fallbackSession.uid,
          role: "tourist",
          display_name: "Google Tourist",
          auth_provider: "google",
          preferred_language: preferredLanguage,
          created_at: new Date().toISOString(),
          last_login: new Date().toISOString(),
        });
      } finally {
        setLoading(false);
      }
    },
    [fetchSyncedProfile],
  );

  const updateProfile = useCallback(
    async (payload: { display_name?: string | null; preferred_language?: Locale }) => {
      if (!session || !user) return;
      setLoading(true);
      setError(null);
      try {
        const updated = await apiFetch<UserProfile>("/me", {
          method: "PATCH",
          token: session.idToken,
          body: payload,
        });
        setUser(updated);
      } catch {
        // Update local state in Tier 0 offline mode
        setUser((prev) =>
          prev
            ? {
                ...prev,
                display_name:
                  payload.display_name !== undefined
                    ? payload.display_name?.trim() || null
                    : prev.display_name,
                preferred_language: payload.preferred_language ?? prev.preferred_language,
              }
            : null,
        );
      } finally {
        setLoading(false);
      }
    },
    [session, user],
  );

  const deleteAccount = useCallback(async () => {
    if (session) {
      try {
        await apiFetch<void>("/me", {
          method: "DELETE",
          token: session.idToken,
        });
      } catch {
        // Ignore network failure on account cleanup in Tier 0 mode
      }
    }
    setStoredAuthSession(null);
    setSession(null);
    setUser(null);
    setError(null);
  }, [session]);

  const refreshProfile = useCallback(async () => {
    if (!session) return;
    try {
      const profile = await apiFetch<UserProfile>("/me", {
        token: session.idToken,
      });
      setUser(profile);
    } catch {
      // Keep existing local state on transient network error
    }
  }, [session]);

  const signOut = useCallback(() => {
    setStoredAuthSession(null);
    setSession(null);
    setUser(null);
    setError(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        loading,
        error,
        signInAsGuest,
        signInWithEmail,
        registerWithEmail,
        signInWithGoogle,
        updateProfile,
        deleteAccount,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
