"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { pathToPage } from "@/config/navigation";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const page = pathToPage(pathname);
  const [collapsed, setCollapsed] = useState(false);

  const todayLabel = new Date().toLocaleDateString("en-PH", {
    timeZone: "Asia/Manila",
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div className="flex h-screen overflow-hidden bg-background font-body text-foreground">
      <Sidebar
        page={page}
        collapsed={collapsed}
        onToggle={() => setCollapsed((value) => !value)}
      />

      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Topbar todayLabel={todayLabel} />
        <div className="flex-1 overflow-y-auto px-7 pt-6 pb-10">
          <div className="mx-auto max-w-360">{children}</div>
        </div>
      </main>
    </div>
  );
}
