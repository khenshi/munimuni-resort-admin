"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Dialog,
  PageHeader,
  Card,
  Button,
  Tabs,
  StatusBadge,
  statusTone,
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
  TruncatedText,
} from "@/components/ui";
import type {
  StaffReservation,
  ReservationChangeStatus,
} from "@/lib/reservations/types";
import { VoucherPricingEvidence } from "@/components/booking/voucher-pricing-evidence";
import { PricingBreakdownList } from "@/components/booking/pricing-breakdown";
import { ReservationCharges } from "./reservation-charges";
import { RecordReservationPaymentDialog } from "./record-reservation-payment-dialog";
import {
  ReservationActions,
  type ReservationActionHandlers,
} from "./reservation-actions";
import { ReservationOccupants } from "./reservation-occupants";
import { StayOperations } from "./stay-operations";
import { ReservationUnitHousekeepingIndicator } from "./reservation-unit-housekeeping-indicator";
import { ReservationUnitAssignments } from "./reservation-unit-assignments";
import { WalkInPaymentEvidence } from "./walk-in-payment-evidence";
import { ReservationPaymentProofs } from "./reservation-payment-proofs";
import { ReservationRevisionHistory } from "./reservation-revision-history";

import {
  useNavigationGuard,
  useBeforeUnloadWarning,
} from "@/components/layout/navigation-guard";
import { ReservationPaymentLedgerView } from "../../payments/components/payment-ledger-view";

import { useAuth } from "@/components/auth/auth-provider";
import { hasPermission, permissions } from "@/lib/auth/permissions";
import { getReservation } from "@/lib/reservations/reservations-api";

import styles from "./booking-detail.module.css";
import {
  ArrowLeft,
  BedDouble,
  CalendarDays,
  ChevronDown,
  CircleX,
  ClipboardClock,
  FilePenLine,
  Package,
  Plus,
  UserRoundPlus,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";

const statusLabels = {
  CONFIRMED: "Confirmed",
  CHECKED_IN: "Checked in",
  CHECKED_OUT: "Checked out",
  CANCELLED: "Cancelled",
};
const changeStatusLabels: Record<ReservationChangeStatus, string> = {
  NONE: "No active change",
  PENDING_REVIEW: "Pending review",
  AWAITING_CONTACT: "Awaiting guest contact",
};
const extraPricingLabels = {
  FLAT: "Flat",
  PER_GUEST: "Per guest",
  PER_NIGHT: "Per night",
  PER_QUANTITY: "Per quantity",
} as const;
function money(value: string): string {
  const [whole, decimals = "00"] = value.split(".");
  return `₱${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${decimals}`;
}
function date(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeZone: "Asia/Manila",
  }).format(new Date(`${value}T00:00:00+08:00`));
}
function dateTime(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}
const clockTimeFormat = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});
function clockTime(value: string): string {
  const [hours, minutes] = value.split(":").map(Number);
  if (
    !Number.isInteger(hours) ||
    !Number.isInteger(minutes) ||
    hours < 0 ||
    hours > 23 ||
    minutes < 0 ||
    minutes > 59
  )
    return value;
  return clockTimeFormat.format(new Date(2000, 0, 1, hours, minutes));
}
function guestName(reservation: StaffReservation): string {
  return (
    [reservation.contact.firstName, reservation.contact.lastName]
      .map((part) => part.trim())
      .filter(Boolean)
      .join(" ") || "—"
  );
}
type QuickBookingAction = {
  icon: LucideIcon;
  label: string;
  onSelect: () => void;
};

