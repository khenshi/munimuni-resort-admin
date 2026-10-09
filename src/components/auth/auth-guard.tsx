"use client";

import Image from "next/image";
import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "./auth-provider";

export function AuthGuard({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (status === "signed-out") {
      const next = encodeURIComponent(pathname);
      router.replace(`/login?next=${next}`);
    }
    if (status === "authenticated" && user?.mustChangePassword) {
      router.replace("/change-password");
    }
  }, [pathname, router, status, user]);

  if (status === "bootstrapping") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
        <LoadingLogo label="Restoring your session" />
      </main>
    );
  }

  if (status !== "authenticated" || !user) return null;

  if (user.mustChangePassword) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
        <LoadingLogo label="Opening password change" />
      </main>
    );
  }

  return children;
}

function LoadingLogo({ label }: { label: string }) {
  return (
    <div
      className="flex flex-col items-center gap-5"
      role="status"
      aria-label={label}
    >
      <div className="relative flex h-24 w-24 items-center justify-center">
        <div
          aria-hidden="true"
          className="absolute inset-0 animate-spin rounded-full border-2 border-primary/20 border-t-primary"
        />
        <Image
          src="/logo.png"
          alt="Muni-Muni Beach Resort"
          width={64}
          height={64}
          priority
          className="h-16 w-16 animate-pulse rounded-full object-cover shadow-[0_0_0_1px_var(--color-border)]"
        />
      </div>
    </div>
  );
}
