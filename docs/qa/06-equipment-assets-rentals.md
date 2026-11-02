# QA-06: Equipment, Assets, Rentals, and Rental Payments

Status: ready for manual execution

Scope source: repository state as of 2026-11-02.

This subsystem covers rental-equipment types, quantity stock, individually
tracked assets, rental issuance, availability, returns, additional charges,
full-balance rental payments, rental-payment voids, and prepaid rental
extensions. It includes business scenarios and edge cases such as operating
hours, overdue rentals, maintenance/retired inventory, damaged equipment,
stale rates, duplicate submissions, payment uncertainty, and conflicts with
the linked checked-in reservation.

This document does not cover housekeeping inventory/material movements (QA-07),
reservation check-in/out (QA-03), the general reservation payment ledger or
payment-review queues (QA-04), or resort-settings administration. Rental hours
and Manila clocks are referenced only where they affect rental availability and
issuance.

## Test setup

### Required accounts

Use accounts with exact permission combinations. A hidden action is not proof
that the backend would accept the mutation; test the server boundary when
safe.

| Fixture | Permissions needed | Purpose |
| --- | --- | --- |
| E-A | `equipment:read` | Rental type and individual asset read access |
| E-B | `equipment:create` | Create rental types and individual assets |
| E-C | `equipment:update` | Edit, lifecycle, stock, and gallery changes |
| R-A | `rentals:read` | Rental queue, rental details, and the Rentals section |
| R-B | `rentals:issue` | Issue equipment and record the required upfront payment |
| R-C | `rentals:return` | Record rental returns and condition/damage data |
| R-D | `rentals:charges` | Add positive rental charges with a reason |
| R-E | `rentals:payments` | Settle rental balance and extend an issued rental |
| R-F | `rentals:void-payment` | Void a rental payment with a reason |
| S-A | `reservations:read` | Checked-in reservation choices and conflict refresh context |
| SETTINGS-A | `settings:read` | Verify configured Manila rental opening/cutoff values |
| SETTINGS-B | `settings:update` | Change rental hours only when the test explicitly includes settings |
| FULL | All permissions above as applicable | Full equipment and rental lifecycle execution |
| NONE | Authenticated account with none of the above | Permission isolation and denied-state checks |

The equipment layout accepts either `equipment:read` or `rentals:read`. The
section navigation shows Types and Assets only with equipment read access and
Rentals only with rentals read access. Run direct route cases with partial
permission sets because the page guard and backend resource permissions are
separate boundaries.

### Required records

Create or identify records and record their IDs, codes, rental references, and
linked reservation IDs before testing. Use disposable data only.

- A quantity-tracked active type with positive `PER_USE`, `PER_HOUR`,
  `PER_DAY`, and `PER_INTERVAL` rates across separate fixtures; include a
  per-interval type with a one-minute and a 1,440-minute interval where
  supported.
- An individual-tracked type with available, maintenance, and retired assets;
  include assets in `NEW`, `GOOD`, `FAIR`, `POOR`, and `DAMAGED` condition.
- Inactive types with and without stock/assets, plus an active type with zero
  usable inventory.
- Quantity stock with total, unavailable, and calculated available values;
  include zero stock, all unavailable, and partially unavailable stock.
- A checked-in reservation within rental operating hours, a checked-in
  reservation outside hours, a reservation that is not checked in, and a
  reservation that is checked out/cancelled if the backend permits safe
  fixtures.
- Issued rentals that are within paid time, overdue, fully paid, with an
  outstanding balance, with an initial charge, with an extension charge, and
  returned rentals with return assessments.
- Individual rentals with every assigned asset; quantity rentals with zero,
  partial, and full damaged quantities where the backend can safely fixture
  them.
- Payments using CASH, BANK_TRANSFER, E_WALLET, CARD, and OTHER; include a
  payment with an external reference, a voided payment, and an uncertain
  timeout/retry fixture if available.
- A rental whose linked reservation changes status or whose availability/rate
  changes between preview and mutation.

### Time, browser, and evidence setup

- Confirm the backend and browser date/time behavior in Asia/Manila. Test just
  before opening, exactly at opening, within hours, exactly at cutoff, just
  after cutoff, and across a Manila/browser timezone boundary.
- Use desktop width at least 1280 px and a mobile viewport such as 390 x 820.
- Keep network tools available for request payloads, idempotency keys, stale
  availability, conflict refreshes, and timeout/retry evidence.
- For every mutation, record the server-side rental/type/asset/payment ID and
  reload the list/detail. A success notice or updated modal alone is not proof.
- Never record payment credentials, real guest names, real bank references, or
  production asset identifiers in screenshots.

## Current subsystem boundaries

These boundaries are derived from the current integration notes and source. If
the backend contract or product policy changes, update the expected result and
cite the authoritative source in the test record.

- `/equipment` redirects to `/equipment/types`. `/equipment/types` manages
  rental types, `/equipment/assets` manages individually tracked assets, and
  `/equipment/rentals` manages rental operations.
- The old category resource and editable rentable toggle are not part of the
  current frontend contract. Every equipment type is rental equipment with a
  required positive rate and pricing mode.
- New equipment types are created inactive. Tracking mode is selected at
  creation and cannot be changed later. Quantity-tracked stock is managed on
  the type; individual assets are managed in the Assets section.
