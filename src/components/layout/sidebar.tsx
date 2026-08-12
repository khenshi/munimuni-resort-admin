"use client";

import Image from "next/image";
import Link from "next/link";
import { HREF, PAGE_LABELS, groups, type Page } from "@/config/navigation";
import { NAV_ICONS } from "@/config/nav-icons";

interface SidebarProps {
  page: Page;
  collapsed: boolean;
  onToggle: () => void;
}

export function Sidebar({ page, collapsed, onToggle }: SidebarProps) {
  return (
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
          <div
            key={group.label || "root"}
            style={{ marginBottom: group.label ? 10 : 4 }}
          >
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
                      if (!active)
                        e.currentTarget.style.background = "transparent";
                    }}
                  >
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
                    <span
                      style={{
                        color: active ? "#1470af" : "#737373",
                        flexShrink: 0,
                        display: "flex",
                      }}
                      key="olk--bIM"
                    >
                      {NAV_ICONS[p]}
                    </span>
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
              <p
                style={{
                  margin: 0,
                  fontSize: 13,
                  color: "#0a0a0a",
                  fontWeight: 600,
                }}
              >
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
          onClick={() => onToggle()}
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
  );
}
