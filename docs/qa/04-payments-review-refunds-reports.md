# QA-04: Payments, Payment Review, Refunds, and Financial Reports

Status: ready for manual execution

Scope source: repository state as of 2026-11-02.

This subsystem covers the Financial Reports route, global revenue transaction
history, reservation payment history, recording payments, refunds and refund
evidence, payment and refund voids, Payment Review, receiving-account choices,
and the refund-obligation queue. It includes the business lifecycle cases for
payment deadlines, proof expiry, amount mismatch, duplicate submissions,
refund settlement, and financial reporting boundaries.

Public payment-request lookup and public checkout navigation are covered by
QA-09. Booking creation payment collection and staff hold expiry are covered
in QA-03, with the review and settlement consequences covered here. Payment
account configuration is included only where it affects payment workflows; the
rest of resort settings belongs to the settings subsystem.

## Test setup

### Required accounts

Use accounts with exact permission combinations. The frontend may hide a
control, but the backend remains authoritative for every payment, refund,
review, and financial result.

| Fixture | Permissions needed | Purpose |
| --- | --- | --- |
| P-A | `revenue:read` | Financial Reports overview, sales summary, and global transaction history |
| P-B | `payments:read` | Reservation payment history and private refund evidence |
| P-C | `payments:create` | Record externally collected reservation payments |
| P-D | `payments:refund` | Record refund payouts |
| P-E | `payments:void` | Void incorrect payments or refunds |
| P-F | `payments:review` | Payment Management route, new booking review, balance-proof review, and review counts |
| P-G | `reservations:review_requests` | Refund Review settlement queue |
| P-H | `reservations:read` | Reservation metadata and booking links from financial screens |
| P-I | `settings:read` | Read receiving-account configuration where the backend permits separate read access |
| P-J | `settings:update` | Create/edit/activate/deactivate receiving accounts and manage QR images |
| P-FULL | P-A through P-J as applicable | Full payment lifecycle and reporting paths |
| P-NONE | Authenticated account with none of the above | Permission isolation and limited-scope states |

For a realistic reviewer, combine P-F with an active receiving account and
the appropriate reservation/booking-change read permissions. For a realistic
cashier, combine P-B and P-C. Do not assume `payments:read` grants
`payments:review`, `payments:refund`, or `payments:void`.

### Required records

Create or identify backend records and record their references before testing.
Do not use real bank details, private proof images, or real guest data.

- A confirmed reservation with no payments, one with a partial payment, one
  fully paid, and one with a refunded amount.
- A checked-out reservation and a not-yet-checked-out reservation with payment
  history.
- Payments using CASH, BANK_TRANSFER, E_WALLET, CARD, and OTHER; include a
  non-cash external reference, receiving-account snapshot, optional note, and
  at least one payment with no saved account snapshot.
- A payment with an active refund, a fully refunded payment, a partially
  refunded payment, a voided refund, and a voided payment.
- An approved booking-change settlement with zero refunded amount, a partial
  refund remaining, a fully refunded settlement, and inconsistent/invalid
  settlement data if the backend can safely fixture it.
- Pending, approved, rejected, and superseded remaining-balance payment
  submissions; include one with a null payment method.
- A pending payment submission linked to a booking change in
  `AWAITING_PAYMENT`, one whose submitted amount matches the required/full
  amount, one with a mismatch, and one whose payment deadline has passed.
- Pending, approved, and rejected booking-payment requests, including rejection
  outcomes for payment-window expiry, amount mismatch, inventory unavailable,
  invalid proof, and price changed where available.
- A booking-payment request with held units and accommodation requirements,
  plus a request with no accommodation requirement.
- Active and inactive receiving accounts, accounts with leading-zero account
  numbers, different positions, optional instructions, and optional QR images.
- Revenue transactions for bookings and equipment rentals, receipts and
  refunds, active and voided records, included and excluded totals, and an
  unlinked transaction.
- Report data that crosses a Manila day boundary, has zero results, has
  refunds and retained cancellation fees, and has completed stays missing a
  sales snapshot.

### Time, browser, and evidence setup

- Confirm backend and browser date/time behavior in Asia/Manila.
- Use desktop width at least 1280 px and a mobile viewport such as 390 x 820.
- Keep network tools available for request query, retry, idempotency, and
  signed-URL expiry checks.
- Use disposable JPEG, PNG, and WebP files under and over 5 MB. Never upload a
  real receipt or account QR image.
- For every mutation, record the transaction/reference before and after the
  action. A success toast alone is not financial verification.

## Current payment boundaries testers must know

These boundaries come from the current frontend contracts and integration
notes; they are not permission to invent a different accounting policy:

- `/payments` is Financial Reports. Its global transaction history uses
  `/revenue/transactions` and requires `revenue:read`. An account with only
  `payments:read` receives scoped reservation payment history instead.
- Legacy `/payments?view=proofs` and `/payments?view=booking-requests` URLs
  redirect to `/payment-management` while preserving the notification query
  when present.
- `/payment-management` requires `payments:review`. Its three views are New
  booking review, Remaining balance review, and Refund Review. Refund Review
  additionally requires `reservations:review_requests` to load settlements.
- Review filters use existing status/pagination endpoints. Search, method, and
  Manila date filters can load all supported status pages and filter locally;
  verify the displayed total against the filtered result, not only the first
  API page.
- Private proof and refund-evidence URLs are temporary signed URLs. An expired
  URL must be refreshed; it is not a permanent browser-stored credential.
- Payment submission status is `PENDING`, `APPROVED`, `REJECTED`, or
  `SUPERSEDED`. A booking-payment rejection can separately expose
  `PAYMENT_WINDOW_EXPIRED`, `AMOUNT_MISMATCH`, `INVENTORY_UNAVAILABLE`,
  `PAYMENT_PROOF_INVALID`, or `PRICE_CHANGED`. Do not expect a generic
  reservation payment `EXPIRED` status; that retired contract is not used.
- A linked booking-change proof can be approved only while the change is still
  awaiting payment and the submitted amount matches the saved required/full
  amount. The backend rechecks the deadline and change state at approval.
- Reservation payment history is authoritative for payment summary, balance,
  refunds, settlement obligations, financial adjustments, and transaction
  history. The browser must not recalculate the accounting result.