- A type’s available quantity is calculated by the backend. For quantity stock,
  total and unavailable quantities are submitted; available is not a client
  total. For individual tracking, availability depends on usable assets and
  lifecycle state.
- Equipment types use `PER_USE`, `PER_HOUR`, `PER_DAY`, or `PER_INTERVAL`.
  `PER_INTERVAL` requires a whole-minute interval from 1 through 1,440;
  other pricing modes do not use an interval value.
- Rental issuance is for a checked-in reservation. Availability is advisory
  and includes Manila operating hours, calculated rentable state, quantity, and
  current rate. The backend rechecks the active stay, rate, capacity, hours,
  and exact upfront payment before issuing.
- Rental mutations use a payload-bound idempotency key. A `409` must refresh the
  rental, linked stay, current rate, and capacity before retry; the UI must not
  blindly repeat a potentially committed mutation.
- The current UI records a full return. Individual-tracked returns capture a
  condition for every assigned asset; quantity-tracked returns capture a
  damaged quantity and optional note. Do not infer that partial return is
  supported merely because `returnedQuantity` exists in the response.
- Additional charges require a positive rental charge and reason according to
  backend rules. Settlement records the current full remaining balance. Payment
  voids require a reason and do not silently erase the original payment.
- Extensions are prepaid, require an issued rental and saved rate snapshot,
  use expected due time/rate, and are rechecked against current hours,
  capacity, stay status, and payment amount.

## Route and navigation inventory

| Entry point | Target/result | Expected behavior |
| --- | --- | --- |
| Equipment root | `/equipment` | Redirects to `/equipment/types` without calling a removed category resource |
| Rental types | `/equipment/types` | Loads type list, tracking filter, rates, stock, lifecycle, details, and gallery |
| Individual assets | `/equipment/assets` | Loads individually tracked assets, type filter, details, and identity/lifecycle edits |
| Rentals | `/equipment/rentals` | Loads issued/returned/overdue queue, issue flow, rental details, returns, charges, payments, voids, and extensions |
| Rental notification deep link | `/equipment/rentals?notification=<rental-id>` | Fetches and opens the referenced rental detail when permitted |
| Settings rental hours | Settings route, Rental hours section | Supplies the Manila opening/cutoff contract; full settings cases are outside this document |
| Reservation detail | Linked reservation from rental/conflict context | Opens the reservation only when reservation read access and the linked workflow permit it |
| Equipment section navigation | Types / Assets / Rentals | Shows only sections permitted to the current account and marks the current section |

## Permission and access checks

| Case | Steps | Expected result |
| --- | --- | --- |
| ACCESS-001 | Open `/equipment` with E-A. | The browser redirects to `/equipment/types`; Types and Assets navigation is visible, Rentals is not unless rentals read is also granted. |
| ACCESS-002 | Open `/equipment/types` with E-A. | Types list and read-only details load; create/edit/stock/status/delete/gallery mutations are unavailable. |
| ACCESS-003 | Open `/equipment/assets` with E-A. | Assets list and read-only details load; create/edit actions are unavailable. |
| ACCESS-004 | Open `/equipment/rentals` with R-A. | Rental queue and details load; issuing, return, charge, payment, extension, and void controls follow their separate permissions. |
| ACCESS-005 | Open `/equipment` with R-A but without E-A. | The layout permits the rentals area; Types/Assets links are hidden and direct catalog requests remain backend-protected. |
| ACCESS-006 | Open any equipment route with NONE. | The route is denied or data requests fail safely; no equipment, asset, rental, or payment detail is exposed. |
| ACCESS-007 | Add E-B without E-C. | Add rental type and add individual asset controls appear where applicable; edit, stock, lifecycle, deletion, and gallery controls remain unavailable. |
| ACCESS-008 | Add E-C without E-B. | Existing type/asset edits and lifecycle controls appear; create controls remain unavailable. |
| ACCESS-009 | Add R-B without R-A. | The issue action is not usable without the rental queue/detail boundary; direct backend issuance remains authoritative. |
| ACCESS-010 | Add R-C, R-D, R-E, and R-F one at a time. | Return, Add charge, Settle balance/Extend, and payment Void controls appear only with their corresponding permission and state eligibility. |
| ACCESS-011 | Remove a rental permission in another session while an action form is open, then submit. | The backend rejects the mutation safely; the UI shows no false success or stale balance. |
| ACCESS-012 | Open the notification deep link without rentals read permission. | The notification cannot expose rental details; an explicit access/error state is shown. |
| ACCESS-013 | Switch accounts after loading rental details with payments and private references. | Payment references, asset assignments, permission-gated buttons, and selected rental state do not leak to the next account. |
| ACCESS-014 | Open a linked reservation from a rental conflict with and without S-A. | Reservation enrichment appears only when permitted; rental amounts and capacity are not replaced with invented reservation data. |

## Navigation and shared list behavior

