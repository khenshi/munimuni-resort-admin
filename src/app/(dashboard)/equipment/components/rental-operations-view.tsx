"use client";
import {
  ActionPill,
  ActionButton,
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
  TruncatedText,
  TablePagination,
  DEFAULT_PAGE_SIZE,
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  StatusBadge,
} from "@/components/ui";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/components/auth/auth-provider";

import { ApiRequestError } from "@/lib/api";
import {
  getIdempotencyAttempt,
  type IdempotencyAttempt,
} from "@/lib/api/idempotency";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { listEquipmentTypes } from "@/lib/equipment/equipment-api";
import {
  getReservation,
  listReservations,
} from "@/lib/reservations/reservations-api";
import { listActiveStaffPaymentAccounts } from "@/lib/payment-accounts/payment-accounts-api";
import type { StaffPaymentAccount } from "@/lib/payment-accounts/types";
import {
  paymentRuleErrors,
  requiresPaymentReference,
  usesPaymentAccount,
} from "@/lib/payments/payment-rules";
import {
  addRentalCharge,
  extendRental,
  getRental,
  getRentalAvailability,
  issueRental,
  listRentals,
  recordRentalPayment,
  returnRental,
  voidRentalPayment,
} from "@/lib/rentals/rentals-api";
import type {
  EquipmentRental,
  RentalAvailability,
  RentalPaymentMethod,
  RentalRate,
  RentalStatus,
} from "@/lib/rentals/types";
import type {
  EquipmentAssetCondition,
  EquipmentPricingMode,
} from "@/lib/equipment/types";
import { EquipmentSectionNav } from "./equipment-section-nav";
import { useRentalGuests } from "./use-rental-guests";

const methods: RentalPaymentMethod[] = [
  "CASH",
  "BANK_TRANSFER",
  "E_WALLET",
  "CARD",
  "OTHER",
];
const conditions: EquipmentAssetCondition[] = ["GOOD", "DAMAGED"];
function usesRentalPeriods(
  pricingMode: EquipmentPricingMode | null | undefined,
) {
  return pricingMode === "PER_INTERVAL" || pricingMode === "PER_HOUR";
}
function estimatedRentalCost(
  rate: RentalRate | null | undefined,
  quantity: number,
  blocks: number,
) {
  if (
    !rate ||
    !Number.isFinite(Number(rate.price)) ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    !Number.isInteger(blocks) ||
    blocks < 1
  )
    return null;
  const billableBlocks = usesRentalPeriods(rate.pricingMode) ? blocks : 1;
  return (Number(rate.price) * quantity * billableBlocks).toFixed(2);
}
function money(value: string) {
  return `₱${Number(value).toLocaleString("en-PH", { minimumFractionDigits: 2 })}`;
}
function sanitizeMoneyInput(value: string): string {
  const [whole = "", decimals] = value.replace(/[^\d.]/g, "").split(".");
  return decimals === undefined ? whole : `${whole}.${decimals.slice(0, 2)}`;
}
function formatMoneyInput(value: string): string {
  const sanitized = sanitizeMoneyInput(value);
  if (!sanitized) return "";
  const [whole = "", decimals = ""] = sanitized.split(".");
  const normalizedWhole = whole.replace(/^0+(?=\d)/, "") || "0";
  return `${normalizedWhole}.${decimals.padEnd(2, "0")}`;
}
function dateTime(value: string) {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}
function message(error: unknown) {
  if (!(error instanceof ApiRequestError))
    return "The rental request could not be completed.";
  if (error.status === 403)
    return "You do not have permission to perform this rental action.";
  if (error.status === 409 && error.message === "Outside rental operating hours")
    return "Equipment cannot be issued outside rental operating hours.";
  if (
    error.status === 409 &&
    error.message === "Settle outstanding rental charges before extending"
  )
    return "This rental has an outstanding balance. Settle it before extending the rental.";
  if (error.status === 409)
    return `${error.message} Rental details were refreshed; review current capacity, rate, and status.`;
  return error.message;
}

