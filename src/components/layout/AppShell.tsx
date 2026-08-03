"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

type Page =
  | "dashboard"
  | "bookings"
  | "front-desk"
  | "guests"
  | "payments"
  | "equipment"
  | "inventory"
  | "housekeeping"
  | "hris";

const HREF: Record<Page, string> = {
  dashboard: "/",
  bookings: "/bookings",
  "front-desk": "/front-desk",
  guests: "/guests",
  payments: "/payments",
  equipment: "/equipment",
  inventory: "/inventory",
  housekeeping: "/housekeeping",
  hris: "/hris",
};

const NAV_ICONS: Record<Page, React.ReactElement> = {
  dashboard: (
    <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </svg>
  ),
  bookings: (
    <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </svg>
  ),
  "front-desk": (
    <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
      <path d="M3 21h18M5 21V10l7-6 7 6v11" />
      <path d="M9 21v-6h6v6" />
    </svg>
  ),
  guests: (
    <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
      <circle cx="9" cy="7" r="3.5" />
      <path d="M2.5 20v-1.2A4.3 4.3 0 0 1 6.8 14.5h4.4a4.3 4.3 0 0 1 4.3 4.3V20" />
      <path d="M16.5 3.8a3.2 3.2 0 0 1 0 6.2M21.5 20v-1.2a4 4 0 0 0-3-3.85" />
    </svg>
  ),
  payments: (
    <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M2 10h20" />
    </svg>
  ),
  equipment: (
    <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
      <path d="M12 3c-1.5 2-4 3.5-4 7a4 4 0 0 0 8 0c0-3.5-2.5-5-4-7z" />
      <path d="M8 14c-1.5 1-3 2.5-3 4.5S7 22 12 22s7-1.5 7-3.5-1.5-3.5-3-4.5" />
    </svg>
  ),
  inventory: (
    <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
      <path d="M21 8l-9-5-9 5v8l9 5 9-5V8z" />
      <path d="M3.3 7.5L12 12l8.7-4.5M12 12v9.5" />
    </svg>
  ),
  housekeeping: (
    <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
      <path d="M4 20V11l8-7 8 7v9" />
      <path d="M9 20v-5h6v5" />
      <path d="M2 20h20" />
    </svg>
  ),
  hris: (
    <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1" />
    </svg>
  ),
};

const PAGE_LABELS: Record<Page, string> = {
  dashboard: "Dashboard",
  bookings: "Bookings",
  "front-desk": "Front Desk",
  guests: "Guests",
  payments: "Payments",
  equipment: "Equipment",
  inventory: "Inventory",
  housekeeping: "Housekeeping",
  hris: "Team",
};

const groups: { label: string; pages: Page[] }[] = [
  { label: "", pages: ["dashboard"] },
  { label: "Operations", pages: ["bookings", "front-desk", "guests"] },
  { label: "Finance", pages: ["payments"] },
  { label: "Property", pages: ["equipment", "inventory", "housekeeping"] },
  { label: "People", pages: ["hris"] },
];

