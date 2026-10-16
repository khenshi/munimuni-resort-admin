# Frontend Integration Plan — Unified Staff Bookings

Updated: 2026-10-16 (Asia/Manila)

Status: Implemented — browser QA pending credentialed local sign-in

## Objective

Replace the admin Reservations list integration with the backend's unified
staff-bookings contract:

```text
GET /api/v1/bookings
```

The page must show confirmed reservation rows and still-unapproved customer
booking-payment requests in one deterministic, paginated view. The frontend
must preserve the distinction between the unified display projection and the
persisted reservation lifecycle status.

The authoritative source for this work is
`docs/frontend-integration-guide.md`.

## Scope and constraints

- This plan covers the authenticated admin/staff frontend only.
- Customer checkout, public reservation follow-up, public proof upload and
  other customer-facing frontend work are out of scope.
- The backend contract is already implemented and locally verified. Do not
  change backend behavior as part of this frontend integration.
- Use the already-reset disposable development database for QA. Do not reset
  or reseed it again, and do not add compatibility handling for the old list
  contract or removed database fields.
- Replace the staff Reservations list request with `/bookings`; do not fall
  back to `/reservations` when the unified route fails.
- Keep `/reservations/:id` for reservation detail and the existing
  payment-review routes for payment-proof detail and mutations where the guide
  requires them.
- Preserve same-origin proxy access, in-memory credentials, permission gates,
  strict response validation, decimal-string money handling and backend-owned
  status, balance, inventory and readiness decisions.
- Keep the completed removal of payment deadlines, `EXPIRED` and
  `BookingPaymentRequest.method`. This plan must not reintroduce any of them.

## Current implementation gap

The current `BookingsView` and `reservation-view-cache` assume every list item
is a `StaffReservation` and load through `listReservations`, which calls the
reservation-only route. The new contract requires a separate list-item model
because pending payment requests have no reservation yet, nullable payment
summary data and different review actions.

The existing Payments page and its New booking review / Remaining balance
review tabs remain in place. The unified Bookings page should reuse their
validated payment-request actions and detail behavior where practical rather
than creating a second incompatible payment-review implementation.

## Phase 1 — Add the unified bookings contract boundary

- Add a bookings-domain type for the unified list item and list response,
  keeping reservation detail types separate.
- Represent the guide's nullable identifiers and source-qualified key:
  `key`, `source`, `id`, `reservationId`, `bookingPaymentRequestId` and
  `reference`.
- Model the unified display statuses exactly:
  `PENDING`, `NEEDS_RECONCILIATION`, `REJECTED`, `CONFIRMED`,
  `CHECKED_IN`, `CHECKED_OUT` and `CANCELLED`.
- Model `reservationStatus`, `requestStatus` and `verificationState` as
  separate action-selection fields. Do not treat the display projection as a
  new persisted reservation enum.
- Validate package, stay, contact, units, `inventoryHeld`, `paymentOption`,
  `requiredInitialAmount`, `submittedAmount`, timestamps, pagination and
  decimal-string money fields at the API boundary.
- Accept `paymentSummary` and `balanceDue` as `null` for pending requests and
  validate reservation payment summaries only when present.
- Do not parse or invent a private proof URL in the list response.
- Add `listBookings` with only the supported query fields: `page`, `limit`,
  `source`, `status`, `type`, `from`, `to` and `search`.
- Ensure the request builder trims search, omits unset values and preserves
  the backend's default page/limit behavior.
- Keep `listReservations` available for reservation-specific detail or other
  existing flows until each caller is intentionally migrated; the Bookings
  list itself must no longer call it.

Acceptance: valid unified reservation and pending-request rows parse; malformed
source/status/identifier/money/pagination payloads fail with the existing
structured API error; the list request targets `/bookings` and never sends
unsupported query fields.

## Phase 2 — Replace the Reservations list integration

- Update `BookingsView` to load the unified list and adapt its cache to the new
  list-item type, source-qualified keys and nullable reservation IDs.
- Preserve pagination, request cancellation/stale-response protection,
  retry behavior, empty states and the existing list/calendar view switch.
