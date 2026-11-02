# QA-09: Public Reservation Follow-up, Booking Management, and Checkout

Status: ready for manual execution

Scope source: repository state as of 2026-11-02.

This subsystem covers the public catalog entry points that let a real guest
discover a package, check availability and price, create a short-lived
checkout hold, upload payment proof, look up payment-request status, look up an
existing reservation, update its guest list, submit remaining-balance proof,
and request an amendment or cancellation through OTP-protected booking
management. It includes business scenarios and edge cases such as expired
payment windows, changed balances, stale previews, payment proof rejection,
inventory loss, duplicate submissions, missing contact email, OTP expiry,
withdrawn requests, booking-version conflicts, cancellation fees, and partial
or uncertain network responses.

The backend owns availability, pricing, payment terms, expiry, inventory
holds, booking status, fees, refunds, and approval outcomes. The frontend must
display server results and must not infer a confirmed booking from a quote,
hold, upload, or success-looking local state.

Admin reservation details, stay readiness, check-in/check-out, occupants, and
staff-assisted/walk-in creation are covered by QA-03. Staff payment-proof
review and payment-ledger operations are covered by QA-04. This document tests
the public handoff into those workflows and the public-facing states.

## Test setup

### Required public records

Use disposable data and record the booking/payment references, server versions,
hold expiry, amount, package ID, and contact email for each run.

- An active overnight package with accommodation requirements, a same-day
  package, and a package with no accommodation requirement.
- A fixed-price package and a per-person package; include one package with
  included guests and one where every guest is chargeable.
- Active booking extras covering flat, per-guest, per-night, and per-quantity
  pricing; include an early-check-in extra and an extra with a maximum quantity.
- A package with no active extras and a package whose extra catalog is
  temporarily unavailable.
- Available future dates, fully occupied accommodation dates, insufficient
  day-tour capacity, and a guest count above the package limit.
- A confirmed reservation with a contact email, remaining balance, registered
  occupants, and no pending management request.
- A confirmed reservation with no contact email, a fully paid reservation with
  zero balance, and a reservation with no registered occupants.
- A reservation with a pending guest amendment, a pending cancellation, an
  approved/rejected/withdrawn/superseded request, and a booking version that
  can be changed from another staff session.
- A valid payment receiving account with and without a QR image, plus a test
  environment with no active published payment accounts.
- A review account/fixture able to approve or reject booking payment requests
  for end-to-end verification. Use QA-04 for the full staff review checklist.

### Required account and browser setup

Public flows are unauthenticated. Use separate clean browser profiles for
guest A, guest B, and staff review. A public booking reference is a bearer-like
lookup credential in the current product; never use real references in
screenshots or share them outside the test.

- Use a desktop viewport of at least 1280 px and a mobile viewport such as
  390 x 820. Test keyboard-only interaction for every form and link.
- Confirm dates, times, quote schedule, hold expiry, OTP expiry, and timestamps
  are displayed in Asia/Manila. Test the browser with a different local
  timezone as well.
- Use JPEG, PNG, WebP, unsupported image, oversized image, zero-byte, and
  corrupted-image fixtures. Keep proof files synthetic.
- Capture server references, amount, status, expiry, booking version, and
  response/request ID where available. A toast, receipt card, or local storage
  value is not sufficient evidence of a server mutation.

### Cross-document handoffs

| Handoff | Verify here | Continue in |
| --- | --- | --- |
| Public payment proof reaches staff review | Request reference, pending state, amount, inventory-held state, and public lookup | QA-04 payment review |
| Approved payment creates a confirmed reservation | Public lookup/status and returned booking reference | QA-03 booking details and QA-04 ledger |
| Public management request reaches staff queue | Guest history status and version/fee quote | QA-03/QA-04 protected booking-change review |
| Approved amendment/cancellation settles | Public request history and settlement fields | QA-03 reservation/revision and QA-04 refund settlement |
| Checkout creates a confirmed hold but not a reservation | Hold status, frozen amount, inventory-held state | QA-04 review and QA-03 booking detail after approval |

## Route and API inventory

| Entry point | Route/API | Expected purpose |
| --- | --- | --- |
| Public catalog | `/catalog` | Active accommodation/package browsing, package-type filter, links to follow-up, payment status, and booking management. |
| Package detail | `/catalog/packages/:slug` | Package details, requirements, extras, availability, authoritative quote, checkout hold, and payment proof. |
| Existing reservation follow-up | `/catalog/reservation` | Reference-only reservation overview, guest list, guest-list replacement, remaining-balance proof, and public proof history. |
| Payment-request status | `/catalog/payment-request` | Reference-only public status lookup for a checkout payment request. |
| Booking management | `/catalog/booking-management` | Contact-email OTP, fee policy, amendment/cancellation preview, request submission, history, and pending withdrawal. |
| Public catalog API | `GET /public/accommodation-types`, `GET /public/packages`, `GET /public/packages/:slug` | Active catalog reads. |
| Availability/quote API | `GET /public/packages/:slug/availability`, `POST /public/reservations/quote` | Advisory capacity and server pricing; neither creates a booking or holds inventory. |
| Public hold API | `POST /public/checkout-holds`, `GET /public/checkout-holds/:reference` | One short-lived hold with frozen booking, amount, schedule, and inventory state. |
| Public checkout proof API | `POST /public/booking-payment-requests`, `POST /public/booking-payment-requests/lookup` | Hold-bound proof submission and reference-only status lookup. |
| Public reservation API | `POST /public/reservations/lookup`, `POST /public/reservations/occupants/lookup`, `PUT /public/reservations/occupants`, `POST /public/reservations/payment-submissions`, `POST /public/reservations/payment-submissions/lookup` | Reference/contact-authorized follow-up and remaining-balance workflows. |
| Public management API | `POST /public/booking-management/otp`, `POST /public/booking-management/otp/verify`, `GET /public/booking-management/fee-policy`, `POST /public/booking-management/preview`, `POST /public/booking-management/requests`, `GET /public/booking-management/requests`, `POST /public/booking-management/requests/:id/withdraw` | Temporary OTP-protected amendment/cancellation workflow. |
| Retired creation routes | `POST /public/reservations`, `POST /reservations` | Must not be called by the current frontend; direct use returns the retired-route behavior. |

## Access, privacy, and public boundary