| Case | Steps | Expected result |
| --- | --- | --- |
| NAV-001 | Open `/equipment` and wait for navigation. | The URL becomes `/equipment/types` and the Types view loads without a category API request. |
| NAV-002 | Use Types, Assets, and Rentals section links with full permissions. | Each link reaches the documented route and only the current section has `aria-current`. |
| NAV-003 | Use the navigation with catalog-only permissions. | Types and Assets are visible; Rentals is hidden. |
| NAV-004 | Use the navigation with rentals-only permissions. | Rentals is visible; Types and Assets are hidden. |
| NAV-005 | Refresh each direct route and use browser Back/Forward. | The route and active section remain correct without mixing list state from another section. |
| NAV-006 | Search types, assets, and rentals with leading/trailing spaces and submit. | The search value is trimmed and page resets to page 1. |
| NAV-007 | Submit an empty search after a filtered search. | The unfiltered list returns and no old search remains in the request. |
| NAV-008 | Produce no matching results in each list. | The empty state explains that no records match or that records must be created; no deletion is implied. |
| NAV-009 | Change a type tracking filter or asset type filter on page 2. | The page resets to page 1 and results match the new filter. |
| NAV-010 | Change rental status and due-state filters. | Results match the selected issued/returned and overdue/within-paid-time state; overdue filtering is disabled when status is Returned. |
| NAV-011 | Use pagination and page-size controls at first, middle, and last pages. | Boundary controls are disabled appropriately and totals come from the server response. |
| NAV-012 | Trigger list failure and select Retry where offered. | No fake rows appear; Retry reloads the current filter/page and preserves safe error handling. |
| NAV-013 | Use details dialogs, cancel/close, Escape, and mobile width. | Dialogs remain usable, unsaved values are discarded on cancel, tables can scroll, and full references remain readable. |

## Rental types, rates, stock, lifecycle, and gallery

| Case | Steps | Expected result |
| --- | --- | --- |
| TYPE-001 | Open `/equipment/types` with E-A. | The list shows type image/name, tracking mode, available/total stock, status, search, tracking filter, pagination, and permitted actions. |
| TYPE-002 | Create a valid quantity-tracked type with a positive per-use price. | The type is created inactive, with quantity tracking and the saved rate visible after reload. |
| TYPE-003 | Create a valid individual-tracked type with a positive hourly/daily/interval rate. | The type is created inactive and individual asset administration becomes available for that type. |
| TYPE-004 | Create names at the maximum length, over-limit names, blank names, whitespace-only names, and duplicate names. | Valid boundary input saves; invalid/duplicate input is blocked or rejected with no duplicate type. |
| TYPE-005 | Enter descriptions at 1,000 characters and over the limit. | The documented maximum is accepted; over-limit input is blocked/rejected without truncating to an unintended value. |
| TYPE-006 | Enter zero, negative, three-decimal, malformed, leading-zero, and valid two-decimal rental prices. | Only a positive amount with no more than two decimals is accepted. |
| TYPE-007 | Select `PER_USE`, `PER_HOUR`, and `PER_DAY`. | The corresponding mode is saved; interval input is absent/null and does not affect the rate. |
| TYPE-008 | Select `PER_INTERVAL` with 1, 1,440, 0, 1,441, decimal, and blank minutes. | Whole-minute values from 1 through 1,440 save; all other values are rejected. |
| TYPE-009 | Change pricing mode from interval to another mode after entering an interval. | The interval is cleared/not submitted for the non-interval mode and details do not show stale interval data. |
| TYPE-010 | Attempt to change tracking mode on an existing type. | The UI does not expose the change; a direct unsupported mutation is rejected and the original tracking mode remains. |
| TYPE-011 | Set capacity to blank, 1, 1,000, zero, negative, decimal, and over 1,000. | Valid capacity follows the backend contract; invalid values are blocked/rejected. |
| TYPE-012 | Open type details for active, inactive, quantity, and individual types. | Details show status, tracking mode, stock, rate, pricing mode, interval where applicable, and gallery. |
| TYPE-013 | Edit name, description, capacity, price, pricing mode, and interval on an existing type. | Supported changes persist; tracking mode and incompatible fields remain unchanged. |
| TYPE-014 | Submit an edit without changing anything. | The UI avoids a meaningless mutation or the backend safely reports no change. |
| TYPE-015 | Create an active type through a direct request or attempt activation immediately after creation. | New types remain inactive until the backend accepts lifecycle activation with usable inventory. |
| TYPE-016 | Activate a quantity type with positive available stock. | Activation succeeds when all backend rules pass and status changes after reload. |
| TYPE-017 | Activate a quantity type with zero or all-unavailable stock. | Activation is blocked if usable inventory is required; the UI does not claim the type is rentable. |
| TYPE-018 | Activate an individual type with no available asset, only maintenance assets, or only retired assets. | Activation is blocked or rejected according to the backend usable-inventory rule. |
| TYPE-019 | Activate an individual type with at least one available asset. | Activation succeeds if no other rule blocks it and the type can appear in rental issuance choices. |
| TYPE-020 | Deactivate an active type that has no issued rental dependency. | Confirmation appears; after confirmation the type becomes inactive and is not offered as a rentable active type. |
| TYPE-021 | Deactivate a type used by current issued rentals. | The backend applies its lifecycle rule; active rentals and payment history are not silently deleted or rewritten. |
| TYPE-022 | Cancel activation/deactivation. | Status, stock, asset availability, and rental choices remain unchanged. |
| TYPE-023 | Open Delete permanently for inactive type, then cancel. | The warning is explicit and Cancel preserves the type. |
| TYPE-024 | Delete an eligible inactive/unreferenced type. | The type is removed only when backend reference rules permit; after reload its old detail is unavailable. |
| TYPE-025 | Try to delete an active or referenced type. | The action is hidden/rejected or requires deactivation first; no historical rental data disappears. |
| TYPE-026 | Set quantity stock total to 0, positive total, unavailable to 0, equal total, above total, negative, and decimal. | Valid values save only when backend stock rules pass; available stock is recalculated by the server. |
| TYPE-027 | Increase total stock while some stock is unavailable. | The returned available count follows the backend calculation and is not manually guessed by the browser. |
| TYPE-028 | Set unavailable stock equal to total. | Available becomes zero and issuance is unavailable even though total stock remains positive. |
| TYPE-029 | Set stock on an individual-tracked type. | The action is absent or rejected; individual availability is governed by individual asset state. |
| TYPE-030 | Change stock while an issue dialog is open. | A new availability request reflects current stock; the old advisory availability cannot bypass the new state. |
| TYPE-031 | Add valid type images up to the five-image gallery limit. | Each image uploads and the gallery/list cover selection persists. |
| TYPE-032 | Upload an unsupported, corrupt, oversized, or sixth image. | The file fails safely or is refused; valid existing images and the type are not duplicated. |
| TYPE-033 | Reorder images, edit alt text, select a cover, delete an image, and reload. | Gallery state persists and the type card uses the deterministic cover/fallback behavior. |
| TYPE-034 | Delete the current cover when another image exists, then delete the last image. | Remaining cover/fallback behavior is stable and no broken deleted URL is shown. |
| TYPE-035 | Race type edit, stock update, lifecycle change, gallery update, and delete from two sessions. | The backend conflict/ordering wins; the UI refreshes or reports the conflict without false success or lost history. |

