# Current plan: protected booking-management contract alignment

**Status:** Implemented locally; focused protected verification passes. The
production build is still blocked by the existing Google Fonts fetch failure,
and authenticated browser/live mutation proof remains separate.

**Date:** 2026-11-02

**Archived predecessor:** `docs/plan-archive/2026-11-02-housekeeping-and-inventory-contract-completion.md`

**Scope boundary:** This plan changes protected staff/admin pages only. Public
booking-management pages and public booking-management API clients are
explicitly deferred.

**Source of truth:** `docs/frontend-integration-guide.md`, the deployed
`/api/v1/docs-json`, and the backend response schemas. The frontend must keep
money, availability, cutoffs, payment gates, and state transitions server-owned.

## Objective

Align the protected staff/admin booking-change workflow with the current
payment-gated contract. The protected pages must support fee-quote v2, all
current booking-change statuses, the new booking policy settings, payment-proof
review linkage, and settlement-aware refund handling.

## Scope and non-goals

In scope:

- protected Resort Settings at `/settings`;
- protected Booking Changes queue/detail at `/booking-changes`;
- protected Booking and reservation-detail consumers of shared booking-change
  previews and decisions;
- protected Payment Review and Payment Ledger/refund flows;
- focused protected-page tests, route status, and project-state documentation.

Explicitly out of scope:

- `/catalog/booking-management` and every public booking-management screen;
- `src/lib/booking-management/*` and public OTP, policy, preview, request
  history, withdrawal, or payment-proof client changes;
- public customer workflow tests or public browser QA;
- backend changes, new dependencies, or a payment-system replacement.

The public guide remains a contract reference, but its public checklist is not
an acceptance condition for this plan.

## Implemented protected contract changes

- Protected booking-change types/parsers now accept fee quote version `2`, all
  eight statuses, payment/cutoff/deadline fields, preview eligibility, and
  settlement refund timing.
- Booking Changes displays payment option, required/full amounts, payment and
  cutoff timestamps, payment shortfall, and settlement refund timing while
  preserving the existing review permissions and idempotency behavior.
- Resort Settings now reads, validates, and PATCHes the three protected booking
  policy fields with changed-field-only updates.
- Staff payment review now models `bookingChangeId` and purpose, labels linked
  proofs, reloads the linked change, and gates approval on the saved status and
  accepted amounts. Existing receiving-account, signed-proof, and refund
  workflows remain in place.

## Protected frontend experience after implementation

### Staff/admin workflow

1. Staff opens Resort Settings and sees the two booking cutoff-day controls and
   payment-window minutes beside the existing booking fees. Saving sends only
   changed fields and explains that policy changes affect new previews and
   payment gates.
2. Staff opens Booking Changes. The filter includes every current status:
   `PENDING`, `AWAITING_CONTACT`, `AWAITING_PAYMENT`, `APPROVED`,
   `REJECTED`, `WITHDRAWN`, `SUPERSEDED`, and `EXPIRED`.
3. Request detail displays the server-saved proposal, fee quote v2, payment
   option, required/full amounts, payment deadline, cutoff data, guest-safe
   message, internal reason, and settlement information. It never infers
   payment or status from the original booking screen.
4. Approval retains the existing internal-reason, guest-message, quoted-refund,
   fee-waiver, permission, and idempotent review behavior. A no-payment
   amendment returns `APPROVED`; a payment-gated amendment returns
   `AWAITING_PAYMENT` with `paymentDueAt`.
5. Rejection displays and submits a guest-safe message while keeping the
   internal reason staff-only. Stale, expired, duplicate, forbidden, and
   unavailable responses preserve safe retry/refresh behavior.
6. Payment Review identifies submissions with a non-null `bookingChangeId`,
   shows the linked change and amount/deadline context, refreshes server state
   before review, requires a receiving account, and provides only the
   short-lived private proof URL.
7. Approving proof uses the existing shared payment-review endpoint and lets
   the backend finalize the linked amendment atomically. Rejecting proof
   releases the temporary hold and does not manually approve the change.
8. Payment Ledger records an actual refund through the existing refund endpoint
   with settlement ID when required, external reference for non-cash methods,
   evidence when provided, and one stable idempotency key per retryable intent.
   Approval of a cancellation continues to represent an obligation, not a
   completed payout.

### Unchanged public experience

The public booking-management page, OTP flow, public preview/submission/history,
withdrawal, and customer payment-proof flow remain unchanged in this plan.
Their current contract mismatch is recorded as deferred work, not silently
treated as complete.

## Implementation parts

### Part 1 — Protected booking-change contract boundary

Update the protected/shared booking-change models and callers:

- extend `BookingChangeStatus` with `AWAITING_PAYMENT` and `EXPIRED`;
- change fee quote validation and types to version `2`;
- add protected response fields for payment option, required/full amounts,
  payment deadline, cutoff values, approval time, and current fee metadata;
