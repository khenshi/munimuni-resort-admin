"use client";

import { Bell, CheckCheck, LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { ApiRequestError } from "@/lib/api";
import {
  getNotificationUnreadCount,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/notifications/notifications-api";
import type { NotificationItem } from "@/lib/notifications/types";

const POLL_INTERVAL = 30_000;
type NotificationErrorSource = "count" | "list" | "action";
type NotificationError = {
  message: string;
  source: NotificationErrorSource;
  recoverable: boolean;
};

function errorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError)) {
    return "Notifications could not be loaded. Please try again.";
  }
  if (error.status === 403) {
    return "Change your password before viewing notifications.";
  }
  if (error.status === 429) {
    return "Too many requests. Please try again later.";
  }
  if (error.status === 503) {
    return "Notifications are temporarily unavailable.";
  }
  return error.message;
}

function notificationError(
  error: unknown,
  source: NotificationErrorSource,
): NotificationError {
  return {
    message: errorMessage(error),
    source,
    recoverable:
      !(error instanceof ApiRequestError) ||
      error.status === 0 ||
      error.status >= 500,
  };
}

function clearRecoveredError(
  current: NotificationError | null,
): NotificationError | null {
  return current?.recoverable && current.source !== "action" ? null : current;
}

function notificationTime(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}

function notificationPath(item: NotificationItem): string {
  const resourceId = encodeURIComponent(item.resourceId);
  switch (item.resourceType) {
    case "BOOKING_CHANGE":
      return `/booking-changes?notification=${resourceId}`;
    case "RESERVATION":
      return `/bookings?reservationId=${resourceId}`;
    case "PAYMENT_SUBMISSION":
      return `/payment-management?view=proofs&notification=${resourceId}`;
    case "BOOKING_PAYMENT_REQUEST":
      return `/payment-management?view=booking-requests&notification=${resourceId}`;
    case "EQUIPMENT_RENTAL":
      return `/equipment/rentals?notification=${resourceId}`;
    case "HOUSEKEEPING_TASK":
      return `/housekeeping?taskId=${resourceId}`;
    case "DUTY_ROSTER":
    case "STAFF_LEAVE":
      return `/my-hris?notification=${resourceId}`;
  }
}

