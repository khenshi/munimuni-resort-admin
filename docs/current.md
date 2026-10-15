# Frontend integration plan

Updated: 2026-10-15

Status: Phases 1–7 implementation slices are connected, including staff
booking changes, settlements, revenue, notifications and recovery. Local HRIS
roster mutation verification is complete. Local Milestone 17 activation,
deactivation, payment approval, create and rejection proof is recorded below;
conflict/retry is covered by focused tests and the destructive database path by
the controlled development reset. Desktop isolated-browser proof and a
390x820 responsive viewport pass are complete; no physical-device proof is
claimed. Deployed desktop failure reproduction is recorded below.

## Evidence and scope

Based on `docs/frontend-integration-guide.md`, the current frontend implementation,
and the deployed OpenAPI retrieved on 2026-10-14 from
`https://munimuni-resort-backend.onrender.com/api/v1/docs-json`.
The deployed document contains 184 paths and 211 schemas. Published routes do
not prove that optional feature flags, migrations, email delivery or media are
operational; those require separate verification.

Integrate the admin workflows and reconcile the existing `/catalog` customer
surfaces in this repository. The separate customer application, backend changes,
production migrations and provider configuration are outside this plan's code
scope. Preserve existing UI conventions, permissions, same-origin proxy,
in-memory credentials and server-owned financial calculations.

## Phase 1 — Restore compatibility with deployed contracts

- [x] Update booking-request and balance-proof types/parsers to accept nullable
      methods and contact emails, and nullable balance-proof reservation deadlines.
      Render unclassified methods explicitly and retain historical method values.
- [x] Add receiving-account ID/snapshot validation and historical display to
      review and payment history responses. Use saved snapshots rather than current
      account details for past payments.
- [x] Load active receiving accounts without caching. Require explicit selection
      in both staff approval dialogs and send `{paymentAccountId}`. Refresh choices
      after inactive-account conflicts and preserve the selected account for an
      uncertain identical retry.
- [x] Remove `method`, `paymentMethod` and `paymentAccountId` from public proof
      intake, including the staff-assisted advance path. Require a nonblank reference.
      Keep the walk-in payment method: its authenticated contract still requires it.
- [x] Collect a trimmed 1–1,000 character reason for package, accommodation-type
      and physical-unit deactivation. Include it in unit preview confirmation while
      retaining replacement review and renewed consent after conflicts.
- [x] Add `BOOKING_REQUEST_PENDING`, `AWAITING_CONTACT` and `REFUND_PAYOUT_DUE`
      to stay-readiness types, validation and labels. Preserve backend eligibility.
- [x] Change existing payment-request lookup to reference-only input and revise
      saved lookup context, field requirements and error copy.

Acceptance: current submission, review, deactivation and readiness screens can
consume valid deployed responses and send contract-valid payloads. Focused tests
cover nullable fields, both approval bodies, forbidden public intake fields,
reason validation, reference-only lookup and each new readiness blocker.

Phase 1 verification (2026-10-14): all 280 tests across 52 files pass;
format check, typecheck, lint and diff whitespace checks pass. Production build
verification uses `npm run build -- --webpack`: the default Turbopack build
failed on a process/port restriction in this environment. Existing locked test
dependencies were restored without manifest or lockfile changes. The deep agent
implemented/reviewed payment changes and reviewed deactivation/readiness changes
with no blocking findings. No live payment or inventory mutation was submitted,
and no mobile verification is claimed. Authenticated desktop verification of the
deployed frontend reproduced the payment-queue error; local post-patch browser
verification remains pending because the local tab was not authenticated.

## Phase 2 — Settings and receiving-account management

Depends on Phase 1's receiving-account boundary.

- [x] Add Settings account list/create/edit, ordering, deactivate/reactivate and
      optional QR upload/replace/remove with `settings:read`/`settings:update` gates.
      Preserve string account numbers and do not expose account deletion.
- [x] Handle saved-account/upload partial success, image validation, unavailable
      instructions and refreshed account state after upload conflicts.
- [x] Add `bookingChangeFee`, `bookingCancellationFee` and
      `reservationDownpaymentPercentage` to settings types, validation and editing.
      Submit changed fields only; fees remain decimal strings.
- [x] Display active public payment instructions and uncropped optional QR images
      in existing checkout. An empty account list must retain proof intake for guests
      who already paid.