- Refund payouts are blocked after checkout. Existing payment/refund records
  remain visible for permitted void corrections.
- A refund tied to an outstanding settlement must select the settlement
  obligation. Agreed, refunded, remaining, and retained-fee values come from
  the server; the review queue does not recompute them.
- Global report transaction search intentionally matches the loaded page only.
  Date, source, method, direction/type, and status filters retain server-side
  full-history scope.
- Sales Summary recognizes completed service sales and retained cancellation
  fees separately. Collected cash in Overview is not the same accounting
  concept as completed-service sales.
- Report monetary values are PHP decimal strings and report timestamps/ranges
  use Asia/Manila.

## Route and navigation inventory

| Entry point | Target/result | Expected behavior |
| --- | --- | --- |
| Finance > Payments | `/payments` | Opens Financial Reports and the default Overview for a user with revenue access, or scoped Transaction History for payments-only access |
| Financial Reports history deep link | `/payments?view=ledger` | Opens Transaction History |
| Record payment deep link | `/payments?view=ledger&action=record` | Opens Transaction History and focuses the reservation lookup for recording payment |
| Reservation payment deep link | `/payments?view=ledger&reservationId=<id>` | Opens the selected reservation payment history when payment read permission exists |
| Legacy proof URL | `/payments?view=proofs` | Redirects to `/payment-management?view=proofs` |
| Legacy booking-review URL | `/payments?view=booking-requests` | Redirects to `/payment-management?view=booking-requests` |
| Finance > Payment Review | `/payment-management` | Opens New booking review and requires `payments:review` |
| Balance review | `/payment-management?view=proofs` | Opens Remaining balance review |
| Refund review | `/payment-management?view=refunds` | Opens Refund Review and applies its additional booking-change permission boundary |
| Notification review link | `/payment-management?view=proofs&notification=<id>` or booking-review equivalent | Loads the requested submission in the matching review view when permitted |
| Reservation details > payment history | Current reservation detail | Opens scoped payment history for the selected reservation when allowed |
| Refund Review > View Booking | `/bookings?reservationId=<id>` | Opens the matching booking detail when `reservations:read` exists |
| Refund Review > Reservation payments | `/payments?view=ledger&reservationId=<id>` | Opens the matching reservation payment ledger when `payments:read` exists |
| Settings > Payment accounts | `/settings` payment-account section | Reads or manages receiving accounts according to settings permissions |

## Permission and access checks

| Case | Steps | Expected result |
| --- | --- | --- |
| ACCESS-001 | Open `/payments` with P-A. | Financial Reports loads Overview, Sales Summary, and Transaction History. |
| ACCESS-002 | Open `/payments` with P-B but without `revenue:read`. | Only scoped Transaction History behavior is available; global revenue reports and global revenue totals are not exposed. |
| ACCESS-003 | Open `/payments` with P-NONE. | The route denies access and does not load financial data. |
| ACCESS-004 | Open `/payment-management` with P-F. | Payment Review loads with New booking review, Remaining balance review, and Refund Review tabs. |
| ACCESS-005 | Open `/payment-management` without `payments:review`. | The route guard denies access; no review queue or private proof loads. |
| ACCESS-006 | Open Refund Review with P-F but without `reservations:review_requests`. | The page shows the explicit settlement access limitation rather than silently showing an empty queue. |
| ACCESS-007 | Open Refund Review with P-F + P-G but without P-H. | Settlement values load; guest names and booking references are unavailable/unspecified, search is disabled, and no guest data is invented. |
| ACCESS-008 | Open Refund Review with P-F + P-G + P-H. | Guest names and booking references are enriched where reservation reads succeed; a failed enrichment remains unavailable and does not replace settlement amounts. |
| ACCESS-009 | Open a reservation ledger with P-B, then add P-C, P-D, and P-E separately. | Record payment, refund, and void actions appear only with their corresponding permissions and eligibility. |
| ACCESS-010 | Open a refund row with P-B and without P-B. | View evidence is available only with `payments:read` and an evidence flag; no signed evidence request is made for the other account. |
| ACCESS-011 | Open a transaction detail with P-A and P-B, then with P-A only. | Reservation payments navigation appears only when `payments:read` exists; global financial details remain governed by `revenue:read`. |
| ACCESS-012 | Open payment-account settings with P-I, P-J, and P-NONE. | Read access can list accounts where granted; create/edit/status/QR controls require `settings:update`; unauthorized mutations are denied. |
| ACCESS-013 | Remove a permission in another session while a review or ledger screen is open, then submit. | The backend rejects the action safely; the UI does not show a false financial success. |
| ACCESS-014 | Switch accounts in the same browser after loading payment queues, reports, or private evidence. | Counts, selected records, filters, signed URLs, and in-flight state do not cross into the next account. |

## Navigation and shared review-queue checks

| Case | Steps | Expected result |
| --- | --- | --- |
| NAV-001 | Open `/payments?view=proofs` directly. | The browser redirects to Payment Review Remaining balance review, not a stale legacy screen. |
| NAV-002 | Open `/payments?view=booking-requests&notification=<id>`. | The browser redirects to New booking review and preserves the notification identifier. |
| NAV-003 | Open `/payments?view=unknown`. | Financial Reports loads its normal default view; an unknown view does not expose a review queue. |
| NAV-004 | Open `/payment-management` without a view. | New booking review is selected by default. |
| NAV-005 | Switch between New booking review, Remaining balance review, and Refund Review. | The active tab and URL query match; switching does not retain rows or filters from the previous subtab. |
| NAV-006 | Open a notification-linked review item that no longer exists. | A clear not-found/temporary-error state appears; an unrelated submission is not opened. |
| NAV-007 | Use browser Back and Forward across report tabs, legacy redirects, and review tabs. | The browser returns to the correct route/query and does not expose a stale private proof or wrong selected reservation. |
| NAV-008 | Refresh a report or review page with filters, selection, and an open dialog. | The route returns to a safe authoritative state; it does not claim an unsaved payment/refund was committed. |
| NAV-009 | Load a report/review queue with delayed requests, then change filters or tabs. | The newest request wins; an older response cannot replace the active financial view. |
| NAV-010 | Trigger one queue request failure while another review count succeeds. | The failed count/view is marked unavailable or error; it is not presented as zero, and the successful count remains accurate. |
| NAV-011 | Click refresh/focus the window while a review count is pending. | Refresh is not duplicated uncontrollably; visible review counts can refresh on focus/visibility and after decisions. |
| NAV-012 | Open all payment routes at a 390 x 820 viewport. | Filters, tabs, rows, dialogs, evidence links, and primary financial actions remain reachable without hiding the business result. |