export function NotificationsMenu() {
  const { status, user } = useAuth();
  const router = useRouter();
  const accountId = user?.id ?? null;
  const authenticated = status === "authenticated" && Boolean(accountId);
  const [open, setOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [workingId, setWorkingId] = useState<string | null>(null);
  const [error, setError] = useState<NotificationError | null>(null);
  const countSequence = useRef(0);
  const listSequence = useRef(0);
  const lifecycleGeneration = useRef(0);

  const loadCount = useCallback(async () => {
    if (!authenticated) return;
    const request = ++countSequence.current;
    try {
      const result = await getNotificationUnreadCount();
      if (request === countSequence.current) {
        setUnreadCount(result.unreadCount);
        setError(clearRecoveredError);
      }
    } catch (caught) {
      if (request === countSequence.current) {
        if (
          caught instanceof ApiRequestError &&
          [401, 403].includes(caught.status)
        ) {
          setItems([]);
          setUnreadCount(0);
        }
        setError(notificationError(caught, "count"));
      }
    }
  }, [authenticated]);

  const loadList = useCallback(async () => {
    if (!authenticated) return;
    const request = ++listSequence.current;
    setLoadingList(true);
    setError(null);
    try {
      const result = await listNotifications({ page: 1, limit: 20 });
      if (request === listSequence.current) {
        setItems(result.data);
        setError(clearRecoveredError);
      }
    } catch (caught) {
      if (request === listSequence.current) {
        if (
          caught instanceof ApiRequestError &&
          [401, 403].includes(caught.status)
        ) {
          setItems([]);
          setUnreadCount(0);
        }
        setError(notificationError(caught, "list"));
      }
    } finally {
      if (request === listSequence.current) setLoadingList(false);
    }
  }, [authenticated]);

  useEffect(() => {
    lifecycleGeneration.current += 1;
    countSequence.current += 1;
    listSequence.current += 1;
    setItems([]);
    setUnreadCount(0);
    setError(null);
    setOpen(false);
    setWorkingId(null);
    if (!authenticated) return;

    void loadCount();
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void loadCount();
    }, POLL_INTERVAL);
    return () => {
      lifecycleGeneration.current += 1;
      window.clearInterval(interval);
    };
  }, [accountId, authenticated, loadCount]);

  useEffect(() => {
    if (!authenticated) return;
    function refreshOnReturn() {
      if (document.visibilityState !== "visible") return;
      void loadCount();
      if (open) void loadList();
    }
    document.addEventListener("visibilitychange", refreshOnReturn);
    window.addEventListener("focus", refreshOnReturn);
    return () => {
      document.removeEventListener("visibilitychange", refreshOnReturn);
      window.removeEventListener("focus", refreshOnReturn);
    };
  }, [authenticated, loadCount, loadList, open]);

  useEffect(() => {
    if (open) void loadList();
  }, [loadList, open]);

  async function readNotification(item: NotificationItem) {
    const generation = lifecycleGeneration.current;
    setWorkingId(item.id);
    try {
      if (!item.readAt) await markNotificationRead(item.id);
      if (generation !== lifecycleGeneration.current || !authenticated) return;
      setOpen(false);
      router.push(notificationPath(item));
      await Promise.all([loadCount(), loadList()]);
    } catch (caught) {
      setError(notificationError(caught, "action"));
    } finally {
      setWorkingId(null);
    }
  }

  async function readAll() {
    const generation = lifecycleGeneration.current;
    setWorkingId("all");
    try {
      await markAllNotificationsRead();
      if (generation !== lifecycleGeneration.current || !authenticated) return;
      await Promise.all([loadCount(), loadList()]);
    } catch (caught) {
      setError(notificationError(caught, "action"));
    } finally {
      setWorkingId(null);
    }
  }

  if (!authenticated) return null;

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        aria-expanded={open}
        aria-controls="notifications-panel"
        onClick={() => setOpen((value) => !value)}
        className="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-background hover:text-foreground focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30"
      >
        <Bell aria-hidden="true" className="h-4.5 w-4.5" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-4 rounded-full bg-destructive px-1 text-center text-[9px] leading-4 font-bold text-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          id="notifications-panel"
          role="dialog"
          aria-label="Notifications"
          className="absolute top-full right-0 z-50 mt-2 flex max-h-[min(70vh,520px)] w-[min(92vw,390px)] flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-[0_12px_32px_rgba(0,0,0,0.12)]"
        >
          <header className="flex items-center justify-between gap-3 border-b border-border-soft px-4 py-3">
            <div>
              <h2 className="m-0 text-sm font-semibold text-foreground">
                Notifications
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Your staff inbox
              </p>
            </div>
            <button
              type="button"
              disabled={workingId === "all" || unreadCount === 0}
              onClick={() => void readAll()}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCheck aria-hidden="true" className="h-3.5 w-3.5" />
              Mark all read
            </button>
          </header>

          {error && (
            <p
              role="alert"
              className="border-b border-border-soft px-4 py-3 text-sm text-destructive"
            >
              {error.message}
            </p>
          )}

          <div className="min-h-0 overflow-y-auto">
            {loadingList ? (
              <div className="flex items-center justify-center gap-2 px-4 py-10 text-sm text-muted-foreground">
                <LoaderCircle
                  aria-hidden="true"
                  className="h-4 w-4 animate-spin motion-reduce:animate-none"
                />
                Loading notifications…
              </div>
            ) : items.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-muted-foreground">
                No notifications yet.
              </p>
            ) : (
              <ul className="m-0 list-none divide-y divide-border-soft p-0">
                {items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      disabled={workingId === item.id}
                      onClick={() => void readNotification(item)}
                      className={`block w-full cursor-pointer px-4 py-3 text-left transition-colors hover:bg-background focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-primary/30 disabled:cursor-wait ${item.readAt ? "bg-surface" : "bg-primary-soft/35"}`}
                    >
                      <div className="flex items-start gap-2">
                        <span
                          aria-hidden="true"
                          className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.readAt ? "bg-border" : "bg-primary"}`}
                        />
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-foreground">
                            {item.title}
                          </span>
                          <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                            {item.message}
                          </span>
                          <span className="mt-1.5 block text-[11px] text-muted-foreground">
                            {notificationTime(item.createdAt)}
                          </span>
                        </span>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
