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
import { listStaffBookingPaymentRequests } from "@/lib/booking-payments/booking-payments-api";
import { listPaymentSubmissions } from "@/lib/payments/payment-submissions-api";

type Count = number | "loading" | "unavailable";
type Counts = { booking: Count; balance: Count; total: Count };
const initial: Counts = {
  booking: "loading",
  balance: "loading",
  total: "loading",
};
const Context = createContext<Counts>(initial);
export const usePaymentReviewCounts = () => useContext(Context);

export function PaymentReviewCountsProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { user } = useAuth();
  const allowed = hasPermission(user, permissions.paymentsReview);
  const [state, setState] = useState<{
    owner: typeof user;
    counts: Counts;
  } | null>(null);
  useEffect(() => {
    if (!allowed) return;
    let sequence = 0;
    let disposed = false;
    async function refresh() {
      const request = ++sequence;
      const results = await Promise.allSettled([
        listStaffBookingPaymentRequests({
          status: "PENDING_REVIEW",
          page: 1,
          limit: 1,
        }),
        listPaymentSubmissions({ status: "PENDING", page: 1, limit: 1 }),
      ]);
      if (disposed || request !== sequence) return;
      const booking: Count =
        results[0].status === "fulfilled"
          ? results[0].value.pagination.total
          : "unavailable";
      const balance: Count =
        results[1].status === "fulfilled"
          ? results[1].value.pagination.total
          : "unavailable";
      setState({
        owner: user,
        counts: {
          booking,
          balance,
          total:
            typeof booking === "number" && typeof balance === "number"
              ? booking + balance
              : "unavailable",
        },
      });
    }
    const update = () => {
      if (document.visibilityState !== "hidden") void refresh();
    };
    void refresh();
    const timer = window.setInterval(update, 60000);
    window.addEventListener("focus", update);
    window.addEventListener("payment-reviews-changed", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      disposed = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
      window.removeEventListener("payment-reviews-changed", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [allowed, user]);
  return (
    <Context.Provider value={state?.owner === user ? state.counts : initial}>
      {children}
    </Context.Provider>
  );
}

export function ReviewCount({ value }: { value: Count }) {
  const label =
    typeof value === "number"
      ? `${value} receipts awaiting review`
      : value === "loading"
        ? "Loading pending receipt count"
        : "Pending receipt count unavailable";
  return (
    <span
      title={label}
      aria-label={label}
      className="inline-flex min-w-5 items-center justify-center rounded-full bg-primary-soft px-1.5 py-0.5 text-[11px] font-semibold text-primary"
    >
      {typeof value === "number" ? value : value === "loading" ? "\u2026" : "?"}
    </span>
  );
}
