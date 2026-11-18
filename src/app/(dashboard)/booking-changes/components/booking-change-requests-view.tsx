"use client";

import {
  ActionButton,
  ActionPill,
  Button,
  Card,
  Dialog,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  StatusBadge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TablePagination,
  TableRow,
  DEFAULT_PAGE_SIZE,
  statusTone,
} from "@/components/ui";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { listPaymentSubmissions } from "@/lib/payments/payment-submissions-api";
import type { StaffPaymentSubmission } from "@/lib/payments/types";
import { useSearchParams } from "next/navigation";
import { BookingChangeSummary } from "./booking-change-summary";
import { LedgerActionDialog } from "@/app/(dashboard)/payments/components/payment-ledger-view";
import { useBookingActors, type BookingActor } from "./use-booking-actors";
import { useBookingReferences } from "./use-booking-references";
import {
  ApiRequestError,
  getIdempotencyAttempt,
  type IdempotencyAttempt,
} from "@/lib/api";
import { useAuth } from "@/components/auth/auth-provider";
import {
  approveBookingChangeRequest,
  dismissRevisionHold,
  getBookingChangeRequest,
  listBookingChangeRequests,
  rejectBookingChangeRequest,
} from "@/lib/booking-changes/booking-changes-api";
import type {
  BookingChangeKind,
  BookingChangeStatus,
  StaffBookingChange,
} from "@/lib/booking-changes/types";
import type { StaffReservation } from "@/lib/reservations/types";
import { listReservations } from "@/lib/reservations/reservations-api";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from "react";

const statusLabels: Record<BookingChangeStatus, string> = {
  PENDING: "Pending review",
  AWAITING_CONTACT: "Awaiting guest contact",
  AWAITING_PAYMENT: "Awaiting payment",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
  SUPERSEDED: "Superseded",
  EXPIRED: "Expired",
};
const kindLabels: Record<BookingChangeKind, string> = {
  AMENDMENT: "Amendment",
  CANCELLATION: "Cancellation",
  REVISION_HOLD: "Revision hold",
};
const sourceLabels: Record<StaffBookingChange["source"], string> = {
  GUEST: "Guest request",
  STAFF: "Staff action",
};
const bulkPageSize = 100;
type BookingChangeFilters = {
  status: BookingChangeStatus | "";
  kind: BookingChangeKind | "";
  source: StaffBookingChange["source"] | "";
  search: string;
  from: string;
  to: string;
};
const emptyBookingChangeFilters: BookingChangeFilters = {
  status: "",
  kind: "",
  source: "",
  search: "",
  from: "",
  to: "",
};

function money(value: string): string {
  const [whole, decimals = "00"] = value.split(".");
  return `₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${decimals}`;
}

function dateTime(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}

function bookingChangeSearchText(request: StaffBookingChange): string {
  return [
    request.id,
    request.reservationId,
    request.guestReason,
    request.guestMessage,
    request.proposal?.contact.firstName,
    request.proposal?.contact.lastName,
    request.proposal?.contact.email,
    request.proposal?.contact.phone,
  ]
    .filter((value) => value !== null && value !== undefined)
    .join(" ")
    .toLocaleLowerCase();
}

type ActorDisplay = {
  name: string;
  email: string | null;
  kind: "Staff" | "Guest";
};

function normalizedText(value: string | null | undefined): string | null {
  const normalized = value?.trim();
  return normalized ? normalized : null;
}

function fullName(
  firstName: string | null | undefined,
  lastName: string | null | undefined,
): string | null {
  const name = [normalizedText(firstName), normalizedText(lastName)]
    .filter((value): value is string => value !== null)
    .join(" ");
  return name || null;
}

function staffActorDisplay(
  actor: BookingActor | null | undefined,
): ActorDisplay {
  return {
    name: fullName(actor?.firstName, actor?.lastName) ?? "Unknown staff",
    email: normalizedText(actor?.email),
    kind: "Staff",
  };
}

function guestActorDisplay(
  contact: StaffReservation["contact"] | null | undefined,
): ActorDisplay {
  return {
    name:
      fullName(contact?.firstName, contact?.lastName) ??
      "Guest contact unavailable",
    email: normalizedText(contact?.email),
    kind: "Guest",
  };
}