## Test cases: Global transaction history and reservation payment history

### Global Financial Reports transaction history

| Case | Steps | Expected result |
| --- | --- | --- |
| LEDGER-001 | Open `/payments` with P-A. | Overview is selected and Financial Reports identifies cash movement, completed sales, and recorded transactions. |
| LEDGER-002 | Select Transaction History. | The transaction filter panel and Revenue transactions table load; default year-to-date filters are visible. |
| LEDGER-003 | Apply Today, This Week, This Month, This Year, and Custom presets in Transaction History. | The selected Manila date range is sent to `/revenue/transactions`, page resets to 1, and the active range is visible. |
| LEDGER-004 | Set only From or only To, then Apply. | The form rejects an incomplete custom range with a clear message and does not load an unintended range. |
| LEDGER-005 | Set From after To. | Apply is blocked with `End date must be on or after start date.` |
| LEDGER-006 | Use a range exactly 365 days and then 366 days apart in the report range. | The accepted boundary follows the implemented `<366 days` rule; the longer range is rejected with a clear message. |
| LEDGER-007 | Apply source Bookings and Equipment rentals. | Only the selected source is requested; row labels distinguish booking versus equipment-rental transactions. |
| LEDGER-008 | Apply each payment method. | CASH, BANK_TRANSFER, E_WALLET, CARD, and OTHER filter correctly and retain their labels. |
| LEDGER-009 | Apply Recorded, Voided, All statuses, Payments, Refunds, and All transactions. | Status and direction/type query parameters match the selected filters; receipts and refunds are not confused. |
| LEDGER-010 | Click Reset/Clear after changing dates, source, method, type, and status. | Filters return to the default year-to-date/all-state configuration and pagination/search reset appropriately. |
| LEDGER-011 | Type in `Search this page` for a transaction reference, booking reference, rental reference, method, status, and amount. | Search filters only the currently loaded page as explicitly labelled; it does not claim to search all pages. |
| LEDGER-012 | Search for a known transaction on another page. | No match is shown until the server page containing it is loaded; the UI does not imply a global search failure. |
| LEDGER-013 | Use more than one page of transactions. | Shared pagination shows the server total/pages; changing page size resets to page 1 and rows do not duplicate. |
| LEDGER-014 | Inspect active receipt, active refund, voided receipt, and voided refund rows. | Direction, reference, source, method, signed amount, status, and included/excluded totals display accurately. |
| LEDGER-015 | Inspect an unlinked transaction. | It is labelled `Unlinked transaction` rather than assigned to an invented reservation or rental. |
| LEDGER-016 | Open a transaction detail. | Receipt/refund detail shows reservation/rental, source, amount, method, movement date in Manila, payment reference, receiving-account snapshot, status, and included-in-totals state. |
| LEDGER-017 | Open transaction detail with P-A + P-B and P-A only. | Reservation payments link appears only with reservation payment-read permission. |
| LEDGER-018 | Click Record payment from global history with P-C. | The scoped payment lookup opens; no payment is saved before a reservation is identified and submitted. |
| LEDGER-019 | Make the revenue transaction request fail with 403, 503, malformed data, and a network error. | The error is distinct from an empty result, Retry is available, and malformed/failed data is not displayed as financial truth. |
| LEDGER-020 | Change filters while an earlier transaction request is delayed. | The newer result remains authoritative and generated filters match the displayed rows. |

### Reservation payment history

| Case | Steps | Expected result |
| --- | --- | --- |
| LEDGER-021 | Open `/payments?view=ledger&reservationId=<id>` with P-B. | The reservation payment history loads with payment summary, settlement obligations/adjustments, and transaction history. |
| LEDGER-022 | Open Transaction History without a reservation ID and search by booking reference with P-B + P-H. | Search trims and uppercases the reference, finds the exact reservation, and loads its payment ledger. |
| LEDGER-023 | Search an unknown booking reference. | `Reservation not found.` or the backend equivalent appears; no other reservation ledger is displayed. |
| LEDGER-024 | Search by reservation UUID with P-B but without P-H. | The scoped lookup uses the required reservation identifier and does not expose a global reservation search. |
| LEDGER-025 | Inspect no-payment, partial, paid, refunded, and adjusted reservations. | Total, net paid, refunded, balance due, payment state, settlement obligations, and adjustments match the backend response. |
| LEDGER-026 | Inspect payment and refund rows with multiple dates. | Entries are flattened and sorted newest-first, with Recorded/Voided status and void reason where present. |
| LEDGER-027 | Use more than 10 reservation transactions. | Local transaction pagination shows the correct count, supports 10/20/50, and changing page size resets to page 1. |
| LEDGER-028 | Open a checked-out reservation ledger. | A warning says refund payouts are closed after checkout; existing records remain readable and refund action is not offered. |
| LEDGER-029 | Inspect saved receiving-account snapshots. | The historical snapshot is shown on payment rows even if the current account name/number later changes or the account becomes inactive. |
| LEDGER-030 | Load payment history with 403, 404, 409, 429, 503, and malformed responses. | Permission, missing record, changed history, rate-limit, temporary-service, and malformed-data states are clear; Reload does not fabricate a ledger. |

## Test cases: Remaining-balance proof review