| Case | Steps | Expected result |
| --- | --- | --- |
| ACCESS-001 | Open `/catalog` unauthenticated. | The public catalog loads without staff login and shows only active public catalog data. |
| ACCESS-002 | Open `/catalog/packages/:slug` unauthenticated. | The package detail and quote workflow load without exposing staff-only reservation, payment, or guest data. |
| ACCESS-003 | Open `/catalog/reservation`, `/catalog/payment-request`, and `/catalog/booking-management` unauthenticated. | Each public workflow loads its own identity/reference gate; no staff session is required. |
| ACCESS-004 | Open a package with an inactive/unpublished slug. | The route shows the package-unavailable state; inactive catalog data is not rendered as bookable. |
| ACCESS-005 | Submit a nonexistent reservation reference. | A generic no-match result appears; another reservation's contact, balance, guests, or proof is not disclosed. |
| ACCESS-006 | Submit a valid reservation reference in a clean browser without the contact email. | Reservation follow-up lookup follows the current reference-only public contract; guest-list/payment mutations still require the reservation's contact email where applicable. |
| ACCESS-007 | Submit another guest's booking reference to booking management with an incorrect email. | OTP is not granted and no reservation/fee/request history is exposed. |
| ACCESS-008 | Attempt to call booking-management preview without a management token. | The backend denies the request; the browser cannot bypass OTP by calling the preview route directly. |
| ACCESS-009 | Attempt to use a management token from another browser/session if the contract rejects it. | The token boundary is enforced; no cross-session reservation access is granted. |
| ACCESS-010 | Open a public proof URL after its expiry. | The proof is unavailable or refresh behavior follows the server response; no permanent private URL is assumed. |
| ACCESS-011 | Inspect browser storage after OTP verification. | The management token exists only in page memory; it is not written to localStorage, sessionStorage, URL, or a cookie by this frontend. |
| ACCESS-012 | Inspect browser storage after checkout hold creation. | Only the package/hold reference needed for same-package restoration is stored in session storage; proof, credentials, and personal data are not persisted there. |
| ACCESS-013 | Change package slug after a hold exists for another package. | The old hold is not restored into the new package flow; stale reference storage is cleared or ignored. |
| ACCESS-014 | Use browser Back/Forward after a public lookup, hold, OTP, or preview. | Sensitive workflow state does not become an unintended URL credential or expose a different guest's state. |
| ACCESS-015 | Open public pages after a staff logout or with no staff session. | Public pages continue to follow public authorization; staff-only data is not inherited from a previous session. |
| ACCESS-016 | Use a reference containing script/HTML/control characters. | Input is normalized/validated and rendered as text; no script execution or unsafe URL construction occurs. |
| ACCESS-017 | Submit a booking reference with lowercase or surrounding spaces. | Reference normalization is applied where documented; lookup does not create a second identity or alter the stored reference. |
| ACCESS-018 | Use a real-looking reference from a different environment. | No data is shown unless the current backend matches it; environment boundaries do not leak records. |

## Public navigation and shared behavior

| Case | Steps | Expected result |
| --- | --- | --- |
| NAV-001 | Open `/catalog` and inspect the header. | Resort branding links to `/catalog`; Staff sign in links to `/login`; no protected navigation is shown. |
| NAV-002 | Follow Check payment-request status from the catalog. | `/catalog/payment-request` opens with a reference form and Back to catalog link. |
| NAV-003 | Follow Manage an existing reservation from the catalog. | `/catalog/reservation` opens with the reservation reference form. |
| NAV-004 | Follow Request a booking change from the catalog. | `/catalog/booking-management` opens at the identity step. |
| NAV-005 | Open a package from the catalog and use Back to catalog. | The correct slug page opens and the back link returns to the catalog without losing the public boundary. |
| NAV-006 | Refresh each public route directly. | The route reconstructs safely; no invalid assumption is made about previous catalog or form state. |
| NAV-007 | Use browser Back/Forward across catalog, package, reservation, payment status, and booking management. | Correct pages render and references/tokens are not accidentally mixed between workflows. |
| NAV-008 | Trigger catalog/package load failure and choose Retry. | Error text is clear, no fake package appears, and Retry requests the same safe resource. |
| NAV-009 | Trigger availability/quote failure and retry. | The quote/availability area clears or shows an error; stale price is not presented as current. |
| NAV-010 | Trigger reservation lookup failure and retry with the same reference. | The reference remains available, the error is actionable, and successful retry populates current data. |
| NAV-011 | Trigger payment-request lookup failure and retry. | Error state is distinct from a rejected request; retry uses the normalized reference. |
| NAV-012 | Trigger OTP, fee-policy, preview, or request-history failure. | The current booking-management step remains understandable and retry does not silently restart with another identity. |
| NAV-013 | Click a submit button repeatedly during any public mutation. | Only one lookup/hold/upload/request is attempted where the UI locks the action. |
| NAV-014 | Submit a form, then change route immediately. | In-flight response cannot replace the state of a different route or reference. |
| NAV-015 | Enter values, cause a validation or network error, and retry. | User input remains available where the workflow promises retry; no false success notice appears. |
| NAV-016 | Use keyboard-only navigation through catalog filters, quote, checkout, uploads, OTP, preview, and history. | Focus order, labels, native validation, and action states are usable. |
| NAV-017 | Use a 390 x 820 viewport. | Cards, tables/lists, forms, countdowns, payment instructions, and notices remain readable and actionable. |
| NAV-018 | Use a browser configured to a non-Manila timezone. | Manila dates/times remain correct for availability, stay schedule, hold expiry, OTP expiry, and request timestamps. |

## Catalog, availability, extras, and quote

