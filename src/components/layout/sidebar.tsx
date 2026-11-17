"use client";

import { ReviewCount, usePaymentReviewCounts } from "./payment-review-counts";
import { useBookingChangeCount } from "./booking-change-count";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { navigation, type Page } from "@/config/navigation";
import { canAccess, hasAnyPermission } from "@/lib/auth/permissions";
import { useNavigationGuard } from "./navigation-guard";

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
  const pathname = usePathname();
  const router = useRouter();
  const { requestNavigation } = useNavigationGuard();
  const counts = usePaymentReviewCounts();
  const pendingBookingChanges = useBookingChangeCount();
  const isCollapsed = collapsed && !mobileOpen;
  const [hoveredItem, setHoveredItem] = useState<{
    label: string;
    top: number;
    left: number;
  } | null>(null);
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
  const activeGroup = visibleGroups.find((group) =>
    group.items.some((item) => item.key === page),
  )?.label;
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>(
    () => (activeGroup ? { [activeGroup]: true } : {}),
  );

  useEffect(() => {
    if (!activeGroup) return;
    setExpandedGroups((current) => ({ ...current, [activeGroup]: true }));
  }, [activeGroup]);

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
          className={`flex min-h-18 items-center border-b border-border ${
            isCollapsed
              ? "justify-center px-3 py-[18px]"
              : "justify-start gap-3 px-4 py-[18px]"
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
          {!isCollapsed && (
            <div className="min-w-0">
              <p className="m-0 text-[14.5px] leading-[1.2] font-bold tracking-[-0.01em] text-foreground">
                Muni-Muni
              </p>
              <p className="mt-0.5 mb-0 text-[11px] font-medium tracking-[0.02em] text-muted-foreground">
                Beach Resort · PMS
              </p>
            </div>
          )}
        </div>

        <nav
          aria-label="Main"
          className={`flex-1 overflow-y-auto overflow-x-hidden ${
            isCollapsed ? "px-2.5 py-3" : "px-3 py-3.5"
          }`}
        >
          {visibleGroups.map((group) => (
            <div
              key={group.label || "root"}
              className={group.label ? "mb-2.5" : "mb-1"}
            >
              {group.label && !isCollapsed && (
                <button
                  type="button"
                  aria-expanded={expandedGroups[group.label] ?? true}
                  onClick={() =>
                    setExpandedGroups((current) => ({
                      ...current,
                      [group.label!]: !(current[group.label!] ?? true),
                    }))
                  }
                  className="mx-1 mt-3.5 mb-1 flex w-[calc(100%-0.5rem)] cursor-pointer items-center justify-between rounded-md px-1 text-left text-[10.5px] font-semibold tracking-[0.08em] text-muted-foreground uppercase transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30"
                >
                  <span>{group.label}</span>
                  <ChevronDown
                    aria-hidden="true"
                    size={14}
                    className={`transition-transform duration-150 ${(expandedGroups[group.label] ?? true) ? "rotate-0" : "-rotate-90"}`}
                  />
                </button>
              )}
              {isCollapsed && group.label && (
                <div className="mx-1.5 my-2.5 h-px bg-border" />
              )}
              <div
                className={`flex flex-col gap-0.5 ${group.label && !isCollapsed && !(expandedGroups[group.label] ?? true) ? "hidden" : ""}`}
              >
                {group.items.map((item) => {
                  const active = page === item.key;
                  const Icon = item.icon;

                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      onClick={onMobileClose}
                      onNavigate={(event) => {
                        if (pathname === item.href) return;
                        if (
                          requestNavigation(() => {
                            router.push(item.href);
                          })
                        )
                          event.preventDefault();
                      }}
                      aria-label={isCollapsed ? item.label : undefined}
                      aria-current={active ? "page" : undefined}
                      onMouseEnter={(event) => {
                        if (!isCollapsed) return;
                        const bounds =
                          event.currentTarget.getBoundingClientRect();
                        setHoveredItem({
                          label: item.label,
                          top: bounds.top + bounds.height / 2,
                          left: bounds.right + 8,
                        });
                      }}
                      onMouseLeave={() => setHoveredItem(null)}
                      onFocus={(event) => {
                        if (!isCollapsed) return;
                        const bounds =
                          event.currentTarget.getBoundingClientRect();
                        setHoveredItem({
                          label: item.label,
                          top: bounds.top + bounds.height / 2,
                          left: bounds.right + 8,
                        });
                      }}
                      onBlur={() => setHoveredItem(null)}
                      className={`relative flex w-full items-center rounded-[10px] no-underline transition-colors duration-150 ${
                        isCollapsed
                          ? "justify-center px-0 py-[11px]"
                          : "justify-start gap-[11px] px-3 py-[9px]"
                      } ${active ? "bg-primary-soft" : "bg-transparent hover:bg-background"}`}
                    >
                      <Icon
                        aria-hidden="true"
                        className={`h-[18px] w-[18px] shrink-0 ${
                          active ? "text-primary" : "text-muted-foreground"
                        }`}
                        strokeWidth={1.7}
                      />
                      {item.key === "booking-changes" && isCollapsed && (
                        <span className="pointer-events-none absolute top-0 right-1 rounded-full ring-2 ring-surface">
                          <ReviewCount
                            value={pendingBookingChanges}
                            itemLabel="booking changes pending"
                            hideZero
                          />
                        </span>
                      )}
                      {item.key === "payment-management" && isCollapsed && (
                        <span className="pointer-events-none absolute top-0 right-1 rounded-full ring-2 ring-surface">
                          <ReviewCount
                            value={counts.total}
                            itemLabel="payment review items awaiting action"
                          />
                        </span>
                      )}
                      {!isCollapsed && (
                        <span
                          className={`whitespace-nowrap text-[13.5px] tracking-[-0.01em] ${
                            active
                              ? "font-semibold text-foreground"
                              : "font-medium text-foreground-soft"
                          }`}
                        >
                          {item.label}
                        </span>
                      )}
                      {!isCollapsed && item.key === "payment-management" && (
                        <span className="ml-auto shrink-0">
                          <ReviewCount
                            value={counts.total}
                            itemLabel="payment review items awaiting action"
                          />
                        </span>
                      )}
                      {!isCollapsed && item.key === "booking-changes" && (
                        <span className="ml-auto shrink-0">
                          <ReviewCount
                            value={pendingBookingChanges}
                            itemLabel="booking changes pending"
                            hideZero
                          />
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div
          role="tooltip"
          aria-hidden="true"
          className={`pointer-events-none fixed z-50 -translate-y-1/2 rounded-md bg-foreground px-2.5 py-1.5 text-xs font-medium whitespace-nowrap text-background shadow-lg transition-[opacity,translate] duration-150 motion-reduce:transition-none ${
            hoveredItem && isCollapsed
              ? "translate-x-0 opacity-100"
              : "translate-x-1 opacity-0"
          }`}
          style={
            hoveredItem
              ? { top: hoveredItem.top, left: hoveredItem.left }
              : { top: 0, left: 0 }
          }
        >
          {hoveredItem?.label}
        </div>

        <div
          className={`hidden border-t border-border md:block ${isCollapsed ? "px-2.5 py-3" : "p-3"}`}
        >
          <button
            type="button"
            onClick={onToggle}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-border bg-background py-2 font-body text-[12.5px] font-medium text-muted-foreground transition-colors duration-150 hover:bg-border-soft hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30"
          >
            {isCollapsed ? (
              <PanelLeftOpen aria-hidden="true" size={16} />
            ) : (
              <PanelLeftClose aria-hidden="true" size={16} />
            )}
            {!isCollapsed && <span>Collapse</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