| Case | Steps | Expected result |
| --- | --- | --- |
| PROOF-001 | Open `/payment-management?view=proofs` with P-F. | Remaining balance review loads with pending submissions by default and shows its review filters. |
| PROOF-002 | Open the review view with no pending submissions. | The empty state says no pending/matching submissions; it is not confused with a failed queue. |
| PROOF-003 | Filter PENDING, APPROVED, REJECTED, and SUPERSEDED. | Each supported status loads/filter results with the correct human-readable badge. |
| PROOF-004 | Search by booking reference, guest name, email, external reference, and linked change ID. | Search matches the complete supported queue, not only the first backend page, and resets pagination appropriately. |
| PROOF-005 | Filter by method, from/to submitted date, and combinations. | Filters use Manila date boundaries and the complete status pages; records outside the range are excluded. |
| PROOF-006 | Use a date range with From after To. | Search is blocked with the date validation message. |
| PROOF-007 | Use more than one page and change page size. | Pagination total represents the filtered review set; changing size resets to page 1. |
| PROOF-008 | Inspect submissions with CASH, non-cash, and null method. | Method is labelled correctly, with null shown as Unclassified; no method is invented. |
| PROOF-009 | Open a pending proof. | Detail shows customer, amount, method, email, external reference, purpose, required deposit, status, receiving-account snapshot, and private proof. |
| PROOF-010 | Open a proof with a linked booking change. | Linked change ID/status, payment deadline, required/full amount, and payment-specific linkage are visible. |
| PROOF-011 | Open an approved, rejected, and superseded submission. | Review controls appear only for pending records; reviewed/rejection metadata and reason are visible when provided. |
| PROOF-012 | Refresh proof access before and after its signed URL expiry. | The current signed URL/expiry refreshes; expired private access is not treated as a permanent link. |
| PROOF-013 | Return 502/503 when refreshing proof access. | The proof refresh failure is explicit and the current review state is not changed. |
| PROOF-014 | Load a pending proof with no active receiving accounts. | Approval is unavailable and the UI says no active receiving accounts; rejection can still be considered if permitted. |
| PROOF-015 | Load active receiving accounts and select each one. | Only active public account choices appear, labels preserve leading zeroes, and selection is required before approval. |
| PROOF-016 | Select an account, start approval, and try to change it or close the dialog. | Account choice and close behavior are locked while approval is busy; no second approval is submitted. |
| PROOF-017 | Approve a normal pending proof. | One receiving account is sent; the submission becomes approved, a payment ID may appear, the reservation reloads, and the review count refreshes. |
| PROOF-018 | Approve a linked-change proof whose change is `AWAITING_PAYMENT` and amount matches required amount. | Approval is enabled and the backend result is shown; the linked change/reservation state refreshes. |
| PROOF-019 | Try to approve a linked-change proof whose status is no longer `AWAITING_PAYMENT`. | Approval is disabled or the backend rejects it; the current proof/change is reloaded and no false approval appears. |
| PROOF-020 | Try to approve a linked-change proof whose amount matches neither required nor full amount. | Approval is disabled or rejected with the mismatch explanation; no payment is recorded as approved. |
| PROOF-021 | Let a linked-change payment deadline expire before approval. | The backend rejects the approval with the payment-window/deadline outcome; the UI reloads the linked change and does not invent an EXPIRED payment status. |
| PROOF-022 | Reject a pending proof with blank, whitespace-only, 500-character, and over-500-character reasons. | Blank/over-limit reasons cannot submit; a valid reason is saved and displayed on the rejected record. |
| PROOF-023 | Reject a pending proof once, then double-click/retry. | The review is idempotent or safely reconciled; one rejection result and one reason remain authoritative. |
| PROOF-024 | Attempt approval and rejection simultaneously from two tabs. | One backend outcome wins; the other tab reloads or reports conflict and does not show a contradictory success. |
| PROOF-025 | Return 409 during approval/rejection. | The selected submission, linked change, reservation, and receiving-account choices reload; the user can make a fresh decision. |
| PROOF-026 | Return 403, 429, and 503 during review. | Permission, rate-limit, and temporary-service messages are distinct; review status is not changed optimistically. |
| PROOF-027 | Review a proof with a changed current Extras catalog. | Detail uses immutable saved booking/payment snapshots and does not resolve historical extra IDs against the live catalog. |
| PROOF-028 | Review a proof whose reservation update/refresh fails after a successful approval. | The payment outcome is not erased; the UI identifies that the financial change succeeded but linked reservation refresh failed and allows retry. |
| PROOF-029 | Sign out or switch account while the proof dialog is open. | Private proof and review controls are no longer usable by the next account; no stale signed URL remains exposed as current. |
| PROOF-030 | Inspect the queue after approval/rejection. | The item leaves the pending queue or appears under its new status; counts and list state refresh without duplicate rows. |
| PROOF-031 | Open a proof from a notification with P-F and without P-F. | The permitted account opens the requested proof; the other account receives route-level denial and no proof request is made. |
| PROOF-032 | Inspect the proof UI at mobile width and with long references/reasons. | Receipt, account, amount, rejection, and linked-change information remain readable and actions remain reachable. |
| PROOF-033 | Trigger a malformed payment-submission response. | Boundary validation reports an unexpected payment-proof response; the UI does not render partial money/status values. |
| PROOF-034 | Refresh pending review counts after a proof decision, focus return, visibility return, and one-minute interval where feasible. | Counts update for the active account and show unavailable rather than zero when count requests fail. |
| PROOF-035 | Compare the sidebar review count with the Payment Review tab counts. | Booking and balance counts are sourced from their respective pending pagination totals; the sum is not treated as a different global accounting metric. |
| PROOF-036 | Review a proof with no external reference, no email, or no receiving-account snapshot. | Optional values display as None/No email/Not recorded; approval rules follow backend policy and no missing value is invented. |

## Test cases: New booking payment review

