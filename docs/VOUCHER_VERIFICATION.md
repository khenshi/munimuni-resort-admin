# Voucher integration verification

Implementation date: 2026-10-30. Branch: `feature/teams-tab-refactor`.

## Contract findings

Verified `http://localhost:3100/api/v1/docs-json` and updated adjacent backend
source: voucher DTOs/controllers, snapshot schemas, checkout holds, inherited
walk-in input and amendment details. Swagger UI: `/api/v1/docs` on port 3100.

- Permissions: `vouchers:read`, `vouchers:create`, `vouchers:update`.
- Every create/PATCH needs a reason. PATCH excludes immutable code. Discount
  types are PERCENTAGE and AMOUNT. Per-night vouchers require overnight targeting.
  Definition validity dates are ISO timestamps. Package IDs and type intersect.
- Amendment voucherCode:null deliberately clears a code; omitted input preserves
  the saved code. Staff forms prefill saved codes and preserve them after errors.
- Saved voucher evidence includes definition/targeting. Allocation identity is
  optional for legacy rows; dates may be null. No live catalog reconstruction.
- Existing `/catalog` customer workflows are present here and were updated; no
  separate customer application was created. No unresolved backend DTO gap remains.

## Verification scope

Automated fixtures cover permissions, reasons, immutable updates, uppercase
creation, server redemption state, saved/legacy allocations, booking propagation,
stale quotes, amendment conflicts, immediate rejection recovery and revenue
mapping. Final command results are reported at handoff. Changed source files are
formatted; the global check has pre-existing failures in untouched source files.

Runtime verification is limited to reading live OpenAPI. Authenticated browser
reads/mutations have not been verified. No real booking, voucher consumption or
payment approval was performed. Compilation alone does not verify integration.

## Manual release checks (isolated test environment)

1. `/vouchers`, `vouchers:read`: list/filter/paginate, inspect details and refresh.
   Compare availability, redemptionStatus and redeemedAt directly to responses.
   Without read access, route/navigation must be denied. Independently remove
   create/update permissions and verify the corresponding controls disappear.
2. With create/update permission, create an uppercase test code, edit rules and
   deactivate/reactivate with reasons. Code is disabled on edit; all writes require
   reasons. Recoverable errors preserve input. Reactivation never restores a
   consumed code. `packages:read` enables package catalog selection by ID, including
   Basic Day Tour. Test type-only, ID-only and intersection restrictions, percentage
   and fixed values, ISO validity windows and overnight per-night eligibility.
3. `/bookings`, `reservations:create` plus `payments:create`: Create booking for
   walk-in and advance modes. Changing the code during quote loading must disable
   Continue until the exact replacement quote arrives. Inspect voucherCode in
   requests and server discount/final amounts. Payment uses frozen staff-hold
   evidence. Identical uncertain retries reuse their key; conflicts require a
   fresh quote/hold and an explicit new action.
4. `/bookings`, `reservations:amend`: Amend booking prefills its saved code. Editing
   criteria/code requires a new preview. Invalid vouchers preserve input and block
   old previews. Only deliberate clearing sends null. No discount is silently
   removed after a conflict.
5. `/payment-management`, `payments:review`: inspect saved voucher evidence and
   rejected reasons. Approval/unit assignment require pending review, inventoryHeld
   and no rejection code. Rejected requests cannot be approved. Decisions refresh
   the queue; revisiting `/vouchers`, focus or Refresh reloads redemption state.
6. `/payments`, `revenue:read`, Sales Summary: compare gross, voucher discount,
   net booking sales, rentals and recognized total against `/revenue/sales` for the
   chosen YYYY-MM-DD range. Discounts must never become ledger/cash movements.
7. `/catalog/packages/:slug`: code propagation and generic conflict messages;
   immediate AMOUNT_MISMATCH/PAYMENT_WINDOW_EXPIRED with inventoryHeld:false must
   require a fresh quote, new hold and new proof key. Old requests are never retried
   automatically. Check `/catalog/payment-request` server inventory wording and
   `/catalog/booking-management` fresh-preview recovery. No staff diagnostics.
8. Inspect saved reservations/change proposals with missing allocation identities
   and null dates. Render aggregate evidence; do not load current prices or voucher
   definitions to reconstruct it. Per-night dates must be exactly those returned.

## Separate customer-frontend handoff

Any separately deployed customer application must independently adopt voucher
inputs, saved evidence/legacy compatibility, generic public conflicts and fresh
quote/hold/new-proof-key recovery after immediate rejection. Reusing the original
proof key returns the original result. Staff held/consumed diagnostics stay private.
Changes to this repository's existing `/catalog` do not deploy another application.

## Check results

- TypeScript, ESLint and production build passed (build with network access for
  existing Google Fonts). Changed-source Prettier checks pass.
- The full-suite run passed 582 tests and failed the two unchanged password-recovery
  tests in `tests/password-recovery-ui.test.tsx`; both fail separately as well.
- Final focused voucher/booking/revenue checks: 70 tests passed across nine files.
- `npm run format:check` reports 214 untouched files with existing formatting issues.
  Unrelated files were not reformatted. `git diff --check` passes.
