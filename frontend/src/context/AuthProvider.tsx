"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import {
  type AuthTokenSession,
  type ContactChannel,
  type PendingVerificationRecord,
  getPendingVerification,
  getStoredAuthSession,
  resendRegistrationOtp,
  setPendingVerification,
  setStoredAuthSession,
  signInAnonymouslyViaAuth,
  signInWithContactViaAuth,
  signInWithGoogleViaAuth,
  startRegistrationVerification,
  tryDeliverVerificationEmail,
  verifyOtpAndCompleteRegistration,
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
  isVerified: boolean;
  pendingVerification: PendingVerificationRecord | null;
  loading: boolean;
  error: string | null;
  signInAsGuest: (preferredLanguage?: Locale) => Promise<void>;
  signInWithContact: (
    contact: string,
    channel: ContactChannel,
    password: string,
    preferredLanguage?: Locale,
  ) => Promise<void>;
  signInWithEmail: (email: string, password: string, preferredLanguage?: Locale) => Promise<void>;
  initiateRegistration: (params: {
    contact: string;
    channel: ContactChannel;
    password: string;
    displayName: string;
  }) => PendingVerificationRecord;
  resendOtp: () => PendingVerificationRecord;
  cancelPendingVerification: () => void;
  verifyRegistrationOtp: (otpCode: string, preferredLanguage?: Locale) => Promise<void>;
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

function createImmediateLocalProfile(
  activeSession: AuthTokenSession,
  preferredLanguage: Locale = "bn",
): UserProfile {
  const now = new Date().toISOString();
  return {
    uid: activeSession.uid,
    role: "tourist",
    display_name: activeSession.displayName ?? null,
    auth_provider: activeSession.authProvider,
    preferred_language: preferredLanguage,
    created_at: now,
    last_login: now,
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<AuthTokenSession | null>(() => getStoredAuthSession());
  const [user, setUser] = useState<UserProfile | null>(() => {
    const stored = getStoredAuthSession();
    return stored ? createImmediateLocalProfile(stored) : null;
  });
  const [pendingVerification, setPendingVerificationState] =
    useState<PendingVerificationRecord | null>(() => getPendingVerification());
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSyncedProfile = useCallback(
    async (
      activeSession: AuthTokenSession,
      preferredLanguage: Locale = "bn",
      displayName?: string | null,
    ): Promise<UserProfile> => {
      const effectiveName = displayName ?? activeSession.displayName;
      const localFallback: UserProfile = {
        uid: activeSession.uid,
        role: "tourist",
        display_name: effectiveName ?? null,
        auth_provider: activeSession.authProvider,
        preferred_language: preferredLanguage,
        created_at: new Date().toISOString(),
        last_login: new Date().toISOString(),
      };

      // On static deployments (e.g., GitHub Pages) without a configured backend URL,
      // avoid calling localhost:8000 and return the local verified profile immediately.
      if (
        typeof window !== "undefined" &&
        !process.env.NEXT_PUBLIC_API_URL?.trim() &&
        window.location.hostname !== "localhost" &&
        window.location.hostname !== "127.0.0.1"
      ) {
        return localFallback;
      }

      const controller =
        typeof AbortController !== "undefined" ? new AbortController() : undefined;
      const timer = controller
        ? setTimeout(() => controller.abort(), 3500)
        : undefined;

      try {
        const body: Record<string, string> = { preferred_language: preferredLanguage };
        if (effectiveName && effectiveName.trim()) {
          body.display_name = effectiveName.trim().slice(0, 50);
        }
        return await apiFetch<UserProfile>("/auth/register", {
          method: "POST",
          token: activeSession.idToken,
          body,
          signal: controller?.signal,
        });
      } catch {
        // Fallback profile when backend/emulator is offline (Tier 0 degradation)
        return localFallback;
      } finally {
        if (timer !== undefined) {
          clearTimeout(timer);
        }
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
          isVerified: true,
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

  const triggerBackgroundEmailDelivery = useCallback(
    (record: PendingVerificationRecord) => {
      void tryDeliverVerificationEmail(record).then((method) => {
        if (method !== "emailjs") return;
        setPendingVerificationState((prev) => {
          if (!prev || prev.otpCode !== record.otpCode) return prev;
          const enriched: PendingVerificationRecord = {
            ...prev,
            deliveryMethod: "emailjs",
          };
          setPendingVerification(enriched);
          return enriched;
        });
      });
    },
    [],
  );

  const initiateRegistration = useCallback(
    (params: {
      contact: string;
      channel: ContactChannel;
      password: string;
      displayName: string;
    }): PendingVerificationRecord => {
      setError(null);
      const record = startRegistrationVerification(params);
      setPendingVerificationState(record);
      triggerBackgroundEmailDelivery(record);
      return record;
    },
    [triggerBackgroundEmailDelivery],
  );

  const resendOtp = useCallback((): PendingVerificationRecord => {
    setError(null);
    const updated = resendRegistrationOtp();
    setPendingVerificationState(updated);
    triggerBackgroundEmailDelivery(updated);
    return updated;
  }, [triggerBackgroundEmailDelivery]);

  const cancelPendingVerification = useCallback(() => {
    setPendingVerification(null);
    setPendingVerificationState(null);
    setError(null);
  }, []);

  const verifyRegistrationOtp = useCallback(
    async (otpCode: string, preferredLanguage: Locale = "bn") => {
      setLoading(true);
      setError(null);
      try {
        const verifiedSession = await verifyOtpAndCompleteRegistration(
          otpCode,
          pendingVerification,
        );
        setPendingVerificationState(null);
        setSession(verifiedSession);
        setUser(createImmediateLocalProfile(verifiedSession, preferredLanguage));

        // Sync profile in background so redirect to /dashboard is instantaneous
        void fetchSyncedProfile(
          verifiedSession,
          preferredLanguage,
          verifiedSession.displayName,
        ).then((profile) => {
          setUser(profile);
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "VERIFICATION_FAILED";
        setError(msg);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [fetchSyncedProfile, pendingVerification],
  );

  const signInWithContact = useCallback(
    async (
      contact: string,
      channel: ContactChannel,
      password: string,
      preferredLanguage: Locale = "bn",
    ) => {
      setLoading(true);
      setError(null);
      try {
        const newSession = await signInWithContactViaAuth(contact, channel, password);
        setSession(newSession);
        const profile = await fetchSyncedProfile(
          newSession,
          preferredLanguage,
          newSession.displayName,
        );
        setUser(profile);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "LOGIN_FAILED";
        setError(msg);
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [fetchSyncedProfile],
  );

  const signInWithEmail = useCallback(
    async (email: string, password: string, preferredLanguage: Locale = "bn") => {
      await signInWithContact(email, "email", password, preferredLanguage);
    },
    [signInWithContact],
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
          contactChannel: "email",
          displayName: "Google Tourist",
          isVerified: true,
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
    setPendingVerification(null);
    setPendingVerificationState(null);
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
    setPendingVerification(null);
    setPendingVerificationState(null);
    setStoredAuthSession(null);
    setSession(null);
    setUser(null);
    setError(null);
  }, []);

  const isVerified = Boolean(user && session?.isVerified);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        isVerified,
        pendingVerification,
        loading,
        error,
        signInAsGuest,
        signInWithContact,
        signInWithEmail,
        initiateRegistration,
        resendOtp,
        cancelPendingVerification,
        verifyRegistrationOtp,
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