| Case | Steps | Expected result |
| --- | --- | --- |
| REQUEST-001 | Open `/payment-management?view=booking-requests` with P-F. | New booking review defaults to PENDING_REVIEW and shows request pagination/filter controls. |
| REQUEST-002 | Filter PENDING_REVIEW, APPROVED, REJECTED, and ALL. | Supported request states display correctly; the empty state describes the selected state. |
| REQUEST-003 | Search by request reference, guest name, email, and external reference. | Search covers the complete supported request pages and returns the correct request. |
| REQUEST-004 | Filter by submitted date and use invalid date order. | Manila date filters apply to the complete queue; an invalid range is blocked. |
| REQUEST-005 | Open a pending request. | Detail shows request status, contact, package/stay, payment option, required initial amount, full total, claimed amount, external reference, inventory held, submitted/reviewed time, saved extras, saved schedule, and held units. |
| REQUEST-006 | Compare saved extras and pricing after changing the live Extras catalog. | Historical request snapshots remain unchanged and totals are not recalculated from current catalog data. |
| REQUEST-007 | Inspect a request with FULL and one with DOWNPAYMENT. | Payment option, downpayment percentage, required initial amount, and full total are distinct and accurate. |
| REQUEST-008 | Inspect a request with `inventoryHeld=false` and one with held units. | Inventory state is explicit; no held unit is invented when none exists. |
| REQUEST-009 | Refresh private proof access for a request before and after expiry. | A fresh signed URL/expiry is obtained; private proof is not persisted permanently. |
| REQUEST-010 | Open a pending request with no active receiving accounts. | Approval is unavailable with a clear account prerequisite; rejection remains separately available. |
| REQUEST-011 | Approve a valid pending request with an active account. | The request becomes approved, `reservationId`/`paymentId` and booking reference appear when returned, and the reservation is confirmed according to the backend result. |
| REQUEST-012 | Try to approve a request with rejectionCode present or status not pending. | Approval is unavailable/rejected; a previously rejected/settled request cannot be approved again. |
| REQUEST-013 | Reject with blank, whitespace-only, 500-character, and over-500-character reasons. | Invalid reasons cannot submit; a valid reason is retained with the correct rejection status/reason. |
| REQUEST-014 | Reject a request once, then double-click/retry. | Duplicate review effects are prevented or reconciled to one authoritative rejection. |
| REQUEST-015 | Return 409 during approval, rejection, or proof refresh. | The request reloads and the reviewer can see the current state before retrying. |
| REQUEST-016 | Return 403, 404, 429, 502, and 503. | Permission, missing request, rate-limit, private-proof access, and temporary-service messages are distinct and no false outcome appears. |
| REQUEST-017 | Reassign held units with P-F + `reservations:assign`. | Reassignment is available only for pending requests with accommodation requirements and no rejection code; the complete assignment set is validated. |
| REQUEST-018 | Select fewer, exact, and more units than each requirement quantity. | Save is blocked until every requirement is complete; more than the required quantity cannot be selected. |
| REQUEST-019 | Reassign after a unit becomes unavailable/occupied/deactivated. | Backend conflict reloads the request and held units; the unavailable unit is not falsely retained as a successful new assignment. |
| REQUEST-020 | Reassign with P-F without `reservations:assign`. | Reassign units is not exposed and direct unauthorized mutation is rejected. |
| REQUEST-021 | Approve while another reviewer changes assignment or status. | One current backend state wins; approval reloads/reports conflict and does not create an inconsistent booking. |
| REQUEST-022 | Inspect rejection codes PAYMENT_WINDOW_EXPIRED, AMOUNT_MISMATCH, INVENTORY_UNAVAILABLE, PAYMENT_PROOF_INVALID, and PRICE_CHANGED. | Each returned code is displayed as a distinct business reason and the request is not presented as approvable. |
| REQUEST-023 | Inspect the Payment Review count after approving/rejecting a request. | New booking pending count decreases or refreshes from the backend pagination total. |
| REQUEST-024 | Open a notification-linked request after it has already been reviewed. | The detail shows the current reviewed status rather than replaying an approval/rejection control. |
| REQUEST-025 | Inspect a request with long package name, guest name, reference, extras, and rejection reason on mobile. | Content remains readable and review controls remain usable. |
| REQUEST-026 | Load an empty request queue and then retry after creating a request. | Empty state is replaced by the new request without stale zero state. |
| REQUEST-027 | Delay old filter request and switch request status. | Latest filter/status response wins; old request rows do not replace the selected queue. |
| REQUEST-028 | Review a request with a null booking reference before approval and a returned reference after approval. | Null reference is shown safely before approval; returned booking reference is shown only after backend confirmation. |
| REQUEST-029 | Inspect receiving-account snapshot before and after the current account is edited/deactivated. | Historical request snapshot remains unchanged; current account selection is separate from historical receipt metadata. |
| REQUEST-030 | Attempt to close the review dialog during approval, rejection, or assignment save. | Close is blocked while busy and no in-flight financial decision is silently abandoned. |
| REQUEST-031 | Trigger malformed request/held-unit/pricing data. | Boundary parser reports unexpected booking-payment response rather than rendering a partial financial record. |
| REQUEST-032 | Approve identical request twice after an uncertain network result. | Safe retry returns one booking/payment outcome and does not duplicate the reservation. |
| REQUEST-033 | Open the legacy booking-review URL with and without notification. | Redirect preserves the intended review view and notification ID; no legacy unsupported form appears. |
| REQUEST-034 | Compare request total, pricing total, claimed amount, and required initial amount. | The UI keeps these distinct; it does not label a downpayment as the full booking total or recalculate mismatched amounts. |

## Test cases: Reservation payment recording, refunds, and voids

### Record payment

| Case | Steps | Expected result |
| --- | --- | --- |
| REFUND-001 | Open Record payment for a CONFIRMED reservation with P-C. | The payment form opens with amount, method, external reference, received-at, and optional note fields. |
| REFUND-002 | Open a non-CONFIRMED reservation. | Record payment is not offered from the reservation summary; direct submission is rejected if attempted. |
| REFUND-003 | Submit blank, malformed, negative, more-than-two-decimal, and overlong amounts. | Form/backend validation prevents invalid money and no payment is saved. |
| REFUND-004 | Record valid CASH payment with no external reference and optional note. | Payment is recorded once, reservation ledger reloads, and summary/balance reflects the backend result. |
| REFUND-005 | Select BANK_TRANSFER, E_WALLET, CARD, and OTHER without an external reference. | Non-cash payment cannot submit until a reference is supplied. |
| REFUND-006 | Record a valid non-cash payment with a 150-character reference. | It succeeds if the backend accepts it; a value over the limit is blocked/rejected. |
| REFUND-007 | Select CARD and inspect the warning. | The UI says to record only an external terminal payment and never requests card number or CVV. |
| REFUND-008 | Enter a received-at timestamp around a Manila date boundary. | The saved server timestamp and displayed ledger time follow the backend contract; no local timezone shift silently changes the business date. |
| REFUND-009 | Record a payment that makes the balance zero, one that leaves a balance, and one that exceeds the apparent balance. | The backend decides accepted balance/state; the UI displays the returned payment summary without client-side acceptance assumptions. |
| REFUND-010 | Double-click Record payment or retry after an uncertain network result with identical fields. | Idempotency prevents duplicate financial records and the final ledger can be reconciled by reference. |
| REFUND-011 | Change amount/method/reference after a failed attempt. | The changed intent receives safe new submission behavior; the old attempt is not replayed as a different payment. |
| REFUND-012 | Return 403, 404, 409, 429, and 503. | Permission, missing reservation, changed history, rate-limit, and temporary-service messages are clear; no false payment success appears. |