| Case | Steps | Expected result |
| --- | --- | --- |
| QUOTE-001 | Load `/catalog` with active packages across both package types. | Active packages display with correct type, name, image/fallback, pricing summary, guest information, and detail links. |
| QUOTE-002 | Filter the catalog to Overnight and Day tour. | Only the selected package type appears and empty results are honest. |
| QUOTE-003 | Paginate the catalog with more packages than one page. | Page counts and package results match the server response; no duplicates appear. |
| QUOTE-004 | Load no active packages or a package-list failure. | The correct empty/error state appears and does not imply that a booking is available. |
| QUOTE-005 | Open package details with requirements and inclusions. | The package name, type, description, guest coverage, inclusions, and accommodation composition match the server. |
| QUOTE-006 | Open a package with no requirements or inclusions. | The page shows the explicit empty text rather than blank or invented inclusions. |
| QUOTE-007 | Load a package image failure or missing cover. | The neutral fallback renders with a meaningful label and the quote workflow remains usable. |
| QUOTE-008 | Select an overnight arrival date in the past. | Client validation blocks the check and states that arrival cannot be in the past. |
| QUOTE-009 | Select an overnight arrival today in Manila. | The date is accepted if the server allows it; no local timezone shifts the date. |
| QUOTE-010 | Select checkout equal to arrival. | Validation blocks the quote because checkout must be after arrival. |
| QUOTE-011 | Select checkout before arrival. | Validation blocks the quote and no availability/quote result is treated as current. |
| QUOTE-012 | Select a multi-night overnight range across month/year boundary. | Server result shows correct nights and saved schedule dates. |
| QUOTE-013 | Select a day-tour date. | Only the arrival date is required; no overnight checkout requirement is shown. |
| QUOTE-014 | Submit guest count 1. | Availability and quote are requested with one guest and returned totals are displayed. |
| QUOTE-015 | Submit guest count equal to package max. | The request is allowed if available and pricing uses the server result. |
| QUOTE-016 | Submit guest count above package max. | Client/backend validation returns the guest-limit reason; no quote or hold is created. |
| QUOTE-017 | Submit zero, negative, fractional, nonnumeric, or over-range guest count through browser manipulation. | The form/backend rejects invalid guest count; no availability result is misleadingly shown. |
| QUOTE-018 | Select dates with enough accommodation capacity. | Availability is true and quote loads after the availability check. |
| QUOTE-019 | Select dates with insufficient accommodation units. | Not available state identifies accommodation unavailability and displays capacity details where returned. |
| QUOTE-020 | Select a date with insufficient day-tour capacity. | Not available state identifies day-tour capacity and shows remaining/limit details where returned. |
| QUOTE-021 | Submit a request that violates multiple availability conditions. | All server-returned unavailable reasons are shown; no single reason hides other authoritative blockers. |
| QUOTE-022 | Change any date or guest count after an availability/quote result. | Availability, quote, restored hold, and checkout state clear; a new check is required. |
| QUOTE-023 | Select an active flat extra. | Extra selection/quantity displays and the next quote includes its server subtotal. |
| QUOTE-024 | Select per-guest, per-night, and per-quantity extras. | Quote breakdown uses server-calculated quantities and subtotals; browser does not calculate the authoritative total. |
| QUOTE-025 | Select an early-check-in extra. | The saved extra effect/time appears in quote/hold data and does not silently alter the package schedule. |
| QUOTE-026 | Increase an extra quantity to its maximum. | The picker permits only the supported quantity and the quote reflects the selected quantity. |
| QUOTE-027 | Try quantity zero, negative, fractional, or excessive through browser manipulation. | The picker/backend rejects invalid quantity and no invalid quote is submitted. |
| QUOTE-028 | Remove an extra after a quote exists. | Quote/availability state clears and the next quote no longer includes the removed extra. |
| QUOTE-029 | Load a package with no active extras. | The picker states that no extras are available; the quote remains usable without extras. |
| QUOTE-030 | Make the public extras request fail and choose Retry. | The error is shown in the picker; the user is not offered invented extras. |
| QUOTE-031 | Select extras before changing dates. | Date changes clear the stale quote/hold but preserve or safely reset selections according to the picker contract; no stale total remains. |
| QUOTE-032 | Compare fixed-price package with per-person package. | Package/pricing mode and charged guest count in the quote match server response. |
| QUOTE-033 | Compare included guests with chargeable guests. | Quote breakdown distinguishes included and charged entrance guests; no client-side total is substituted. |
| QUOTE-034 | Inspect full-payment-required package quote. | Full payment required is displayed and no downpayment option is offered. |
| QUOTE-035 | Inspect package with downpayment available. | Full and Downpayment choices show server amounts/percentage and the quote states the terms. |
| QUOTE-036 | Refresh the package before starting checkout. | Package and active catalog state reload; previous quote is not treated as a new hold. |
| QUOTE-037 | Change package data server-side after quote, then create a hold. | Hold response is authoritative; changed price/availability is surfaced rather than silently using the old quote. |
| QUOTE-038 | Inspect quote schedule and timezone. | Check-in/out times, scheduled timestamps, and timezone are displayed from the server and use Asia/Manila. |
| QUOTE-039 | Confirm the quote text says it is advisory. | The UI does not describe quote as inventory held, paid, or confirmed. |
| QUOTE-040 | Submit quote with malformed dates or an invalid slug through direct request. | Backend rejects the request; no quote or reservation is created. |
| QUOTE-041 | Inspect decimal money values with zero, thousands, and extra subtotals. | Currency formatting is readable and preserves the server decimal strings without floating-point artifacts. |
| QUOTE-042 | Compare quote breakdown before and after extra selection. | Only the server-returned components that changed are different; package price and schedule are not locally recomputed incorrectly. |

## Checkout holds and public payment proof