function matchesBookingChange(
  request: StaffBookingChange,
  filters: BookingChangeFilters,
  referenceMatches: ReadonlySet<string>,
): boolean {
  const term = filters.search.trim().toLocaleLowerCase();
  const createdAt = Date.parse(request.createdAt);
  const from = filters.from
    ? Date.parse(`${filters.from}T00:00:00+08:00`)
    : null;
  const to = filters.to
    ? Date.parse(`${filters.to}T00:00:00+08:00`) + 86_400_000
    : null;

  return (
    (!filters.status || request.status === filters.status) &&
    (!filters.kind || request.kind === filters.kind) &&
    (!filters.source || request.source === filters.source) &&
    (from === null || createdAt >= from) &&
    (to === null || createdAt < to) &&
    (!term ||
      bookingChangeSearchText(request).includes(term) ||
      referenceMatches.has(request.reservationId))
  );
}

async function loadAllBookingChangeRequests(
  status: BookingChangeStatus | "",
  isCurrent: () => boolean,
): Promise<StaffBookingChange[] | null> {
  const all: StaffBookingChange[] = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages) {
    const result = await listBookingChangeRequests({
      status: status || undefined,
      page,
      limit: bulkPageSize,
    });
    if (!isCurrent()) return null;
    all.push(...result.data);
    totalPages = Math.max(
      1,
      Math.ceil(result.total / Math.max(result.limit, 1)),
    );
    page += 1;
  }

  return all;
}

async function loadBookingReferenceMatches(
  search: string,
  isCurrent: () => boolean,
): Promise<Set<string>> {
  const matches = new Set<string>();
  const term = search.trim().toLocaleLowerCase();
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages && isCurrent()) {
    const result = await listReservations({
      search: search.trim(),
      page,
      limit: bulkPageSize,
    });
    if (!isCurrent()) return matches;
    for (const reservation of result.data) {
      // Reservation search also matches contacts and packages; only extend
      // request search with actual booking-reference matches.
      if (reservation.bookingReference.toLocaleLowerCase().includes(term))
        matches.add(reservation.id);
    }
    totalPages = result.pagination.totalPages;
    page += 1;
  }
  return matches;
}

function errorMessage(error: unknown): string {
  if (!(error instanceof ApiRequestError))
    return "Booking change requests could not be loaded. Please try again.";
  if (error.status === 403)
    return "You do not have permission to review booking changes.";
  if (error.status === 409)
    return `${error.message} The current booking change was reloaded.`;
  if (error.status === 429) return "Too many requests. Please try again later.";
  if (error.status === 503)
    return "Booking changes are temporarily unavailable.";
  return error.message;
}