### Record refund

| Case | Steps | Expected result |
| --- | --- | --- |
| REFUND-013 | Open Refund for an active, non-voided payment with P-D. | Refund form opens with amount, method, reference, settlement, evidence, refunded-at, and required reason. |
| REFUND-014 | Open a voided payment, an existing refund row, and a checked-out reservation. | Refund action is unavailable for voided payments, refunds are not refunded through the payment action, and checkout blocks refund payout. |
| REFUND-015 | Record a refund with no outstanding settlement. | Settlement selection is not required; valid amount/method/reason rules still apply. |
| REFUND-016 | Record a refund with one or more outstanding settlement obligations. | Settlement selection is required and only obligations with non-zero remaining amount appear. |
| REFUND-017 | Choose a settlement then alter the refund amount to less than, equal to, and greater than remaining. | The UI sends the selected obligation; backend acceptance/rejection is authoritative and returned remaining amount is displayed without local recomputation. |
| REFUND-018 | Submit blank/whitespace-only, 500-character, and over-500-character reasons. | Invalid reason cannot submit; valid reason is saved and displayed in history. |
| REFUND-019 | Use CASH and non-cash refund methods. | Cash may omit external reference; non-cash requires a reference, with maximum length enforced. |
| REFUND-020 | Upload valid JPEG, PNG, and WebP evidence under 5 MB. | Optional evidence is attached privately to the refund and the row shows Evidence available. |
| REFUND-021 | Upload empty, unsupported, and over-5 MB evidence. | File validation blocks submission and no refund is saved with an invalid file. |
| REFUND-022 | Record a refund once, then retry identical details after uncertain network result. | Idempotency prevents duplicate payout records; the settlement remaining amount is reconciled from the ledger. |
| REFUND-023 | Record a partial refund, a final refund, and a refund without settlement. | Payment/refund history and settlement summary show partial/fully refunded or unlinked states from the backend. |
| REFUND-024 | Try to refund more than the payment/refundable amount. | Backend validation rejects or constrains the result; no false accepted over-refund is shown. |
| REFUND-025 | Attempt refund exactly at/after checkout in two tabs. | Backend checkout restriction wins; no payout is recorded after checkout even if the earlier screen showed an enabled action. |
| REFUND-026 | Return 409 because another refund changes the settlement. | Ledger reloads, the current remaining obligation is shown, and the old form is not reported as saved. |
| REFUND-027 | Return 403, 429, and 503 during refund. | Permission, rate-limit, and temporary-service errors are distinct and retry-safe. |

### Void payment and void refund

| Case | Steps | Expected result |
| --- | --- | --- |
| REFUND-028 | Open Void payment for an active payment with no active refunds and no outstanding settlement. | Void action is available with a required reason and no amount/method fields. |
| REFUND-029 | Attempt to void a payment with an active refund or outstanding settlement. | Void payment is unavailable; a financial record with unresolved dependent obligations cannot be silently voided. |
| REFUND-030 | Open Void refund for an active refund. | Void refund is available with a required reason; it does not delete the historical refund row. |
| REFUND-031 | Submit blank/whitespace-only or over-500-character void reason. | Submission is blocked/validated and no void is saved. |
| REFUND-032 | Void a payment or refund once, then repeat from two tabs. | One void outcome is authoritative; the second attempt reloads/reports conflict and does not create duplicate corrections. |
| REFUND-033 | Inspect a voided payment/refund in reservation ledger and global revenue history. | Void timestamp/reason/status and included-in-totals behavior match the backend; the record remains traceable. |
| REFUND-034 | Return 403, 404, 409, 429, and 503 during void. | Errors are clear, current history reloads on conflict, and no false financial correction is displayed. |

## Test cases: Refund Review and settlement obligations

| Case | Steps | Expected result |
| --- | --- | --- |
| SETTLE-001 | Open Refund Review with P-F + P-G. | Approved booking-change settlements load across all pages; the default filter is Outstanding refunds. |
| SETTLE-002 | Use no settlements, only fully refunded settlements, and outstanding settlements. | Empty state distinguishes no outstanding obligations; fully refunded items do not appear in the default Outstanding view. |
| SETTLE-003 | Filter Outstanding, All, Pending, Partially Refunded, Fully Refunded, and Needs Review. | Local status filters map to the settlement values and invalid/inconsistent money becomes Needs Review. |
| SETTLE-004 | Search guest name and booking reference with P-H. | Search works across the loaded settlement queue and resets page. |
| SETTLE-005 | Use P-F + P-G without P-H. | Search is disabled, settlement amounts still display, and missing guest metadata is explained. |
| SETTLE-006 | Use a settlement with agreed, refunded, and remaining values. | Values are displayed exactly as server-provided; the UI does not recompute or round them differently. |
| SETTLE-007 | Use inconsistent agreed/refunded/remaining values. | Status is Needs Review and the values remain visible for investigation; it is not labelled fully refunded. |
| SETTLE-008 | Use a checked-out reservation settlement. | The row warns that recording refund payouts is closed; View Booking/Reservation payments remain permission-gated. |
| SETTLE-009 | Use P-A with Refund Review. | The all-time outstanding agreed-refunds total appears with its as-of Manila time when the summary request succeeds. |
| SETTLE-010 | Make the all-time summary request fail while settlement rows succeed. | Outstanding total is marked unavailable while row settlement values remain visible. |
| SETTLE-011 | Make approved booking-change pages fail or partially enrich. | The queue shows a retryable load error for incomplete queue data; per-reservation metadata failure stays unavailable without changing amounts. |
| SETTLE-012 | Use more than one page of locally filtered rows and change 10/20/50 page size. | Local pagination counts the filtered rows and resets to page 1 when size/filter changes. |
| SETTLE-013 | Click View Booking and Reservation payments with/without P-H/P-B. | Each link appears only with its permission and opens the correct reservation/ledger route. |
| SETTLE-014 | Focus the window after another user records a refund payout. | Refund Review reloads and reflects the updated remaining amount/status. |
| SETTLE-015 | Verify Refund Review does not itself record a refund. | The queue is a review/navigation surface; actual payout recording occurs in scoped reservation payment history. |
| SETTLE-016 | Inspect desktop and mobile settlement cards/tables with long reasons and unavailable metadata. | Amounts, status, warning, and actions remain readable and usable. |