| Case | Steps | Expected result |
| --- | --- | --- |
| CHECKOUT-001 | Start checkout from a valid overnight quote. | Guest details form appears and the hold is not created until the user submits the payment-window form. |
| CHECKOUT-002 | Start checkout from a valid day-tour quote. | Overnight-only fields are absent and the correct day-tour dates/terms are used. |
| CHECKOUT-003 | Submit valid first/last name, email, phone, and no special request. | One server hold is created with a `HOLD-...` reference, frozen booking, expiry, inventory-held state, and authoritative amount. |
| CHECKOUT-004 | Submit valid optional special requests. | Special request is trimmed/saved in the hold snapshot and does not change price unless the server says so. |
| CHECKOUT-005 | Submit missing first name, last name, email, or phone. | Required validation blocks creation and identifies the field. |
| CHECKOUT-006 | Submit invalid email or malformed contact values. | Client/backend validation rejects the input; no hold or inventory reservation is created. |
| CHECKOUT-007 | Submit names at and beyond the supported 100-character field limit. | Boundary behavior is clear; over-limit values are prevented or rejected without truncating silently. |
| CHECKOUT-008 | Submit special requests at and beyond the 2,000-character limit. | The supported limit is respected and over-limit input is rejected or prevented. |
| CHECKOUT-009 | Choose Full payment when downpayment is available. | Hold records Full and required initial amount equals the server full-payment amount. |
| CHECKOUT-010 | Choose Downpayment when available. | Hold records Downpayment, percentage, and required initial amount from the server. |
| CHECKOUT-011 | Attempt Downpayment on a full-payment-required package by browser manipulation. | The backend rejects it and no hold is created with invalid payment terms. |
| CHECKOUT-012 | Click Start payment window repeatedly. | Only one hold/idempotent operation is created; the button locks during the request. |
| CHECKOUT-013 | Lose network after the hold request is sent. | Retry identity is retained for the same unchanged input; the tester can reconcile by refreshing rather than creating duplicates. |
| CHECKOUT-014 | Retry the same unchanged hold form after a transient failure. | The same idempotency identity is reused and the server returns one consistent result. |
| CHECKOUT-015 | Change a contact field after a failed hold attempt, then retry. | A new attempt identity is used for materially changed input; old failure state does not corrupt the new request. |
| CHECKOUT-016 | Receive a 409 because availability/price changed during hold creation. | Error explains the current conflict and instructs fresh availability; no false hold is shown. |
| CHECKOUT-017 | Receive a 404/expired hold response during creation recovery. | The user is told to start again with fresh availability and stale session storage is cleared. |
| CHECKOUT-018 | Receive 502/503/429 during hold creation. | The correct temporary-service/rate-limit message appears and no fake hold/reference is rendered. |
| CHECKOUT-019 | Inspect hold summary immediately after creation. | Package, stay dates, guest count, payment option, total, required amount, inventory-held state, and saved pricing breakdown match the server. |
| CHECKOUT-020 | Inspect the hold countdown. | Countdown uses the server expiry, updates visibly, and reaches closed/Expired without claiming the hold remains active. |
| CHECKOUT-021 | Refresh the payment window while active. | `GET /public/checkout-holds/:reference` refreshes current expiry/inventory state and does not change frozen booking details. |
| CHECKOUT-022 | Refresh the payment window after it expires. | Hold shows closed/Expired; proof submission is unavailable and a fresh hold is required. |
| CHECKOUT-023 | Switch browser tab away and return/focus the page while the hold is active. | Visibility/focus refresh updates hold state; it does not extend the hold locally. |
| CHECKOUT-024 | Reload the same package page with an active hold in session storage. | The hold is restored only for the matching package and only if server status is ACTIVE with inventory held. |
| CHECKOUT-025 | Reload after hold expiry or non-active status. | Stale hold reference is cleared/ignored and the form starts a fresh checkout flow. |
| CHECKOUT-026 | Open another package while a hold exists. | The other package does not display the first package's hold or amount. |
| CHECKOUT-027 | Click Start over from an active hold. | Local hold/proof state and hold reference are cleared; the tester can start fresh without claiming the server hold was converted. |
| CHECKOUT-028 | Inspect payment instructions with active accounts and QR. | Active accounts, institution, method, account name/number, instructions, and QR render correctly. |
| CHECKOUT-029 | Inspect payment instructions with no active accounts. | A warning says no active accounts are published, but proof upload remains available. |
| CHECKOUT-030 | Make payment-account loading fail. | Warning says instructions are unavailable; proof upload remains available and no account is invented. |
| CHECKOUT-031 | Upload a JPEG proof under 5 MB. | File is accepted and selected for the private proof submission. |
| CHECKOUT-032 | Upload PNG and WebP proofs under 5 MB. | Each supported type is accepted. |
| CHECKOUT-033 | Upload GIF, PDF, SVG, text, or other unsupported type. | File is rejected with the supported JPEG/PNG/WebP message. |
| CHECKOUT-034 | Upload a file exactly at and just above 5 MB. | Exact supported boundary follows the implementation; over-limit file is rejected before submission. |
| CHECKOUT-035 | Choose a file, then replace it with another file. | The latest file is used and prior error/retry identity is reset. |
| CHECKOUT-036 | Submit proof without a file. | Upload is blocked with a required private proof message. |
| CHECKOUT-037 | Submit proof without a payment reference. | Upload is blocked with a required payment-reference error. |
| CHECKOUT-038 | Submit a payment reference at 150 characters. | The value is accepted if otherwise valid. |
| CHECKOUT-039 | Submit a payment reference over 150 characters or only spaces. | Validation rejects it; no proof request is created. |
| CHECKOUT-040 | Submit proof while the hold is active. | The client refreshes the hold before upload, submits exactly the current required initial amount, and receives a payment request reference. |
| CHECKOUT-041 | Change the amount field through browser tools before submission. | The read-only/server-bound amount cannot cause an arbitrary submitted amount; backend rejects mismatch. |
| CHECKOUT-042 | Submit proof exactly once, then click repeatedly. | One payment request exists; upload action is locked while saving. |
| CHECKOUT-043 | Lose network after proof submission. | Stable retry identity is retained for the same hold/amount/reference/file; retry reconciles to one request. |
| CHECKOUT-044 | Change file/reference after a failed proof attempt. | A new idempotency attempt is used for changed input; prior attempt is not incorrectly replayed. |
| CHECKOUT-045 | Receive 409 for changed balance, expired hold, or reused retry identity. | Error instructs refresh/start a new window as appropriate; no duplicate payment or reservation is claimed. |
| CHECKOUT-046 | Receive 413/415, 429, 502, or 503 from proof submission. | Correct file/rate/storage/service message appears and the same safe retry path remains. |
| CHECKOUT-047 | Submit proof after the hold expires between local display and server refresh. | The server result wins; upload is refused and the user must start a new payment window. |
| CHECKOUT-048 | Submit proof after inventory is released or unavailable. | Request is rejected or later marked with the authoritative inventory reason; no confirmed booking is shown. |
| CHECKOUT-049 | Inspect the payment-request receipt with PENDING_REVIEW. | It states proof is awaiting review, inventory is held, and no booking is confirmed yet. |
| CHECKOUT-050 | Inspect the payment-request receipt with APPROVED. | It states payment was approved/booking confirmed and shows the booking reference when returned. |
| CHECKOUT-051 | Inspect the payment-request receipt with REJECTED. | It states no payment/reservation was created, shows rejection code/note when returned, and directs a fresh payment window. |
| CHECKOUT-052 | Verify the receipt's submitted amount, required amount, option, total, and inventory state. | Values match the payment-request response, not the earlier advisory quote. |
| CHECKOUT-053 | Follow Check request status from the receipt. | `/catalog/payment-request` opens and the request reference is available for lookup. |
| CHECKOUT-054 | Complete a pending request, then open another package page. | The first hold/reference is not accidentally restored into an unrelated package. |
| CHECKOUT-055 | Submit a second hold for the same booking details after the first active hold. | Backend inventory/idempotency rules prevent unsafe duplicate holds or clearly represent independent holds if allowed. |
| CHECKOUT-056 | Inspect proof/reference in browser network and storage. | Private proof bytes/URLs are not persisted as permanent public state; only intended references are stored. |
| CHECKOUT-057 | Open the public payment status after approval. | Confirmed status includes booking reference and does not expose private proof URL or staff-only data. |
| CHECKOUT-058 | Open the public payment status after rejection. | Rejection is stable and lookup does not make the request pending again. |
| CHECKOUT-059 | Ask staff to approve a payment request with wrong receiving account/amount using QA-04. | Staff review validation blocks the approval; public receipt/status remains non-confirmed. |
| CHECKOUT-060 | Approve a valid pending request using QA-04, then refresh the public status. | Status becomes Approved and a confirmed reservation/booking reference is shown. |
| CHECKOUT-061 | Inspect the confirmed reservation in `/catalog/reservation` after approval. | Reference lookup shows the current booking, balance, package, stay dates, and payment state from the booking service. |
| CHECKOUT-062 | Submit a proof for a package with selected extras. | Hold/payment request preserves immutable extra snapshots and returned totals; live catalog changes do not rewrite the submitted request. |
| CHECKOUT-063 | Change the live extra price after a hold is created. | Hold/payment request retains frozen server pricing; a new quote/hold uses current rules. |
| CHECKOUT-064 | Inspect early-check-in extra in hold/payment response. | Extra effect and time remain in saved server data and do not disappear in the public receipt. |
| CHECKOUT-065 | Use the app with sessionStorage blocked or unavailable. | Hold restoration may be unavailable, but the current receipt/active page remains usable and does not claim persistence. |
| CHECKOUT-066 | Close the tab and reopen the package after an active hold. | Only documented session restoration occurs; a new browser session does not gain an unintended permanent hold credential. |
| CHECKOUT-067 | Cross Manila midnight while a hold is active. | Countdown/expiry and saved stay dates remain based on server timestamps, not a local date rollover. |
| CHECKOUT-068 | Submit a hold for a day tour at capacity boundary. | The server decides availability; client never treats an advisory available result as guaranteed inventory. |
| CHECKOUT-069 | Compare quote amount, hold total, required amount, payment request amount, and approved booking amount. | Each handoff is consistent with the backend's authoritative response and any documented payment option. |
| CHECKOUT-070 | Run the complete quote → hold → proof → public status → staff approval → reservation follow-up flow. | One booking is confirmed, one payment request is recorded, held inventory converts correctly, and no duplicate payment/reservation exists. |

## Existing reservation follow-up