Phase 2 settings verification (2026-10-14): focused contract/UI tests cover the
documented settings routes, staff response validation, policy-field validation,
changed-only PATCH bodies, public empty-list handling, permission-gated mutations
and leading-zero account numbers. QR upload validation, partial-save messaging and
conflict refresh are implemented; no live account, QR or settings mutation was
submitted.

## Phase 3 — Booking creation, extras and walk-in follow-through

Depends on Phase 1; public account instructions depend on Phase 2.

- [x] Add public extras discovery and selection to staff-assisted and existing
      public booking creation. Include identical `selectedExtras` in quote and final
      submission; serialize multipart extras as JSON and include them in retry identity.
- [x] Validate/display quote extras, extras subtotal and saved effective schedules.
      Refresh the authoritative quote after selection or availability changes.
- [x] Complete public full/downpayment selection using server amounts. Submit
      `paymentOption` explicitly and display saved payment terms in review/receipts.
      Remove misleading full-payment-only copy when downpayment is offered.
- [x] Keep walk-ins fully paid, arriving today in Manila, and gated by both
      `reservations:create` and `payments:create`. Preserve optional email, required
      non-cash reference, optional original non-cash screenshot and stable file-digest
      retries, including across midnight.
- [x] Add optional walk-in payment-evidence viewing through the signed evidence
      endpoint with both read permissions and expiry refresh.
- [x] Add the backend-supported booking-type filter to reservation query/UI.
- [x] After walk-in creation, guide staff through existing occupant registration,
      assignments, readiness and explicit check-in; creation must not imply arrival.

Acceptance: extras and payment terms survive quote/submission/review; a walk-in
returns `WALK_IN`/`CONFIRMED`, and check-in remains a distinct server action.
Verify day-tour/overnight, cash/non-cash, absent email, evidence expiry and retries.

Extras, quote and payment-term verification (2026-10-14): focused contract/UI
tests cover public active-extra loading, per-quantity selection, selected-extra
JSON in quote and multipart requests, shared selection state, retry fingerprints,
quote extra subtotals and effective check-in/check-out schedules. Public checkout
uses the quote's exact full/downpayment amounts, sends `paymentOption` explicitly,
and displays saved terms in the receipt, customer lookup and staff review. Focused
walk-in tests cover both permissions, Manila-today/full-payment constraints,
optional email, non-cash references and evidence, plus stable retries across
Manila midnight. Signed walk-in evidence tests cover both read permissions,
missing evidence and temporary URL refresh. Walk-in creation tests retain the
explicit post-create occupant/check-in guidance. No live booking mutation was
submitted.

## Phase 4 — Staff booking changes, settlements and stay operations

Depends on Phases 1–3 contract boundaries and fee settings.

- [x] Add `reservations:review_requests`, `reservations:amend`,
      `reservations:cancel` and `booking-fees:waive` permission constants and
      remove the unusable generic cancellation status option from the legacy
      status form. Dedicated cancellation uses the workflow below.
- [x] Validate/display booking version and change status in reservation details;
      legacy responses normalize to version `0` and `NONE`.
- [x] Integrate request queue/details, approval/rejection, direct change previews,
      amendment/cancellation, revision holds/dismissal and revision history.
      The typed request list/detail and approve/reject API boundary is now ready;
      its permission-gated queue and detail UI are now connected;
      quoted guest-request approve/reject controls are now connected without
      waiver UI; amendment-permission staff can place revision holds and
      dismiss awaiting-contact holds, preview/submit direct amendments and
      inspect immutable reservation revisions.
- [x] Replace generic cancellation status submissions with the dedicated preview
      and cancellation workflow. Staff cancellation now requires a fresh server
      quote, separate private and guest-visible reasons, an agreed refund, and
      an idempotent submission.
- [x] Display server fee quotes, expiry, proposed details, balance and refund.
      Approval uses the quoted net refund; full waiver uses the pre-fee refundable
      amount and requires `booking-fees:waive` plus a private reason. A stale quote
      requires refreshed review and explicit confirmation.
- [x] Extend payment history/refunds with settlements, remaining obligations,
      financial adjustments, `settlementId`, evidence upload and signed evidence reads.
      Link payouts to their originating settlement; recording means completed external
      payment. Payment history now displays normalized settlement obligations,
      financial adjustments and linked-refund/evidence metadata; settlement-linked
      payout recording, optional private evidence upload and signed evidence reads
      are connected. New refund payouts are blocked after checkout while permitted
      void corrections remain available. Payment and linked-refund correction voids
      preserve history, require the existing permission and reason flow, and refresh
      the authoritative ledger so restored obligations are shown after correction.
      Focused API and UI regressions cover encoded correction requests, post-checkout
      refund correction, payment-void restrictions while a refund is active, and
      restored settlement balances.