function pathToPage(pathname: string): Page {
  if (pathname === "/" || pathname === "") return "dashboard";
  const segment = pathname.replace(/^\//, "").split("/")[0];
  const match = (Object.keys(HREF) as Page[]).find(
    (p) => HREF[p] === `/${segment}` || HREF[p] === pathname
  );
  return match ?? "dashboard";
}

export default function AppShell({ children }: { children: React.ReactNode }) {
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
      <aside
        style={{
          width: collapsed ? 76 : 252,
          background: "#ffffff",
          borderRight: "1px solid #e5e5e5",
          display: "flex",
          flexDirection: "column",
          flexShrink: 0,
          overflow: "hidden",
        }}
      >
        {/* Brand */}
        <div
          style={{
            padding: collapsed ? "18px 12px" : "18px 16px",
            borderBottom: "1px solid #e5e5e5",
            display: "flex",
            alignItems: "center",
            gap: 12,
            justifyContent: collapsed ? "center" : "flex-start",
            minHeight: 72,
          }}
        >
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: "50%",
              overflow: "hidden",
              flexShrink: 0,
              background: "#ffffff",
              boxShadow: "0 0 0 1px #e5e5e5",
              position: "relative",
            }}
          >
            <Image
              src="/logo.png"
              alt="Muni-Muni Beach Resort"
              width={40}
              height={40}
              style={{ objectFit: "cover", width: "100%", height: "100%" }}
              priority
            />
          </div>
          {!collapsed && (
            <div style={{ minWidth: 0 }}>
              <p
                style={{
                  margin: 0,
                  fontSize: 14.5,
                  fontWeight: 700,
                  color: "#0a0a0a",
                  letterSpacing: "-0.01em",
                  lineHeight: 1.2,
                }}
              >
                Muni-Muni
              </p>
              <p
                style={{
                  margin: "2px 0 0",
                  fontSize: 11,
                  color: "#737373",
                  fontWeight: 500,
                  letterSpacing: "0.02em",
                }}
              >
                Beach Resort · PMS
              </p>
            </div>
          )}
        </div>

        {/* Nav */}
        <nav
          style={{
            flex: 1,
            overflowY: "auto",
            overflowX: "hidden",
            padding: collapsed ? "12px 10px" : "14px 12px",
          }}
          aria-label="Main"
        >
          {groups.map((group) => (
            <div key={group.label || "root"} style={{ marginBottom: group.label ? 10 : 4 }}>
              {group.label && !collapsed && (
                <p
                  style={{
                    margin: "14px 8px 6px",
                    fontSize: 10.5,
                    fontWeight: 600,
                    color: "#737373",
                    textTransform: "uppercase",
                    letterSpacing: "0.08em",
                  }}
                >
                  {group.label}
                </p>
              )}
              {collapsed && group.label && (
                <div
                  style={{
                    height: 1,
                    background: "#e5e5e5",
                    margin: "10px 6px",
                  }}
                />
              )}
              <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                {group.pages.map((p) => {
                  const active = page === p;
                  return (
                    <Link
                      key={p}
                      href={HREF[p]}
                      title={PAGE_LABELS[p]}
                      aria-current={active ? "page" : undefined}
                      style={{
                        width: "100%",
                        display: "flex",
                        alignItems: "center",
                        gap: 11,
                        padding: collapsed ? "11px 0" : "9px 12px",
                        justifyContent: collapsed ? "center" : "flex-start",
                        textDecoration: "none",
                        borderRadius: 10,
                        transition: "background 0.12s, color 0.12s",
                        background: active ? "#e8f2f9" : "transparent",
                        boxShadow: "none",
                      }}
                      onMouseEnter={(e) => {
                        if (!active) e.currentTarget.style.background = "#f5f5f5";
                      }}
                      onMouseLeave={(e) => {
                        if (!active) e.currentTarget.style.background = "transparent";
                      }}
                    >
                      <span
                        style={{
                          color: active ? "#1470af" : "#737373",
                          flexShrink: 0,
                          display: "flex",
                        }}
                      >
                        {NAV_ICONS[p]}
                      </span>
                      {!collapsed && (
                        <span
                          style={{
                            fontSize: 13.5,
                            color: active ? "#0a0a0a" : "#3d3d3d",
                            fontWeight: active ? 600 : 500,
                            whiteSpace: "nowrap",
                            letterSpacing: "-0.01em",
                          }}
                        >
                          {PAGE_LABELS[p]}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer user + collapse */}
        <div
          style={{
            borderTop: "1px solid #e5e5e5",
            padding: collapsed ? "12px 10px" : "12px",
          }}
        >
          {!collapsed && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                marginBottom: 10,
                padding: "8px 8px",
                borderRadius: 10,
                background: "#f5f5f5",
                border: "1px solid #e5e5e5",
              }}
            >
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: "50%",
                  background: "#0a0a0a",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 12,
                  fontWeight: 700,
                  color: "#fff",
                  flexShrink: 0,
                }}
              >
                AD
              </div>
              <div style={{ minWidth: 0 }}>
                <p style={{ margin: 0, fontSize: 13, color: "#0a0a0a", fontWeight: 600 }}>
                  Admin User
                </p>
                <p style={{ margin: 0, fontSize: 11.5, color: "#737373" }}>
                  Front office
                </p>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            style={{
              width: "100%",
              background: "#f5f5f5",
              border: "1px solid #e5e5e5",
              borderRadius: 8,
              padding: "8px 0",
              cursor: "pointer",
              color: "#737373",
              fontSize: 12.5,
              fontWeight: 500,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
              fontFamily: "Figtree, system-ui, sans-serif",
              transition: "background 0.12s, color 0.12s",
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = "#f0f0f0";
              e.currentTarget.style.color = "#0a0a0a";
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = "#f5f5f5";
              e.currentTarget.style.color = "#737373";
            }}
          >
            <span style={{ fontSize: 14, lineHeight: 1 }} aria-hidden>
              {collapsed ? "»" : "«"}
            </span>
            {!collapsed && "Collapse"}
          </button>
        </div>
      </aside>

      <main style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", minWidth: 0 }}>
        {/* Utility bar only — page titles live in each page via PageHeader */}
        <header
          style={{
            background: "#ffffff",
            borderBottom: "1px solid #e5e5e5",
            padding: "0 28px",
            height: 52,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexShrink: 0,
            gap: 16,
          }}
        >
          <p
            style={{
              margin: 0,
              fontSize: 13,
              color: "#737373",
              fontWeight: 500,
            }}
          >
            {todayLabel}
            <span style={{ margin: "0 8px", color: "#d4d4d4" }}>·</span>
            Aundanao, Samal Island
          </p>

          <div style={{ display: "flex", alignItems: "center", gap: 12, flexShrink: 0 }}>
            <button
              type="button"
              aria-label="Notifications"
              style={{
                background: "#f5f5f5",
                border: "1px solid #e5e5e5",
                borderRadius: 10,
                cursor: "pointer",
                position: "relative",
                color: "#3d3d3d",
                padding: 0,
                width: 36,
                height: 36,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <svg width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              <span
                style={{
                  position: "absolute",
                  top: 7,
                  right: 8,
                  width: 7,
                  height: 7,
                  borderRadius: "50%",
                  background: "#1470af",
                  border: "1.5px solid #ffffff",
                }}
              />
            </button>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 9,
                padding: "3px 10px 3px 3px",
                borderRadius: 999,
                border: "1px solid #e5e5e5",
                background: "#ffffff",
              }}
            >
              <div
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: "50%",
                  background: "#0a0a0a",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 11,
                  fontWeight: 700,
                  color: "#fff",
                }}
              >
                AD
              </div>
              <span style={{ fontSize: 13, color: "#0a0a0a", fontWeight: 600 }}>Admin</span>
            </div>
          </div>
        </header>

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
