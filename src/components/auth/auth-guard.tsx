"use client";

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
        <p className="text-sm text-muted-foreground" role="status">
          Restoring your session&hellip;
        </p>
      </main>
    );
  }

  if (status !== "authenticated" || !user) return null;

  if (user.mustChangePassword) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
        <p className="text-sm text-muted-foreground" role="status">
          Opening password change&hellip;
        </p>
      </main>
    );
  }

  return children;
}
