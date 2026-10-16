# Frontend Integration Plan — Remove Payment Deadlines and `EXPIRED`

Updated: 2026-10-16 (Asia/Manila)

Status: Implementation in progress — admin contract cleanup slice complete

## Objective

Align the admin frontend with the current breaking backend contract.
Reservation payment deadlines and the `EXPIRED` reservation status are removed.
The admin frontend must display backend-owned payment and reservation state
without compatibility behavior for the old schema.

The authoritative contract for this plan is
`docs/frontend-integration-guide.md`.

## Scope and constraints

- Remove `paymentDeadline`, `expiredAt` and
  `reservationPaymentWindowHours` from models, API parsers, forms, tables,
  details, fixtures, tests and persisted client state.
- Remove `EXPIRED` from every status union, filter, badge, chart, route guard
  and test fixture. The frontend must never synthesize `EXPIRED` or
  `CANCELLED` from elapsed time.
- Remove deadline countdowns, payment-extension dialogs, expiry timers,
  client-side cancellation and all calls to
  `POST /api/v1/reservations/:id/payment-deadline`.
- Remove `BOOKING_EXPIRED`, `PAYMENT_DEADLINE_CHANGED`,
  `reservation.expired` and `reservation.payment_deadline_extended` from
  frontend notification, audit and resource handling.
- Completely remove `BookingPaymentRequest.method` from the Prisma schema,
  database, DTOs, API responses, examples, seed/reset scripts, services,
  fingerprints and tests. Public booking payment requests must neither accept
  nor return a payment method.
- Keep payment methods where they remain part of the payment contract:
  `Payment.method`, `PaymentSubmission.method`, refund records,
  payment-account classification and receiving-account snapshots.
- Preserve the same-origin proxy, permission gates, in-memory credentials,
  backend response validation, decimal-string money handling and server-owned
  status, balance and availability decisions.
- Do not add compatibility fallbacks for the removed fields or status.
- Do not add compatibility handling for `BookingPaymentRequest.method`; the
  development and deployed databases used for this rollout are disposable.
- The used and deployed database is disposable for this rollout. It can be
  reset and reseeded, so removed deadline fields, expiry timestamps and
  `EXPIRED` records do not need to be migrated, preserved or read by the new
  frontend contract.
- Customer checkout, public reservation follow-up, public proof upload and
  other customer-facing frontend changes are outside this plan. The admin may
  consume the resulting staff review queues, but does not change the customer
  application.

## Phase 1 — Reconcile the shared contract boundary

- Regenerate or refresh frontend API types from the current Swagger contract.
- Remove the retired fields from TypeScript types, runtime parsers, Zod
  schemas, API adapters and shared fixtures.
- Remove `BookingPaymentRequest.method` from frontend integration notes,
  TypeScript types, runtime parsers, Zod schemas, API adapters, request
  payloads, response examples and shared fixtures. The admin frontend must not
  display, submit, synthesize or fingerprint this field.
- Remove `EXPIRED` from reservation status types and all runtime allowlists.
- Remove deadline fields from reservation and payment response normalization.
- Remove deadline-related request helpers, permission actions, notifications,
  audit values and route query handling.
- Search the repository for each removed field, status and endpoint and resolve
  every runtime or test reference rather than leaving dead compatibility code.

Acceptance: valid current reservation and payment responses parse; old fields
and `EXPIRED` are rejected or absent according to the current contract; no
frontend request targets the removed payment-deadline route or sends or
expects `BookingPaymentRequest.method`.

## Phase 2 — Update reservation administration

- Keep only these reservation statuses:
  `PENDING`, `CONFIRMED`, `CHECKED_IN`, `CHECKED_OUT`, `REJECTED` and
  `CANCELLED`.
- Remove expired labels, filters, badges, status transitions, charts, route
  guards and empty-state copy from Bookings, dashboard queues, guest history,
  front desk and reservation details.
- Remove payment-deadline displays, countdowns, urgent deadline queues,
  extension controls and extension dialogs.
- Replace deadline-oriented reservation detail content with the authoritative
  `paymentSummary.balanceDue` and payment state.
- Keep the backend-provided reservation status and lifecycle transitions
  unchanged; do not infer a new status in the browser.
- Preserve existing occupant registration, unit assignment, amendment,
  cancellation and check-in workflows.

Acceptance: Bookings and related routes show only the six current statuses,
fully paid reservations do not display a fabricated deadline, and a pending
reservation is never automatically cancelled or expired by the client.

## Phase 3 — Update admin booking-payment review

- Keep the staff **New booking review** queue for incoming booking-payment
  requests; customer checkout implementation is outside this plan.
- Display backend-returned `paymentOption`, `downpaymentPercentage`,
  `requiredInitialAmount`, `amount`, `paymentSummary.balanceDue` and
  `deposit.satisfied` without recalculating them in the admin frontend.
