"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Menu, UserRound } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { Button, ThemeToggle } from "@/components/ui";

interface TopbarProps {
  todayLabel: string;
  onMenuClick: () => void;
}

export function Topbar({ todayLabel, onMenuClick }: TopbarProps) {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logout();
    } catch {
      // The provider still clears local authentication state on logout failure.
    } finally {
      router.replace("/login");
    }
  }

  const name = user ? `${user.firstName} ${user.lastName}` : "Staff account";

  return (
    <header className="flex h-15 shrink-0 items-center justify-between gap-4 border-b border-border bg-surface px-4 sm:px-7">
      <div className="flex min-w-0 items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={onMenuClick}
          aria-label="Open navigation"
          title="Open navigation"
          className="px-2 md:hidden"
        >
          <Menu aria-hidden="true" className="h-4 w-4" />
        </Button>
        <p className="m-0 truncate text-[13px] font-medium text-muted-foreground">
          {todayLabel}
          <span className="hidden sm:inline">
            <span className="mx-2 text-border">·</span>
            Aundanao, Samal Island
          </span>
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <ThemeToggle />
        <div
          className="flex items-center gap-2.5 border-l border-border pl-3"
          aria-label={`Current user: ${name}${user ? `, ${user.role.replaceAll("_", " ")}` : ""}`}
        >
          <div className="hidden text-right sm:block">
            <p className="m-0 text-[12.5px] leading-4 font-semibold text-foreground">
              {name}
            </p>
            <p className="m-0 font-accent text-[10.5px] leading-4 font-medium tracking-[0.08em] text-muted-foreground uppercase">
              {user?.role.replaceAll("_", " ")}
            </p>
          </div>
          <div className="flex h-9 w-9 items-center justify-center rounded-full border border-primary/20 bg-primary-soft text-primary">
            <UserRound aria-hidden="true" className="h-4.5 w-4.5" />
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleLogout}
          disabled={isLoggingOut}
          aria-label="Sign out"
          title="Sign out"
          className="px-2"
        >
          <LogOut aria-hidden="true" className="h-4 w-4" />
        </Button>
      </div>
    </header>
  );
}
