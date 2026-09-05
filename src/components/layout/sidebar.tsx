"use client";

import Image from "next/image";
import Link from "next/link";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useAuth } from "@/components/auth/auth-provider";
import { navigation, type Page } from "@/config/navigation";
import { canAccess, hasAnyPermission } from "@/lib/auth/permissions";

interface SidebarProps {
  page: Page;
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen: boolean;
  onMobileClose: () => void;
}

export function Sidebar({
  page,
  collapsed,
  onToggle,
  mobileOpen,
  onMobileClose,
}: SidebarProps) {
  const { user } = useAuth();
  const visibleGroups = navigation
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        const hasRequiredPermission = item.permission
          ? canAccess(user, item.permission, item.requiredRole)
          : item.anyOf
            ? hasAnyPermission(user, item.anyOf) &&
              (item.requiredRole === undefined ||
                user?.role === item.requiredRole)
            : true;

        return hasRequiredPermission;
      }),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={onMobileClose}
          className="fixed inset-0 z-30 cursor-pointer bg-black/40 md:hidden"
        />
      )}
      <aside
        className={`${mobileOpen ? "flex" : "hidden"} fixed inset-y-0 left-0 z-40 w-63 shrink-0 flex-col overflow-hidden border-r border-border bg-surface transition-[width] duration-200 md:static md:flex ${
          collapsed ? "md:w-19" : "md:w-63"
        }`}
      >
        <div
          className={`flex min-h-18 items-center justify-start gap-3 border-b border-border px-4 py-[18px] ${
            collapsed ? "md:justify-center md:gap-0 md:px-3" : ""
          }`}
        >
          <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full bg-surface shadow-[0_0_0_1px_var(--color-border)]">
            <Image
              src="/logo.png"
              alt="Muni-Muni Beach Resort"
              width={40}
              height={40}
              className="h-full w-full object-cover"
              priority
            />
          </div>
          <div className={`min-w-0 ${collapsed ? "md:hidden" : ""}`}>
            <p className="m-0 text-[14.5px] leading-[1.2] font-bold tracking-[-0.01em] text-foreground">
              Muni-Muni
            </p>
            <p className="mt-0.5 mb-0 text-[11px] font-medium tracking-[0.02em] text-muted-foreground">
              Beach Resort · PMS
            </p>
          </div>
        </div>

        <nav
          aria-label="Main"
          className={`flex-1 overflow-y-auto overflow-x-hidden px-3 py-3.5 ${
            collapsed ? "md:px-2.5 md:py-3" : ""
          }`}
        >
          {visibleGroups.map((group) => (
            <div
              key={group.label || "root"}
              className={group.label ? "mb-2.5" : "mb-1"}
            >
              {group.label && (
                <p
                  className={`mx-2 mt-3.5 mb-1.5 text-[10.5px] font-semibold tracking-[0.08em] text-muted-foreground uppercase ${collapsed ? "md:hidden" : ""}`}
                >
                  {group.label}
                </p>
              )}
              {collapsed && group.label && (
                <div className="mx-1.5 my-2.5 hidden h-px bg-border md:block" />
              )}
              <div className="flex flex-col gap-0.5">
                {group.items.map((item) => {
                  const active = page === item.key;
                  const Icon = item.icon;

                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      onClick={onMobileClose}
                      title={item.label}
                      aria-current={active ? "page" : undefined}
                      className={`flex w-full items-center justify-start gap-[11px] rounded-[10px] px-3 py-[9px] no-underline transition-colors duration-150 ${
                        collapsed
                          ? "md:justify-center md:gap-0 md:px-0 md:py-[11px]"
                          : ""
                      } ${active ? "bg-primary-soft" : "bg-transparent hover:bg-background"}`}
                    >
                      <Icon
                        aria-hidden="true"
                        className={`h-[18px] w-[18px] shrink-0 ${
                          active ? "text-primary" : "text-muted-foreground"
                        }`}
                        strokeWidth={1.7}
                      />
                      <span
                        className={`whitespace-nowrap text-[13.5px] tracking-[-0.01em] ${collapsed ? "md:hidden" : ""} ${
                          active
                            ? "font-semibold text-foreground"
                            : "font-medium text-foreground-soft"
                        }`}
                      >
                        {item.label}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="hidden border-t border-border p-3 md:block">
          <button
            type="button"
            onClick={onToggle}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-background py-2 font-body text-[12.5px] font-medium text-muted-foreground transition-colors duration-150 hover:bg-border-soft hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30"
          >
            {collapsed ? (
              <PanelLeftOpen aria-hidden="true" size={16} />
            ) : (
              <PanelLeftClose aria-hidden="true" size={16} />
            )}
            {!collapsed && <span>Collapse</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
