"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { useAuth } from "../../context/AuthProvider";
import { useLocale } from "../../context/LocaleProvider";

const PUBLIC_PATHS = new Set(["/", "/auth"]);

function normalizePath(pathname: string): string {
  if (!pathname || pathname === "/") return "/";
  return pathname.replace(/\/+$/, "");
}

export function isPublicRoute(pathname: string): boolean {
  const normalized = normalizePath(pathname);
  return PUBLIC_PATHS.has(normalized);
}

export function RouteGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isVerified, loading } = useAuth();
  const { t } = useLocale();

  const publicRoute = isPublicRoute(pathname);

  useEffect(() => {
    if (!loading && !publicRoute && !isVerified) {
      router.replace("/");
    }
  }, [loading, publicRoute, isVerified, router]);

  if (!publicRoute && !isVerified) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-4 py-12 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-feature-home-tint text-feature-home border border-feature-home-border">
          <Lock className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-foreground">
          {t("লগইন ও যাচাইকরণ প্রয়োজন", "Login & Verification Required")}
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {t(
            "এই ফিচারটি ব্যবহার করতে প্রথমে ল্যান্ডিং পেজ থেকে লগইন বা রেজিস্ট্রেশন সম্পন্ন করুন। রিডাইরেক্ট করা হচ্ছে...",
            "Please sign in or complete registration verification from the landing page to access this feature. Redirecting...",
          )}
        </p>
      </main>
    );
  }

  return <>{children}</>;
}