- keep preview/decision payloads server-driven and preserve existing
  idempotency/error behavior;
- update direct protected booking consumers so the shared parser does not
  regress them;
- do not modify `src/lib/booking-management/*` or public components.

Primary files/callers:

- `src/lib/booking-changes/types.ts`
- `src/lib/booking-changes/booking-changes-api.ts`
- `src/app/(dashboard)/booking-changes/components/booking-change-requests-view.tsx`
- `src/app/(dashboard)/booking-changes/components/booking-change-summary.tsx`
- `src/app/(dashboard)/bookings/components/reservation-actions.tsx`
- `src/app/(dashboard)/bookings/components/reservation-amendment-dialog.tsx`
- `tests/booking-changes.test.ts`
- `tests/booking-change-requests-view.test.tsx`
- related protected reservation-action tests

Acceptance: deployed v2 protected preview/list/detail/approval responses parse;
all eight statuses render safely; malformed fields fail at the API boundary;
public booking-management files remain unchanged.

### Part 2 — Protected booking policy settings

Update:

- `src/lib/settings/types.ts`
- `src/lib/settings/settings-api.ts`
- `src/app/(dashboard)/settings/components/resort-settings-view.tsx`
- `tests/settings.test.ts`
- `tests/settings-ui.test.tsx`

Add the three booking-management policy fields with their documented ranges,
permission-gated editing, changed-field-only PATCH behavior, field-level
validation, and conflict/unavailable feedback.

Acceptance: settings read/update includes all five booking-management policy
fields without changing public settings behavior.

### Part 3 — Protected request queue and detail experience

Update the Booking Changes queue/detail to label and display the current
payment-gated fields, including `AWAITING_PAYMENT`, `EXPIRED`,
`paymentDueAt`, accepted/required/full payment amounts, cutoff data, and fee
quote v2. Preserve permission guards, guest-safe messages, staff-only internal
reasons, fee-waiver rules, server-quoted refunds, and stale/conflict refresh.

Acceptance: staff can filter, inspect, approve, and reject every supported
protected request state without browser-side financial or state inference.

### Part 4 — Protected payment-proof linkage and refund handoff

Extend the shared protected payment-review model and UI:

- `src/lib/payments/types.ts`
- `src/lib/payments/payment-submissions-api.ts`
- `src/app/(dashboard)/payments/components/booking-payment-review-view.tsx`
- `src/app/(dashboard)/payments/components/payments-view.tsx`
- `src/lib/payments/payment-ledger-api.ts`
- `src/app/(dashboard)/payments/components/payment-ledger-view.tsx`
- related protected payment/refund tests

Model `bookingChangeId` and payment purpose, expose the linkage in the queue
and detail, preserve receiving-account approval and short-lived proof access,
and verify the existing refund flow retains settlement IDs, non-cash references,
evidence, and idempotency.

Acceptance: a payment proof linked to a booking change is visibly reviewable,
approval still requires a receiving account, rejection does not bypass the
booking-change state machine, and refund payouts remain settlement-linked.

### Part 5 — Protected documentation and verification

Update `ROUTE_INTEGRATION_STATUS.md` and `docs/PROJECT_STATE.md` only after
the protected implementation gates pass. Do not expand the route-status update
into public booking-management coverage.

Focused proof:

```bash
npm test -- --run \
  tests/booking-changes.test.ts \
  tests/booking-change-requests-view.test.tsx \
  tests/reservation-actions.test.tsx \
  tests/reservation-amendment-dialog.test.tsx \
  tests/settings.test.ts \
  tests/settings-ui.test.tsx \
  tests/payment-ui.test.tsx \
  tests/refund-review-data.test.ts \
  tests/refund-review-view.test.tsx
npm run format:check
npm run typecheck
npm run lint
npm run build
```

Separate evidence gates:

- compare protected parsers and request paths with the deployed OpenAPI;
- run authenticated browser QA only for Settings, Booking Changes, protected
  Payment Review, Booking details, and refund handling;
- run live mutation proof for staff approval, payment-proof review/rejection,
  and settlement-linked refund recording.

## Stop condition

Stop when the protected staff/admin workflow is aligned with the deployed v2
contract, all current statuses and payment fields parse and render, policy
settings are editable, payment proofs are linked and reviewable, refunds retain
settlement safety, focused/full local checks pass, and protected route/project
state documentation is current. Do not claim the public customer workflow is
complete.

## Risks

- The deployed OpenAPI remains authoritative if the guide and hosted contract
  drift.
- Payment and refund mutations are financial operations; local tests cannot
  replace authenticated browser/live proof.
- Public booking-management contract mismatches remain intentionally deferred
  and must not be included in protected-page completion claims.