## Test cases: Financial Reports overview and Sales Summary

| Case | Steps | Expected result |
| --- | --- | --- |
| REPORT-001 | Open Financial Reports Overview with P-A. | Overview loads PHP/Asia-Manila report data, generated time, collection metrics, source/method breakdowns, and trends. |
| REPORT-002 | Apply Today, This Week, This Month, This Year, and Custom. | Start/end ranges use Manila dates and the displayed generated range matches the server response. |
| REPORT-003 | Filter Overview by Bookings and Equipment rentals. | Summary/trends request the source filter and the breakdown reflects only that source. |
| REPORT-004 | Filter Overview by each payment method. | Summary/trends reflect only that method; no method is applied to Sales Summary where unsupported. |
| REPORT-005 | Choose daily, weekly, and monthly trend grouping. | Daily/monthly use server groupings; weekly groups returned daily rows into Monday weeks for presentation without replacing server totals. |
| REPORT-006 | Inspect exact trend values. | The expandable table matches the chart values and displays payment/refund counts for each bucket. |
| REPORT-007 | Use a range with no cash movement. | Metrics show zero/empty breakdown/trend data honestly and do not display a failed request as zero. |
| REPORT-008 | Use a range with receipts, refunds, and net cash. | Payments received, refunds paid, net cash, transaction count, source totals, and method totals match backend response. |
| REPORT-009 | Compare selected-period refunds paid with cumulative outstanding refunds. | The UI keeps refunds paid in the selected period separate from all-time pending guest refunds. |
| REPORT-010 | Make summary, trends, or sales request fail independently. | The report failure is visible and Retry is available; no partial snapshot is presented as complete accounting data. |
| REPORT-011 | Change filters/grouping while an older report request is delayed. | Newest snapshot wins and the generated filter labels match it. |
| REPORT-012 | Open Sales Summary. | Sales Summary shows completed sales, completed stays, booking sales, rental sales, retained cancellation fees, and approved cancellations. |
| REPORT-013 | Compare Sales Summary with Overview collected payments. | Completed-service recognition is not presented as the same measure as cash received; cancellation fees remain separate. |
| REPORT-014 | Use completed stays with and without immutable sales snapshots. | Missing-snapshot warning displays the count and explains affected stays are excluded from totals. |
| REPORT-015 | Use a range with no completed sales or cancellations. | The empty state says no completed sales in the period and does not imply no payments were collected. |
| REPORT-016 | Apply source/method controls on Sales Summary. | Source/method controls are not offered because Sales Summary queries support dates only; date validation remains active. |
| REPORT-017 | Use From without To, To without From, reversed dates, and a 366-day range. | Sales date validation rejects each unsupported range with the appropriate message. |
| REPORT-018 | Refresh after a payment, refund, void, checkout, or cancellation settlement changes. | Reports reload server-generated values; no client-only total is presented as accounting truth. |
| REPORT-019 | Inspect large/negative/zero decimal amounts. | PHP values retain exact two-decimal strings and negative refund direction without floating-point artifacts. |

## Test cases: Receiving payment accounts

These checks cover the payment-account section of Settings because active
accounts are prerequisites for approval and their snapshots affect financial
traceability. They do not replace the full Settings checklist.

| Case | Steps | Expected result |
| --- | --- | --- |
| ACCOUNT-001 | Open the payment-account section with read access. | Active/inactive accounts, method, account name/number, position, status, and available QR actions load. |
| ACCOUNT-002 | Load with no accounts. | Empty state explains that an account is needed for guest instructions and online-proof approval. |
| ACCOUNT-003 | Load with 403, 429, 503, malformed data, and Retry. | Error is distinct from empty; Retry requests the list again and invalid responses are not displayed as account truth. |
| ACCOUNT-004 | Add a valid bank-transfer account and e-wallet account. | Accounts save, reload, and appear in position order with the selected method. |
| ACCOUNT-005 | Submit blank/whitespace institution, account name, or account number. | Required validation prevents save; no incomplete account is created. |
| ACCOUNT-006 | Use institution over 100, account name over 150, account number over 100, and position outside 0–10,000. | Field validation or backend errors identify the invalid value. |
| ACCOUNT-007 | Enter an account number with leading zeroes. | Leading zeroes remain unchanged in the form, table, public choice, and saved snapshot. |
| ACCOUNT-008 | Save optional instructions blank and populated. | Blank instructions are treated as null/empty according to the API; populated instructions persist. |
| ACCOUNT-009 | Create an account inactive. | It appears in staff settings but not in active public/reviewer account choices. |
| ACCOUNT-010 | Deactivate an active account used in a later approval. | The current account becomes unavailable for new choices; existing payment snapshots remain historical. |
| ACCOUNT-011 | Reactivate an inactive account. | It reappears in active choices after refresh and is ordered by position. |
| ACCOUNT-012 | Change positions for several accounts. | Lower positions appear first without changing account identity or snapshots. |
| ACCOUNT-013 | Upload valid QR JPEG, PNG, and WebP under 5 MB. | QR image saves and appears as available; public/account views can use the new image. |
| ACCOUNT-014 | Upload empty, unsupported, and over-5 MB QR files. | Client validation prevents upload and retains the current QR image. |
| ACCOUNT-015 | Replace and remove a QR image. | Replacement changes the image; explicit confirmation is required for removal; removal leaves no stale QR. |
| ACCOUNT-016 | Save account details successfully, then inspect an existing payment/review snapshot. | Existing receipt/payment account snapshot does not change retroactively. |
| ACCOUNT-017 | Return 403, 404, 409, 429, 502, and 503 during account mutation. | Permission, removed account, conflict, rate-limit, and temporary-service messages are clear; list reload guidance is available. |
| ACCOUNT-018 | Edit/deactivate an account while another reviewer is selecting it. | Approval rechecks active account availability; stale selection cannot silently approve to an invalid account. |
| ACCOUNT-019 | Attempt to approve with no active accounts, then create/reactivate one and Refresh accounts. | Approval becomes available only after the fresh active-account list contains a selectable account. |
| ACCOUNT-020 | Try to close the account dialog during save or QR upload. | Close is blocked while busy; the account is either saved/reloaded or remains editable after failure. |
| ACCOUNT-021 | Open account choices at mobile width with long institution/account names. | Selection remains readable and does not expose secrets beyond the intended account details. |
| ACCOUNT-022 | Inspect account data in global reports and payment history. | Receiving-account snapshots appear only where the current response/UI permits; private proof/internal details do not leak into global reports. |
| ACCOUNT-023 | Switch account status while a payment hold/review is in progress. | Existing hold/review uses its server contract; changing current account availability does not rewrite the historical snapshot. |
| ACCOUNT-024 | Double-submit create/edit/status/QR actions. | Controls prevent uncontrolled duplicates and the final list has one authoritative account change. |
| ACCOUNT-025 | Inspect public/reviewer active choices after list changes and focus refresh. | Choices are uncached/fresh enough for the contract; inactive or removed accounts are not offered for new approvals. |
| ACCOUNT-026 | Open Settings without the required permission. | The route/section and backend enforce their access boundary; account data and mutation controls are not exposed by a stale screen. |