## Individually tracked assets

| Case | Steps | Expected result |
| --- | --- | --- |
| ASSET-001 | Open `/equipment/assets` with E-A. | The list shows code, individual type, status, details/edit actions, type filter, search, and pagination. |
| ASSET-002 | Load asset type options when no individual-tracked type exists. | Add individual asset is disabled; quantity-tracked types are not offered as asset parents. |
| ASSET-003 | Search exact, partial, mixed-case, and whitespace asset codes. | Results follow backend search behavior and submitted search is trimmed. |
| ASSET-004 | Filter by each individual-tracked type and clear the filter. | Only assets belonging to the selected type appear; clearing returns all asset types. |
| ASSET-005 | Create an asset with valid individual type, code, available status, and notes. | The asset is created with a server ID and appears under the selected type. |
| ASSET-006 | Create with an inactive individual type, quantity-tracked type, blank type, blank code, duplicate code, and over-limit code. | Invalid/conflicting requests are blocked/rejected; no asset is created under an incompatible type. |
| ASSET-007 | Enter lower-case or mixed-case asset code. | The saved code follows the documented backend uppercase normalization. |
| ASSET-008 | Create assets with `AVAILABLE`, `MAINTENANCE`, and `RETIRED` status. | Each status persists and affects calculated rentable inventory according to the backend. |
| ASSET-009 | Enter notes at 1,000 characters, over the limit, and blank. | Valid note boundary saves; over-limit input is blocked/rejected; blank is represented as null/empty per contract. |
| ASSET-010 | Edit asset code, type, status, and notes individually. | Supported changes persist and the asset’s calculated type/availability updates after reload. |
| ASSET-011 | Attempt to move an issued asset to another type or mark it available while rented. | The backend prevents unsafe reassignment/status change or returns a clear conflict; the issued rental remains intact. |
| ASSET-012 | Mark an available asset maintenance and then retired. | Status changes are reflected in asset list, type stock/availability, and issue availability. |
| ASSET-013 | Mark a maintenance/retired asset available. | Backend eligibility is enforced; a retired asset is not silently returned to rentable stock if retirement is irreversible. |
| ASSET-014 | Open details for each condition and status. | Details show code, type, status, notes, and the current server record without inventing a condition change. |
| ASSET-015 | Verify NEW, GOOD, FAIR, POOR, and DAMAGED conditions through return/fixture data. | Conditions remain distinct and are shown in rental return assessment where the backend supplies them. |
| ASSET-016 | Open asset edit with E-A but without E-C. | Edit controls are unavailable and no mutation request is made. |
| ASSET-017 | Open asset create/edit and cancel after changing values. | No asset is created or changed. |
| ASSET-018 | Submit an asset edit with no actual changes. | No meaningless update is sent or the backend safely reports no change. |
| ASSET-019 | Delete is not offered from the current asset UI. | The tester does not infer deletion support; retired/unused asset lifecycle follows the current edit/backend contract. |
| ASSET-020 | Change an individual type inactive while assets exist. | Existing asset history remains visible; future issuance is blocked by type status even if an asset is marked available. |
| ASSET-021 | Change an asset while a rental return is in flight. | The backend serializes/conflicts safely; condition and rental return state do not diverge. |
| ASSET-022 | Trigger asset type-options failure, list failure, and detail 404. | Errors are visible, create is disabled when options are unavailable, and no stale asset is edited as current. |
| ASSET-023 | Trigger duplicate code 409 and retry with a new code. | The conflict is explained; retry creates/updates only the intended asset. |
| ASSET-024 | Load many assets across pagination and then change one from another session. | Reloaded pages reflect current status/code/type and pagination totals remain server-authoritative. |
| ASSET-025 | View asset codes and notes on mobile and with clipped text. | Full identifying codes remain accessible; tables and dialogs do not hide the status needed for operations. |
| ASSET-026 | Attempt direct API creation with invalid condition/status/tracking combination. | The response is rejected at the backend boundary; the UI never displays invalid enum values as successful. |
| ASSET-027 | Confirm individual type stock before and after an asset becomes maintenance, returned, and retired. | Available count changes according to backend calculation and does not count unavailable assets. |
| ASSET-028 | Reload after every asset mutation. | The persisted server state, not an optimistic local assumption, is shown. |