| Case | Steps | Expected result |
| --- | --- | --- |
| FOLLOW-001 | Look up a valid confirmed reservation by lowercase/spaced reference. | Reference is normalized and current reservation details load. |
| FOLLOW-002 | Look up a valid reservation twice. | Reservation, guest list, balance, and proof history refresh from the booking service; stale local amounts are not retained. |
| FOLLOW-003 | Look up a reservation with no match. | No-match error appears and any previous reservation data is not displayed as the new result. |
| FOLLOW-004 | Receive 429, 502, or 503 on lookup. | Rate/service error is shown with retry guidance and no guessed reservation data. |
| FOLLOW-005 | Inspect reservation overview. | Booking reference, package, stay dates, guest count, contact name/email, total, paid amount, balance, and payment state match server data. |
| FOLLOW-006 | Look up a cancelled, completed, or otherwise non-active reservation. | Returned status is shown; the page does not relabel it as active or offer unsupported changes. |
| FOLLOW-007 | Look up a reservation with no contact email. | “No email recorded” is shown and guest-list/payment-proof mutations are unavailable with contact-resort guidance. |
| FOLLOW-008 | Look up a reservation whose balance is `0.00`. | Remaining-balance proof form is replaced by the no-balance success state. |
| FOLLOW-009 | Look up a reservation with a positive balance. | The amount is read-only and comes from the latest lookup; proof upload is offered only when contact email exists. |
| FOLLOW-010 | Inspect money with large totals and zero paid. | Decimal strings format correctly without browser arithmetic errors. |
| FOLLOW-011 | Load the guest list successfully. | Registered count/expected count, guest names, and Adult/Minor categories match the public occupant response. |
| FOLLOW-012 | Load a reservation with no registered occupants. | Explicit no-guests state appears without treating the reservation as missing. |
| FOLLOW-013 | Cause guest-list lookup failure while reservation lookup succeeds. | Reservation overview remains usable and guest-list error is distinct with retry-by-lookup behavior. |
| FOLLOW-014 | Save the existing guest list unchanged. | Server accepts or safely no-ops; returned list is reloaded and no duplicate guests appear. |
| FOLLOW-015 | Add a guest up to expected count. | Add guest is available below expected count and the new draft is included in the replacement request. |
| FOLLOW-016 | Try adding beyond expected count. | Add guest is disabled and the submitted list cannot exceed expected count through the UI. |
| FOLLOW-017 | Remove a guest from the draft. | The draft count changes locally; no server mutation occurs until Save guest list. |
| FOLLOW-018 | Remove all guests and submit. | Client blocks with an at-least-one-guest message; server guest list remains unchanged. |
| FOLLOW-019 | Edit first/last name, Adult/Minor category, date of birth, email, and phone. | Values are sent as trimmed/null-aware occupant inputs and returned accurately after save. |
| FOLLOW-020 | Submit blank required first or last name. | Native/backend validation blocks the replacement and preserves the draft. |
| FOLLOW-021 | Submit malformed guest email or invalid date of birth. | Validation rejects the request without partial list replacement. |
| FOLLOW-022 | Change the booking contact email in the draft. | The contact email is not editable through guest-list replacement; authorization continues to use the reservation contact email. |
| FOLLOW-023 | Save guest list with a valid contact email. | `PUT /public/reservations/occupants` succeeds and success notice states the booking service updated the list. |
| FOLLOW-024 | Save guest list on a reservation with no contact email. | Mutation is blocked with contact-resort guidance; no unauthenticated bypass is offered. |
| FOLLOW-025 | Submit guest list twice quickly. | One replacement request is sent; form controls lock while saving. |
| FOLLOW-026 | Receive 400, 404, 409, 429, 502, or 503 during guest-list update. | Correct business message appears, draft values remain, and the tester can refresh/reconcile before retry. |
| FOLLOW-027 | Change guest list from another session, then save stale local draft. | Conflict is shown and the newer server list is not overwritten silently. |
| FOLLOW-028 | Switch to another booking reference while guest-list save is active. | Old response cannot overwrite the newly selected reservation. |
| FOLLOW-029 | Submit remaining-balance proof with valid reference and JPEG. | Proof uses the latest looked-up balance, contact email, reference, and stable retry identity; staff-review status is returned. |
| FOLLOW-030 | Submit proof without a payment reference or file. | Client blocks submission with the specific missing-field message. |
| FOLLOW-031 | Submit a payment reference at and beyond 150 characters. | Boundary validation is clear and no overlong request is created. |
| FOLLOW-032 | Submit proof after refreshing the reservation because balance changed. | New submission amount matches the latest balance; old balance is not reused. |
| FOLLOW-033 | Receive 409 for changed balance or reused retry identity. | Error instructs refresh/new submission as appropriate; no duplicate payment is shown. |
| FOLLOW-034 | Receive 413/415/429/502/503 for remaining-balance proof. | Correct file/rate/storage/service message appears and same-file retry remains safe. |
| FOLLOW-035 | Lose network after remaining-balance proof succeeds. | Lookup/refresh reconciles one submission; retry identity prevents duplicate proof requests. |
| FOLLOW-036 | Inspect payment proof history. | Amount, external reference, Manila submitted time, status, rejection reason, and temporary proof link are displayed. |
| FOLLOW-037 | Inspect pending, approved, and rejected remaining-balance proof entries. | Each status is shown accurately; rejected reason is visible when returned. |
| FOLLOW-038 | Open a private proof link before and after expiry. | It works only while authorized/valid and does not become a permanent publicly stored URL. |
| FOLLOW-039 | Cause proof-history lookup failure while reservation lookup succeeds. | Reservation and guest list remain usable; history shows an explicit unavailable error. |
| FOLLOW-040 | Submit proof then look up the same reference immediately. | Newly submitted result is not lost to an older history response; local mutation reconciliation avoids duplicate rows. |
| FOLLOW-041 | Change reference while a proof/history request is in flight. | Stale response is discarded and the new reservation's history is shown. |
| FOLLOW-042 | Inspect guest email/phone/date-of-birth privacy. | Only the fields intentionally shown by the public follow-up surface are exposed; proof/private URLs are not leaked in unrelated cards. |
| FOLLOW-043 | Use long names, reasons, references, and proof filenames. | Text wraps/truncates safely without hiding status or actions. |
| FOLLOW-044 | Refresh after a staff-approved balance payment. | Paid amount, balance due, and payment state come from the latest reservation lookup. |
| FOLLOW-045 | Look up a reservation created from public checkout with extras. | Historical extras/pricing/schedule represented by the public response remain stable and are not re-resolved from live catalog data. |
| FOLLOW-046 | Look up a reservation after its balance becomes zero. | Existing proof form disappears on refresh and no new zero-amount proof is allowed. |
| FOLLOW-047 | Use mobile/keyboard through reference, guest editor, proof upload, history, and private-proof links. | All controls remain operable and status notices are announced/readable. |
| FOLLOW-048 | Complete the follow-up flow from lookup → guest update → balance proof → staff approval. | Each mutation is authorized by the current contact email, uses server amounts, and final reservation/payment state is consistent. |

## OTP-protected public booking management