## Cross-cutting and business-scenario checks

| Case | Steps | Expected result |
| --- | --- | --- |
| CROSS-001 | Run the payment lifecycle: submitted proof → pending review → approved/rejected/superseded. | Each transition has one authoritative status, reviewer/reason metadata where applicable, and correct downstream reservation/payment result. |
| CROSS-002 | Let a linked booking-change payment deadline pass before review. | The approval path reports the expired payment window/deadline and does not create an approved payment from stale proof. |
| CROSS-003 | Let a private proof or refund-evidence signed URL expire. | Refresh obtains a new temporary URL; expired private access never becomes a permanent stored credential. |
| CROSS-004 | Submit an amount mismatch, invalid proof, inventory conflict, or price change. | The business rejection reason remains distinguishable and the request is not treated as approved. |
| CROSS-005 | Record partial payment, balance payment, refund, partial refund, final refund, and void correction. | Reservation summary, settlement remaining amount, ledger rows, global revenue direction/status, and report totals reconcile to backend state. |
| CROSS-006 | Try recording a refund after checkout or voiding a payment with dependent obligations. | Safety restrictions prevent an invalid financial transition while preserving an auditable historical record. |
| CROSS-007 | Create a duplicate/uncertain payment, refund, approval, rejection, or void submission. | Idempotency/conflict handling leaves one financial outcome and gives the tester a way to reconcile it. |
| CROSS-008 | Change or deactivate the receiving account after a payment was recorded. | Historical payment/review snapshots remain unchanged; only new choices use current active accounts. |
| CROSS-009 | Compare Overview cash metrics, Sales Summary recognized sales, Refund Review obligations, reservation payment summary, and global ledger. | Different accounting scopes remain clearly distinct; no view claims to be a substitute for another. |
| CROSS-010 | Use Manila midnight and local-timezone differences for submitted/received/refunded/report dates. | Dates and filter boundaries follow the server/Asia-Manila contract, not the tester's machine timezone. |
| CROSS-011 | Use keyboard, screen reader semantics, mobile width, long references, large amounts, and private-evidence dialogs. | Financial decisions, amounts, status, reason, and primary actions remain perceivable and usable. |
| CROSS-012 | Sign out or change account while any payment/report request is pending. | Protected data is cleared or superseded; no stale private proof, balance, or mutation success appears for the next account. |

## Known implementation questions to resolve with product/backend owners

These are business-policy questions, not assumptions to silently encode into a
manual pass/fail result:

- What should the operator do when a payment proof arrives after its linked
  booking-change payment window expires: reject, request a new proof, or start
  a new change/payment intent?
- What is the authoritative rule for accepting a recorded payment that is
  larger than the current balance, and how should overpayment be represented?
- Can a refund without a settlement obligation be recorded for every payment
  purpose, or only for defined correction cases?
- What exact date should a payment/refund use when the operator enters a
  historical `receivedAt`/`refundedAt` around Manila midnight?
- Should a receiving account be prevented from deactivation while active holds
  or pending reviews reference it, or should the snapshot/current-choice rules
  govern that situation?
- What is the accounting treatment and user workflow for a payment proof that
  is valid but has a null/unclassified method?
- What is the required operational response for a Needs Review settlement with
  inconsistent agreed/refunded/remaining values?
- Which report is the accounting source of truth for reconciliation when
  Overview cash movement and Sales Summary recognized sales differ by design?
- Should global transaction search eventually search all pages, or is the
  current loaded-page scope an intentional product boundary?

## Source references

- [Project state](../PROJECT_STATE.md)
- [Architecture](../ARCHITECTURE.md)
- [Route integration status](../../ROUTE_INTEGRATION_STATUS.md)
- [`src/app/(dashboard)/payments/page.tsx`](<../../src/app/(dashboard)/payments/page.tsx>)
- [`src/app/(dashboard)/payments/components/payments-view.tsx`](<../../src/app/(dashboard)/payments/components/payments-view.tsx>)
- [`src/app/(dashboard)/payments/components/payment-ledger-view.tsx`](<../../src/app/(dashboard)/payments/components/payment-ledger-view.tsx>)
- [`src/app/(dashboard)/payments/components/payment-ledger-table.tsx`](<../../src/app/(dashboard)/payments/components/payment-ledger-table.tsx>)
- [`src/app/(dashboard)/payments/components/revenue-overview.tsx`](<../../src/app/(dashboard)/payments/components/revenue-overview.tsx>)
- [`src/app/(dashboard)/payments/components/refund-review-view.tsx`](<../../src/app/(dashboard)/payments/components/refund-review-view.tsx>)
- [`src/app/(dashboard)/payments/components/booking-payment-review-view.tsx`](<../../src/app/(dashboard)/payments/components/booking-payment-review-view.tsx>)
- [`src/app/(dashboard)/settings/components/payment-accounts-view.tsx`](<../../src/app/(dashboard)/settings/components/payment-accounts-view.tsx>)