- Do not display, accept or submit `BookingPaymentRequest.method` in the New
  booking review flow. Preserve payment-method handling only on the payment
  records and account snapshots where the backend contract still requires it.
- Remove payment-window and expiry copy from review dialogs and booking
  request details.
- Preserve receiving-account selection, proof approval/rejection,
  reconciliation handling, held-unit display and authoritative refreshes after
  each review decision.

Acceptance: staff can review full-payment and downpayment requests using the
server-returned amounts and terms, without a deadline or client-triggered
cancellation being shown or submitted.

## Phase 4 — Support admin payment operations without deadlines

- Keep the staff **Remaining balance review** queue for existing-reservation
  proof submissions; do not modify the customer proof-upload surface here.
- Keep staff-recorded onsite payment through
  `POST /api/v1/reservations/:id/payments` with `payments:create`.
- Refresh reservation details and payment history after staff-recorded or
  approved proof payments.
- Preserve cash handling as a staff-attested onsite payment.
- Preserve the payment method on `Payment.method` and
  `PaymentSubmission.method`, along with refund records, payment-account
  classification and receiving-account snapshots; this does not restore a
  method on `BookingPaymentRequest`.
- Keep `PAYMENT_DUE` as the readiness blocker while the server reports a
  non-zero verified balance.

Acceptance: staff can review approved proof submissions and record onsite
remaining payments; both admin workflows refresh the authoritative balance
without creating or extending a payment deadline.

## Phase 5 — Keep readiness and stay operations backend-owned

- Keep check-in and checkout blocked when `PAYMENT_DUE` is present.
- Preserve readiness checks for complete occupants, saved arrival/departure
  times, valid dates and windows, booking-change holds, physical-unit
  assignments, unit occupancy/cleanliness and rental requirements.
- Remove any readiness or route logic that treats an expired deadline as a
  client-derived status.
- Keep readiness and mutation responses authoritative, including conflicts and
  refreshed reservation state after payment, occupant or assignment changes.

Acceptance: no payment deadline is required by the admin readiness flow; the
server permits stay operations only when the current balance and all other
readiness conditions are satisfied.

## Phase 6 — Fixtures, tests and state cleanup

- Update mocks, fixtures, snapshots and test expectations to use only the six
  supported reservation statuses.
- Add admin regressions for full and downpayment booking-request review,
  non-zero balance without a deadline, remaining-balance proof review and
  staff-recorded onsite payment.
- Add regressions proving `PAYMENT_DUE` blocks check-in and checkout while the
  balance remains outstanding.
- Verify no expiry countdown, expired badge, deadline-extension action,
  deadline notification or removed browser-storage field remains.
- Verify `BookingPaymentRequest.method` is absent from the Prisma schema,
  database contract, DTOs, API responses, examples, seed/reset scripts,
  services, fingerprints, frontend integration notes and tests, while the
  remaining payment-method fields continue to work in their supported records.
- Verify no API call is made to `/payment-deadline`.

## QA scenarios

Run against the already-reset and seeded disposable database; do not reset or
reseed it again as part of this frontend plan:

1. Review a full-payment booking request in the admin queue.
2. Review a downpayment booking request and its server-returned balance.
3. Display a non-zero `balanceDue` with no payment deadline in admin details.
4. Record the remaining balance onsite and verify the refreshed payment
   summary and reservation state.
5. Review an existing-reservation payment proof and verify the refreshed
   proof/history state.
6. Verify booking payment requests contain no accepted or returned payment
   method, while recorded payment and submission methods remain available where
   supported.
7. Confirm check-in and checkout remain blocked while `PAYMENT_DUE` exists.
8. Verify reservation lists, filters, badges and route guards use only the six
   supported statuses.
9. Verify no expiry countdown, expired status, deadline extension or automatic
   client cancellation is rendered or submitted in the admin frontend.

## Verification and rollout

1. Treat the backend database reset and reseed as complete. Verify that the
   already-reset disposable database is the target for admin QA and contains no
   removed deadline fields, expiry timestamps or `EXPIRED` statuses; do not
   apply the reset again.
2. Update shared types, parsers and API adapters before route-local UI work.
3. Run focused contract and workflow tests after each phase.
4. Run `npm run format:check`, `npm run typecheck`, `npm run lint` and
   `npm run build`; use the documented Webpack build fallback only when the
   default build is blocked by the environment.
5. Inspect the final diff and run repository searches for removed fields,
   values, endpoints and `BookingPaymentRequest.method`.
6. Deploy the admin frontend with the matching backend contract against the
   already-reset disposable database; no compatibility release or
   historical-data conversion is required for removed fields or statuses.

The backend reset and reseed are already complete and must not be repeated as
part of this frontend plan. Because the database is disposable, the old
database shape and old enum values are intentionally not supported after
rollout. The rollout does not need a backfill, dual-read period, compatibility
parser or preservation of removed records. One-time reset/setup names must not
appear in the runtime API or frontend contract.