export function BookingChangeRequestsView() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const notificationId = searchParams?.get("notification") ?? null;
  const canReview = hasPermission(user, permissions.reservationsReviewRequests);
  const [filters, setFilters] = useState<BookingChangeFilters>(
    emptyBookingChangeFilters,
  );
  const [draftFilters, setDraftFilters] = useState<BookingChangeFilters>(
    emptyBookingChangeFilters,
  );
  const [moreFiltersOpen, setMoreFiltersOpen] = useState(false);
  const moreFiltersId = useId();
  const [filterError, setFilterError] = useState<string | null>(null);
  const [items, setItems] = useState<StaffBookingChange[]>([]);
  const [pendingProofs, setPendingProofs] = useState<
    Map<string, StaffPaymentSubmission>
  >(new Map());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<StaffBookingChange | null>(null);
  const canReviewPayments = hasPermission(user, permissions.paymentsReview);
  const awaitingIds = [...items, ...(selected ? [selected] : [])]
    .filter((item) => item.status === "AWAITING_PAYMENT")
    .map((item) => item.id)
    .filter((id, index, ids) => ids.indexOf(id) === index)
    .sort()
    .join(",");
  useEffect(() => {
    if (!canReview || !canReviewPayments || !awaitingIds) return;
    let active = true;
    let generation = 0;
    async function refreshProofs() {
      const current = ++generation;
      const ids = new Set(awaitingIds.split(","));
      const proofs = new Map<string, StaffPaymentSubmission>();
      try {
        for (let page = 1; active; page++) {
          const result = await listPaymentSubmissions({
            status: "PENDING",
            page,
            limit: 100,
          });
          if (!active || current !== generation) return;
          for (const proof of result.data) {
            if (proof.bookingChangeId && ids.delete(proof.bookingChangeId))
              proofs.set(proof.bookingChangeId, proof);
          }
          if (
            !ids.size ||
            page >= result.pagination.totalPages ||
            !result.data.length
          )
            break;
        }
        if (active && current === generation) setPendingProofs(proofs);
      } catch {
        if (active && current === generation) setPendingProofs(new Map());
      }
    }
    void refreshProofs();
    window.addEventListener("payment-reviews-changed", refreshProofs);
    window.addEventListener("focus", refreshProofs);
    return () => {
      active = false;
      window.removeEventListener("payment-reviews-changed", refreshProofs);
      window.removeEventListener("focus", refreshProofs);
    };
  }, [awaitingIds, canReview, canReviewPayments]);
  const pendingProof = (item: StaffBookingChange) =>
    canReviewPayments && item.status === "AWAITING_PAYMENT"
      ? pendingProofs.get(item.id)
      : undefined;
  const [loading, setLoading] = useState(canReview);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const requestSequence = useRef(0);
  const queueCache = useRef<{
    key: string;
    data: StaffBookingChange[];
    referenceMatches: Set<string>;
  } | null>(null);
  const canReadReservations = hasPermission(user, permissions.reservationsRead);
  const canReadActors = hasPermission(user, permissions.usersRead);
  const hasAdvancedFilters = Boolean(
    filters.kind ||
    filters.source ||
    filters.search.trim() ||
    filters.from ||
    filters.to,
  );
  const activeFilterCount = [
    filters.status,
    filters.kind,
    filters.source,
    filters.search.trim(),
    filters.from,
    filters.to,
  ].filter(Boolean).length;
  const { references, contacts, retryReferences } = useBookingReferences(
    [
      ...items.map((item) => item.reservationId),
      ...(selected ? [selected.reservationId] : []),
    ],
    canReview && canReadReservations,
  );
  const { actors, retryActors } = useBookingActors(
    items.flatMap((item) =>
      item.source === "STAFF" &&
      item.actorUserId &&
      item.actorUserId !== user?.id
        ? [item.actorUserId]
        : [],
    ),
    canReview && canReadActors,
  );
  const referenceLabel = (id: string) =>
    !canReadReservations || references[id] === null
      ? "Unavailable"
      : (references[id] ?? "Loading…");
  const actorDisplay = (request: StaffBookingChange): ActorDisplay => {
    if (request.source === "GUEST") {
      return guestActorDisplay(
        request.proposal?.contact ?? contacts[request.reservationId],
      );
    }
    if (!request.actorUserId) return staffActorDisplay(null);
    if (request.actorUserId === user?.id && user) {
      return staffActorDisplay(user);
    }
    if (!canReadActors) return staffActorDisplay(null);
    const actor = actors[request.actorUserId];
    if (actor === undefined) {
      return { name: "Loading…", email: null, kind: "Staff" };
    }
    return staffActorDisplay(actor);
  };
  const actorLookupFailed = items.some(
    (item) =>
      item.source === "STAFF" &&
      item.actorUserId &&
      item.actorUserId !== user?.id &&
      actors[item.actorUserId] === null,
  );

  const load = useCallback(async () => {
    if (!canReview) return;
    const request = ++requestSequence.current;
    const filterKey = JSON.stringify({ filters, canReadReservations });
    setLoading(true);
    setError(null);
    try {
      if (!hasAdvancedFilters) {
        const result = await listBookingChangeRequests({
          status: filters.status || undefined,
          page,
          limit: pageSize,
        });
        if (request !== requestSequence.current) return;
        setItems(result.data);
        setTotal(result.total);
        return;
      }

      let cached = queueCache.current;
      if (cached?.key !== filterKey) {
        const isCurrent = () => request === requestSequence.current;
        const [data, referenceMatches] = await Promise.all([
          loadAllBookingChangeRequests(filters.status, isCurrent),
          filters.search.trim() && canReadReservations
            ? loadBookingReferenceMatches(filters.search, isCurrent)
            : Promise.resolve(new Set<string>()),
        ]);
        if (!data || !isCurrent()) return;
        cached = { key: filterKey, data, referenceMatches };
        queueCache.current = cached;
      }
      const filtered = cached.data.filter((item) =>
        matchesBookingChange(item, filters, cached.referenceMatches),
      );
      if (request !== requestSequence.current) return;
      const start = (page - 1) * pageSize;
      setItems(filtered.slice(start, start + pageSize));
      setTotal(filtered.length);
    } catch (caught) {
      if (request === requestSequence.current) setError(errorMessage(caught));
    } finally {
      if (request === requestSequence.current) setLoading(false);
    }
  }, [
    canReview,
    canReadReservations,
    filters,
    hasAdvancedFilters,
    page,
    pageSize,
  ]);

  useEffect(() => {
    const sequence = requestSequence;
    void load();
    return () => {
      sequence.current++;
    };
  }, [load]);

  useEffect(() => {
    if (!canReview || !notificationId) return;
    let active = true;
    setLoadingId(notificationId);
    void getBookingChangeRequest(notificationId)
      .then((request) => {
        if (active) setSelected(request);
      })
      .catch((caught) => {
        if (active) setError(errorMessage(caught));
      })
      .finally(() => {
        if (active) setLoadingId(null);
      });
    return () => {
      active = false;
    };
  }, [canReview, notificationId]);

  async function openDetails(item: StaffBookingChange) {
    setLoadingId(item.id);
    setError(null);
    try {
      setSelected(await getBookingChangeRequest(item.id));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoadingId(null);
    }
  }

  if (!canReview) {
    return (
      <Card>
        <EmptyState
          title="Access denied"
          description="You do not have permission to review booking changes."
        />
      </Card>
    );
  }

  return (
    <div>
      <PageHeader
        title="Booking changes"
        description="Review guest amendments, cancellations, and revision holds against their saved booking versions."
      />
      <Card className="mb-4">
        <form
          className="space-y-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (
              draftFilters.from &&
              draftFilters.to &&
              draftFilters.from > draftFilters.to
            ) {
              setFilterError("End date must be on or after start date.");
              return;
            }
            setFilterError(null);
            setPage(1);
            setFilters({
              ...draftFilters,
              search: draftFilters.search.trim(),
            });
          }}
        >
          <div
            role="group"
            aria-label="Booking change filters"
            className="grid gap-3 md:grid-cols-3"
          >
            <Field label="Status">
              <Select
                aria-label="Filter by request status"
                value={draftFilters.status}
                onChange={(event) => {
                  const nextStatus = event.target.value as
                    BookingChangeStatus | "";
                  setFilterError(null);
                  setPage(1);
                  setDraftFilters((current) => ({
                    ...current,
                    status: nextStatus,
                  }));
                  setFilters((current) => ({
                    ...current,
                    status: nextStatus,
                  }));
                }}
              >
                <option value="">All statuses</option>
                {Object.entries(statusLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Request type">
              <Select
                aria-label="Filter by request type"
                value={draftFilters.kind}
                onChange={(event) => {
                  setPage(1);
                  setFilterError(null);
                  setDraftFilters((current) => ({
                    ...current,
                    kind: event.target.value as BookingChangeKind | "",
                  }));
                  setFilters((current) => ({
                    ...current,
                    kind: event.target.value as BookingChangeKind | "",
                  }));
                }}
              >
                <option value="">All request types</option>
                {Object.entries(kindLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Source">
              <Select
                aria-label="Filter by request source"
                value={draftFilters.source}
                onChange={(event) => {
                  setPage(1);
                  setFilterError(null);
                  setDraftFilters((current) => ({
                    ...current,
                    source: event.target.value as
                      StaffBookingChange["source"] | "",
                  }));
                  setFilters((current) => ({
                    ...current,
                    source: event.target.value as
                      StaffBookingChange["source"] | "",
                  }));
                }}
              >
                <option value="">All sources</option>
                {Object.entries(sourceLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <div id={moreFiltersId} hidden={!moreFiltersOpen}>
            <div className="grid items-end gap-3 border-t border-border-soft pt-4 md:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_auto]">
              <Field label="Search requests">
                <Input
                  aria-label="Search booking changes"
                  type="search"
                  maxLength={100}
                  value={draftFilters.search}
                  onChange={(event) =>
                    setDraftFilters((current) => ({
                      ...current,
                      search: event.target.value,
                    }))
                  }
                  placeholder="Booking reference, request, guest or reason"
                />
              </Field>
              <Field label="From date">
                <Input
                  aria-label="Filter from date"
                  type="date"
                  value={draftFilters.from}
                  onChange={(event) =>
                    setDraftFilters((current) => ({
                      ...current,
                      from: event.target.value,
                    }))
                  }
                />
              </Field>
              <Field label="To date">
                <Input
                  aria-label="Filter to date"
                  type="date"
                  min={draftFilters.from || undefined}
                  value={draftFilters.to}
                  onChange={(event) =>
                    setDraftFilters((current) => ({
                      ...current,
                      to: event.target.value,
                    }))
                  }
                />
              </Field>
              <Button
                type="submit"
                loading={loading}
                className="justify-center"
              >
                Apply filters
              </Button>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              aria-expanded={moreFiltersOpen}
              aria-controls={moreFiltersId}
              onClick={() => setMoreFiltersOpen((open) => !open)}
            >
              More filters
              <ChevronDown
                aria-hidden="true"
                size={14}
                className={`transition-transform duration-150 motion-reduce:transition-none ${moreFiltersOpen ? "rotate-180" : ""}`}
              />
            </Button>
            <div className="flex items-center gap-2">
              {activeFilterCount > 0 && (
                <span className="text-xs text-muted-foreground">
                  {activeFilterCount} active{" "}
                  {activeFilterCount === 1 ? "filter" : "filters"}
                </span>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setPage(1);
                  setFilterError(null);
                  setDraftFilters(emptyBookingChangeFilters);
                  setFilters(emptyBookingChangeFilters);
                }}
              >
                Clear filters
              </Button>
            </div>
          </div>
          {filterError && (
            <p role="alert" className="text-sm text-destructive">
              {filterError}
            </p>
          )}
          <p className="sr-only" aria-live="polite">
            {activeFilterCount === 0
              ? "All booking changes"
              : activeFilterCount +
                " active " +
                (activeFilterCount === 1 ? "filter" : "filters")}
          </p>
        </form>
      </Card>
      {error && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive-soft px-4 py-3 text-sm text-destructive"
        >
          <span>{error}</span>
          <Button size="sm" variant="secondary" onClick={() => void load()}>
            Retry
          </Button>
        </div>
      )}
      {canReadReservations &&
      items.some((item) => references[item.reservationId] === null) ? (
        <div className="mb-3 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span>Some booking references could not be loaded.</span>
          <Button size="sm" variant="secondary" onClick={retryReferences}>
            Retry references
          </Button>
        </div>
      ) : null}
      {canReadActors && actorLookupFailed ? (
        <div className="mb-3 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span>Some booking-change staff identities could not be loaded.</span>
          <Button size="sm" variant="secondary" onClick={retryActors}>
            Retry actors
          </Button>
        </div>
      ) : null}
      <Card>
        {loading ? (
          <p
            role="status"
            className="py-20 text-center text-sm text-muted-foreground"
          >
            Loading booking changes…
          </p>
        ) : items.length === 0 ? (
          <EmptyState
            title="No booking changes found"
            description={
              activeFilterCount > 0
                ? "No booking changes match the current filters."
                : "Guest booking changes will appear here when submitted."
            }
          />
        ) : (
          <>
            <div className="min-w-0">
              <Table
                label="Booking changes"
                columns={[
                  { width: 225 },
                  { width: 150 },
                  { width: 220 },
                  { width: 150 },
                  { width: 170 },
                  { width: 60, fixed: true },
                ]}
              >
                <TableHeader>
                  <TableRow>
                    <TableHead>Booking reference</TableHead>
                    <TableHead>Request</TableHead>
                    <TableHead>Actor</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Submitted</TableHead>
                    <TableHead sticky>Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item.id}>
                      <TableCell>
                        <span className="whitespace-nowrap font-medium">
                          {referenceLabel(item.reservationId)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <p className="font-semibold">{kindLabels[item.kind]}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {item.source === "GUEST"
                            ? "Guest request"
                            : "Staff action"}
                        </p>
                      </TableCell>
                      <TableCell>
                        {(() => {
                          const actor = actorDisplay(item);
                          return (
                            <div className="min-w-0">
                              <div className="flex min-w-0 items-center gap-2">
                                <span
                                  className="min-w-0 truncate font-medium"
                                  title={actor.name}
                                >
                                  {actor.name}
                                </span>
                                <span
                                  className="shrink-0 text-[10px] font-medium tracking-[0.08em] text-muted-foreground uppercase"
                                  title={
                                    actor.kind === "Guest"
                                      ? "Booking contact; not a verified request submitter"
                                      : "Staff account"
                                  }
                                >
                                  {actor.kind}
                                </span>
                              </div>
                              {actor.email ? (
                                <p
                                  className="mt-1 truncate text-[11px] text-muted-foreground"
                                  title={actor.email}
                                >
                                  {actor.email}
                                </p>
                              ) : null}
                            </div>
                          );
                        })()}
                      </TableCell>
                      <TableCell>
                        <StatusBadge tone={statusTone(item.status)}>
                          {pendingProof(item)
                            ? "Payment proof awaiting review"
                            : statusLabels[item.status]}
                        </StatusBadge>
                      </TableCell>
                      <TableCell>{dateTime(item.createdAt)}</TableCell>
                      <TableCell sticky>
                        <ActionPill>
                          <ActionButton
                            action="view"
                            size="sm"
                            loading={loadingId === item.id}
                            onClick={() => void openDetails(item)}
                          >
                            View
                          </ActionButton>
                        </ActionPill>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <TablePagination
              pageSize={pageSize}
              onPageSizeChange={(size) => {
                setPage(1);
                setPageSize(size);
              }}
              page={page}
              totalPages={Math.max(Math.ceil(total / pageSize), 1)}
              total={total}
              count={items.length}
              disabled={loading}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>
      {selected && (
        <BookingChangeRequestDialog
          request={selected}
          paymentProof={pendingProof(selected)}
          bookingReference={referenceLabel(selected.reservationId)}
          onClose={() => setSelected(null)}
          onUpdated={(updated) => {
            setSelected(updated);
            queueCache.current = null;
            window.dispatchEvent(new Event("booking-changes-changed"));
            void load();
          }}
        />
      )}
    </div>
  );
}

function BookingChangeRequestDialog({
  request,
  paymentProof,
  bookingReference,
  onClose,
  onUpdated,
}: {
  request: StaffBookingChange;
  paymentProof?: StaffPaymentSubmission;
  bookingReference: string;
  onClose: () => void;
  onUpdated: (request: StaffBookingChange) => void;
}) {
  const { user } = useAuth();
  const decisionFormId = useId();
  const canReview = hasPermission(user, permissions.reservationsReviewRequests);
  const canWaiveFee = hasPermission(user, permissions.bookingFeesWaive);
  const [mode, setMode] = useState<
    "approve" | "reject" | "cancel" | "dismiss-hold" | null
  >(null);
  const [recordPaymentOpen, setRecordPaymentOpen] = useState(false);
  const [internalReason, setInternalReason] = useState("");
  const [guestMessage, setGuestMessage] = useState("");
  const [confirmedQuote, setConfirmedQuote] = useState(false);
  const [waiveFee, setWaiveFee] = useState(false);
  const [waiverReason, setWaiverReason] = useState("");
  const [attempt, setAttempt] = useState<IdempotencyAttempt | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const canDecide =
    canReview &&
    ((request.source === "GUEST" &&
      request.status === "PENDING" &&
      (request.kind === "AMENDMENT" || request.kind === "CANCELLATION")) ||
      (request.status === "AWAITING_PAYMENT" && request.kind === "AMENDMENT"));
  const canDismissHold =
    hasPermission(user, permissions.reservationsAmend) &&
    request.kind === "REVISION_HOLD" &&
    (request.status === "PENDING" || request.status === "AWAITING_CONTACT");
  const canRecordPayment =
    canReview &&
    hasPermission(user, permissions.paymentsCreate) &&
    request.kind === "AMENDMENT" &&
    request.status === "AWAITING_PAYMENT";
  const approvalWaiverActive = waiveFee && canWaiveFee;

  useEffect(() => {
    if (canWaiveFee) return;
    setWaiveFee(false);
    setWaiverReason("");
    setConfirmedQuote(false);
    setAttempt(null);
  }, [canWaiveFee]);

  useEffect(() => {
    if (mode)
      document
        .getElementById(decisionFormId)
        ?.querySelector("textarea")
        ?.focus();
  }, [mode, decisionFormId]);

  function openDecision(
    nextMode: "approve" | "reject" | "cancel" | "dismiss-hold",
  ) {
    setMode(nextMode);
    setError(null);
    setNotice(null);
    setConfirmedQuote(false);
    setWaiveFee(false);
    setWaiverReason("");
  }

  async function submitDecision(event: FormEvent) {
    event.preventDefault();
    if (!mode) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    const internal = internalReason.trim();
    const guest = guestMessage.trim();
    try {
      if (mode === "approve") {
        if (!request.feeQuote || !confirmedQuote) return;
        if (waiveFee && !canWaiveFee) {
          setError("Your fee-waiver permission is no longer available.");
          setWaiveFee(false);
          setWaiverReason("");
          setConfirmedQuote(false);
          setAttempt(null);
          return;
        }
        const applyWaiver = waiveFee && canWaiveFee;
        const trimmedWaiverReason = waiverReason.trim();
        if (applyWaiver && !trimmedWaiverReason) {
          setError("Enter a private reason before waiving the booking fee.");
          return;
        }
        const nextAttempt = getIdempotencyAttempt(
          attempt,
          JSON.stringify({
            requestId: request.id,
            internalReason: internal,
            guestMessage: guest,
            agreedRefundAmount: applyWaiver
              ? request.feeQuote.refundableBeforeFee
              : request.feeQuote.netRefund,
            waiveFee: applyWaiver,
            waiverReason: trimmedWaiverReason,
          }),
        );
        setAttempt(nextAttempt);
        const updated = await approveBookingChangeRequest(request.id, {
          internalReason: internal,
          guestMessage: guest,
          agreedRefundAmount: applyWaiver
            ? request.feeQuote.refundableBeforeFee
            : request.feeQuote.netRefund,
          idempotencyKey: nextAttempt.key,
          ...(applyWaiver && {
            waiveFee: true,
            waiverReason: trimmedWaiverReason,
          }),
        });
        onUpdated(updated);
        setMode(null);
        setWaiveFee(false);
        setWaiverReason("");
        setNotice(
          updated.status === "AWAITING_PAYMENT"
            ? "Booking change approved and is awaiting payment."
            : "Booking change approved.",
        );
      } else if (mode === "reject" || mode === "cancel") {
        const updated = await rejectBookingChangeRequest(request.id, {
          internalReason: internal,
          guestMessage: guest,
        });
        onUpdated(updated);
        setMode(null);
        setWaiveFee(false);
        setWaiverReason("");
        setNotice(
          mode === "cancel"
            ? "Booking change cancelled."
            : "Booking change rejected.",
        );
      } else {
        const updated = await dismissRevisionHold(
          request.reservationId,
          request.id,
          {
            internalReason: internal,
            guestMessage: guest,
          },
        );
        onUpdated(updated);
        setMode(null);
        setWaiveFee(false);
        setWaiverReason("");
        setNotice("Revision hold dismissed.");
      }
    } catch (caught) {
      if (caught instanceof ApiRequestError && caught.status === 409) {
        setMode(null);
        setConfirmedQuote(false);
        setWaiveFee(false);
        setWaiverReason("");
        setAttempt(null);
        try {
          onUpdated(await getBookingChangeRequest(request.id));
        } catch {
          setError(errorMessage(caught));
        }
      }
      setError(errorMessage(caught));
    } finally {
      setSubmitting(false);
    }
  }

  if (recordPaymentOpen) {
    return (
      <LedgerActionDialog
        action={{ type: "payment" }}
        reservationId={request.reservationId}
        bookingChangeId={request.id}
        settlements={[]}
        initialAmount={request.paymentRequiredAmount ?? ""}
        context={
          <div className="rounded-lg border border-primary/20 bg-primary-soft px-3 py-2 text-sm">
            <p className="font-semibold">Booking change payment</p>
            <p className="mt-1 text-muted-foreground">
              Accepted amounts: {money(request.paymentRequiredAmount ?? "0.00")}
              {request.paymentFullAmount &&
              request.paymentFullAmount !== request.paymentRequiredAmount
                ? ` or ${money(request.paymentFullAmount)}`
                : ""}
              . Saving the payment will finalize this booking change.
            </p>
          </div>
        }
        onClose={() => setRecordPaymentOpen(false)}
        onReload={async () => {
          onUpdated(await getBookingChangeRequest(request.id));
        }}
        onSaved={async () => {
          onUpdated(await getBookingChangeRequest(request.id));
          setRecordPaymentOpen(false);
        }}
      />
    );
  }

  return (
    <Dialog
      title={`${kindLabels[request.kind]} request`}
      size="2xl"
      onClose={onClose}
      footer={
        mode ? (
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={submitting}
              onClick={() => setMode(null)}
            >
              Back
            </Button>
            <Button
              type="submit"
              form={decisionFormId}
              variant={mode === "approve" ? "primary" : "danger"}
              disabled={
                submitting ||
                !internalReason.trim() ||
                !guestMessage.trim() ||
                (approvalWaiverActive && !waiverReason.trim()) ||
                (mode === "approve" && !confirmedQuote)
              }
            >
              {submitting
                ? "Working…"
                : mode === "approve"
                  ? "Confirm approval"
                  : mode === "reject"
                    ? "Confirm rejection"
                    : mode === "cancel"
                      ? "Confirm cancellation"
                      : request.status === "AWAITING_CONTACT"
                        ? "Confirm cancellation"
                        : "Confirm dismissal"}
            </Button>
          </div>
        ) : canDecide || canDismissHold ? (
          <>
            {canDecide && !mode && (
              <section className="flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
                  <h3 className="text-sm font-semibold">Review decision</h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Approval applies the booking change. Refund payouts are
                    recorded separately.
                  </p>
                  {!request.feeQuote && (
                    <p className="mt-3 rounded-lg bg-warning-soft px-3 py-2 text-sm text-warning">
                      Approval is unavailable because this request has no server
                      fee quote. Reject it or wait for a new quoted request.
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  {canRecordPayment && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => setRecordPaymentOpen(true)}
                    >
                      Record payment
                    </Button>
                  )}
                  {request.feeQuote && request.status === "PENDING" && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => openDecision("approve")}
                    >
                      Approve request
                    </Button>
                  )}
                  <ActionButton
                    action="reject"
                    size="sm"
                    onClick={() =>
                      openDecision(
                        request.status === "AWAITING_PAYMENT"
                          ? "cancel"
                          : "reject",
                      )
                    }
                  >
                    {request.status === "AWAITING_PAYMENT"
                      ? "Cancel request"
                      : "Reject request"}
                  </ActionButton>
                </div>
              </section>
            )}
            {canDismissHold && !mode && (
              <section>
                <h3 className="text-sm font-semibold">Resolve revision hold</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Dismissal preserves the booking and removes the check-in
                  block. Record the contact outcome for the internal record and
                  guest.
                </p>
                <div className="mt-4">
                  <ActionButton
                    action="reject"
                    size="sm"
                    onClick={() => openDecision("dismiss-hold")}
                  >
                    {request.status === "AWAITING_CONTACT"
                      ? "Cancel hold"
                      : "Dismiss hold"}
                  </ActionButton>
                </div>
              </section>
            )}
          </>
        ) : undefined
      }
      description={
        <>
          <StatusBadge tone={statusTone(request.status)}>
            {paymentProof
              ? "Payment proof awaiting review"
              : statusLabels[request.status]}
          </StatusBadge>
          <span className="min-w-0 break-all text-xs text-muted-foreground">
            Booking reference{" "}
            <span className="font-medium text-foreground">
              {bookingReference}
            </span>
          </span>
        </>
      }
    >
      <BookingChangeSummary request={request} />
      {paymentProof && (
        <section
          className="mt-4 rounded-lg border border-border p-4 text-sm"
          aria-label="Submitted payment proof"
        >
          <h3 className="font-semibold">Submitted payment proof</h3>
          <p className="mt-2">
            {money(paymentProof.amount)} · {dateTime(paymentProof.submittedAt)}
          </p>
          <p className="mt-1 break-all">
            Payment reference: {paymentProof.externalReference ?? "Unavailable"}
          </p>
          <Link
            className="mt-3 inline-block font-semibold text-primary underline"
            href={`/payment-management?view=proofs&submissionId=${encodeURIComponent(paymentProof.id)}`}
          >
            Review payment
          </Link>
        </section>
      )}
      {error && (
        <p
          role="alert"
          className="mt-6 rounded-lg bg-destructive-soft px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {notice && (
        <p
          role="status"
          className="mt-6 rounded-lg bg-primary-soft px-3 py-2 text-sm"
        >
          {notice}
        </p>
      )}
      {mode && (
        <form
          id={decisionFormId}
          className="mt-5 space-y-4 rounded-xl border border-border bg-background p-4"
          onSubmit={submitDecision}
        >
          <h3 className="text-sm font-semibold">
            {mode === "approve"
              ? "Approve request"
              : mode === "reject"
                ? "Reject request"
                : mode === "cancel"
                  ? "Cancel booking change"
                  : request.status === "AWAITING_CONTACT"
                    ? "Cancel revision hold"
                    : "Dismiss revision hold"}
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Internal reason" required>
              <textarea
                value={internalReason}
                onChange={(event) => setInternalReason(event.target.value)}
                minLength={1}
                maxLength={1000}
                rows={2}
                required
                className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
              />
            </Field>
            <Field label="Guest-facing message" required>
              <textarea
                value={guestMessage}
                onChange={(event) => setGuestMessage(event.target.value)}
                minLength={1}
                maxLength={1000}
                rows={2}
                required
                className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
              />
            </Field>
          </div>
          {mode === "approve" &&
            request.feeQuote &&
            canWaiveFee &&
            request.feeQuote.appliedFee !== "0.00" && (
              <div className="space-y-3 rounded-lg border border-warning/30 bg-warning-soft px-3 py-3 text-sm">
                <label className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    checked={waiveFee}
                    onChange={(event) => {
                      setWaiveFee(event.target.checked);
                      setConfirmedQuote(false);
                      setAttempt(null);
                    }}
                    className="mt-0.5"
                  />
                  <span>
                    Waive the server-applied fee and approve the refundable
                    amount before the fee of{" "}
                    <b>{money(request.feeQuote.refundableBeforeFee)}</b>.
                  </span>
                </label>
                {waiveFee && (
                  <Field label="Private waiver reason" required>
                    <textarea
                      value={waiverReason}
                      onChange={(event) => setWaiverReason(event.target.value)}
                      minLength={1}
                      maxLength={1000}
                      rows={2}
                      required
                      className="w-full resize-y rounded-[9px] border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary focus:ring-3 focus:ring-primary/30"
                    />
                  </Field>
                )}
              </div>
            )}
          {mode === "approve" && request.feeQuote && (
            <label className="flex items-start gap-2 rounded-lg border border-border-soft bg-background px-3 py-3 text-sm">
              <input
                type="checkbox"
                checked={confirmedQuote}
                onChange={(event) => setConfirmedQuote(event.target.checked)}
                className="mt-0.5"
              />
              <span>
                I confirm the server-quoted refund of{" "}
                <b>
                  {money(
                    approvalWaiverActive
                      ? request.feeQuote.refundableBeforeFee
                      : request.feeQuote.netRefund,
                  )}
                </b>
                . The amount is saved exactly as quoted.
              </span>
            </label>
          )}
        </form>
      )}
    </Dialog>
  );
}