- [x] Refresh reservation/readiness after relevant occupant, payment, assignment
      and change mutations, including when lifecycle status stays unchanged.
      The reservation dialog now reloads the authoritative reservation and
      readiness snapshot after occupant and booking mutations, including unchanged
      lifecycle status; the payment ledger reloads after payment mutations.
      Pending requests/holds block check-in; unpaid agreed refunds block checkout.
- [x] Handle feature-disabled, permission, stale-version, inventory and settlement
      conflicts without synthesizing outcomes. Prevent new post-checkout refunds
      while retaining permitted correction voids and identical retry behavior.
      Permission-gated booking-change and payment actions preserve server conflict
      messages, reload authoritative state after stale conflicts, map unavailable
      and throttled states safely, block payment voids while settlement obligations
      remain, and keep post-checkout refund corrections available. Focused
      regressions cover settlement, stale booking-change conflicts, feature-disabled
      and throttled queue states. Credentialed mutation verification remains manual.

Acceptance: server previews and saved settlements drive every amount/state.
Meaningful regressions and an additional deep review are required for financial
and authorization changes. Credentialed mutation checks use an approved test
environment and remain distinct from production proof.

## Phase 5 — Guest booking management and public follow-up

Depends on Phase 4 boundaries; applies to this repository's customer surfaces.

- [x] Integrate reference-only reservation, guest-list and proof-history lookups;
      retain email fields where occupant replacement and proof upload require them.
      The reservation follow-up route also supports complete guest-list replacement
      from the server-returned occupant data.
- [x] Add remaining-balance proof submission using the refreshed full balance,
      required reference/private file and stable retry identity.
- [x] Add booking-management OTP request/verification, memory-only management
      token, fee policy, preview, explicit fee acknowledgement, request history and
      pending-request withdrawal.
- [x] Handle expiry/revocation, resend limits, generic confirmations, stale quotes
      and feature-disabled states. Tokens and private evidence URLs are not persisted.

Acceptance: public reads use their distinct reference-only contracts; management
credentials and staff authentication remain separate; guest history exposes only
guest-safe information. Coordinate duplicate functionality with the separate
customer application before release.

## Phase 6 — Revenue and completed sales

Depends on validated payment/account/settlement shapes; can proceed independently
of guest UI after those boundaries stabilize.

- [x] Add a `revenue:read` route/navigation surface accessible to Finance without
      requiring payment-proof or mutation permissions. The Payments route's global
      ledger now reads `GET /revenue/transactions`.
- [x] Integrate summary, trends, paginated transactions and completed sales with
      documented paired Manila date filters and endpoint-specific query fields.
      Paginated transactions, summary, zero-filled daily/monthly trends and
      completed sales are connected.
- [x] Distinguish receipts, paid refunds, net cash, cumulative collection,
      outstanding refund promises, checkout-recognized sales and cancellation fees.
      Display voids but honor `includedInTotals`; surface legacy snapshot exclusions.
- [x] Keep the missing `/payments` global ledger contract distinct from
      `/revenue/transactions`; the reporting view adapts signed movements,
      direction, source, void status and `includedInTotals` explicitly. A report
      `503` remains an unavailable state and never becomes zero totals.

Acceptance: totals are server-provided decimal strings; Finance permissions,
negative net cash, voids, filters, pagination and unavailable backfill are tested.
Require deep financial review.

## Phase 7 — Notifications and password recovery

Notifications depend on resource destinations from earlier phases; recovery can
be implemented independently.

- [x] Add own-inbox list, unread count, individual/read-all actions and a bell.
      Poll approximately every 30 seconds while visible/authenticated; stop on hide
      or logout and clear account-specific data when the account changes.
- [x] Refresh on opening/returning and after read actions. Opening alone does
      not mark all read. Route schedule alerts to My Schedule, operational alerts to
      existing resource details and booking changes to review. Recheck access there.
- [x] Add login recovery: email, six-digit string OTP, resend countdown,
      memory-only reset token, confirmed 12–128 character password and return to login
      after reset. Preserve generic responses and clear authentication state. The
      `/forgot-password` flow now validates reset expiries, protects delayed
      responses, and keeps recovery credentials out of URLs and storage.