| Case | Steps | Expected result |
| --- | --- | --- |
| MANAGEMENT-001 | Open `/catalog/booking-management`. | Identity step asks for booking reference and current contact email. |
| MANAGEMENT-002 | Submit blank reference or email. | Required/native validation prevents OTP request. |
| MANAGEMENT-003 | Submit malformed email. | Email validation prevents the request or backend returns a clear validation error. |
| MANAGEMENT-004 | Submit lowercase/spaced reference and uppercase/mixed-case email. | Reference and email are normalized for the OTP request. |
| MANAGEMENT-005 | Submit correct reference/email. | Six-digit OTP is requested and the flow moves to OTP step with the resend timer. |
| MANAGEMENT-006 | Submit incorrect reference/email. | No management access is granted and no booking details/fee policy/history is exposed. |
| MANAGEMENT-007 | Request OTP repeatedly before the 60-second resend timer ends. | Resend is disabled and duplicate OTP requests are not sent by the UI. |
| MANAGEMENT-008 | Wait for resend timer to reach zero and request again. | Resend becomes available and a new code request is made. |
| MANAGEMENT-009 | Submit an OTP with fewer/more than six digits or letters. | Input is normalized/validated and Verify remains blocked until exactly six digits are present. |
| MANAGEMENT-010 | Submit an incorrect six-digit OTP. | Error is shown and no management token/session is created. |
| MANAGEMENT-011 | Submit the correct six-digit OTP within ten minutes. | Temporary management token and expiry are received; page advances to management. |
| MANAGEMENT-012 | Submit an expired OTP. | Verification fails; user can request a fresh code. |
| MANAGEMENT-013 | Use a code from a previous resend. | Old code is rejected if the backend invalidates it; no stale access is granted. |
| MANAGEMENT-014 | Click Use different reservation details from OTP step. | Identity, OTP, and notices reset without retaining the previous reservation's access. |
| MANAGEMENT-015 | Inspect management token storage. | Token remains memory-only and is cleared on Start over, expiry, or unauthorized response. |
| MANAGEMENT-016 | Load management session with valid token. | Fee policy, current reservation, editable draft, and request history load independently with clear partial errors. |
| MANAGEMENT-017 | Fail fee-policy load and Retry. | Change request controls remain blocked until policy is available; no fee is guessed. |
| MANAGEMENT-018 | Fail reservation load while policy/history load succeeds. | Management error identifies missing reservation details; no preview can be submitted from incomplete data. |
| MANAGEMENT-019 | Fail request-history load while reservation loads. | Change form remains usable if policy/reservation are available; history shows a separate error. |
| MANAGEMENT-020 | Inspect fee policy. | PHP amendment/cancellation fees and staff-review-required text match the server policy. |
| MANAGEMENT-021 | Choose Request a change. | Amendment fields show current dates, guest count, contact details, phone, special requests, and immutable current extras/package context. |
| MANAGEMENT-022 | Choose Request cancellation. | Amendment fields are replaced by cancellation explanation; no stale amendment proposal remains. |
| MANAGEMENT-023 | Edit amendment dates with checkout before/equal to arrival. | Server preview rejects invalid stay dates and no request can be submitted from an invalid preview. |
| MANAGEMENT-024 | Edit guest count to one, max, zero, negative, fractional, and excessive values. | Native/backend validation follows the package contract; invalid values do not produce a valid preview. |
| MANAGEMENT-025 | Edit required first/last name or phone blank. | Preview form validation blocks submission. |
| MANAGEMENT-026 | Edit optional contact email to blank/valid/invalid. | Nullable valid email is accepted; malformed email is rejected; blank is represented as null in the preview input. |
| MANAGEMENT-027 | Edit special requests and preserve existing extras. | Preview input sends the current reservation's selected extra IDs/quantities; extras are not silently edited by this flow. |
| MANAGEMENT-028 | Create a fresh amendment preview. | Server returns preview token, booking version, expiry, fee quote, refund/balance figures, and proposed booking. |
| MANAGEMENT-029 | Create a fresh cancellation preview. | Server returns cancellation fee/refund/balance figures with no amendment proposal where appropriate. |
| MANAGEMENT-030 | Compare preview quoted fee, revised charges, maximum refund, balance, available payments, and net refund with staff/backend evidence. | Values are displayed from the server and remain decimal-safe; no browser recalculation replaces them. |
| MANAGEMENT-031 | Change any draft field after preview. | Preview, acknowledgement, retry identity, and submit state clear; a fresh preview is required. |
| MANAGEMENT-032 | Switch Amendment/Cancellation after preview. | Prior preview and acknowledgement clear; new kind requires its own fresh preview. |
| MANAGEMENT-033 | Try to submit without a preview. | Submit is unavailable and no request is sent. |
| MANAGEMENT-034 | Try to submit without a reason. | Submit is blocked; reason is required. |
| MANAGEMENT-035 | Submit a reason at and beyond 1,000 characters. | Supported limit is handled and over-limit request is rejected/prevented. |
| MANAGEMENT-036 | Try to submit without acknowledging fee/refund/balance. | Submit is blocked until explicit acknowledgement is checked. |
| MANAGEMENT-037 | Submit an unexpired preview with reason and acknowledgement. | Guest request is created with stable preview token/idempotency key and status Pending/Awaiting contact as returned; no fee is charged yet. |
| MANAGEMENT-038 | Click Submit repeatedly. | Only one guest request is created and submit controls lock during the request. |
| MANAGEMENT-039 | Lose network after request submission. | Same preview token/idempotency identity can reconcile one request; retry does not create duplicates. |
| MANAGEMENT-040 | Submit the same preview after a successful request. | Backend/UI prevents a duplicate or shows the existing request; history has one logical request. |
| MANAGEMENT-041 | Wait for preview expiry before submitting. | Preview is cleared/marked expired and submission is blocked until a fresh preview is created. |
| MANAGEMENT-042 | Receive preview expiry during submission. | Server response wins; no fee/request is claimed unless the server created it. |
| MANAGEMENT-043 | Receive 401 from preview/submit/withdraw. | Access is cleared, user returns to identity step, and a fresh OTP is required. |
| MANAGEMENT-044 | Receive 409 from preview. | Error says booking/request changed, current reservation refreshes where supported, and old preview is cleared. |
| MANAGEMENT-045 | Receive 409 from submit. | Error says booking/request changed, preview/acknowledgement reset, current reservation refreshes, and no duplicate request is assumed. |
| MANAGEMENT-046 | Receive 404, 429, or 503 from preview/submit. | Clear not-found/rate-limit/service message appears and retry is safe. |
| MANAGEMENT-047 | Inspect request-history Pending and Awaiting contact entries. | Status, kind, created time, booking version, reason, and fee/refund/balance quote are shown. |
| MANAGEMENT-048 | Inspect Approved, Rejected, Withdrawn, and Superseded entries. | Final status and guest/staff messages/settlement are displayed without offering invalid actions. |
| MANAGEMENT-049 | Inspect a request with a settlement. | Retained/applied/waived fee, refunded amount, remaining amount, and settlement context are distinct and decimal-safe. |
| MANAGEMENT-050 | Withdraw a pending guest request. | Withdraw action is available only for guest Pending/Awaiting contact requests and returned status is shown. |
| MANAGEMENT-051 | Withdraw an Approved/Rejected/Withdrawn/Superseded request. | Action is absent or backend safely rejects it; no invalid status transition occurs. |
| MANAGEMENT-052 | Click withdraw repeatedly or during network delay. | One withdrawal is attempted; row locks and final status is reconciled. |
| MANAGEMENT-053 | Lose network after withdrawal. | Refresh/history shows whether it withdrew; retry does not create a second transition. |
| MANAGEMENT-054 | Let management token expire while idle on the management step. | Page clears reservation, policy, history, preview, and token and asks for a new code. |
| MANAGEMENT-055 | Let management token expire while preview is open. | Submit/preview is blocked and the identity flow restarts; stale preview is not usable. |
| MANAGEMENT-056 | Refresh browser while management token is active. | Memory-only token is lost; page does not resume protected management access without OTP. |
| MANAGEMENT-057 | Use Start over after an approved/rejected request. | All reservation-specific state clears and another reservation can be verified independently. |
| MANAGEMENT-058 | Open two booking-management tabs for two reservations. | Token/preview state cannot cross between tabs; each page submits only its own reference. |
| MANAGEMENT-059 | Change the booking in staff workflow after OTP but before preview. | New preview reflects current server booking/version and no stale proposal is submitted. |
| MANAGEMENT-060 | Change the booking after preview but before submit. | Submit receives conflict/current-booking response; old fee/refund values are not treated as final. |
| MANAGEMENT-061 | Create a cancellation preview when the reservation is already cancelled/completed. | Server blocks or returns the authoritative ineligible state; no duplicate cancellation request is created. |
| MANAGEMENT-062 | Create an amendment preview for dates with no availability. | Server returns an availability/business error; no request can be submitted with an unavailable proposal. |
| MANAGEMENT-063 | Create an amendment that increases guest count or charges. | Preview shows revised charges/balance and the guest acknowledges the exact server amounts before submission. |
| MANAGEMENT-064 | Create an amendment that decreases value or generates refund. | Preview shows maximum/net refund and any fee; no refund is promised before staff approval/settlement. |
| MANAGEMENT-065 | Request a cancellation where fee exceeds available refundable payment. | Preview represents fee/refund/balance according to server calculation; UI does not invent a negative refund. |
| MANAGEMENT-066 | Inspect historical extras in the preview after live catalog changes. | Proposal uses saved/current backend snapshot rules and does not resolve historical extra IDs from the live catalog. |
| MANAGEMENT-067 | Attempt to alter package or extras through direct preview payload not exposed by the UI. | Backend rejects unsupported change or keeps immutable values; no unauthorized package/extra substitution occurs. |
| MANAGEMENT-068 | Use long names, special requests, reasons, and messages in history. | Text remains safe/readable and status/action controls remain visible. |
| MANAGEMENT-069 | Use mobile/keyboard for OTP, preview, acknowledgement, submit, history, and withdrawal. | All controls are reachable, labels are clear, and temporary access/expiry notices remain visible. |
| MANAGEMENT-070 | Complete amendment and cancellation flows through staff review. | Public history changes to the server final state; fee/refund/settlement values match protected staff outcome and reservation version. |

