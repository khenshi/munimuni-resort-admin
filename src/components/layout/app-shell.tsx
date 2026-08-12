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
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  return (
    <div
      style={{
        display: "flex",
        height: "100vh",
        background: "#f5f5f5",
        fontFamily: "Figtree, system-ui, sans-serif",
        overflow: "hidden",
        color: "#0a0a0a",
      }}
    >
      <Sidebar
        page={page}
        collapsed={collapsed}
        onToggle={() => setCollapsed((value) => !value)}
      />

      <main
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          minWidth: 0,
        }}
      >
        {/* Utility bar only — page titles live in each page via PageHeader */}
        <Topbar todayLabel={todayLabel} />

        <div
          style={{
            flex: 1,
            overflowY: "auto",
            padding: "24px 28px 40px",
          }}
        >
          <div className="mm-page">{children}</div>
        </div>
      </main>
    </div>
  );
}