export function RentalOperationsView() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const notificationId = searchParams?.get("notification") ?? null;
  const canIssue = hasPermission(user, permissions.rentalsIssue);
  const [status, setStatus] = useState<"" | RentalStatus>("ISSUED");
  const [overdue, setOverdue] = useState<"" | "true" | "false">("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<EquipmentRental[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [pages, setPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<EquipmentRental | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [issueOpen, setIssueOpen] = useState(false);
  const canReadReservations = hasPermission(user, permissions.reservationsRead);
  const { names, retryNames } = useRentalGuests(items, canReadReservations);
  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listRentals({
        status: status || undefined,
        overdue: overdue ? overdue === "true" : undefined,
        search: search || undefined,
        page,
        limit: pageSize,
      });
      setItems(result.data);
      setPages(result.pagination.totalPages);
      setTotal(result.pagination.total);
    } catch (caught) {
      setError(message(caught));
    } finally {
      setLoading(false);
    }
  }, [overdue, page, pageSize, search, status]);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    if (!notificationId) return;
    let active = true;
    void getRental(notificationId)
      .then((rental) => {
        if (active) setSelected(rental);
      })
      .catch((caught) => {
        if (active) setError(message(caught));
      });
    return () => {
      active = false;
    };
  }, [notificationId]);
  async function open(item: EquipmentRental) {
    try {
      setSelected(await getRental(item.id));
    } catch (caught) {
      setError(message(caught));
    }
  }
  return (
    <div>
      <PageHeader
        title="Rental Equipment"
        description="Issue equipment, track active rentals, and manage returns and payments."
      />
      <EquipmentSectionNav
        active="rentals"
        actions={
          canIssue && (
            <Button onClick={() => setIssueOpen(true)}>Issue equipment</Button>
          )
        }
      />
      <Card className="mb-4">
        <form
          className="grid gap-3 md:grid-cols-[repeat(3,minmax(0,1fr))_auto]"
          onSubmit={(event) => {
            event.preventDefault();
            setPage(1);
            setSearch(searchInput.trim());
          }}
        >
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Rental reference"
            aria-label="Search rentals"
          />
          <select
            value={status}
            onChange={(e) => {
              setPage(1);
              setStatus(e.target.value as "" | RentalStatus);
            }}
            className="rounded-[9px] border border-border bg-surface px-3"
          >
            <option value="">All statuses</option>
            <option value="ISSUED">Issued</option>
            <option value="RETURNED">Returned</option>
          </select>
          <select
            value={overdue}
            disabled={status === "RETURNED"}
            onChange={(e) => {
              setPage(1);
              setOverdue(e.target.value as typeof overdue);
            }}
            className="rounded-[9px] border border-border bg-surface px-3"
          >
            <option value="">All due states</option>
            <option value="true">Overdue</option>
            <option value="false">Within paid time</option>
          </select>
          <Button
            type="submit"
            variant="primary"
            className="justify-self-start justify-center"
          >
            Search
          </Button>
        </form>
      </Card>
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-lg bg-destructive-soft px-4 py-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      <Card>
        {loading ? (
          <p className="py-20 text-center text-sm text-muted-foreground">
            Loading rentals…
          </p>
        ) : items.length === 0 ? (
          <EmptyState
            title="No rentals found"
            description="No equipment rentals match the current queue."
          />
        ) : (
          <>
            <div className="min-w-0">
              <Table
                label="Rentals"
                columns={[
                  { width: 230 },
                  { width: 180 },
                  { width: 260 },
                  { width: 120 },
                  { width: 190 },
                  { width: 150 },
                  { width: 60, fixed: true },
                ]}
              >
                <TableHeader>
                  <TableRow>
                    <TableHead>Reference</TableHead>
                    <TableHead>Guest</TableHead>
                    <TableHead>Equipment</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Due</TableHead>
                    <TableHead numeric>Payment</TableHead>
                    <TableHead sticky>Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell className="font-semibold">
                        <span className="[overflow-wrap:anywhere]">
                          {item.reference}
                        </span>
                      </TableCell>
                      <TableCell>
                        {!canReadReservations ? (
                          <span className="text-xs text-muted-foreground">
                            Reservation access required
                          </span>
                        ) : names[item.reservationId] === undefined ? (
                          <span className="text-xs text-muted-foreground">
                            Loading guest…
                          </span>
                        ) : names[item.reservationId] === null ? (
                          <div className="text-xs text-muted-foreground">
                            <span>Guest unavailable</span>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={retryNames}
                            >
                              Retry names
                            </Button>
                          </div>
                        ) : (
                          <TruncatedText>
                            {names[item.reservationId]}
                          </TruncatedText>
                        )}
                      </TableCell>
                      <TableCell>
                        <TruncatedText>
                          {item.quantity} × {item.equipmentTypeName}
                        </TruncatedText>
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          tone={
                            item.status === "RETURNED"
                              ? "success"
                              : Date.parse(item.dueAt) <= Date.now()
                                ? "danger"
                                : "info"
                          }
                        >
                          {item.status === "ISSUED" &&
                          Date.parse(item.dueAt) <= Date.now()
                            ? "OVERDUE"
                            : item.status}
                        </StatusBadge>
                      </TableCell>
                      <TableCell>{dateTime(item.dueAt)}</TableCell>
                      <TableCell numeric>
                        <StatusBadge
                          tone={
                            /^0+(?:\.0+)?$/.test(item.paymentSummary.balanceDue)
                              ? "success"
                              : "warning"
                          }
                        >
                          {/^0+(?:\.0+)?$/.test(item.paymentSummary.balanceDue)
                            ? "Paid"
                            : "Balance due"}
                        </StatusBadge>
                        <span className="mt-1 block text-xs text-muted-foreground">
                          {money(item.paymentSummary.balanceDue)} due
                        </span>
                      </TableCell>
                      <TableCell sticky>
                        <ActionPill>
                          <ActionButton
                            action="review"
                            size="sm"
                            onClick={() => void open(item)}
                          >
                            Review
                          </ActionButton>
                        </ActionPill>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )}
        {!loading && !error && (
          <TablePagination
            pageSize={pageSize}
            onPageSizeChange={(size) => {
              setPage(1);
              setPageSize(size);
            }}
            page={page}
            totalPages={pages}
            total={total}
            count={items.length}
            disabled={loading}
            onPageChange={setPage}
          />
        )}
      </Card>
      {selected && (
        <RentalDialog
          rental={selected}
          onClose={() => setSelected(null)}
          onUpdated={(rental) => {
            setSelected(rental);
            void load();
          }}
        />
      )}
      {issueOpen && (
        <IssueDialog
          onClose={() => setIssueOpen(false)}
          onIssued={(rental) => {
            setIssueOpen(false);
            setSelected(rental);
            void load();
          }}
        />
      )}
    </div>
  );
}