## Public payment-request status lookup

| Case | Steps | Expected result |
| --- | --- | --- |
| PAYSTATUS-001 | Open `/catalog/payment-request`. | Reference form and Back to catalog link render without staff login. |
| PAYSTATUS-002 | Enter a valid pending request reference. | Status says awaiting staff review, inventory-held state is shown, and no confirmed booking is claimed. |
| PAYSTATUS-003 | Enter a valid approved request reference. | Status says payment approved/booking confirmed and booking reference is shown when returned. |
| PAYSTATUS-004 | Enter a valid rejected request reference. | Status says rejected, no payment/reservation was created, and rejection code/reason appears when returned. |
| PAYSTATUS-005 | Enter a nonexistent reference. | No-match error appears and no prior request details remain visible as current. |
| PAYSTATUS-006 | Enter lowercase/spaced reference. | Reference normalization is applied before lookup. |
| PAYSTATUS-007 | Submit blank reference or malformed reference. | Required/field validation blocks or clearly rejects the lookup. |
| PAYSTATUS-008 | Refresh an existing result. | Current server status, review time, amounts, hold state, and booking reference reload. |
| PAYSTATUS-009 | Cause 429, 502, or 503. | Specific rate/service error appears; result is cleared if current state is unknown. |
| PAYSTATUS-010 | Inspect request details for full and downpayment options. | Required initial amount, submitted amount, total, and payment option/percentage are accurate. |
| PAYSTATUS-011 | Inspect stay dates, guest count, package, and submitted time. | Data matches the payment request snapshot and uses Manila timestamp formatting. |
| PAYSTATUS-012 | Inspect reviewed time before and after staff decision. | Pending says not yet reviewed; final states show server reviewed timestamp. |
| PAYSTATUS-013 | Inspect rejection codes PAYMENT_WINDOW_EXPIRED, AMOUNT_MISMATCH, INVENTORY_UNAVAILABLE, PAYMENT_PROOF_INVALID, and PRICE_CHANGED. | Each known code has the correct guest-facing explanation. |
| PAYSTATUS-014 | Inspect a response with unknown/future rejection code. | Safe fallback displays the code as text without crashing. |
| PAYSTATUS-015 | Reload the page after a receipt stored a request reference in session storage. | Saved reference is prefilled only in the same browser session; no personal/proof data is restored. |
| PAYSTATUS-016 | Clear session storage or use a clean browser. | No reference is prefilled and the form remains usable. |
| PAYSTATUS-017 | Compare payment status against the checkout receipt. | Request reference, amount, option, total, inventory state, and status agree. |
| PAYSTATUS-018 | Compare Approved status against `/catalog/reservation`. | Confirmed booking reference and current reservation balance/payment state are consistent. |

## Business scenarios and edge cases

Run these even when the individual happy paths pass.