## Rental queue, availability, and issuance

| Case | Steps | Expected result |
| --- | --- | --- |
| RENTAL-001 | Open `/equipment/rentals` with R-A. | Queue defaults to issued rentals and shows reference, equipment, status, due time, balance, filters, pagination, and Review actions. |
| RENTAL-002 | Filter All, Issued, and Returned. | Each row matches the requested server status. |
| RENTAL-003 | Filter Overdue and Within paid time for issued rentals. | The queue matches due-time state from the server/current time; returned status disables due-state filtering. |
| RENTAL-004 | Search exact, partial, mixed-case, and whitespace rental references. | Search follows backend behavior and resets to page 1. |
| RENTAL-005 | Display a rental due exactly now, one second before, and one second after. | The overdue label follows the application/backend due-time contract and Manila interpretation. |
| RENTAL-006 | Open a rental from the list. | Detail fetch shows equipment, quantity, status, due time, charged/paid/balance summary, charges, payment history, and eligible actions. |
| RENTAL-007 | Open `/equipment/rentals?notification=<id>` with a valid rental ID. | The referenced rental is fetched and opened after the list loads, without selecting an unrelated row. |
| RENTAL-008 | Open the notification deep link with missing, invalid, deleted, or unauthorized ID. | A safe error appears and no unrelated rental detail is exposed. |
| RENTAL-009 | Open Issue equipment with R-B and required read access. | Dialog loads only checked-in reservation choices and active equipment types. |
| RENTAL-010 | Open Issue equipment without checked-in reservations. | The reservation selector is empty or error state is clear; issuance cannot proceed. |
| RENTAL-011 | Inspect equipment choices in Issue equipment. | Inactive types are excluded; active quantity/individual types appear according to the current catalog contract. |
| RENTAL-012 | Select a type and load availability. | The dialog shows evaluated Manila time, opening/cutoff, rentable state, available quantity, and current rate. |
| RENTAL-013 | Select no type, then change from one type to another. | Availability is cleared while no type is selected and replaced with the new type’s result; old rate is not submitted. |
| RENTAL-014 | Load availability inside operating hours with positive stock and rate. | The type is rentable and Issue can proceed after valid reservation, quantity, blocks, amount, and method. |
| RENTAL-015 | Load availability outside operating hours. | The dialog says outside operating hours, rentable is false, and issue submission is disabled. |
| RENTAL-016 | Load availability with zero quantity, unavailable stock, no rate, inactive type, or no usable assets. | Rentable is false or the service error is clear; the UI does not allow issuance with no current rate/capacity. |
| RENTAL-017 | Select quantity 1, maximum available, maximum+1, zero, negative, decimal, and blank. | Input bounds and backend validation prevent over-capacity or invalid quantities. |
| RENTAL-018 | Select prepaid blocks 1, 1,440, 1,441, zero, negative, decimal, and blank. | Whole positive blocks within the supported UI/backend range are accepted; invalid values are rejected. |
| RENTAL-019 | Enter full received payment exactly equal to server expected amount. | The payload includes the availability rate as expected rate and issue succeeds if all rechecks pass. |
| RENTAL-020 | Enter payment below, above, zero, negative, three-decimal, malformed, and whitespace amount. | The backend rejects mismatched/invalid payment; no rental is issued as paid when the amount is wrong. |
| RENTAL-021 | Select CASH, BANK_TRANSFER, E_WALLET, CARD, and OTHER. | Each method is sent and displayed in the created rental payment record. |
| RENTAL-022 | Cancel Issue equipment after selecting reservation/type/quantity/payment. | No rental, charge, or payment is created. |
| RENTAL-023 | Submit issue once and reload the queue/detail. | One issued rental, one initial charge/payment, calculated due time, and correct balance are visible. |
| RENTAL-024 | Double-click Issue and record payment or submit while the button is busy. | The UI disables the action and idempotency prevents duplicate rental/payment creation. |
| RENTAL-025 | Change the rate, stock, operating hours, or linked stay after availability but before submit. | The backend rejects stale expected rate/capacity/hours/stay state; the UI shows a conflict and does not claim issuance. |
| RENTAL-026 | When issue receives 409, inspect refreshed state. | Rental detail/linked stay/availability are refreshed as supported; staff must review current values before retry. |
| RENTAL-027 | Retry a failed issue with unchanged payload after an uncertain timeout. | The same idempotency attempt is reused for the same payload; no duplicate rental/payment appears. |
| RENTAL-028 | Change reservation/type/amount after a failed issue, then resubmit. | A new payload-bound idempotency attempt is used and the new values, not the old result, are submitted. |
| RENTAL-029 | Attempt issuance for a reservation that is not checked in, checked out, cancelled, or otherwise ineligible. | Backend rejects the action; no rental is created. |
| RENTAL-030 | Attempt issuance for an inactive type or unavailable individual asset through a manipulated request. | Backend rejects it; the public/admin UI does not make the invalid resource appear rentable. |
| RENTAL-031 | Trigger reservation/equipment/availability 403, 404, 409, 429, and 503 responses. | The UI maps errors safely, does not show partial rental success, and retries only when safe. |
| RENTAL-032 | Create rentals across Manila operating-hours and date boundaries. | Due times, opening/cutoff interpretation, and overdue labels use Asia/Manila and the server contract rather than browser timezone. |