function QuickBookingActions({
  disabled,
  items,
}: {
  disabled: boolean;
  items: QuickBookingAction[];
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <div ref={rootRef} className="relative flex">
      <Button
        variant="primary"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Quick booking actions"
        disabled={disabled}
        onClick={() => setOpen((value) => !value)}
        className="justify-center gap-2"
      >
        Quick booking actions
        <ChevronDown
          aria-hidden="true"
          size={16}
          className={`shrink-0 transition-transform duration-150 motion-reduce:transition-none ${open ? "rotate-180" : ""}`}
        />
      </Button>
      {open && (
        <div
          role="menu"
          className="absolute top-full right-0 z-30 mt-2 w-64 rounded-xl border border-border bg-surface p-2 shadow-[0_12px_28px_rgba(0,0,0,0.12)]"
        >
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                disabled={disabled}
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm font-medium text-foreground hover:bg-background focus-visible:ring-3 focus-visible:ring-primary/30 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Icon
                  aria-hidden="true"
                  className="text-muted-foreground"
                  size={16}
                />
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ReservationDialog({
  reservation,
  onClose,
  onUpdated,
  page = false,
}: {
  page?: boolean;
  reservation: StaffReservation;
  onClose: () => void;
  onUpdated: (reservation: StaffReservation) => void;
}) {
  const { user } = useAuth();
  const [readinessRefreshKey, setReadinessRefreshKey] = useState(0);
  const [reviewingPayment, setReviewingPayment] = useState(false);
  const [performingStayAction, setPerformingStayAction] = useState(false);
  const [tab, setTab] = useState("Overview");
  const [visitedGuests, setVisitedGuests] = useState(false);
  const [savingGuests, setSavingGuests] = useState(false);
  const [actionsBusy, setActionsBusy] = useState(false);
  const [recordingPayment, setRecordingPayment] = useState(false);
  const [addingCharge, setAddingCharge] = useState(false);
  const [chargesBusy, setChargesBusy] = useState(false);
  const [chargeRevision, setChargeRevision] = useState(0);
  const [addGuestRequest, setAddGuestRequest] = useState(0);
  const [assignmentsOpen, setAssignmentsOpen] = useState(false);
  const [assignmentsBusy, setAssignmentsBusy] = useState(false);
  const [paymentRefreshError, setPaymentRefreshError] = useState<string | null>(
    null,
  );
  const reservationActionsRef = useRef<ReservationActionHandlers | null>(null);
  const physicalUnitsRef = useRef<HTMLElement>(null);
  const busy =
    reviewingPayment ||
    performingStayAction ||
    savingGuests ||
    actionsBusy ||
    assignmentsBusy ||
    chargesBusy;
  const canReadCharges = hasPermission(user, permissions.reservationsUpdate);
  const canAddCharge =
    canReadCharges &&
    (reservation.status === "CONFIRMED" || reservation.status === "CHECKED_IN");
  const canRecordPayment =
    hasPermission(user, permissions.paymentsCreate) &&
    (reservation.status === "CONFIRMED" ||
      reservation.status === "CHECKED_IN") &&
    reservation.paymentSummary.balanceDue !== "0.00";
  const canAddGuestDetails =
    hasPermission(user, permissions.guestsRead) &&
    hasPermission(user, permissions.guestsUpdate) &&
    reservation.status === "CONFIRMED" &&
    reservation.occupantRegistration.registeredCount <
      reservation.occupantRegistration.expectedCount;
  const canAssignUnits =
    hasPermission(user, permissions.reservationsAssign) &&
    reservation.package.accommodationRequirements.length > 0 &&
    reservation.status === "CONFIRMED";
  const canReadAccommodationUnits = hasPermission(
    user,
    permissions.accommodationsRead,
  );
  const canAmendBooking =
    hasPermission(user, permissions.reservationsAmend) &&
    reservation.status === "CONFIRMED";
  const canPlaceRevisionHold =
    hasPermission(user, permissions.reservationsAmend) &&
    reservation.changeStatus === "NONE" &&
    reservation.status === "CONFIRMED";
  const canCancelBooking =
    hasPermission(user, permissions.reservationsCancel) &&
    reservation.status === "CONFIRMED";
  const quickBookingActions: QuickBookingAction[] = [
    ...(canAddGuestDetails
      ? [
          {
            icon: UserRoundPlus,
            label: "Add guest details",
            onSelect: () => {
              openGuestList();
              setAddGuestRequest((value) => value + 1);
            },
          },
        ]
      : []),
    ...(canAssignUnits
      ? [
          {
            icon: BedDouble,
            label: "Assign units",
            onSelect: openPhysicalUnitAssignments,
          },
        ]
      : []),
    ...(canAmendBooking
      ? [
          {
            icon: FilePenLine,
            label: "Amend booking",
            onSelect: () => {
              setTab("Overview");
              reservationActionsRef.current?.amendBooking();
            },
          },
        ]
      : []),
    ...(canPlaceRevisionHold
      ? [
          {
            icon: ClipboardClock,
            label: "Place revision hold",
            onSelect: () => {
              setTab("Overview");
              reservationActionsRef.current?.placeRevisionHold();
            },
          },
        ]
      : []),
    ...(canCancelBooking
      ? [
          {
            icon: CircleX,
            label: "Cancel booking",
            onSelect: () => {
              setTab("Overview");
              reservationActionsRef.current?.cancelBooking();
            },
          },
        ]
      : []),
  ];
  const { registerNavigationGuard } = useNavigationGuard();
  useBeforeUnloadWarning(busy);
  useEffect(() => {
    if (!page) return;
    return registerNavigationGuard({
      shouldBlock: () => busy,
      onNavigationAttempt: () => undefined,
    });
  }, [page, busy, registerNavigationGuard]);
  useEffect(() => {
    if (!assignmentsOpen || tab !== "Overview") return;
    const section = physicalUnitsRef.current;
    if (!section) return;
    const bounds = section.getBoundingClientRect();
    if (bounds.top < 0 || bounds.bottom > window.innerHeight)
      section.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [assignmentsOpen, tab]);
  const Frame = page ? ReservationPageFrame : Dialog;
  const show = (name: string) => !page || tab === name;
  function openPhysicalUnitAssignments() {
    setTab("Overview");
    setAssignmentsOpen(true);
  }
  function openGuestList() {
    setVisitedGuests(true);
    setTab("Guests");
  }
  function handleUpdated(updated: StaffReservation) {
    setReadinessRefreshKey((current) => current + 1);
    onUpdated(updated);
  }
  return (
    <Frame
      title={`Reservation ${reservation.bookingReference}`}
      size="2xl"
      onClose={() => {
        if (!busy) onClose();
      }}
      description={
        <>
          <span className="font-medium text-foreground">
            {reservation.contact.firstName} {reservation.contact.lastName}
          </span>
          <StatusBadge tone={statusTone(reservation.status)}>
            {statusLabels[reservation.status]}
          </StatusBadge>
          {reservation.bookingType === "WALK_IN" && (
            <StatusBadge tone="neutral">Walk-in</StatusBadge>
          )}
          {!page && (
            <>
              <span>
                {reservation.package.type === "OVERNIGHT"
                  ? `${date(reservation.stay.startDate)} – ${date(reservation.stay.endDate)}`
                  : date(reservation.stay.startDate)}
              </span>
              <span aria-hidden="true" className="text-border">
                |
              </span>
              <span>
                <span className="text-foreground-muted">Balance</span>{" "}
                <span className="font-semibold tabular-nums text-foreground">
                  {money(reservation.paymentSummary.balanceDue)}
                </span>
              </span>
            </>
          )}
        </>
      }
    >
      {page && (
        <Card
          className="mb-6"
          bodyClassName="grid grid-cols-2 gap-x-6 gap-y-4 lg:grid-cols-4"
        >
          {[
            {
              label: "Package",
              value: reservation.package.name,
              detail:
                reservation.package.type === "OVERNIGHT"
                  ? "Overnight stay"
                  : "Day tour",
              icon: Package,
            },
            {
              label: "Stay",
              value: date(reservation.stay.startDate),
              detail:
                reservation.package.type === "OVERNIGHT"
                  ? `Until ${date(reservation.stay.endDate)}`
                  : `${clockTime(reservation.schedule.checkInTime)} – ${clockTime(reservation.schedule.checkOutTime)} · Manila`,
              icon: CalendarDays,
            },
            {
              label: "Guests",
              value: `${reservation.stay.guestCount} ${reservation.stay.guestCount === 1 ? "guest" : "guests"}`,
              detail: `${reservation.occupantRegistration.registeredCount} of ${reservation.occupantRegistration.expectedCount} registered`,
              icon: Users,
            },
            {
              label: "Balance due",
              value: money(reservation.paymentSummary.balanceDue),
              detail:
                reservation.paymentSummary.balanceDue === "0.00"
                  ? "Fully paid"
                  : "Payment outstanding",
              icon: Wallet,
            },
          ].map(({ label, value, detail, icon: Icon }) => (
            <div key={label} className="min-w-0">
              <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
                <Icon size={15} strokeWidth={1.5} aria-hidden="true" />
                {label}
              </div>
              <p
                className={`break-words text-base font-semibold tracking-tight ${label === "Balance due" ? "tabular-nums" : ""}`}
              >
                {value}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
            </div>
          ))}
        </Card>
      )}
      {page && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 [&>[role=tablist]]:mb-0">
          <Tabs
            tabs={["Overview", "Guests", "Payments", "History"]}
            active={tab}
            onChange={(next) => {
              if (!busy) {
                setTab(next);
                if (next === "Guests") setVisitedGuests(true);
              }
            }}
            ariaLabel="Booking sections"
          />
          <div className="flex flex-wrap items-center gap-2">
            {canAddCharge && (
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => {
                  setTab("Overview");
                  setAddingCharge(true);
                }}
              >
                <Plus aria-hidden="true" size={16} /> Add charge
              </Button>
            )}
            {canRecordPayment && (
              <Button
                variant="soft-primary"
                disabled={busy}
                onClick={() => setRecordingPayment(true)}
              >
                <Wallet aria-hidden="true" size={16} />
                Record payment
              </Button>
            )}
            <QuickBookingActions disabled={busy} items={quickBookingActions} />
          </div>
        </div>
      )}
      {page && paymentRefreshError && (
        <p role="alert" className="mb-4 text-sm text-destructive">
          {paymentRefreshError}
        </p>
      )}
      {page && recordingPayment && (
        <RecordReservationPaymentDialog
          reservationId={reservation.id}
          reference={reservation.bookingReference}
          balanceDue={reservation.paymentSummary.balanceDue}
          onClose={() => setRecordingPayment(false)}
          onBusyChange={setReviewingPayment}
          onRefresh={async () => {
            try {
              handleUpdated(await getReservation(reservation.id));
              setPaymentRefreshError(null);
            } catch {
              setPaymentRefreshError(
                "Payment details could not be refreshed. Refresh this booking before recording another payment.",
              );
            }
          }}
        />
      )}
      {page && busy && (
        <p role="status" className="mb-4 text-sm text-muted-foreground">
          Saving changes. Please wait before leaving this booking.
        </p>
      )}
      {reservation.status === "CANCELLED" && (
        <div className="mb-5 rounded-lg border border-status-neutral-border bg-status-neutral-soft px-4 py-3 text-sm">
          <p className="font-semibold text-status-neutral">
            Reservation cancelled
          </p>
          <p className="mt-1 text-foreground-muted">
            This booking was closed and no longer consumes availability.
          </p>
        </div>
      )}
      <div
        className={
          page
            ? `grid min-w-0 items-start gap-6 ${tab === "Overview" ? "lg:grid-cols-[minmax(0,1.9fr)_minmax(360px,0.9fr)]" : ""}`
            : "grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(400px,0.9fr)]"
        }
      >
        <div
          className={page ? styles.column : "min-w-0"}
          hidden={page && tab === "Guests"}
        >
          {show("Overview") && (
            <>
              <Details
                contained={page}
                title="Booking"
                rows={[
                  ["Status", statusLabels[reservation.status]],
                  ...(!page
                    ? [
                        [
                          "Booking version",
                          String(reservation.bookingVersion),
                        ] as [string, ReactNode],
                      ]
                    : []),
                  [
                    "Change status",
                    changeStatusLabels[reservation.changeStatus],
                  ],
                  ["Package", reservation.package.name],
                  [
                    "Arrival",
                    page
                      ? `${date(reservation.stay.startDate)} · ${clockTime(reservation.schedule.checkInTime)}`
                      : date(reservation.stay.startDate),
                  ],
                  [
                    reservation.package.type === "OVERNIGHT"
                      ? "Checkout"
                      : "Booking type",
                    reservation.package.type === "OVERNIGHT"
                      ? page
                        ? `${date(reservation.stay.endDate)} · ${clockTime(reservation.schedule.checkOutTime)}`
                        : date(reservation.stay.endDate)
                      : "Day tour",
                  ],
                  ["Guests", String(reservation.stay.guestCount)],
                  [
                    "Guest list",
                    <div
                      key="guest-list"
                      className="flex flex-wrap items-center gap-2"
                    >
                      <span>
                        {reservation.occupantRegistration.registeredCount} of{" "}
                        {reservation.occupantRegistration.expectedCount}{" "}
                        registered
                      </span>
                      {page && canAddGuestDetails && (
                        <Button
                          size="sm"
                          variant="soft-primary"
                          onClick={openGuestList}
                        >
                          Complete guest list
                        </Button>
                      )}
                    </div>,
                  ] as [string, ReactNode],
                ]}
              />
              <Details
                contained={page}
                title="Contact"
                rows={[
                  ["Name", guestName(reservation)],
                  ["Phone", reservation.contact.phone],
                  ["Email", reservation.contact.email ?? "—"],
                  ["Special requests", reservation.specialRequests ?? "None"],
                ]}
              />
            </>
          )}
          {show("History") && (
            <ReservationRevisionHistory
              reservationId={reservation.id}
              autoLoad={page}
            />
          )}
          {show("Overview") && (
            <>
              {!page && <SavedBookingExtras extras={reservation.extras} />}
              {!page && (
                <Details
                  contained={page}
                  title="Saved effective schedule"
                  rows={[
                    [
                      "Check-in",
                      `${dateTime(reservation.schedule.scheduledCheckInAt)} (${clockTime(reservation.schedule.checkInTime)})`,
                    ],
                    [
                      "Check-out",
                      `${dateTime(reservation.schedule.scheduledCheckOutAt)} (${clockTime(reservation.schedule.checkOutTime)})`,
                    ],
                    ["Timezone", reservation.schedule.timezone],
                  ]}
                />
              )}
            </>
          )}
          {canReadCharges && (
            <ReservationCharges
              reservationId={reservation.id}
              reference={reservation.bookingReference}
              actorId={user?.id ?? ""}
              canAdd={canAddCharge}
              visible={show("Overview") || show("Payments")}
              open={addingCharge}
              onOpen={() => setAddingCharge(true)}
              onClose={() => setAddingCharge(false)}
              onBusyChange={setChargesBusy}
              refreshKey={readinessRefreshKey}
              showAddButton={!page}
              onAdded={async () => {
                try {
                  handleUpdated(await getReservation(reservation.id));
                  setChargeRevision((value) => value + 1);
                  setPaymentRefreshError(null);
                } catch (caught) {
                  setPaymentRefreshError(
                    "A charge was saved, but booking details could not be refreshed. Refresh before recording payment.",
                  );
                  throw caught;
                }
              }}
            />
          )}
          {show("Payments") && (
            <>
              {page && hasPermission(user, permissions.paymentsRead) && (
                <ReservationPaymentLedgerView
                  key={`${reservation.id}:${chargeRevision}`}
                  summaryTitle="Payment summary"
                  reservationId={reservation.id}
                  onBusyChange={setReviewingPayment}
                  onUpdated={async () =>
                    handleUpdated(await getReservation(reservation.id))
                  }
                />
              )}
              <Details
                contained={page}
                title="Deposit and balance"
                rows={[
                  ["Reservation total", money(reservation.pricing.totalAmount)],
                  [
                    "Package subtotal",
                    money(reservation.pricing.packageSubtotal),
                  ],
                  [
                    "Entrance subtotal",
                    money(reservation.pricing.entranceSubtotal),
                  ],
                  ...(reservation.pricing.additionalGuestSubtotal !== undefined
                    ? ([
                        [
                          "Additional guest subtotal",
                          money(reservation.pricing.additionalGuestSubtotal),
                        ],
                      ] as [string, ReactNode][])
                    : []),
                  [
                    "Extras subtotal",
                    money(reservation.pricing.extrasSubtotal),
                  ],
                  ["Balance due", money(reservation.paymentSummary.balanceDue)],
                  [
                    `Required deposit (${reservation.deposit.percentage}%)`,
                    money(reservation.deposit.requiredAmount),
                  ],
                  [
                    "Deposit",
                    <StatusBadge
                      key="deposit"
                      tone={
                        reservation.deposit.satisfied ? "success" : "warning"
                      }
                    >
                      {reservation.deposit.satisfied
                        ? "Satisfied"
                        : "Outstanding"}
                    </StatusBadge>,
                  ],
                  [
                    "Payment",
                    <StatusBadge
                      key="payment"
                      tone={statusTone(reservation.paymentSummary.state)}
                    >
                      {reservation.paymentSummary.state.replaceAll("_", " ")}
                    </StatusBadge>,
                  ],
                ]}
              />
              <ReservationPaymentProofs
                key={reservation.id}
                reservationId={reservation.id}
                onUpdated={handleUpdated}
                onBusyChange={setReviewingPayment}
              />
              <VoucherPricingEvidence pricing={reservation.pricing} />
              <PricingBreakdownList
                breakdown={reservation.pricing.breakdown}
                title={
                  page ? "Price breakdown" : "Saved server pricing breakdown"
                }
              />
              {reservation.bookingType === "WALK_IN" && (
                <WalkInPaymentEvidence reservationId={reservation.id} />
              )}
            </>
          )}
          {show("Overview") &&
            reservation.package.accommodationRequirements.length > 0 && (
              <section
                ref={physicalUnitsRef}
                id="physical-units"
                className="mt-6 scroll-mt-6 border-t border-border-soft pt-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold">Physical units</h3>
                    <p className="mt-2 text-sm text-muted-foreground">
                      Required:{" "}
                      {reservation.package.accommodationRequirements
                        .map(
                          (requirement) =>
                            `${requirement.quantity}× ${requirement.accommodationTypeName}`,
                        )
                        .join(", ")}
                    </p>
                  </div>
                  {canAssignUnits && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={openPhysicalUnitAssignments}
                      disabled={busy}
                    >
                      <BedDouble aria-hidden="true" size={15} />
                      Assign units
                    </Button>
                  )}
                </div>
                {reservation.unitAssignments.length ? (
                  <ul className="mt-3 space-y-2">
                    {reservation.unitAssignments.map((item) => (
                      <li
                        key={item.id}
                        className="rounded-lg bg-background px-3 py-2 text-sm"
                      >
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2">
                          <span>
                            <b>{item.unit.code}</b> · {item.unit.name} ·{" "}
                            {item.accommodationType.name}
                          </span>
                          <ReservationUnitHousekeepingIndicator
                            enabled={canReadAccommodationUnits}
                            unitId={item.unit.id}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm text-muted-foreground">
                    No physical units are assigned.
                  </p>
                )}
                <ReservationUnitAssignments
                  open={assignmentsOpen}
                  reservation={reservation}
                  onBusyChange={setAssignmentsBusy}
                  onClose={() => setAssignmentsOpen(false)}
                  onUpdated={handleUpdated}
                />
              </section>
            )}
        </div>
        <aside
          hidden={page && tab !== "Overview" && tab !== "Guests"}
          className={
            page
              ? `${styles.sidebar} order-first lg:order-last`
              : "order-1 min-w-0 [&>section:first-child]:mt-0 [&>section:first-child]:border-t-0 [&>section:first-child]:pt-0 lg:order-2 lg:sticky lg:top-0 lg:self-start lg:border-l lg:border-border-soft lg:pl-6"
          }
        >
          {show("Overview") && (
            <StayOperations
              reservation={reservation}
              onUpdated={handleUpdated}
              refreshKey={readinessRefreshKey}
              showPaymentAction={!page}
              onBusyChange={setPerformingStayAction}
            />
          )}
          {page && show("Overview") && (
            <SavedBookingExtras extras={reservation.extras} />
          )}
          {(!page || visitedGuests) && (
            <div hidden={page && tab !== "Guests"}>
              <ReservationOccupants
                reservation={reservation}
                onReservationUpdated={handleUpdated}
                onBusyChange={setSavingGuests}
                addRequest={addGuestRequest}
              />
            </div>
          )}
          {(page || show("Overview")) && (
            <ReservationActions
              ref={reservationActionsRef}
              onAssignUnits={openPhysicalUnitAssignments}
              showActionLabels={page}
              showInternalNotes={!page || tab === "Overview"}
              showInlineActions={!page}
              onBusyChange={setActionsBusy}
              reservation={reservation}
              onUpdated={handleUpdated}
            />
          )}
        </aside>
      </div>
    </Frame>
  );
}

function SavedBookingExtras({
  extras,
}: {
  extras: StaffReservation["extras"];
}) {
  return (
    <section className="mt-6 border-t border-border-soft pt-5">
      <h3 className="text-sm font-semibold">Saved booking extras</h3>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">
        Extras included in this booking.
      </p>
      {extras.length === 0 ? (
        <p className="mt-3 text-sm text-foreground-muted">
          No extras were selected.
        </p>
      ) : (
        <div className="mt-3 min-w-0">
          <Table
            label="Reservations details"
            columns={[
              { width: 220 },
              { width: 150 },
              { width: 110 },
              { width: 90 },
              { width: 110 },
            ]}
          >
            <TableHeader>
              <TableRow>
                <TableHead className="pr-3">Extra</TableHead>
                <TableHead>Pricing</TableHead>
                <TableHead numeric>Unit price</TableHead>
                <TableHead numeric>Quantity</TableHead>
                <TableHead numeric className="pl-3">
                  Subtotal
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {extras.map((extra) => (
                <TableRow key={extra.id}>
                  <TableCell className="pr-3">
                    <p className="font-medium">
                      <TruncatedText>{extra.name}</TruncatedText>
                    </p>

                    {extra.effect === "EARLY_CHECK_IN" && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        <TruncatedText>
                          Early check-in at {extra.earlyCheckInTime}
                        </TruncatedText>
                      </p>
                    )}
                  </TableCell>
                  <TableCell>{extraPricingLabels[extra.pricingMode]}</TableCell>
                  <TableCell numeric className="tabular-nums">
                    {money(extra.unitPrice)}
                  </TableCell>
                  <TableCell numeric className="tabular-nums">
                    {extra.quantity}
                  </TableCell>
                  <TableCell numeric className="pl-3 font-medium tabular-nums">
                    {money(extra.subtotal)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </section>
  );
}

function Details({
  title,
  rows,
  contained = false,
}: {
  title: string;
  rows: Array<[string, ReactNode]>;
  contained?: boolean;
}) {
  const content = (
    <dl className="mt-3 grid gap-4 text-sm sm:grid-cols-2">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs font-semibold text-muted-foreground">
            {label}
          </dt>
          <dd className="mt-1 break-words text-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  );
  if (contained)
    return (
      <Card
        title={title}
        className={styles.standardCard}
        bodyClassName="[&>dl]:mt-0"
      >
        {content}
      </Card>
    );
  return (
    <section className="mt-6 first:mt-0 first:border-0 border-t border-border-soft pt-5 first:pt-0">
      <h3 className="text-sm font-semibold">{title}</h3>
      {content}
    </section>
  );
}

function ReservationPageFrame({
  title,
  description,
  children,
  onClose,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  onClose: () => void;
  size?: string;
}) {
  return (
    <div className={styles.workspace}>
      <PageHeader
        title={title}
        meta={
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            {description}
          </div>
        }
      >
        <Button variant="secondary" size="sm" onClick={onClose}>
          <ArrowLeft size={15} aria-hidden="true" /> Back to list
        </Button>
      </PageHeader>
      {children}
    </div>
  );
}
