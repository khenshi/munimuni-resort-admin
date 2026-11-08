"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Field, Select } from "@/components/ui";
import { listActivePaymentAccounts } from "@/lib/payment-accounts/payment-accounts-api";
import type {
  PublicPaymentAccount,
  ReceivingAccountSnapshot,
} from "@/lib/payment-accounts/types";

export function usePaymentAccountChoice(enabled: boolean) {
  const [accounts, setAccounts] = useState<PublicPaymentAccount[]>([]);
  const [selected, setSelected] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const current = ++generation.current;
    setLoading(true);
    setError(null);
    setSelected("");
    setLocked(false);
    try {
      const next = await listActivePaymentAccounts();
      if (generation.current === current) setAccounts(next);
    } catch {
      if (generation.current === current) {
        setAccounts([]);
        setError("Payment accounts could not be loaded. Try again.");
      }
    } finally {
      if (generation.current === current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    const requestGeneration = generation;
    if (enabled) void refresh();
    return () => {
      requestGeneration.current++;
    };
  }, [enabled, refresh]);
  return {
    accounts,
    selected,
    setSelected,
    loading,
    error,
    locked,
    setLocked,
    refresh,
    ready:
      !loading && !error && accounts.some((account) => account.id === selected),
  };
}

export function PaymentAccountChoice({
  choice,
  busy,
}: {
  choice: ReturnType<typeof usePaymentAccountChoice>;
  busy: boolean;
}) {
  return (
    <div className="mt-5 space-y-2">
      <Field label="Receiving account" required>
        <Select
          aria-label="Receiving account"
          value={choice.selected}
          disabled={busy || choice.loading || choice.locked}
          onChange={(event) => choice.setSelected(event.target.value)}
        >
          <option value="">
            {choice.loading ? "Loading accounts…" : "Select receiving account"}
          </option>
          {choice.accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.institution} · {account.accountName} ·{" "}
              {account.accountNumber}
            </option>
          ))}
        </Select>
      </Field>
      {choice.error && (
        <p role="alert" className="text-sm text-destructive">
          {choice.error}
        </p>
      )}
      {!choice.loading && !choice.error && !choice.accounts.length && (
        <p className="text-sm text-muted-foreground">
          No active receiving accounts. Approval is unavailable.
        </p>
      )}
      {choice.locked ? (
        <p className="text-xs text-muted-foreground">
          Retry approval with the same receiving account to recover an uncertain
          result.
        </p>
      ) : (
        <Button
          variant="secondary"
          size="sm"
          disabled={busy || choice.loading}
          onClick={() => void choice.refresh()}
        >
          Refresh accounts
        </Button>
      )}
    </div>
  );
}

export function ReceivingAccountHistory({
  snapshot,
}: {
  snapshot: ReceivingAccountSnapshot | null;
}) {
  return (
    <div className="mt-3 text-sm">
      <p className="text-xs text-muted-foreground">Saved receiving account</p>
      <p className="mt-1 wrap-anywhere">
        {snapshot
          ? `${snapshot.institution} · ${snapshot.accountName} · ${snapshot.accountNumber} · ${snapshot.method.replaceAll("_", " ")}`
          : "Not recorded"}
      </p>
    </div>
  );
}

export function PayoutAccountHistory({
  snapshot,
}: {
  snapshot: ReceivingAccountSnapshot | null;
}) {
  return (
    <div className="mt-3 text-sm">
      <p className="text-xs text-muted-foreground">Saved payout account</p>
      <p className="mt-1 wrap-anywhere">
        {snapshot
          ? `${snapshot.institution} Â· ${snapshot.accountName} Â· ${snapshot.accountNumber} Â· ${snapshot.method.replaceAll("_", " ")}`
          : "Not recorded"}
      </p>
    </div>
  );
}