## Rental details, returns, charges, payments, voids, and extensions

| Case | Steps | Expected result |
| --- | --- | --- |
| ACTION-001 | Open an issued rental with R-C, R-D, R-E, and R-F separately. | Only the permitted eligible action buttons appear: Return, Add charge, Settle balance, Extend, and Void for non-voided payments. |
| ACTION-002 | Open a returned rental. | Record return and Extend are unavailable; historical charges/payments/assessment remain visible. |
| ACTION-003 | Open an issued rental with zero balance. | Settle balance is unavailable; payment summary remains zero due without inventing a payment. |
| ACTION-004 | Record a full return for an individual-tracked rental with every asset set to NEW/GOOD/FAIR/POOR/DAMAGED as applicable. | Every assigned asset condition is submitted; rental becomes returned only after backend success and assessment is visible after reload. |
| ACTION-005 | Leave one individual asset condition unselected or manipulate an asset ID. | Client/backend validation prevents incomplete or foreign asset assessment; no partial return is reported. |
| ACTION-006 | Record a full return for a quantity-tracked rental with damaged quantity 0. | Return succeeds with zero damaged quantity and optional note; stock availability reflects the returned quantity. |
| ACTION-007 | Record quantity return with damaged quantity equal to the rental quantity. | The backend records all quantity as damaged according to its condition workflow; rental status and stock reflect the authoritative result. |
| ACTION-008 | Enter damaged quantity one above quantity, negative, decimal, blank, and valid partial amount. | Invalid values are blocked/rejected; valid damaged quantity is saved without the browser inventing a separate return status. |
| ACTION-009 | Enter blank, 500-character, and over-limit return notes. | Blank is allowed where supported, the maximum valid note saves, and over-limit input is blocked/rejected. |
| ACTION-010 | Try to record a second return on a returned rental or double-submit return. | The action is unavailable or rejected; idempotency prevents duplicate return assessment. |
| ACTION-011 | Attempt a partial return from the current UI or a manipulated request. | The current UI does not offer partial return; backend behavior is recorded explicitly and no full return is falsely shown from an incomplete payload. |
| ACTION-012 | Return an individual asset with DAMAGED condition, then inspect Assets. | The return assessment preserves the condition; asset lifecycle/availability follows backend damage handling and does not become available incorrectly. |
| ACTION-013 | Add a positive extra charge with reason. | Charge appears with kind `EXTRA`, amount, reason, updated charged amount, and updated balance. |
| ACTION-014 | Enter zero, negative, malformed, three-decimal, and valid two-decimal charge amounts. | Only a backend-valid positive rental charge is recorded; invalid amounts do not change the balance. |
| ACTION-015 | Add charge with blank, whitespace-only, maximum-length, and over-limit reason. | Reason requirement/length follows backend contract; a charge without a valid reason is not saved. |
| ACTION-016 | Add two charges with the same amount/reason. | They are treated as two intentional actions only when submitted as distinct confirmed requests; double-click/idempotent retry does not duplicate one action. |
| ACTION-017 | Add a charge to a returned rental. | The backend contract decides whether post-return charges are allowed; the UI shows the authoritative result and preserves return history. |
| ACTION-018 | Settle a positive balance with each payment method. | The UI submits the current full remaining balance, creates one payment, and balance becomes zero if accepted. |
| ACTION-019 | Change the balance in another session before settlement. | The current detail/conflict response refreshes; the payment is not recorded for a stale amount. |
| ACTION-020 | Submit settlement twice or retry after timeout. | Payload-bound idempotency prevents duplicate payment records; reload confirms one committed payment or a clear failure. |
| ACTION-021 | Try to settle a zero/negative/stale balance through a manipulated request. | Backend rejects it or returns current zero balance; the UI never reports a duplicate zero payment. |
| ACTION-022 | Inspect payments with external references and voided state. | Payment reference, amount, method, received time, and void marker remain server-derived; voided payment cannot be voided again. |
| ACTION-023 | Void a non-voided rental payment with a valid reason. | Payment is marked void with timestamp/user/reason; original payment remains visible and summary follows backend accounting. |
| ACTION-024 | Void with blank, whitespace-only, maximum-length, and over-limit reason. | Invalid reason is blocked/rejected; valid boundary saves and is retained. |
| ACTION-025 | Cancel payment void. | Payment and payment summary remain unchanged. |
| ACTION-026 | Attempt to void a payment without `rentals:void-payment`. | Void control is hidden/disabled and direct mutation is rejected. |
| ACTION-027 | Void the only payment on a fully paid rental. | The backend recalculates payment summary/balance according to rental accounting; no payment is silently deleted. |
| ACTION-028 | Extend an issued rental with one block and current saved rate snapshot. | Extension charge, paid amount, due time, and payment appear with the server-calculated values. |
| ACTION-029 | Extend with blocks 1, 1,440, 1,441, zero, negative, and decimal. | Valid supported blocks save; invalid values do not extend the due time. |
| ACTION-030 | Enter extension payment below, above, zero, malformed, and valid full amount. | Backend validates the exact extension payment; invalid amounts do not extend the rental. |
| ACTION-031 | Extend using each payment method. | The payment method is recorded on the extension payment. |
| ACTION-032 | Open extension for a returned rental or rental with no saved rate snapshot. | Extension is unavailable or shows the explicit no-saved-rate error; no arbitrary current rate is invented. |
| ACTION-033 | Change the current catalog rate after the rental was issued, then extend. | Extension uses expected saved rate/due data and backend recheck; stale/current-rate conflict is clear rather than silently repricing. |
| ACTION-034 | Extend outside rental operating hours or past a configured cutoff. | Backend rejects or applies its explicit extension policy; the UI does not promise an extension solely because a number was entered. |
| ACTION-035 | Change the linked stay status or available capacity before extension. | A 409 refreshes rental, stay, and availability; staff must review before retry. |
| ACTION-036 | Add charge, settle, void, return, and extend from two tabs concurrently. | Conflicts refresh current detail and no action overwrites a newer state without explicit backend acceptance. |
| ACTION-037 | Close an action form with Cancel after changing amount/reason/condition. | No request is sent and the next action starts with safe state rather than stale values. |
| ACTION-038 | Trigger rental action 403, 404, 409, 429, and 503 responses. | Error is shown with relevant current-state guidance; no false charge/payment/return/extension success appears. |
| ACTION-039 | Verify all payment amounts and balances after every action by reloading the rental and global financial source where permitted. | Decimal-safe server values agree; the browser does not calculate a conflicting total as authoritative. |
| ACTION-040 | Open a rental with multiple initial/extension/extra charges and multiple payments, including a voided payment. | Charge kinds, rate snapshots, payment references, void markers, charged/paid/balance summary, and return data remain distinguishable. |
| ACTION-041 | Attempt to void a payment after a later payment or charge changed balance. | Backend applies its void policy and returns current summary; no earlier snapshot is used as current balance. |
| ACTION-042 | Refresh the page while an action is saving or after a network timeout. | The reloaded rental shows committed server state; retry uses idempotency and does not duplicate uncertain actions. |
| ACTION-043 | Verify due time and returned time around Manila midnight. | Detail and list use Asia/Manila formatting and do not shift dates in another browser timezone. |
| ACTION-044 | Review long rental references, equipment names, and payment references on mobile. | Full identifiers remain accessible and actions remain reachable without accidental activation. |
| ACTION-045 | Open detail from a notification, perform a permitted action, and reload the notification URL. | The updated rental is shown; old notification state does not revert the mutation. |
| ACTION-046 | Compare issue initial charge, extension charge, and manual extra charge rate snapshots. | The detail distinguishes `INITIAL`, `EXTENSION`, and `EXTRA`; historical rate snapshots remain unchanged after catalog rate edits. |