- Add the `source` filter with `ALL`, `RESERVATION` and
  `BOOKING_PAYMENT_REQUEST` options.
- Replace the reservation-only status filter with the seven unified display
  statuses and labels from the guide.
- Keep search, booking type and saved-start-date filters aligned with the
  guide. Search must cover references, packages, contacts and external
  payment references through the backend query.
- Keep the backend's created-date descending order and source-qualified key
  tie-breaker; do not sort or merge rows into a client-invented order.
- Update table columns so pending requests can render without a reservation,
  payment summary or balance. Show authoritative submitted/request amounts
  where applicable and avoid fabricated deposit or balance values.
- Keep reservation rows recognizable as reservations and payment-request rows
  visibly distinguishable as pending booking reviews.
- Adapt the calendar to the unified row shape and saved stay dates. Rows with
  no reservation must open payment-request detail instead of calling
  `getReservation` with a request ID.

Acceptance: one page can display both source types, approved requests do not
duplicate their confirmed reservation, source/status/type/date/search filters
produce the documented query, pagination remains correct, and no pending
request is cast to a `StaffReservation`.

## Phase 3 — Route detail and action behavior by source

- Change selection state from `StaffReservation | null` to an explicit
  source-aware selection model.
- For reservation rows, load `/reservations/:id` and keep the existing
  reservation detail, occupant, payment, assignment, readiness and stay
  operations.
- For booking-payment-request rows, load the existing staff request detail
  route and display server-returned payment option, required initial amount,
  submitted amount, held units, inventory state, proof and review history.
- Keep private proof access out of the unified list and fetch/refresh it only
  in the detail surface.
- Render actions from `source`, `reservationStatus`, `requestStatus` and
  `verificationState`, not from the projected display status alone.
- For `PENDING`, allow view, approve, reject and held-unit reassignment when
  the user has the relevant permissions.
- For `NEEDS_RECONCILIATION`, keep the existing reconciliation workflow and
  disable approve and reassignment.
- For `REJECTED`, provide history/detail only.
- For reservation rows, use reservation actions from the existing detail
  contract. Do not add a second customer-booking confirmation action.
- Preserve receiving-account selection and the existing review error,
  conflict, retry, refresh and request-ID behavior.

Acceptance: every row opens the correct detail route; request IDs are never
used as reservation IDs; unavailable actions are hidden or disabled according
to permissions and request state; no private proof URL is exposed in list
data.

## Phase 4 — Align mutations and refresh behavior

- Reuse or extract the existing booking-payment review dialog/action logic so
  Bookings and Payments share approval, rejection and reconciliation behavior.
- Keep approval as:

  ```text
  POST /api/v1/booking-payment-requests/:id/approve
  { "paymentAccountId": "<receiving-account-uuid>" }
  ```

- Keep rejection as:

  ```text
  POST /api/v1/booking-payment-requests/:id/reject
  { "reason": "Payment proof could not be verified" }
  ```

- Implement held-unit reassignment through the existing assignments route,
  preserving complete requirement coverage, active-unit validation, overlap
  checks, overdue occupancy checks and conflict handling.
- After approval, rejection or reassignment, refresh the unified list and the
  selected detail. After approval, the request row must disappear and the
  linked confirmed reservation must be available on refresh.
- Keep reservation cancellation on the existing preview/settlement workflow.
  Update reservation status integration so generic confirmation and
  rejection are not rendered or submitted for reservation rows.
- Preserve check-in, checkout, occupant, assignment, payment and readiness
  refreshes after reservation mutations.

Acceptance: review mutations use the documented endpoints and permissions,
conflicts reload authoritative state, approval does not leave a duplicate
request row, and no generic reservation confirmation/rejection request is
made.

## Phase 5 — Reconcile queues, filters and navigation

- Make derived queues source-aware:
  - arrivals and departures apply to reservation rows with saved stay dates;
  - incomplete guest and physical assignment queues apply only where a
    reservation and its registration/assignment data exist;
  - outstanding-balance queues apply only when a reservation payment summary
    reports a non-zero `balanceDue`;
  - pending and reconciliation payment requests remain discoverable through
    unified status/source filters rather than fabricated reservation queues.
