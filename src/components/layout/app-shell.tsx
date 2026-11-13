"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { pathToPage } from "@/config/navigation";
import { BookingChangeCountProvider } from "./booking-change-count";
import { PaymentReviewCountsProvider } from "./payment-review-counts";
import { NavigationGuardProvider } from "./navigation-guard";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const page = pathToPage(pathname);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const todayLabel = new Date().toLocaleDateString("en-PH", {
    timeZone: "Asia/Manila",
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <NavigationGuardProvider>
      <PaymentReviewCountsProvider>
        <BookingChangeCountProvider>
          <div className="fixed inset-0 flex min-h-0 overflow-hidden bg-background font-body text-foreground">
            <Sidebar
              page={page}
              collapsed={collapsed}
              onToggle={() => setCollapsed((value) => !value)}
              mobileOpen={mobileSidebarOpen}
              onMobileClose={() => setMobileSidebarOpen(false)}
            />

            <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
              <Topbar
                todayLabel={todayLabel}
                onMenuClick={() => setMobileSidebarOpen(true)}
              />
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-4 pt-5 pb-8 sm:px-7 sm:pt-6 sm:pb-10">
                <div className="mx-auto max-w-360">{children}</div>
              </div>
            </main>
          </div>
        </BookingChangeCountProvider>
      </PaymentReviewCountsProvider>
    </NavigationGuardProvider>
  );
}