## Business scenarios and cross-subsystem edge cases

These are mandatory for subsystem sign-off. They exercise operational outcomes,
not only field validation. For each case record equipment type/asset IDs,
rental reference, linked reservation, payment references, Manila time, and the
server state after reload.

| Case | Business scenario and steps | Expected result |
| --- | --- | --- |
| BIZ-001 | A customer is checked in and asks for equipment inside rental hours. Select an active quantity type with enough stock and collect the exact upfront amount. | One rental is issued, one initial charge/payment is recorded, due time is saved, and available quantity decreases. |
| BIZ-002 | Try to issue equipment to a confirmed but not-yet-checked-in reservation. | Issuance is rejected; the system does not treat confirmation alone as an active rental eligibility state. |
| BIZ-003 | Try to issue inactive equipment or an active type with no usable stock. | Availability is not rentable and backend rejects any manipulated issue request. |
| BIZ-004 | A quantity type has total stock 10 and unavailable stock 3. Issue quantity 7, then try quantity 8. | The exact available boundary succeeds; the over-capacity request fails without reducing stock. |
| BIZ-005 | An individual type has three assets: one available, one maintenance, one retired. Request quantity 2. | Available quantity is one and issuance of two is rejected; maintenance/retired assets are not counted. |
| BIZ-006 | A staff member opens availability before cutoff; another staff member changes rental cutoff before issue submit. | Backend rechecks the current hours; stale issuance is rejected or re-evaluated, never silently accepted on old availability. |
| BIZ-007 | A rental is due at cutoff and the customer returns exactly at cutoff, just after cutoff, and the next day. | Overdue state and return behavior follow server/Manila boundary semantics; no browser timezone shift changes the result. |
| BIZ-008 | An issued rental passes its due time without return. | It appears in the overdue queue, remains issued, and cannot be treated as returned until a valid return is recorded. |
| BIZ-009 | A customer returns every individual asset, one in DAMAGED condition. | Every condition is saved; the damaged asset is not counted as available until backend disposition permits it. |
| BIZ-010 | A quantity-tracked customer returns all quantity with a damaged quantity of two. | Returned quantity, damaged quantity, note, stock, and availability follow the backend condition rule; the browser does not invent an individual asset record. |
| BIZ-011 | Staff attempts to return only one of three issued quantity items. | Current UI does not support partial return; no full return or incorrect stock release occurs from an unsupported partial payload. |
| BIZ-012 | A customer reports missing equipment after the due time. Record a return assessment and add a positive extra charge. | The return assessment and charge are separate auditable records; balance increases by the charge and no original payment is erased. |
| BIZ-013 | A returned rental still has an outstanding damage/replacement charge. | Charge/payment eligibility follows backend policy; return status does not hide the outstanding balance or historical assessment. |
| BIZ-014 | A manual extra charge is added twice because the first request timed out. | Reusing the same payload-bound idempotency attempt yields one charge, not two. |
| BIZ-015 | A staff member settles a balance while another staff member adds a charge. | A conflict refreshes the current rental; settlement is not silently applied to the old balance. |
| BIZ-016 | A customer pays the full balance by bank transfer, then staff voids the payment due to a wrong reference. | Original payment remains visible with void reason; balance/payment summary is recalculated by the backend. |
| BIZ-017 | Staff tries to void the same payment twice. | Second void is unavailable/rejected and does not create a second void event. |
| BIZ-018 | A rental has a voided payment and a valid replacement payment. | Both payment records remain distinguishable; only the valid payment contributes according to backend accounting. |
| BIZ-019 | A rental rate changes after initial issue; customer requests an extension. | Extension uses the saved rate snapshot/expected due contract and backend decides whether current rate or conflict rules permit it; no silent repricing is assumed. |
| BIZ-020 | A rental extension is submitted at the exact current due time and after due time. | Backend applies the due-time/overdue policy; the UI reports rejection or updated due time accurately. |
| BIZ-021 | Current stock is exhausted while an extension form is open. | Extension cannot reserve unavailable capacity; 409 refreshes rate/capacity/stay and clears the stale path. |
| BIZ-022 | The linked reservation is checked out or cancelled while rental detail is open. | New return/charge/payment/extension actions are revalidated; no action assumes the old checked-in state. |
| BIZ-023 | A rental issue request times out after the server may have committed. | Retrying the same payload is idempotent; after reload there is either one rental/payment or a clear safe failure. |
| BIZ-024 | A staff member double-clicks Issue and record payment on a slow connection. | One rental and one payment are created; UI busy state and backend idempotency protect the customer from duplicate charge. |
| BIZ-025 | A staff member changes asset status to maintenance while an individual rental is being returned. | The final server state preserves the return assessment and asset lifecycle decision without making the asset incorrectly available. |
| BIZ-026 | An inactive type has historical returned rentals. Delete or deactivate the type. | Historical rental references remain readable; deletion is blocked where required and no financial/rental history is lost. |
| BIZ-027 | A quantity type is switched to individual tracking by a direct request after rentals exist. | Backend rejects the immutable tracking-mode change; historical quantity rentals remain valid. |
| BIZ-028 | A type’s price changes after a rental was issued and returned. | Historical initial/extension/extra rate snapshots remain unchanged; only future issuance/extension decisions use current contract. |
| BIZ-029 | A new type is created but left inactive. Attempt issue from the rental dialog. | It is absent from active rentable choices until activation and usable inventory requirements are met. |
| BIZ-030 | Rental opening time is later than cutoff in settings. | Settings validation blocks the invalid operating window; rental availability does not operate on an invalid schedule. |
| BIZ-031 | Rental hours are changed in Settings while availability is being evaluated. | A new availability call uses current settings; a prior advisory result is not treated as a guarantee. |
| BIZ-032 | A payment method is CASH, then a payment is voided; a replacement uses CARD. | Methods and references remain attached to the correct payment records; voiding one does not mutate the other. |
| BIZ-033 | A returned rental is filtered as overdue. | The UI disables/ignores overdue filter for Returned status and does not label a returned row as currently overdue. |
| BIZ-034 | A rental has a long reference, multiple charges, and long return notes on mobile. | Identifiers, balance, action controls, and evidence remain usable without clipping away the business-critical state. |
| BIZ-035 | Backend returns an invalid rental/type/asset shape or unknown enum. | Boundary validation fails safely with an unexpected-response error; the UI does not display corrupt data as a valid rental/payment. |

## Execution and defect notes

For every failure, capture the case ID, route, account permissions, equipment
type/asset IDs, rental reference, linked reservation ID, payment/charge ID,
Manila date/time, browser/viewport, exact observed result, and request ID when
shown. For financial or inventory failures, include before/after server
values for stock, availability, charged amount, paid amount, balance, due time,
payment void state, returned quantity, and condition assessment. Record whether
the defect affected catalog data, rentable availability, a rental lifecycle
state, a payment record, or historical data.