- Update dashboard links, notification deep links and route query handling so
  a unified row can open either reservation or payment-request detail.
- Preserve permission-driven visibility: list access requires
  `reservations:read`; review, cancellation, assignment and payment actions
  retain their existing backend-aligned permissions.
- Update any route integration/status documentation that still describes the
  Reservations page as reservation-only.

Acceptance: dashboard and notification links open the correct source, queue
counts do not treat pending requests as confirmed reservations, and every
action remains permission-gated at both the UI and backend boundaries.

## Phase 6 — Tests and focused QA

Add focused regressions for:

- Unified query construction, URL encoding, defaults and omission of unset
  fields.
- Strict parsing of reservation rows, pending requests, reconciliation rows,
  rejected rows, nullable payment summaries and invalid payloads.
- List rendering with mixed sources, source/status filters, pagination,
  deterministic ordering and duplicate suppression after approval.
- Reservation and payment-request detail routing, including the correct ID
  type and source-specific empty/loading/error states.
- Allowed and disallowed actions for `PENDING`,
  `NEEDS_RECONCILIATION`, `REJECTED` and each reservation lifecycle status.
- Approval, rejection, reassignment, conflict refresh and post-mutation list
  refresh behavior.
- Calendar and derived queue behavior for mixed-source results.
- Regression that no generic reservation confirmation/rejection action is
  rendered or submitted, and that removed deadline/`EXPIRED`/
  `BookingPaymentRequest.method` behavior remains absent.

Browser QA against the already-reset disposable local database should verify:

1. The Bookings page shows both a confirmed reservation and an unapproved
   booking-payment request when fixtures contain both.
2. Source, unified status, type, search and saved-start-date filters work.
3. A pending request opens payment detail and exposes only its allowed review
   actions.
4. Reconciliation and rejected requests expose their restricted actions.
5. Held-unit reassignment refreshes the request row without approving it.
6. Approval replaces the request with the confirmed reservation after refresh.
7. Existing reservation details and lifecycle actions still work, including
   cancellation through the booking-change workflow.
8. Calendar and dashboard/notification links open the correct source.
9. No customer-facing frontend is changed, and no removed deadline, expired
   status or booking-payment method field is rendered or submitted.

Do not perform destructive or financial mutations against a non-disposable
environment. Use local fixtures/mocks for mutation regressions and the
already-reset disposable database for authorized browser QA.

## Verification and rollout

1. Confirm the guide and local implementation agree before editing each
   contract boundary; do not infer fields not documented by the backend.
2. Run the focused unified-bookings/API/parser/UI tests after each phase.
3. Run:

   ```text
   npm run format:check
   npm run typecheck
   npm run lint
   npm run build
   ```

   Use the documented Webpack build fallback only when the default build is
   blocked by the environment.
4. Run `git diff --check` and repository searches for the old
   reservation-only list call, unsupported status handling and incorrect
   request/reservation ID assumptions.
5. Complete browser QA against the already-reset disposable database.
6. Deploy the admin frontend only after the matching backend contract is
   available. No compatibility release, dual-read period or database
   conversion is required for this integration.

Implementation verification completed on 2026-10-16:

- Focused unified-bookings, reservation-action and payment-review coverage
  passes.
- Full repository suite: 397 passed, with the two existing password-recovery
  UI failures remaining outside this integration.
- `npm run format:check`, `npm run typecheck`, `npm run lint` and
  `git diff --check` pass.
- `npm run build -- --webpack` passes. The default Turbopack build remains
  blocked by unavailable Google Fonts network access in the environment.
- Credentialed browser QA was attempted against the local admin surface but
  could not proceed because Safari required the local saved password; no
  financial or destructive action was performed.

## Completion criteria

This plan is complete when the admin Bookings route reads only the unified
`/bookings` list contract, renders both supported sources with correct
projection/action behavior, preserves existing reservation and payment review
workflows, passes focused and repository validation, and passes the listed
browser QA scenarios without customer-facing changes.