- [x] Validate proxy Origin forwarding for recovery and disabled/throttled states.
      Focused proxy coverage preserves mismatched and absent Origin headers and
      upstream `403`, `429` and `503` responses.

Acceptance: notification polling/account cleanup and safe navigation are covered;
recovery never stores credentials and handles expiry/reuse/throttling. Verify
feature availability and live email separately; require deep auth review.

## Credentialed browser verification (2026-10-15)

Read-only verification was completed in the authenticated local Safari session
as Demo Superadmin. HRIS Staff profiles loaded five fixture rows: two linked
active profiles, two unlinked active profiles, and one ended profile. A linked
profile detail showed its status and safe empty-history state. Rosters loaded
the October 12–18 Housekeeping week with four staff rows and no duties; List
view reported no duties. Attendance loaded its empty result state, Leave loaded
its empty request state, and Configuration showed the active/inactive
department, job-title, leave-type and shift-template catalogs. My Schedule
correctly reported that the Superadmin account is not linked to an active staff
profile.

Staff access exposed the six local fixture accounts, including Housekeeping,
Manager, Admin and Superadmin roles. Its first load briefly showed a generic
error alongside the table; Retry reloaded the six records without the error.
No account was created, linked, suspended, or otherwise changed. The second
open Muni-Muni tab was a production Superadmin session, not a separate test
role.

Milestone 17 read-only proof also completed locally. Booking Extras loaded five
saved records, including flat, per-quantity and early-check-in configurations.
The Early Check-in and Corkage detail dialogs preserved their saved pricing,
applicability, quantity and future-quote notes. Reservation
`MUNI-1000000000000002` displayed saved Early Check-in and Corkage snapshots,
the ₱1,000.00 extras subtotal and saved Manila schedule. Payment request
`PAYREQ-0000000000000002` displayed its saved Early Check-in snapshot, ₱500.00
extras subtotal, ₱13,000.00 total and saved Manila schedule.

Additional local role checks used the documented development fixtures. Demo
Housekeeping was linked to Test 2 Employee and My Schedule showed the active
profile with an empty published-duty week, zero attendance totals and no
housekeeping-side HRIS navigation. Demo Manager could open Staff profiles,
Rosters, Attendance, Leave and Configuration: the directory exposed Details
only, configuration catalogs had no add/edit controls, Attendance was empty,
and Request leave was disabled. The Manager roster loaded the empty
October 12–18 grid; no duty, draft or publish action was submitted. Demo Admin
exposed Add/Edit staff controls, catalog Add/Edit controls, Add duty and
Request leave, confirming the separate administrative mutation surface without
submitting any mutation. The Manager and Superadmin sessions provide the
required HRIS permission coverage for this verification; a separate HR login
is not required for the current gate.

Milestone 17 role-specific checks also ran as Demo Manager. Booking Extras
loaded all five fixtures with Add, Edit and lifecycle controls. New booking
review opened `PAYREQ-0000000000000002` with its saved extra and schedule;
Reject was available while Approve stayed disabled until a receiving account
was selected. The review was closed without selecting an account or submitting
approval/rejection.

Milestone 17 mutation verification then completed locally as Demo Superadmin.
The existing `Retired Picnic Setup` catalog record was edited from Inactive to
Active and the refreshed table showed the successful state, then restored to
Inactive through the same edit flow; the refreshed table showed Inactive with
an Activate action. The pending
`PAYREQ-0000000000000002` request was approved for ₱13,000.00 using the Demo
Bank receiving account. The review returned Approved with a saved BANK
TRANSFER account snapshot and created confirmed booking
`MUNI-F8A4E548B7E4EDE7`; the held units were released.

HRIS roster mutation verification completed locally as Demo Superadmin. A duty
for Test 3 Employee on October 12, 2026 from 08:00 to 17:00 was added, saved as
a private draft, published, and verified in the Roster List view.

Milestone 17 isolated local completion evidence (2026-10-15) then ran through
the disposable local stack: the admin at `http://localhost:3004` used the
backend at `http://localhost:3003`, whose configured database target was the
development Neon database. This was not production or the Render-backed tab.
Before that isolation was established, an earlier create attempt on the old app
was submitted while its `.env` still pointed at Render. It was left Inactive,
is excluded from all evidence below, and no further Render mutation was made.
As Demo Superadmin:

- Booking extra create succeeded for `Milestone 17 Local Create Probe` with
  slug `milestone-17-local-create-probe`, Day tour, Flat ₱100.00 and Inactive
  status. The success notice appeared and the table refreshed from five to six
  results.
- New booking review opened `PAYREQ-0000000000000002`; after submitting the
  reason `Submitted proof does not match the requested payment.`, the detail
  view returned `Rejected`, persisted the reason, and changed `Inventory held`
  from `Yes` to `No`. No receiving account was recorded.
- The focused Milestone 17 suite passed 44/44 tests. It includes explicit
  payment conflict refresh and uncertain-identical-retry coverage plus unit
  deactivation conflict refresh and renewed approval. No concurrent live
  conflict was claimed.
- The guarded destructive database path was exercised with the development-only
  `db:reset:testing` flow after previewing and matching its exact host/database
  target. It completed the reset and reseed successfully. The isolated backend
  API proof then deleted the known inactive, unreferenced `COTTAGE-04` fixture:
  `DELETE` returned `204`, filtered inventory no longer returned the unit, direct
  lookup returned `404`, and the `ACCOMMODATION_UNIT_DELETED` audit event was
  present. The Physical Units browser view rendered the same guarded
  `Delete permanently` action, but the final UI deletion was not submitted.

The desktop browser proof is complete for the available local gates. Safari
Responsive Design Mode at 390x820 also rendered the Physical Units and Booking
Extras routes with collapsed navigation, stacked filters and compact action
columns. Responsive component tests cover dialog constraints and reduced-motion
behavior; no physical-device proof is claimed.
After the fixture repair, the full admin suite passed 391/391 tests across 78
files; format, typecheck, lint and the Webpack production build also passed.

## Verification and handoff for each phase

- [ ] Inspect current worktree and relevant contracts before editing. Preserve
      pre-existing changes and obtain direction before adding dependencies.
- [ ] Add focused contract and workflow regressions proportional to the change;
      verify desktop/mobile, loading, empty, validation, forbidden, conflict and retry
      states for changed UI. Avoid live business mutations without test authorization.
- [ ] Run focused tests, `npm run format:check`, `npm run typecheck`,
      `npm run lint` and `npm run build`; inspect the final diff.
- [ ] Record baseline failures separately. The audit found lint passing and
      typecheck blocked by missing Testing Library modules/matcher types. Restoring
      existing locked dependencies with `npm ci --ignore-scripts` resolved that gap;
      no manifest or lockfile changes were needed.
- [ ] Update `docs/PROJECT_STATE.md` and `ROUTE_INTEGRATION_STATUS.md` with actual
      completed coverage, and architecture/decisions only when stable design changes.
      Repair the guide's missing local rollout/cache links and stale deployment claims
      from verified evidence.
- [ ] Keep implementation, mocked checks, test-environment browser proof and
      deployed behavior explicitly distinguished. No commits/pushes are implied.

Phase 1 payment follow-up (2026-10-14): staff payment parsers now normalize
omitted legacy receiving-account fields to `null` while still rejecting malformed
IDs and snapshots. Live browser verification reproduced the generic error in
both booking-payment and legacy-proof queues, and the dashboard's payment-proof
load. The public live payment-account route currently returns HTTP 500 while
the public catalog route returns HTTP 200; protected payment-route status and
backend migration/log evidence still require backend-owner verification.

## Walk-in and check-in contract clarification

The authenticated walk-in endpoint still requires `method` and full payment;
the removal of guest payment classification affects public advance/balance proof
intake. Walk-in creation returns a confirmed booking without registering guests
or checking them in. Extras, booking-type filtering and private evidence viewing
are integrated while retaining today's Manila date and original retry identity.

Check-in/check-out endpoints and their empty JSON action bodies remain supported.
The deployed readiness enum adds `BOOKING_REQUEST_PENDING`, `AWAITING_CONTACT`
and `REFUND_PAYOUT_DUE`, which Phase 1 now validates and labels. Reservation
queries now pass the selected backend booking-type filter. Pending changes and
revision holds prevent check-in; agreed unpaid refunds prevent checkout. Full
verified settlement, complete occupants, saved arrival times, valid free clean
units and rental checkout requirements remain backend-owned. Walk-ins do not
bypass early-arrival rules; selected early-check-in extras alter the saved
schedule only through an authoritative quote.