| Case | Business scenario and steps | Expected result |
| --- | --- | --- |
| BIZ-001 | Guest receives a quote, waits, then starts checkout after the price changes. | The hold uses the current authoritative amount or returns a clear conflict; the old advisory quote is never treated as frozen. |
| BIZ-002 | Guest sees “available,” but another guest consumes the last room before hold creation. | Hold creation fails or returns unavailable; no inventory-held success is shown. |
| BIZ-003 | Guest sees day-tour capacity, then another booking consumes capacity before hold creation. | Server rechecks capacity and prevents an invalid hold/booking. |
| BIZ-004 | Guest selects extras, then an extra becomes inactive before hold creation. | New quote/hold follows server catalog state; no inactive extra is silently accepted. |
| BIZ-005 | A live extra price changes after an active hold. | Hold/payment request retains its frozen snapshot and amount; new checkout uses the new price. |
| BIZ-006 | Guest chooses Downpayment, then payment policy changes before hold. | Hold response determines the actual option/required amount; UI does not rely on the earlier quote label. |
| BIZ-007 | Guest starts a hold but does not upload proof before expiry. | Hold closes, inventory is no longer treated as held, and proof upload requires a fresh hold. |
| BIZ-008 | Guest uploads proof at the exact expiry boundary. | Server expiry wins; request is accepted only if the backend confirms the hold was active at receipt. |
| BIZ-009 | Guest refreshes/focuses the page during an active hold. | Expiry/inventory state refreshes; client does not extend the server-owned window. |
| BIZ-010 | Guest closes browser and returns in the same session before expiry. | Matching package hold restoration works when server state is active; expired/nonmatching holds are cleared. |
| BIZ-011 | Guest opens a different package after holding the first. | First hold cannot be accidentally submitted from the second package. |
| BIZ-012 | Guest clicks Start over after paying but before proof response returns. | UI does not erase evidence of a server-created request in a way that causes duplicate retry; status lookup can reconcile it. |
| BIZ-013 | Proof upload succeeds but the browser loses the response. | Same idempotency identity finds one payment request; no duplicate payment/reservation is created. |
| BIZ-014 | Staff rejects proof as invalid. | Public receipt/status explains no payment/reservation was created and the guest must start a fresh hold. |
| BIZ-015 | Staff rejects proof because amount mismatches. | Public status shows amount-mismatch reason; the original hold/payment is not silently converted to a different amount. |
| BIZ-016 | Staff rejects because payment window expired. | Public status shows expiry reason and no booking is confirmed. |
| BIZ-017 | Staff rejects because inventory/price changed after submission. | Public status shows the authoritative rejection and no stale booking is created. |
| BIZ-018 | Staff approves a valid downpayment. | One confirmed reservation is created with correct payment state, remaining balance, frozen extras, and booking reference. |
| BIZ-019 | Guest looks up a confirmed reservation after approval and submits remaining-balance proof. | Remaining proof uses current server balance; a zero balance disables the form. |
| BIZ-020 | Remaining balance changes between lookup and proof upload. | Server rejects stale amount or the refreshed flow uses the new balance; old amount is not accepted silently. |
| BIZ-021 | Guest has no contact email on the reservation. | Guest list and remaining-balance proof mutations are unavailable with contact-resort guidance. |
| BIZ-022 | Guest has no registered occupants. | Public follow-up allows the valid list-entry workflow but cannot save an empty list. |
| BIZ-023 | Two guests edit the same guest list concurrently. | One update wins according to the server; the other receives a conflict and does not overwrite silently. |
| BIZ-024 | Guest switches reservation reference while an occupant update is pending. | Old response cannot mutate or display the newly selected reservation. |
| BIZ-025 | Guest submits a payment reference with a misleading/long value. | Reference is treated as text within the limit; it does not alter amount, account, or proof authorization. |
| BIZ-026 | Guest uses a proof file containing malware-like extension/content. | MIME/size/server validation rejects unsupported or unsafe content; no private proof URL is exposed. |
| BIZ-027 | Guest requests OTP for a reservation whose contact email changed recently. | Only the current contact email is accepted; old email does not grant management access. |
| BIZ-028 | Guest enters correct OTP after the ten-minute code lifetime. | Access is denied and a fresh code is required. |
| BIZ-029 | Guest requests multiple OTPs and enters the first code. | Backend code lifecycle wins; stale code is rejected if invalidated and no partial access is granted. |
| BIZ-030 | Guest's management token expires while reviewing the fee preview. | Protected state clears and the guest must re-verify; fee values are not submitted without fresh authorization. |
| BIZ-031 | Fee policy changes between session load and preview. | Preview uses current server policy; UI does not submit the earlier displayed fee as final. |
| BIZ-032 | Guest creates an amendment preview, then staff changes the booking. | Booking-version conflict forces refresh/new preview; old proposal and fee are not submitted. |
| BIZ-033 | Guest creates a cancellation preview, then booking is cancelled by staff. | Server rejects duplicate/ineligible request and public history reflects the final state. |
| BIZ-034 | Guest submits two different amendments before staff reviews the first. | Backend/request rules decide whether the second is blocked/superseded; UI must show status accurately and never imply both will apply. |
| BIZ-035 | Guest withdraws a pending amendment while staff opens it for review. | One final state wins; public history and staff queue reconcile without double application. |
| BIZ-036 | Guest acknowledges a fee, then edits the proposed date. | Acknowledgement clears and cannot be carried to a different server preview. |
| BIZ-037 | Guest submits a cancellation where refund is zero. | Preview and history distinguish zero refund from missing refund; no false refund promise appears. |
| BIZ-038 | Guest submits an amendment that increases balance. | Preview clearly shows balance due and required review; no charge occurs at guest submission time. |
| BIZ-039 | Guest submits an amendment that yields a refund. | Preview shows maximum/net refund and fee; refund occurs only after protected approval/settlement. |
| BIZ-040 | Guest enters a nullable email blank in an amendment. | Proposal represents no email safely and does not corrupt the reservation contact unless approved server rules allow it. |
| BIZ-041 | Guest requests change dates across Manila midnight/timezone boundary. | Date-only stay semantics and saved check-in/out schedule remain correct in the preview/proposal. |
| BIZ-042 | Guest's proposed dates are outside available accommodation capacity. | Preview is rejected with the business reason and no request is submitted. |
| BIZ-043 | Guest's proposed guest count exceeds package limit. | Preview is rejected with guest-limit guidance and the original booking remains unchanged. |
| BIZ-044 | Guest changes special request text only. | Preview preserves package/extras and server pricing behavior; no unsupported package mutation is introduced. |
| BIZ-045 | An existing booking contains historical extras no longer in the live catalog. | Follow-up/management displays saved snapshots and does not fail because a live extra lookup is missing. |
| BIZ-046 | Public API returns malformed quote/hold/payment/management data. | Validated client reports an unexpected service response; no malformed amount/status is rendered as truth. |
| BIZ-047 | Public API returns a request ID with a user-facing failure. | User sees a short actionable message and tester records request ID for investigation. |
| BIZ-048 | Browser storage is blocked, cleared, or contains malformed JSON. | Storage helpers fail safely; receipt/current page remains usable and no unrelated state is loaded. |
| BIZ-049 | Two public tabs use different reservation references. | Lookup, guest mutation, proof upload, OTP, preview, and history remain isolated per tab/page instance. |
| BIZ-050 | User submits a form and presses browser Back during the request. | In-flight response cannot mutate a different workflow; retry/reconciliation remains possible. |
| BIZ-051 | User has a slow connection and presses Refresh repeatedly. | Request sequencing prevents older lookup/quote/history responses from overwriting newer state. |
| BIZ-052 | Public payment account instructions fail but the guest already paid. | Guest can still upload proof; failure of instructions does not block the proof form or invent account data. |
| BIZ-053 | No active receiving accounts exist when guest starts checkout. | Hold/proof flow can continue with warning; staff review later enforces receiving-account requirements. |
| BIZ-054 | Guest's booking reference is exposed in a screenshot/link. | Tester verifies privacy guidance is present and no additional sensitive data is revealed without the reference/email/OTP boundary required by that workflow. |
| BIZ-055 | Complete a full public journey on mobile with a non-Manila browser timezone. | Catalog, quote, hold countdown, upload, status lookup, reservation follow-up, and OTP management remain usable and Manila-correct. |
| BIZ-056 | Run quote → hold → pending proof → rejected proof → fresh hold → approved proof → reservation follow-up → management amendment/cancellation. | Each lifecycle state is distinct, no stale amount/reference/status leaks across steps, and final public state matches staff/backend decisions. |

## Sign-off evidence

For every failed or blocked case, record:

- case ID, route, exact public reference type, browser, viewport, and Manila
  date/time;
- disposable package/reservation/hold/payment/request IDs and versions;
- exact input values without real personal data or credentials;
- expected result, observed result, server status, final record state, and
  request ID when available;
- proof-file type/size metadata, but never attach real financial evidence;
- screenshot/video only when it adds useful visual, navigation, or privacy
  evidence.

For subsystem sign-off, all applicable normal and business-scenario cases must
be `PASS` or have an explicitly accepted `BLOCKED`/`NOT APPLICABLE` reason.
Do not sign off from a quote, hold, proof receipt, request notice, or local
storage value alone. Verify server-owned expiry, amount, inventory state,
payment status, booking version, request status, settlement, and final
reservation state.
