"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "@/components/auth/auth-provider";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { listBookingChangeRequests } from "@/lib/booking-changes/booking-changes-api";

type Count = number | "loading" | "unavailable";
const initial: Count = "loading";
const Context = createContext<Count>(initial);

export const useBookingChangeCount = () => useContext(Context);

export function BookingChangeCountProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { user } = useAuth();
  const allowed = hasPermission(user, permissions.reservationsReviewRequests);
  const [state, setState] = useState<{
    owner: typeof user;
    count: Count;
  } | null>(null);

  useEffect(() => {
    if (!allowed) {
      setState(null);
      return;
    }
    let sequence = 0;
    let disposed = false;

    async function refresh() {
      const request = ++sequence;
      try {
        const result = await listBookingChangeRequests({
          status: "PENDING",
          page: 1,
          limit: 1,
        });
        if (disposed || request !== sequence) return;
        setState({ owner: user, count: result.total });
      } catch {
        if (disposed || request !== sequence) return;
        setState({ owner: user, count: "unavailable" });
      }
    }

    const update = () => {
      if (document.visibilityState !== "hidden") void refresh();
    };

    void refresh();
    const timer = window.setInterval(update, 60000);
    window.addEventListener("focus", update);
    window.addEventListener("booking-changes-changed", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      disposed = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
      window.removeEventListener("booking-changes-changed", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [allowed, user]);

  return (
    <Context.Provider value={state?.owner === user ? state.count : initial}>
      {children}
    </Context.Provider>
  );
}