function RentalDialog({
  rental,
  onClose,
  onUpdated,
}: {
  rental: EquipmentRental;
  onClose: () => void;
  onUpdated: (rental: EquipmentRental) => void;
}) {
  const { user } = useAuth();
  const [action, setAction] = useState<
    "return" | "charge" | "payment" | "extend" | "void" | null
  >(null);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [method, setMethod] = useState<RentalPaymentMethod>("CASH");
  const [paymentAccounts, setPaymentAccounts] = useState<StaffPaymentAccount[]>(
    [],
  );
  const [paymentAccountId, setPaymentAccountId] = useState("");
  const [externalReference, setExternalReference] = useState("");
  const [paymentAccountsError, setPaymentAccountsError] = useState<
    string | null
  >(null);
  const [blocks, setBlocks] = useState(1);
  const [damaged, setDamaged] = useState(0);
  const [conditionsByAsset, setConditions] = useState<
    Record<string, EquipmentAssetCondition>
  >(
    Object.fromEntries(
      rental.equipmentAssetIds.map((id) => [
        id,
        "GOOD" as EquipmentAssetCondition,
      ]),
    ),
  );
  const [paymentId, setPaymentId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conflictNotice, setConflictNotice] = useState<string | null>(null);
  const attempts = useRef<Record<string, IdempotencyAttempt | null>>({});
  const extensionRate = rental.charges.findLast(
    (charge) => charge.rateSnapshot,
  )?.rateSnapshot;
  const extensionUsesPeriods = usesRentalPeriods(extensionRate?.pricingMode);
  const extensionBlocks = extensionUsesPeriods ? blocks : 1;
  const extensionCost = estimatedRentalCost(
    extensionRate,
    extensionRate?.quantity ?? 0,
    extensionBlocks,
  );
  const extensionBalanceDue = formatMoneyInput(rental.paymentSummary.balanceDue);
  const hasExtensionBalance = extensionBalanceDue !== "0.00";
  const normalizedExtensionPayment = formatMoneyInput(amount);
  const extensionPaymentExceedsCost =
    action === "extend" &&
    Boolean(normalizedExtensionPayment) &&
    extensionCost !== null &&
    BigInt(normalizedExtensionPayment.replace(".", "")) >
      BigInt(extensionCost.replace(".", ""));
  const permission =
    action === "return"
      ? permissions.rentalsReturn
      : action === "charge"
        ? permissions.rentalsCharges
        : action === "void"
          ? permissions.rentalsVoidPayment
          : permissions.rentalsPayments;
  const matchingPaymentAccounts = paymentAccounts.filter(
    (account) => account.isActive && account.method === method,
  );
  useEffect(() => {
    if (action !== "payment" && action !== "extend") return;
    let alive = true;
    void listActiveStaffPaymentAccounts()
      .then((accounts) => {
        if (!alive) return;
        setPaymentAccounts(accounts);
        setPaymentAccountsError(null);
      })
      .catch((caught: unknown) => {
        if (!alive) return;
        setPaymentAccounts([]);
        setPaymentAccountsError(
          caught instanceof ApiRequestError
            ? caught.message
            : "Payment accounts could not be loaded. Try again.",
        );
      });
    return () => {
      alive = false;
    };
  }, [action]);
  function changePaymentMethod(next: RentalPaymentMethod) {
    setMethod(next);
    setPaymentAccountId("");
    if (next === "CASH") setExternalReference("");
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!action) return;
    const normalizedAmount =
      action === "payment"
        ? formatMoneyInput(rental.paymentSummary.balanceDue)
        : action === "extend" || action === "charge"
          ? formatMoneyInput(amount)
          : amount;
    if (action === "extend" && hasExtensionBalance) {
      setError(
        `This rental has an outstanding balance of ${money(extensionBalanceDue)}. Settle it before extending the rental.`,
      );
      return;
    }
    if (action === "payment" || action === "extend") {
      const validation = paymentRuleErrors({
        method,
        paymentAccountId,
        externalReference,
      });
      if (Object.keys(validation).length) {
        setError(Object.values(validation)[0]);
        return;
      }
    }
    if (action === "extend") {
      if (!extensionCost) {
        setError(
          "The extension cost could not be calculated. Refresh the rental and try again.",
        );
        return;
      }
      if (
        BigInt(normalizedAmount.replace(".", "")) >
        BigInt(extensionCost.replace(".", ""))
      ) {
        setError(
          `Payment for additional rental time cannot exceed the expected extension cost of ${money(extensionCost)}.`,
        );
        return;
      }
    }
    const payload = {
      action,
      amount: normalizedAmount,
      reason,
      note,
      method,
      blocks,
      damaged,
      conditionsByAsset,
      paymentId,
      dueAt: rental.dueAt,
    };
    const fingerprint = JSON.stringify(payload);
    const attempt = getIdempotencyAttempt(
      attempts.current[action],
      fingerprint,
    );
    attempts.current[action] = attempt;
    setBusy(true);
    setError(null);
    setConflictNotice(null);
    try {
      let updated: EquipmentRental;
      if (action === "return")
        updated = await returnRental(rental.id, {
          assetConditions:
            rental.trackingMode === "INDIVIDUAL"
              ? rental.equipmentAssetIds.map((id) => ({
                  equipmentAssetId: id,
                  condition: conditionsByAsset[id],
                }))
              : [],
          damagedQuantity: rental.trackingMode === "QUANTITY" ? damaged : 0,
          note: note.trim() || null,
          idempotencyKey: attempt.key,
        });
      else if (action === "charge")
        updated = await addRentalCharge(rental.id, {
          amount: normalizedAmount,
          reason: reason.trim(),
          idempotencyKey: attempt.key,
        });
      else if (action === "payment")
        updated = await recordRentalPayment(rental.id, {
          amount: normalizedAmount,
          method,
          ...(usesPaymentAccount(method) && { paymentAccountId }),
          ...(method !== "CASH" && {
            externalReference: externalReference.trim(),
          }),
          idempotencyKey: attempt.key,
        });
      else if (action === "void")
        updated = await voidRentalPayment(rental.id, paymentId, {
          reason: reason.trim(),
          idempotencyKey: attempt.key,
        });
      else {
        const snapshot = rental.charges.findLast(
          (charge) => charge.rateSnapshot,
        )?.rateSnapshot;
        if (!snapshot)
          throw new Error("No saved rate is available for extension.");
        updated = await extendRental(rental.id, {
          blocks: extensionBlocks,
          expectedDueAt: rental.dueAt,
          expectedRate: {
            pricingMode: snapshot.pricingMode,
            price: snapshot.price,
            intervalMinutes: snapshot.intervalMinutes,
          },
          payment: {
            amount: normalizedAmount,
            method,
            ...(usesPaymentAccount(method) && { paymentAccountId }),
            ...(method !== "CASH" && {
              externalReference: externalReference.trim(),
            }),
          },
          idempotencyKey: attempt.key,
        });
      }
      attempts.current[action] = null;
      setAction(null);
      onUpdated(updated);
    } catch (caught) {
      if (caught instanceof ApiRequestError && caught.status === 409) {
        try {
          const [currentRental, currentStay, currentAvailability] =
            await Promise.all([
              getRental(rental.id),
              getReservation(rental.reservationId),
              getRentalAvailability(rental.equipmentTypeId),
            ]);
          onUpdated(currentRental);
          setConflictNotice(
            `Refreshed: stay is ${currentStay.status.replaceAll("_", " ")}; ${currentAvailability.availableQuantity} currently available; current rate ${currentAvailability.rate ? money(currentAvailability.rate.price) : "unavailable"}.`,
          );
        } catch {}
      }
      setError(message(caught));
    } finally {
      setBusy(false);
    }
  }
  const buttons = [
    {
      key: "return",
      label: "Record return",
      show:
        rental.status === "ISSUED" &&
        hasPermission(user, permissions.rentalsReturn),
    },
    {
      key: "charge",
      label: "Add charge",
      show: hasPermission(user, permissions.rentalsCharges),
    },
    {
      key: "payment",
      label: "Settle balance",
      show:
        Number(rental.paymentSummary.balanceDue) > 0 &&
        hasPermission(user, permissions.rentalsPayments),
    },
    {
      key: "extend",
      label: "Extend rental",
      show:
        rental.status === "ISSUED" &&
        hasPermission(user, permissions.rentalsPayments),
    },
  ] as const;
  return (
    <Dialog title={`Rental ${rental.reference}`} onClose={onClose} size="lg">
      <dl className="grid gap-4 text-sm sm:grid-cols-3">
        <Info
          label="Equipment"
          value={`${rental.quantity} × ${rental.equipmentTypeName}`}
        />
        <Info label="Status" value={rental.status} />
        <Info label="Due" value={dateTime(rental.dueAt)} />
        <Info
          label="Charged"
          value={money(rental.paymentSummary.chargedAmount)}
        />
        <Info label="Paid" value={money(rental.paymentSummary.paidAmount)} />
        <Info label="Balance" value={money(rental.paymentSummary.balanceDue)} />
      </dl>
      <div className="mt-5 flex flex-wrap gap-2">
        {buttons
          .filter((b) => b.show)
          .map((b) => (
            <Button
              key={b.key}
              size="sm"
              variant={
                b.key === "return" || b.key === "payment"
                  ? "primary"
                  : "secondary"
              }
              onClick={() => {
                setAction(b.key);
                setError(null);
              }}
            >
              {b.label}
            </Button>
          ))}
      </div>
      {error && (
        <p
          role="alert"
          className="mt-3 rounded-lg bg-destructive-soft p-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {conflictNotice && (
        <p
          role="status"
          className="mt-3 rounded-lg bg-primary-soft p-3 text-sm"
        >
          {conflictNotice}
        </p>
      )}
      {action && (
        <form
          onSubmit={submit}
          className="mt-4 space-y-3 rounded-lg bg-background p-4"
        >
          <h3 className="font-semibold capitalize">{action} rental</h3>
          {action === "return" &&
            rental.trackingMode === "INDIVIDUAL" &&
            rental.equipmentAssetIds.map((id) => (
              <Field key={id} label={`Asset ${id}`} required>
                <select
                  value={conditionsByAsset[id]}
                  onChange={(e) =>
                    setConditions((v) => ({
                      ...v,
                      [id]: e.target.value as EquipmentAssetCondition,
                    }))
                  }
                  className="w-full rounded-lg border border-border bg-surface p-2"
                >
                  {conditions.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </Field>
            ))}
          {action === "return" && rental.trackingMode === "QUANTITY" && (
            <Field label="Damaged quantity" required>
              <Input
                type="number"
                min={0}
                max={rental.quantity}
                value={damaged}
                onChange={(e) => setDamaged(Number(e.target.value))}
              />
            </Field>
          )}
          {action === "return" && (
            <Field label="Return note">
              <Input
                value={note}
                maxLength={500}
                onChange={(e) => setNote(e.target.value)}
              />
            </Field>
          )}
          {action === "charge" && (
            <Field label="Charge amount" required>
              <Input
                value={amount}
                pattern="\d+\.\d{2}"
                placeholder="0.00"
                onChange={(e) => setAmount(sanitizeMoneyInput(e.target.value))}
                onBlur={(e) => setAmount(formatMoneyInput(e.target.value))}
                required
              />
            </Field>
          )}
          {action === "extend" && (
            <>
              {hasExtensionBalance && (
                <p className="rounded-lg bg-destructive-soft p-3 text-sm text-destructive">
                  This rental has an outstanding balance of {money(extensionBalanceDue)}.
                  Settle it before extending the rental.
                </p>
              )}
              {extensionUsesPeriods && (
                <Field label="Additional rental periods" required>
                  <Input
                    type="number"
                    min={1}
                    max={1440}
                    value={blocks}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      if (Number.isInteger(next) && next >= 1 && next <= 1440)
                        setBlocks(next);
                    }}
                  />
                </Field>
              )}
              {extensionCost && (
                <p className="rounded-lg bg-background p-3 text-sm">
                  Expected extension cost: {money(extensionCost)}
                </p>
              )}
              <Field label="Payment for additional rental time" required>
                <Input
                  value={amount}
                  aria-invalid={extensionPaymentExceedsCost}
                  pattern="\d+\.\d{2}"
                  onChange={(e) =>
                    setAmount(sanitizeMoneyInput(e.target.value))
                  }
                  onBlur={(e) => setAmount(formatMoneyInput(e.target.value))}
                  required
                />
                {extensionCost && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Enter the payment received, up to {money(extensionCost)}, for
                    the added rental time. Partial payments are allowed. This
                    does not settle the current rental balance.
                  </p>
                )}
                {extensionPaymentExceedsCost && extensionCost && (
                  <p className="mt-1 text-xs text-destructive">
                    Payment cannot exceed the expected extension cost of{" "}
                    {money(extensionCost)}.
                  </p>
                )}
              </Field>
            </>
          )}
          {(action === "payment" || action === "extend") && (
            <>
              <Field label="Payment method" required>
                <select
                  value={method}
                  onChange={(e) =>
                    changePaymentMethod(e.target.value as RentalPaymentMethod)
                  }
                  className="w-full rounded-lg border border-border bg-surface p-2"
                >
                  {methods.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </Field>
              {usesPaymentAccount(method) && (
                <Field label="Payment account" required>
                  <select
                    value={paymentAccountId}
                    onChange={(e) => setPaymentAccountId(e.target.value)}
                    required
                    className="w-full rounded-lg border border-border bg-surface p-2"
                  >
                    <option value="">
                      {paymentAccountsError
                        ? "Accounts unavailable"
                        : "Choose an account"}
                    </option>
                    {matchingPaymentAccounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.institution} · {account.accountName} ·{" "}
                        {account.accountNumber}
                      </option>
                    ))}
                  </select>
                  {paymentAccountsError && (
                    <span className="mt-1 block text-xs text-destructive">
                      {paymentAccountsError}
                    </span>
                  )}
                </Field>
              )}
              {requiresPaymentReference(method) && (
                <Field label="External reference" required>
                  <Input
                    value={externalReference}
                    onChange={(e) => setExternalReference(e.target.value)}
                    maxLength={150}
                    required
                  />
                </Field>
              )}
            </>
          )}
          {(action === "charge" || action === "void") && (
            <Field label="Reason" required>
              <Input
                value={reason}
                minLength={1}
                maxLength={500}
                onChange={(e) => setReason(e.target.value)}
                required
              />
            </Field>
          )}
          <div className="flex justify-end gap-2">
            <Button
              variant="ghost"
              disabled={busy}
              onClick={() => setAction(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                busy ||
                !hasPermission(user, permission) ||
                (action === "extend" &&
                  (hasExtensionBalance || extensionPaymentExceedsCost))
              }
            >
              {busy
                ? "Working…"
                : action === "extend"
                  ? "Confirm extension"
                  : "Confirm"}
            </Button>
          </div>
        </form>
      )}
      {rental.payments.length > 0 && (
        <section className="mt-5 border-t border-border-soft pt-4">
          <h3 className="text-sm font-semibold">Payments</h3>
          <ul className="mt-2 space-y-2">
            {rental.payments.map((payment) => (
              <li
                key={payment.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background p-3 text-sm"
              >
                <span>
                  {payment.reference} · {money(payment.amount)} ·{" "}
                  {payment.method.replaceAll("_", " ")}
                  {payment.receivingAccountSnapshot && (
                    <span className="mt-1 block text-xs text-muted-foreground">
                      Saved account:{" "}
                      {payment.receivingAccountSnapshot.institution} /{" "}
                      {payment.receivingAccountSnapshot.accountName} /{" "}
                      {payment.receivingAccountSnapshot.accountNumber}
                    </span>
                  )}
                  {payment.voidedAt ? " · VOID" : ""}
                </span>
                {!payment.voidedAt &&
                  hasPermission(user, permissions.rentalsVoidPayment) && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setPaymentId(payment.id);
                        setAction("void");
                      }}
                    >
                      Void
                    </Button>
                  )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </Dialog>
  );
}

function IssueDialog({
  onClose,
  onIssued,
}: {
  onClose: () => void;
  onIssued: (rental: EquipmentRental) => void;
}) {
  const [reservations, setReservations] = useState<
    Array<{ id: string; label: string }>
  >([]);
  const [types, setTypes] = useState<Array<{ id: string; name: string }>>([]);
  const [reservationId, setReservationId] = useState("");
  const [typeId, setTypeId] = useState("");
  const [availability, setAvailability] = useState<RentalAvailability | null>(
    null,
  );
  const [quantity, setQuantity] = useState("1");
  const [blocks, setBlocks] = useState("1");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<RentalPaymentMethod>("CASH");
  const [paymentAccounts, setPaymentAccounts] = useState<StaffPaymentAccount[]>(
    [],
  );
  const [paymentAccountId, setPaymentAccountId] = useState("");
  const [externalReference, setExternalReference] = useState("");
  const [paymentAccountsError, setPaymentAccountsError] = useState<
    string | null
  >(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const attempt = useRef<IdempotencyAttempt | null>(null);
  useEffect(() => {
    void Promise.all([
      listReservations({ status: "CHECKED_IN", limit: 100 }),
      listEquipmentTypes({ status: "ACTIVE", limit: 100 }),
    ])
      .then(([stays, equipment]) => {
        setReservations(
          stays.data.map((item) => ({
            id: item.id,
            label: `${item.bookingReference} · ${item.contact.firstName} ${item.contact.lastName}`,
          })),
        );
        setTypes(
          equipment.data.map((item) => ({ id: item.id, name: item.name })),
        );
      })
      .catch((caught) => setError(message(caught)));
  }, []);
  const matchingPaymentAccounts = paymentAccounts.filter(
    (account) => account.isActive && account.method === method,
  );
  const estimatedCost = estimatedRentalCost(
    availability?.rate,
    Number(quantity),
    usesRentalPeriods(availability?.rate?.pricingMode) ? Number(blocks) : 1,
  );
  const normalizedPaymentAmount = formatMoneyInput(amount);
  const paymentExceedsCost =
    Boolean(normalizedPaymentAmount) &&
    estimatedCost !== null &&
    BigInt(normalizedPaymentAmount.replace(".", "")) >
      BigInt(estimatedCost.replace(".", ""));
  useEffect(() => {
    let alive = true;
    void listActiveStaffPaymentAccounts()
      .then((accounts) => {
        if (!alive) return;
        setPaymentAccounts(accounts);
        setPaymentAccountsError(null);
      })
      .catch((caught: unknown) => {
        if (!alive) return;
        setPaymentAccounts([]);
        setPaymentAccountsError(
          caught instanceof ApiRequestError
            ? caught.message
            : "Payment accounts could not be loaded. Try again.",
        );
      });
    return () => {
      alive = false;
    };
  }, []);
  function changePaymentMethod(next: RentalPaymentMethod) {
    setMethod(next);
    setPaymentAccountId("");
    if (next === "CASH") setExternalReference("");
  }
  async function chooseType(id: string) {
    setTypeId(id);
    setAvailability(null);
    if (!id) return;
    try {
      setAvailability(await getRentalAvailability(id));
    } catch (caught) {
      if (caught instanceof ApiRequestError && caught.status === 409) {
        try {
          const [stays, equipment, currentAvailability] = await Promise.all([
            listReservations({ status: "CHECKED_IN", limit: 100 }),
            listEquipmentTypes({ status: "ACTIVE", limit: 100 }),
            getRentalAvailability(typeId),
          ]);
          setReservations(
            stays.data.map((item) => ({
              id: item.id,
              label: `${item.bookingReference} · ${item.contact.firstName} ${item.contact.lastName}`,
            })),
          );
          setTypes(
            equipment.data.map((item) => ({ id: item.id, name: item.name })),
          );
          setAvailability(currentAvailability);
        } catch {}
      }
      setError(message(caught));
    }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!availability?.rate) return;
    const quantityValue = Number(quantity);
    const blocksValue = usesRentalPeriods(availability.rate.pricingMode)
      ? Number(blocks)
      : 1;
    if (
      !Number.isInteger(quantityValue) ||
      quantityValue < 1 ||
      quantityValue > availability.availableQuantity
    ) {
      setError("Quantity must be a whole number within available stock.");
      return;
    }
    if (
      usesRentalPeriods(availability.rate.pricingMode) &&
      (!Number.isInteger(blocksValue) || blocksValue < 1 || blocksValue > 1440)
    ) {
      setError("Prepaid blocks must be a whole number from 1 to 1,440.");
      return;
    }
    const paymentErrors = paymentRuleErrors({
      method,
      paymentAccountId,
      externalReference,
    });
    if (Object.keys(paymentErrors).length) {
      setError(Object.values(paymentErrors)[0]);
      return;
    }
    const normalizedAmount = formatMoneyInput(amount);
    if (!normalizedAmount || normalizedAmount === "0.00") {
      setError("Enter a received payment greater than zero.");
      return;
    }
    const expectedAmount = estimatedRentalCost(
      availability.rate,
      quantityValue,
      blocksValue,
    );
    if (!expectedAmount) {
      setError(
        "The rental cost could not be calculated. Refresh availability and try again.",
      );
      return;
    }
    if (
      BigInt(normalizedAmount.replace(".", "")) >
      BigInt(expectedAmount.replace(".", ""))
    ) {
      setError(
        `Received payment cannot exceed the estimated rental cost of ${money(expectedAmount)}.`,
      );
      return;
    }
    const payload = {
      reservationId,
      equipmentTypeId: typeId,
      quantity: quantityValue,
      blocks: blocksValue,
      expectedRate: availability.rate,
      payment: {
        amount: normalizedAmount,
        method,
        ...(usesPaymentAccount(method) && { paymentAccountId }),
        ...(method !== "CASH" && {
          externalReference: externalReference.trim(),
        }),
      },
    };
    const fingerprint = JSON.stringify(payload);
    attempt.current = getIdempotencyAttempt(attempt.current, fingerprint);
    setBusy(true);
    setError(null);
    try {
      onIssued(
        await issueRental({ ...payload, idempotencyKey: attempt.current.key }),
      );
      attempt.current = null;
    } catch (caught) {
      setError(message(caught));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog title="Issue equipment" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Checked-in reservation" required>
          <select
            value={reservationId}
            onChange={(e) => setReservationId(e.target.value)}
            required
            className="w-full rounded-lg border border-border bg-surface p-2"
          >
            <option value="">Select reservation</option>
            {reservations.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Rentable equipment" required>
          <select
            value={typeId}
            onChange={(e) => void chooseType(e.target.value)}
            required
            className="w-full rounded-lg border border-border bg-surface p-2"
          >
            <option value="">Select equipment</option>
            {types.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>
        {availability && (
          <p className="rounded-lg bg-background p-3 text-sm">
            {availability.availableQuantity} available ·{" "}
            {availability.rate
              ? `${money(availability.rate.price)} / ${availability.rate.pricingMode.replaceAll("_", " ")}`
              : "No rate"}{" "}
            ·{" "}
            {availability.withinOperatingHours
              ? "Open"
              : "Outside operating hours"}
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Quantity" required>
            <Input
              type="number"
              min={1}
              max={availability?.availableQuantity}
              step={1}
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
            />
          </Field>
          {usesRentalPeriods(availability?.rate?.pricingMode) && (
            <Field label="Rental periods" required>
              <Input
                type="number"
                min={1}
                max={1440}
                step={1}
                required
                value={blocks}
                onChange={(e) => setBlocks(e.target.value)}
              />
            </Field>
          )}
        </div>
        {estimatedCost && (
          <p className="rounded-lg bg-background p-3 text-sm">
            Estimated rental cost: {money(estimatedCost)}
          </p>
        )}
        <Field label="Full received payment" required>
          <Input
            value={amount}
            aria-invalid={paymentExceedsCost}
            pattern="\d+\.\d{2}"
            placeholder="0.00"
            onChange={(e) => setAmount(sanitizeMoneyInput(e.target.value))}
            onBlur={(e) => setAmount(formatMoneyInput(e.target.value))}
            required
          />
          {paymentExceedsCost && estimatedCost && (
            <p className="mt-1 text-xs text-destructive">
              Received payment cannot exceed the estimated rental
              cost of {money(estimatedCost)}.
            </p>
          )}
        </Field>
        <Field label="Payment method" required>
          <select
            value={method}
            onChange={(e) =>
              changePaymentMethod(e.target.value as RentalPaymentMethod)
            }
            className="w-full rounded-lg border border-border bg-surface p-2"
          >
            {methods.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </Field>
        {usesPaymentAccount(method) && (
          <Field label="Payment account" required>
            <select
              value={paymentAccountId}
              onChange={(e) => setPaymentAccountId(e.target.value)}
              required
              className="w-full rounded-lg border border-border bg-surface p-2"
            >
              <option value="">
                {paymentAccountsError
                  ? "Accounts unavailable"
                  : "Choose an account"}
              </option>
              {matchingPaymentAccounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.institution} · {account.accountName} ·{" "}
                  {account.accountNumber}
                </option>
              ))}
            </select>
            {paymentAccountsError && (
              <span className="mt-1 block text-xs text-destructive">
                {paymentAccountsError}
              </span>
            )}
          </Field>
        )}
        <Field label="External reference" required={method !== "CASH"}>
          <Input
            value={externalReference}
            onChange={(e) => setExternalReference(e.target.value)}
            maxLength={150}
            required={method !== "CASH"}
          />
        </Field>
        {error && (
          <p
            role="alert"
            className="rounded-lg bg-destructive-soft p-3 text-sm text-destructive"
          >
            {error}
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          Availability is advisory. Confirm the actual receipt before
          submitting; the backend rechecks the active stay, rate, capacity, and
          operating hours.
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={
              busy ||
              !reservationId ||
              !availability?.rate ||
              !availability.rentable ||
              paymentExceedsCost
            }
          >
            {busy ? "Issuing…" : "Issue and record payment"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-medium">{value}</dd>
    </div>
  );
}
