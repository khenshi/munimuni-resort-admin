# Project State

- Booking Changes identifies submitted proofs awaiting review for staff with
  payment-review access. Request details show the amount, reference, and
  submission time, and link to the exact proof in Payment Review.

Last updated: 2026-11-19

## Current status

- Staff-recorded booking-change payments (2026-11-19): the Booking Changes
  detail modal now exposes Record payment for `AWAITING_PAYMENT` amendments to
  staff with `payments:create`. It reuses the existing payment method/account
  rules, accepts the saved required or full amount, and refreshes the request
  after the backend atomically records and finalizes it. No schema change was
  required.

- Early checkout and non-blocking housekeeping (2026-11-19): overnight
  checkout releases remaining room assignment availability while preserving
  the original assignment and housekeeping task history. Open housekeeping
  tasks now appear as a non-blocking check-in warning; guests may check in and
  material issuance remains required. Day-tour capacity remains consumed for
  the used date. No database schema change was required.

- Editable check-in room-material issuance (2026-11-18): stay readiness now
  shows room-standard linen, current room stock, and available stockroom
  quantities. Staff can edit the quantity issued for each material, including
  zero when stock is unavailable; the backend validates and posts only the
  submitted quantity while leaving room standards unchanged. No separate
  shortage record or database change was added.

- Configurable voucher redemption limits (2026-11-18): voucher administration
  supports limited or unlimited uses. The backend counts successful redemptions
  and active holds transactionally; the staff list and details show the limit
  and consumed-use count. Existing saved booking evidence remains unchanged.

- Staff profile contact requirements (2026-11-18): staff profile creation and
  editing require email, phone, emergency contact name, and emergency contact
  phone, and the profile details modal displays the emergency contact fields
  when the backend authorizes them. Privacy-scoped directory responses may
  still omit those fields for unauthorized viewers.

- Reservation occupant details (2026-11-18): reservation guest editors now
  require a date of birth and no longer submit or edit category. The backend
  derives the read-only Adult/Minor label from the birth date and reservation
  start date; existing response displays retain that derived label.

- Notification access and reset fixtures (2026-11-17): the Superadmin demo
  account receives the seeded notification inbox alongside Front Desk, and
  the frontend accepts all backend-supported booking-change notification types.
  Superadmin already has the complete permission catalog and can access the
  seeded application data; staff-assignment notifications remain scoped to the
  affected staff member.

- Staff profile attendance summary (2026-11-17): the Team staff details dialog
  now shows a permission-gated, Manila-date-range summary of scheduled shifts,
  present, absent, excused, pending, days off, approved leave days, worked
  time, late time, undertime, and matching leave requests. It reuses the
  backend's staff-scoped HRIS summary and leave filters. Personnel-history
  entries now include the recording user's name and account email instead of
  showing only an account ID; no database change was required.

- Reservation payment selection (2026-11-17): staff with reservation-read access can
  search and paginate reservations from Financial Reports before viewing payment
  history or recording a payment. The default outstanding-balance list filters
  all matching reservation pages before pagination; All reservations uses server
  pagination. The existing ledger reloads current details before offering payment
  entry, and its permissions and financial actions remain unchanged. Both ledger
  and reservation-list back actions sit beside the Financial Reports tabs.

- Financial Reports presentation (2026-11-17): `/payments` uses compact report navigation,
  grouped reporting filters with aligned controls and actions, prominent net collections,
  and separate completed-service and cancellation sales sections. All existing
  report data, exact trend values, transaction filters, evidence, and payment actions
  remain available; backend contracts are unchanged. Date preset changes show
  layout-matched report skeletons and transaction placeholder rows during loading,
  with accessible status text and reduced-motion support. Transaction History uses
  compact list-style filter rows with inline actions and a brief page-search scope note.

- Booking date block creation (2026-11-16): a primary Block booking dates action opens a focused dialog with inclusive date-range guidance, booking impact, optional reason, and fixed footer actions. The page keeps list filters separate from creation; submission locks dismissal and retains errors for correction.

- Booking date blocks (2026-11-14): Admin and Superadmin users can manage
  global date-only booking blocks at `/booking-date-blocks`. Active blocks are
  enforced by the backend across public availability/quotes, checkout holds,
  staff bookings, payment approval, and booking amendments. Existing confirmed
  bookings are unchanged; block reasons are optional and reopening a block does
  not require a separate reason. New blocks are rejected when their dates
  overlap an active reservation, an unexpired checkout hold, or an unexpired
  booking-change inventory hold; checked-out and cancelled reservations are
  allowed. The create dialog lists readable booking references, overlapping
  dates, and hold expiry times returned by the backend.

- Package guest pricing (2026-11-14): package administration now supports
  zero-or-more included guests for fixed day tours and overnight packages,
  optional fixed day-tour additional-guest overrides with Basic Day Tour
  fallback, and overnight additional-guest pricing per guest per night. Quote,
  hold, reservation, amendment, and payment-review displays use backend-saved
  pricing evidence; package capacity and payable totals remain server-owned.

- Finance transaction evidence (2026-11-13): non-cash receipt and refund detail
  dialogs now show the saved external reference and, for authorized payment
  readers, a private short-lived evidence preview. Cash transactions keep the
  evidence section hidden; the revenue report exposes only `hasEvidence`, never
  a permanent media URL.

- Audit-log detail presentation (2026-11-13): the event dialog now renders
  recorded details as readable labels and values, including nested objects,
  lists, booleans, Manila-local timestamps, and resolved names for known target
  and detail IDs. The backend keeps the stored audit JSON unchanged and adds
  display-only labels to the audit response; unresolved historical references
  still fall back safely.

- Reservation amendment guest guidance (2026-11-13): counts above a package's
  included guests show that the server quote will price the additional guests;
  new counts above the selected package maximum are capped in the input and
  blocked before preview.
  Amendments continue to use catalog extras only; one-off custom charges are a
  separate backend workflow and are not fabricated in the amendment payload.

- Refund Review direct recording (2026-11-13): eligible refund obligations now
  expose a visible Record refund action. The shortcut refreshes reservation and
  payment history, excludes voided payments, requires explicit source selection
  when multiple payments exist, and locks the payout to the selected settlement.
  Existing refund permissions, checkout restrictions, idempotency, evidence,
  and backend payment/refund contracts remain unchanged.

- Booking Changes pending navigation count (2026-11-12): the sidebar badge reads
  the backend total for `PENDING` booking-change requests through a separate,
  permission-gated count provider. It refreshes after booking-change decisions,
  on focus/visibility changes, and every minute; unavailable counts never become
  a false zero.

- Booking-change table identity and version presentation (2026-11-16): the
  main table omits booking version while the details modal continues to show it.
  Staff rows show the resolved name and account email from the existing
  user-detail endpoint when the viewer has `users:read`; failed or restricted
  lookups use `Unknown staff` without exposing staff IDs. Guest rows show the
  saved proposal or reservation contact as a `Guest` contact, never as a
  verified request actor, and use `Guest contact unavailable` when absent.
  Review actions, concurrency validation, and backend booking-change contracts
  are unchanged.

- Bookings payment-due filter (2026-11-12): the Bookings filter card now exposes
  Payment status > Payment due, reusing the existing reservation-only balance
  queue and the backend-reported `balanceDue`. Search, lifecycle/source/type/date
  filters, list/calendar views, pagination, and booking actions remain unchanged.
- Booking payment detail presentation: receipt review has a clearer empty state;
  voucher savings use a compact code/amount summary and readable charge/date
  labels without internal IDs. Price breakdown uses the shared table style and
  combines quantity with its unit. Shared pricing evidence components retain the
  existing amounts and backend contracts.

- Dashboard scroll containment: the shell is pinned to the viewport, with explicit
  flex shrink bounds and contained vertical scrolling in the content panel. This
  prevents the outer document from participating in dashboard page scrolling.

- Dedicated booking page (2026-11-12): Bookings list/calendar, newly created
  bookings, reservation notification links, and Front Desk Review open
  `/bookings/[id]`. A persistent summary sits above Overview, Guests, Payments,
  and History tabs. Individual actions retain their existing dialogs and APIs.
  History now presents Booking created and readable field changes, with formatted
  dates and peso amounts, instead of raw JSON. Missing legacy detail is explained;
  internal identifiers and unchanged fields are omitted. Initial entries use a
  compact summary plus Stay, Guest contact, and Pricing & extras groups; later
  comparisons use the same groups. Empty optional initial fields are omitted,
  contact names are combined, and day tours omit overnight-only details. Each
  history entry is collapsed by default, with its event title and timestamp visible.
  Return URLs restore list filters, view/month, queue, and pagination. Detail
  loading includes retry, missing, and permission states. Guest drafts survive
  tab switches; payment, guest-save, and stay submissions guard page navigation.
  Backend code and contracts are unchanged. A signed-in visual pass now covers
  all tabs, desktop/mobile layouts, light/dark themes, and opening/cancelling
  payment entry without recording a payment. The page uses a compact summary,
  white section cards, a dedicated readiness/action column, and subtle grouping.
  History loads on tab entry; Payments begins with the ledger. The page toolbar
  now exposes one Quick booking actions dropdown with permission-aware Record
  payment, Add guest details, Assign units, Amend booking, Place revision hold,
  and Cancel booking items. Each item opens the existing page flow, and payment
  entry still refreshes the booking and readiness.
  Header, summary, and detail cards now use the shared PageHeader/Card primitives,
  the standard content width, and the same spacing as the other admin routes.
  Route navigation and booking fetch/retry use a responsive skeleton matching
  the header, summary, toolbar, and detail columns; reduced motion is respected.

- Inventory movement pills (2026-11-12): movement types use three color
  families in light and dark themes: green shades for stock-in/return/adjustment-in,
  blue shades for issue/transfer, and amber shades for consume/adjustment-out/dispose.
  All use soft fills and consistent text/border strength; Dispose has no extra emphasis.

- Rental status presentation (2026-11-12): rental list statuses use the shared
  status pill: blue for Issued, red for Overdue, and green for Returned.

- Booking payment shortcuts (2026-11-12): staff with `payments:create` can
  record payments beside a positive balance in check-in/out readiness and from
  the Payment column of reservation rows in Bookings, keeping Details compact. Both reuse the live ledger form with the booking
  selected and cash as the default, then refresh booking/readiness data. Confirmed
  and checked-in reservations are supported; request rows have no payment shortcut.

- Rental list guest/payment presentation (2026-11-12): Guest resolves the linked
  booking contact through the existing reservation-detail endpoint only with
  reservation-read permission. Visible-page lookups are deduplicated, limited
  to four concurrent requests, and expose loading/unavailable/retry states.
  Payment displays Paid or Balance due with the server-returned amount due,
  independently of rental status. Backend contracts and payment mutations are unchanged.

- Role-permissions dialog presentation (2026-11-12): permissions are grouped
  into initially collapsed modules with readable labels, enabled counts, search, and
  enabled/disabled filters. Group controls affect only visible permissions;
  the fixed footer shows additions/removals and disables unchanged saves.
  A muted footer note explains staff sign-out. Unknown assigned keys remain
  preserved, and the existing full-set save request and authorization are unchanged.

- Front Desk in-place stay operations (2026-11-12): Review loads the current
  reservation and opens the shared reservation dialog directly in Front Desk.
  Readiness appears first, followed by guest information and existing booking
  controls. Updates refresh the current queue, and stay submissions prevent
  dialog dismissal until they finish. Bookings uses the same extracted dialog;
  backend endpoints, payloads, permissions, and business rules are unchanged.
- Housekeeping task material edits (2026-11-13): administrator amendments no
  longer require or send a reason; version checks and permission boundaries are
  unchanged. Focused frontend and backend checks pass.

- Physical-unit booking detail (2026-11-13): the unit detail modal now loads
  confirmed upcoming and currently checked-in bookings through a dedicated
  permission-gated backend route. The existing unit list/detail contract stays
  unchanged, and no database schema change is required. Focused frontend and
  backend tests, lint, formatting, and the backend production build pass.

- Checkout room-material accountability (2026-11-12): room standards now drive
  LINEN issuance at check-in and the booking detail checkout inspection. Staff
  split current room stock into usable, damaged, and missing quantities;
  backend inventory effects transfer usable linen to laundry, dispose damaged
  linen, and adjust missing linen. Checkout blocks until inspection is complete,
  then post-checkout housekeeping work is created separately. Physical-unit
  additions and task-start room inspection are removed. Backend/frontend focused
  checks pass; migration deployment and authenticated browser proof remain open.

- Payment-gated booking amendments (2026-11-11): stay readiness accepts the
  backend's `BOOKING_PAYMENT_PENDING` blocker. Direct staff amendments use the
  saved downpayment threshold, while guest requests remain pending approval;
  staff submissions clearly report when a change is recorded but awaiting
  payment.

- Inventory landing route (2026-11-11): Materials is the first and default
  Inventory tab at `/inventory`; Movements remains available at
  `/inventory/movements`.

- Location inventory replacement (2026-11-10): frontend types/parsers and staff
  forms now use location balances and separate task allocations. Stock by location
  is available at `/inventory/locations` with server pagination and direct
  Issue/Return actions. Movement forms support readable locations, multiple
  materials, review/confirmation, available-quantity checks, and safe retries.
  Task completion/cancellation support split material outcomes with exact decimal
  accounting. Initial focused verification passes 82 tests. The backend schema
  reset, fixture reseed, frontend/backend static checks, and isolated live
  verification pass. The verifier covers concurrent balance updates, idempotent
  retries, task allocation settlement, and rollback on audit failure.

- Booking Extra create contract alignment (2026-11-07): create forms and
  request types no longer require or send a slug; the backend derives it from
  the name. Edit forms retain editable slug validation and send the saved or
  changed slug on update. Focused contract and form regressions cover both
  paths. Create and edit Price inputs accept digits and one decimal separator
  only.

- HRIS tables, filters and correction requests (2026-11-04): staff, attendance,
  leave and roster tables use roomier rows and readable Manila dates; staff
  accounts show the linked login email and suspended state when available. Leave review details
  open from Actions, and approval decisions have explicit confirmation prompts.
  HRIS filters fill available width. A second pending attendance correction is
  blocked in the backend and visible in the attendance UI with a wait-for-review
  explanation. TypeScript, focused lint, formatting and `git diff --check` pass.

- HRIS schedule and attendance readability (2026-11-04): leave requests cannot
  start in the past, and moving From forward advances To when it would precede
  the new start date. Attendance time fields use the native time picker at
  minute precision. My schedule marks approved leave with a clear status badge,
  highlights attendance states, and wraps shift details on narrow screens.
  TypeScript, focused lint, formatting and `git diff --check` pass; authenticated
  browser walkthrough and tests were not run.

- Dashboard interaction audit (2026-11-02): shared dialogs isolate Escape/Tab
  handling to the top visible modal, respect Escape consumed by inner controls,
  exclude hidden/collapsed/disabled controls from focus wrapping, retain input
  autofocus and restore the opener. Package tab navigation stays mounted across
  views, preserving arrow-key focus. Five controlled material editors retain row
  identity when selecting materials. Staff search ignores obsolete responses.
  Focused tests reproduce these failures against the pre-audit source. The live
  preview is signed out; authenticated browser walkthrough remains unverified.
  Focused interaction checks, TypeScript, lint and build pass. The full suite
  reports 626 passing tests and three failures also reproduced before the audit
  (rental navigation expectations and password-recovery UI). Formatting still
  flags five pre-existing pricing files.

- Team schedule and attendance hierarchy (2026-11-02): removed card headings
  that repeat Weekly schedule and Attendance tabs. Save draft/Publish and
  Correction requests now share their respective Team tab toolbars. Table column
  labels, roster navigation guards and attendance workflows remain unchanged.

- Team staff-profile toolbar (2026-11-02): removed the card's repeated Staff
  profiles heading. Add staff profile shares a responsive row with the Team tabs;
  the card starts with filters and the staff table. Existing management
  permissions, navigation guards and profile dialogs remain unchanged.

- Accommodation editor hierarchy (2026-11-02): wider responsive editor separates
  accommodation details and amenities from physical-unit provisioning and room
  material standards. Images remain full-width below the form; long material
  lists scroll within a bounded region. Existing submission, provisioning,
  validation, inactive amenities and gallery retry behavior remain unchanged.
  Physical-unit reduction guidance is shown once in the Physical units section;
  other form errors remain in their field or the dialog footer.

- Accommodation toolbar alignment (2026-11-02): retains the shared Accommodation
  administration header and description across Types, Physical units and
  Amenities. Each tab's Add action sits inline with section navigation and wraps
  on mobile; existing creation permissions and unit-availability gates remain.

- Physical-unit reassignment conflicts (2026-11-08): the unit edit modal now
  preserves the backend's safe 409 reason, including booking-related reassignment
  blockers, instead of labeling every conflict as a duplicate code.

- Package section headers (2026-11-02): Packages and Seasonal pricing use
  distinct page titles/descriptions. Removed the redundant Seasonal pricing
  introduction card; each tab's Add action aligns with the section tabs in one
  responsive toolbar. Existing pricing operations and permission gates remain.

- Dialog typing focus fix (2026-11-02): focus setup and restoration now follow
  mount/unmount rather than close-callback identity. Controlled voucher inputs
  retain focus while typing; Escape still uses the latest close callback,
  including submission guards. Regression tests reproduce the one-character
  failure before the fix and cover continuous typing and opener restoration.

- Voucher modal organization (2026-11-02): View presents a discount summary,
  readable eligibility/validity labels, shared status pills, and redemption/history
  details. Add/Edit group voucher details, discount, package targeting, validity
  and optional change reason. Shared dialog footers keep actions and save errors visible;
  immutable codes, package selections and API payloads remain unchanged.

- Inventory and Housekeeping headers (2026-11-02): module titles stay fixed
  across tabs, with descriptions tailored to Movements/Materials and
  Tasks/Configuration. Housekeeping now uses its module name instead of
  Rooms & tasks; existing tab-specific action toolbars remain in place.

- Voucher integration (2026-10-30): `/vouchers` uses the verified staff catalog
  contract with independent read/create/update permissions, immutable uppercase
  codes, optional change reasons, package-ID/type targeting and server redemption
  state. Staff creation and amendment previews send voucher codes and invalidate
  stale pricing. Saved discounts and line/legacy aggregate allocations render in
  quote, hold, reservation, change and payment-review views. Sales Summary reads
  gross, discount and net booking sales directly. Existing public catalog flows
  support voucher input and fresh-quote recovery after immediate proof rejection.
  Contract read from the running local OpenAPI and updated backend source; no live
  financial mutations were used. See `docs/VOUCHER_VERIFICATION.md` for checks,
  manual release steps and external customer-frontend handoff.

- Housekeeping configuration overview (2026-11-02): Team-style cards replace
  nested configuration tabs. Cleaning templates show at most five
  previews; room material cards now show saved requirements per room type/room,
  three room previews per card and up to three material quantities per target.
  Each room card has a permission-gated Configure requirements action to select
  any existing room type or room, including targets outside its preview.
  Cards size independently; full room lists open in searchable dialogs with
  five targets per page and compact icon actions. Direct
  Edit/View requirements opens the selected target, View all reveals long lists,
  and successful saves refresh the card. Empty, loading and failed reads are
  represented separately; failed reads never appear as an empty configuration.
  View all task types opens searchable/status-filtered management with
  fixed five-row pagination. Room standards and Unit additions open one-target
  editors with bounded, scrollable material rows and Save outside the row list.
  Full catalogs load across pages; selection changes discard stale reads and
  failed requirement reads cannot be saved as an empty configuration.

- Housekeeping task toolbar and filters (2026-11-02): Create cleaning task now
  aligns with Tasks/Configuration tabs and wraps below them on mobile. Status,
  Unit and Assignment stay visible; More filters reveals Priority, Source, Task
  type and Reservation with a selected-count indicator. Collapsing retains selected
  values. Filters now apply immediately and reset to page one; Clear filters
  resets immediately, and stale task responses cannot overwrite newer results.

- Inventory header consistency (2026-11-02): Movements and Materials share one
  Inventory header and description. Removed the repeated Material movements
  heading; tabs and permission-gated tab actions share one toolbar above filters,
  with actions wrapping below tabs on mobile. Read-only users see only tabs.

- Material unit configuration (2026-11-02): Materials now exposes a Manage units
  modal only with housekeeping configuration permission. The permanent units card
  is removed; its pagination and Add/Edit flows remain available in the modal,
  returning to the list after save or dismissal. Unit list reads are deferred
  until management opens, with explicit errors and Retry. Material unit values
  and Add/Edit material choices remain available through the existing catalog.

- Inventory movement filter cleanup (2026-11-02): Material, Movement type and
  From/To dates remain visible. More filters reveals Location, Room, Stock holding,
  Recorded by and Housekeeping task ID, with an active advanced-filter count.
  Collapsing preserves criteria; Clear filters resets all criteria and pagination.
  Existing movement queries, permission checks and Manila date boundaries remain.
  Movement details uses a compact material list with quantity and source/destination
  context. Each material has a collapsed Stock changes disclosure for before/after
  balances, replacing the wide table and tall expanded cards inside the modal.

- Rental navigation consolidation (2026-11-02): one Rental Equipment sidebar
  entry groups Types, Assets and Rentals. All equipment routes retain that
  sidebar selection, including Assets. The entry is visible with either catalog
  or rental read permission; the landing route opens Types for catalog readers
  and Rentals for rental-only readers. Existing section permissions are unchanged.
  Focused navigation/landing tests, TypeScript and lint pass. Authenticated
  browser verification requires login; full formatting still reports unrelated
  issues in ten existing catalog/booking/pricing files.

- Protected booking-management contract alignment (2026-11-02): protected
  Settings now reads and updates booking cutoff days and payment-window
  minutes. Protected booking-change parsers and review surfaces accept fee
  quote v2, payment-gated statuses, cutoff/deadline fields, submission
  eligibility, and settlement refund timing. Staff payment-proof review labels
  and reloads linked booking changes, checks the saved payment amounts before
  approval, and preserves the existing receiving-account, private-proof,
  settlement-refund, and idempotency flows. Focused protected tests and
  TypeScript pass; format, lint, build, and authenticated browser/live mutation
  proof remain final gates.

- Booking-change cancellation controls (2026-11-11): the protected request
  detail now exposes cancellation for amendments awaiting payment and for
  awaiting-contact revision holds. Both actions require the existing reason
  fields, preserve the booking, and use the backend's existing rejection/
  dismissal state transitions to release request-level blocks.

- Housekeeping and inventory contract alignment (2026-10-31): the frontend now
  follows the updated integration guide for task snapshots, task-type room
  material inclusion, manual additional materials, pending-task material edits,
  start previews and room inspections, atomic shortage handling, versioned
  idempotent start/complete/cancel requests, cancellation dispositions,
  read-only room inventory, and dedicated completion previews. Material-unit
  contracts remain `code`/`symbol` only, and inventory remains organized around
  Movements first. Focused housekeeping/navigation tests, TypeScript, and lint
  pass. Authenticated browser and deployed live-mutation proof remain open.

- Recorded-shift publishing and department outcomes (2026-10-30): roster loads
  include published duties to identify attendance-backed schedule changes.
  Publishing changed hours requires a reason; removal, reassignment, date changes
  and conversion to Day off are blocked for unreleased recorded shifts.
  Save-draft remains available without a reason. Batch saves/publishes report
  each attempted department, continue independent departments after failures,
  retain failed edits and skip completed work on retry. Conflict handling no
  longer silently reloads away drafts. Backend authorization remains unchanged.

- Weekly schedule cell polish (2026-10-30): full-width surface cards distinguish
  shifts from empty cells, with a subtle blue edge, clearer time hierarchy and
  a Today marker on the highlighted column. Empty-cell add targets use larger
  hover/focus areas. Scheduling mutations are unchanged.

- Leave planning filters and feedback (2026-10-30): default and Clear filters
  both use today plus 89 days. The Leave date dropdown offers Today, Upcoming
  90 days, Past 90 days and Custom range; Attendance retains historical ranges.
  Cancelled requests are filterable; custom ranges enforce the 93-day read
  limit. Success notices can be dismissed, expire after eight seconds and
  clear on filter changes or Refresh. Submitted requests outside the active
  date/status filters receive an explanation. Dates filter leave duration,
  not request submission time.

- Attendance disclosure layout (2026-10-30): a compact Correction requests
  button with a count opens the request list in a modal. Review dialogs replace
  the list temporarily and return to it afterward. Requests and applied
  attendance revisions use independently collapsible cards, expanded by default. Correction headers identify the employee, duty date and status;
  pending self-review restrictions have a plain-language explanation.
  History summaries retain revision, actor and time when collapsed.

- HRIS ownership handoff alignment (2026-10-30): requests for the current
  account's linked staff profile use the self-service routes from Team as well
  as My HRIS. Submission notices distinguish returned Approved and Pending
  outcomes. Review actions exclude the requester and the staff member concerned.
  Correction approval reasons are optional; rejection reasons remain required.
  Delegated requests also display Approved immediately when the backend
  auto-approves an Admin/Superadmin submission; other returned Pending requests
  remain awaiting another reviewer. The frontend never predicts approval from
  the user's role. Backend authorization remains authoritative.

- Leave cancellation/withdrawal confirmation (2026-10-30): replaced browser
  prompts with a shared in-app dialog showing request dates and reason.
  Dismissal never submits; submission locks dismissal and duplicate actions.
  Cancellation requires a reason, self-service withdrawal permits no reason,
  and failed requests preserve input for retry. Reject and Cancel use distinct
  icons. Backend permission and lifecycle rules remain unchanged.

- Team layout refinement (2026-10-30): staff details group profile information
  above personnel history with a separate footer. Configuration cards show up
  to five records, including inactive records with their status. Shared dialogs
  clip their footer to the rounded frame. Removed visible Manila-time labels;
  date and time calculations still use Asia/Manila.

The dashboard is an actively integrated admin frontend, not a data-free prototype. Core administration, catalog, reservation, guest, and payment workflows use the backend through the same-origin proxy. Route-level coverage is tracked in `ROUTE_INTEGRATION_STATUS.md`.

- Seasonal pricing integration (2026-10-29): package administration now uses
  the current backend catalog contract with a regular decimal-string
  `basePrice`, exposes permission-gated seasonal price-rule management in the
  package details workflow, and supports create/edit/deactivate/reactivate for
  both weekday and date-range rules without deleting rules. New rules let staff
  explicitly choose recurring weekday or date-range pricing; quick price
  adjustments use dropdowns for direction and type, support flat or percentage
  increases and decreases, and keep the
  Apply action visible responsively. Public quotes, checkout holds, saved
  reservations, staff and guest amendment previews, and change-request review preserve and
  display the backend's dated pricing breakdown. All payable totals and
  balance-due values remain server-provided; the frontend does not calculate
  them from catalog prices. Historical reservations without saved breakdown
  evidence remain supported. Focused quote, hold, package, and amendment tests,
  TypeScript, and lint pass; live authenticated mutation/browser proof remains
  unverified.

## Completed milestones

- Leave/Attendance filter styling (2026-10-27): match Payment Review's compact headerless filter card, responsive dropdown grid, primary Refresh action and ghost Clear filters action. Status selection now uses an accessible dropdown; existing Manila presets, custom ranges, department/status filtering and refresh/reset behavior are preserved.

- HRIS configuration catalog management (2026-10-27): Departments, Job titles,
  and Shift templates keep compact two-column cards with up to three
  active previews. Each card exposes a total-count View all action that opens a
  responsive management dialog with search, All/Active/Inactive filtering,
  pagination and the existing permission-gated Add, Edit and Managers actions.
  Inactive records stay out of the overview but remain discoverable and editable
  through the dialog. Configuration cards stretch evenly within each grid row,
  with their View all footer aligned at the bottom; no backend contracts changed.

- Attendance time entry refinement (2026-10-27): initial recording uses the selected duty date as read-only context. Start/end use native time inputs with `step="any"`, allowing arbitrary minutes, seconds and existing precision. Correction dates remain editable for genuine date corrections. Overnight handling and server-compatible time/break validation remain in place.

- Attendance history modal repair (2026-10-27): portal the overlay to the document body so sticky table cells cannot cover it; use compact history actions, a single initial snapshot and clearer correction comparisons. Saved revisions containing only an outcome show missing historical fields explicitly, preserving the difference between missing values, null times, and a zero-minute break. Actor names additionally resolve through the existing user-detail API only with `users:read`. Backend and stored history remain unchanged.

- Attendance and leave contract alignment (2026-10-29): initial attendance sends only outcome, nullable actual times, and break minutes; the backend supplies the `Attendance recorded` audit label. Existing attendance uses versioned correction requests with a required correction reason, including the `/hris/me` route for staff. Leave requests contain dates and a required reason only. Approval submits `{ decision: "APPROVED" }` and the backend releases overlapping duties transactionally; rejection requires a reason. Own leave requests use `/hris/me/leaves`, with pending withdrawal and administrative cancellation kept as separate workflows. Manila time validation and attendance history remain in place.

- Booking references in change requests (2026-10-24): the queue and review header display the human-readable booking reference instead of a reservation UUID. A route-local resolver uses the existing validated reservation detail endpoint only with `reservations:read`, deduplicates visible/selected reservations, limits concurrent reads to four and caches at most 100 reference strings per mounted queue. It discards stale results and keeps the queue usable on failed/forbidden reference reads, with an explicit unavailable state and retry for failures. No customer contact data is cached and no backend changes are required. Focused tests cover resolved references, shared-reservation lookup reuse, permissions and failure recovery.

- Booking-change filters (2026-11-16): status, request type, and source share one responsive row and apply immediately. Search and dates expand through More filters; the toggle and Clear filters sit at opposite ends of the toolbar, matching Housekeeping. Secondary filters retain Apply and date validation.

- Booking-change request review layout (2026-10-24): the queue filter now uses the shared Select, standard compact Card spacing and Clear filters action, matching the other admin tabs. Request metadata is condensed above a proposed-booking card and a separate financial-impact summary. Package, formatted stay dates, guests, saved extras with subtotals and proposed contact details are grouped together; guest/staff notes retain their full text. Quoted total, balance, refund and applied fee receive clear emphasis, with supporting quote rows and saved refund settlement amounts kept distinct. The shared dialog footer keeps review/confirmation controls visible while the content scrolls, and internal/guest-facing decision messages use separate columns on desktop. Existing permission gates, fee-waiver rules, decimal amounts, API payloads and conflict/retry behavior remain unchanged. Focused request-review and contract regressions pass against mocked data; backend files unchanged.

- Booking amendment response fix (2026-10-24): staff preview, request queue/detail and decision responses now accept the backend's saved `checkInTime`/`checkOutTime` schedule without requiring reservation-only effective timestamps. Extended schedules remain compatible, malformed clock values still fail validation, and an omitted optional waiver reason normalizes to null. Regression tests reproduced the parser failure before the fix and cover preview/list/detail/approval responses. Focused booking-change, amendment-dialog, review-queue and guest-management tests pass; no live booking change or approval was submitted.
- The Bookings table reuses the Payment cell's existing subtext for an amber
  "Receipt awaiting review" indicator. Pending proof pages are loaded once per
  view mount and refreshed after booking updates, with payment-review permission
  and an unavailable state when receipt checks fail. Balance amounts and row
  spacing are preserved; the existing backend endpoints are unchanged.

- Reservation View Details now embeds pending additional-payment receipt review
  directly below Deposit and balance. It reuses the balance-proof approval and
  rejection controls, requires payment-review permission, and reloads backend
  reservation totals and stay readiness after a decision. Receipt queries are
  loaded across the existing pending queue's pages and filtered by reservation
  ID in the frontend; no backend changes are required.

- Booking-safe physical-unit deactivation: validated preview and confirmation APIs, explicit per-assignment selection of backend-suggested replacements and final approval, visible blockers, conflict refresh with renewed approval, duplicate-submit protection, and inventory/reservation/held-unit reloads. Frontend regressions use mocked APIs; live backend/browser verification remains separate.

- Authentication, session restoration, password change, and signed-in profile editing
- Staff, roles, permission catalog and assignment, and audit-log administration
- Accommodation types, physical units, amenities, image galleries, and availability calendars
- Overnight/day-tour packages, accommodation requirements, amenities, add-ons, and create/edit image workflows
- Rental equipment types, individual assets, stock, and image galleries
- Historical reservation administration, including deposits, expiry, deadline extensions, notes, occupants, status changes, and unit assignments
- Guest profiles and stay history
- Payment ledger, proof review, refunds, voids, and reservation payment actions
- Permission-aware operations dashboard with today’s reservations, payment-review alerts, deposit deadlines, unit-assignment alerts, and recent reservation activity
- Resort settings and public catalog reads
- Staff payment-account management with permission-gated create/edit, ordering,
  activation, QR upload/remove, partial-save feedback, and public checkout
  payment instructions
- Shared public/staff booking-extra discovery and selection with per-quantity
  controls, authoritative quote inputs, quote breakdowns, effective schedules,
  multipart serialization and retry identity
- Synchronized accommodation/package gallery state, clarified cover-image selection, Amenities route aliases, custom 404 page, and physical-unit grouping by accommodation type
- Integrated accommodation auto-provisioning through the API boundary and type form, including typed create/update requests, explicit generated-unit response validation, strict authoritative unit counts, prefix suggestions and previews, safe increase-only editing, nested validation-field mapping, refreshed type totals after success, and at most five generated unit names/codes plus a remaining count in success feedback. The Physical Units route continues to load its inventory directly from the backend.
- Added accommodation provisioning regressions for request construction, response parsing, validation/conflict/permission/request-ID feedback, duplicate-submit prevention, image-only retry, keyboard dismissal, responsive dialog constraints, and reduced-motion behavior.
- Accommodation types remain retained for history and have no deletion action. Physical-unit permanent deletion remains available end to end only for inactive, unreferenced units through a guarded backend DELETE route, audit event, and refreshed frontend list after success.
- Reordered edit galleries before primary actions, active-unit package requirement limits, and Lucide sidebar collapse toggle
- Documented the dashboard visual system and added a development-only component reference at `/design-system`
- Neutral accommodation and package image fallbacks, a dedicated reservation guest-name column, and stable booking-detail table actions

## Current milestone

Frontend integration Phase 2 now adds staff payment-account management, booking
policy settings and public checkout instructions on top of the Phase 1
payment-account approval contract.
The admin contract cleanup slice for removed reservation payment deadlines,
`EXPIRED` and `BookingPaymentRequest.method` is implemented in the shared admin
parsers, reservation/payment review surfaces, queues, audit/notification
allowlists and focused fixtures. The customer checkout-hold integration now
uses the deployed hold routes, binds proof to the frozen hold amount, keeps
private proof URLs out of browser state, and removes obsolete public deadline
and reconciliation behavior. Focused tests pass; browser and live mutation
verification remain separate.
The unified staff bookings integration now uses `/bookings` for the admin
Bookings list, parses source-qualified reservation and booking-payment-request
rows, routes each source to its correct detail workflow, and preserves
source-aware review and reassignment actions. Focused API, list/cache and
payment-review regressions are connected; credentialed browser verification
remains pending because the local Safari session requires an unavailable saved
password.
The Phase 3 extras and quote slice now loads active extras for each package type,
carries the same selections through staff/public quotes and checkout holds, and
shows server-returned extra subtotals, effective schedules and full/downpayment
terms. Public checkout treats the quote as advisory, creates one server hold,
then submits proof with the hold's exact required amount.
Admin advance booking creation now uses the protected staff checkout-hold
contract: the modal revalidates the selected package/resources before Payment,
starts a server-expiring `STAFF-HOLD-...` hold, requires an active receiving
account and proof, and completes directly to a confirmed reservation. Walk-ins
remain on their existing final-validation path. The local contract is covered by
focused tests; the deployed OpenAPI checked on October 16 still lacks the staff
routes, so live rollout/browser proof remains pending.
Unclassified nullable payment methods, receiving-account snapshots,
reference-only payment-request lookup, catalog deactivation reasons and the
booking-change/refund stay-readiness blockers remain integrated. Public proof
intake no longer classifies the payment method; authenticated walk-ins retain
their required method. Booking changes, revenue, notifications and recovery
implementation slices are connected in `docs/current.md`. Verification results
and remaining gates are tracked there; local Booking Extras activation,
deactivation, payment approval, create and rejection now have isolated browser
proof. Conflict/retry is covered by focused tests, and the destructive database
path is covered by the controlled development reset. A 390x820 responsive
viewport pass is also recorded; no physical-device proof is claimed.

User-facing API failures now use short messages without implementation terminology.
Raw diagnostic detail, response bodies and request IDs remain available internally.
Field validation preserves specific business guidance and translates framework
format/type/length errors into plain language. Permission and unavailable notices
no longer mention API contracts or internal services.

Rosters now use one compact planning card with department/week controls, Week/List
views and a single Unsaved changes/Draft/Unpublished changes/Published status.
Empty weeks retain the staff-day grid. Duty cards hide Edit/Delete in a compact
ellipsis menu and remain draggable without a grip icon. Add and Edit use a route-local modal;
empty cells prefill staff/date. Desktop drag moves duties into empty cells while
preserving shift duration; editing provides the keyboard/touch alternative.
Duplicate staff-day entries are blocked. Save draft stays private; Publish saves
current local edits before publishing the returned version. Partial publication
failure retains the saved draft, and conflicts reload authoritative data.
Navigation/refresh guards protect unsaved edits; controls lock during writes.
Focused mocked regressions cover these paths. Desktop/mobile modal and grid
checks use the shared preview. A live drag move and discard were verified locally;
the local Superadmin session also added Test 3’s October 12 duty, saved the
draft, published it, and verified the resulting List view entry.

The Rosters department filter now defaults to an explicit All departments value.
It loads each authorized active department independently, follows staff-list
pagination, and presents a read-only combined overview when more than one
department is available. Department-specific selection retains the existing
versioned save/publish workflow; no combined mutation payload is sent.

My Schedule now defaults to the current Monday–Sunday week in Manila time,
showing all seven dates even when no published duties exist. Week arrows and
Today align beside the shared Week/List switch; the calendar uses desktop
columns and mobile day rows. List retains custom dates and shared pagination
with the 10-row default and 10/20/50 choices. Explicit day offs, leave and
released shifts stay distinct from dates without published records. Attendance
status is labeled as attendance, employee identity sits in the header, and
attendance totals are collapsed below. Current/upcoming shift highlights are
scoped to the loaded range; date validation and stale-response guards remain.
Self-service stays restricted to the signed-in account's linked staff profile.
Live verification confirmed Test 3's October 5 and 8 published shifts now appear
in the default week; the former forward-only range had excluded them. Draft
entries still require save and publish before appearing in self-service.

Table actions now use shared neutral pills and circles: blue View/Details and
Review icons and neutral dark Edit icons. Rows with up to three permitted actions show
all controls directly; larger sets use an ellipsis menu for secondary actions.
All inline actions, including Activate/Deactivate, are icons with tooltips. Permissions,
loading guards and existing confirmation dialogs are preserved. `/design-system`
uses these same primitives for interactive examples without backend calls.

All 29 dashboard table instances now use shared Table/Header/Body/Row/Head/Cell
primitives, including loading skeletons, self-service, roster views and detail
records. All 29 instances have been reviewed for column spacing. Tables fill their cards, sharing surplus width equally across minimum data-column
budgets while keeping action columns fixed. All headers, values and action groups align left consistently; action widths
reflect complete labels and the actual controls. Front-desk review links use circular eye controls. Package, Physical
Unit and three-action catalog pills use 148px columns on desktop and mobile;
two-action amenity pills use 104px columns. Larger action sets open secondary actions
from a keyboard-accessible portal menu. TruncatedText provides disclosure
for names, emails and descriptions; reservation, payment and rental references
remain visible in full. Material movement quantities sit beside their names. Full
values remain in the DOM and are revealed on hover, focus or tap only when clipped.
Dates, status labels and amounts remain complete. Numeric cells use tabular digits, and
action headers/cells stay pinned at the right edge while scrolling without a
vertical divider or shadow. Multi-action
pills keep the same action-count rule on desktop and mobile; readable table
minimum widths permit scrolling where needed. The weekly roster
pins its staff column on the left. Existing table pagination and mutation logic
remain in their routes. Focused regressions cover semantics, clipping disclosure,
content widths and action permissions; no live mutation was submitted during checks.

Paginated admin tables now default to 10 rows and share a responsive footer with
result range, total count, Previous/Next buttons and Page X of Y. The footer stays
visible for successfully loaded empty and single-page results. All paginated
dashboard tables offer 10/20/50 row choices and reset to page one when the size
changes, preserving filters. Client-filtered booking queues display the selected
number of rows from their existing limited snapshot;
calendar and form discovery reads retain their separate limits. Payment ledger is
a reservation detail history, not a paginated API table; its reference lookup stays
unchanged. Dashboard summary panels also retain their compact query sizes.

The Leave tab keeps filters and the requests table visible, with a permission-gated
Request leave action in the table header. A route-local dialog now contains staff,
paired dates and a multiline reason. Errors and entered values stay in
the dialog for retry; duplicate submission and dismissal during saving are guarded.
Successful requests close the dialog and refresh the queue. Tests cover permission
gates, cancellation, reset, payloads, saving guards and failed submission; no live
leave request was submitted during verification.

Leave approval and rejection now use a route-local review dialog with staff,
leave dates and request reason. Approval previews overlapping unreleased shifts
in Manila time, including prior-night shifts, and explains that the backend
releases them transactionally. Rejection requires a review reason. Existing
non-Excused attendance blocks approval, matching the backend contract. Preview
reads are chunked within the 93-day range limit. Cancel/close never submit a
decision; all dismissal paths and repeated submission are guarded while saving.
Errors remain inside the dialog with request IDs, and conflicts reload the
queue/duties before another attempt. Focused tests
cover these behaviors; live approval/rejection outcomes are not tested.
The separate leave-cancellation reason prompt remains outside this change.

HRIS UI polish keeps one permission-visible tab bar at `/hris`: Staff profiles,
Rosters, Attendance, Leave, and Configuration. Team remains the sole People
sidebar destination. Configuration shows Departments, Job titles, and Shift
templates together as compact catalog cards in two columns on wide
desktop screens and a single column on smaller screens, filling the same content
width as other Team sections. Cards retain
their natural heights. Compact list rows pair names with status badges and Edit
controls; departments retain housekeeping eligibility and Managers actions,
while shifts show hours and plain Ends next day text. The template form derives
the overnight flag from Manila clock times: end <= start means next day, with
equal times explicitly shown as a 24-hour shift. This matches the backend
template schema; there is no manual Overnight checkbox. There is no section dropdown
or nested navigation. Add actions remain in each card header.
`/hris/configuration`
remains a compatibility entry that opens the Configuration tab. Catalog forms
and mutation permission gates are preserved. Generic page and list subtitles
have been removed; housekeeping eligibility and Manila/overnight timing guidance
stay beside the relevant form controls. The roster
has a staff-by-day Week view alongside the existing List view, explicit draft
and published revision labels, and clearer entry guidance. Roster hours and
overnight labels use Manila time even when timestamps arrive in UTC. Staff filters and
HRIS forms reuse shared Select controls; employment, catalog, attendance, and
leave states use the existing semantic badges. Attendance and leave distinguish
loading, failed requests with retry, and empty results. Roster load failures
hide stale draft controls and prevent saving or publishing unavailable data.
The All departments roster view now supports the same add, edit, remove, move,
save-draft, and publish workflow as a department-specific view, routing each
mutation to the owning department roster and preserving per-department versions.
Focused UI regressions cover navigation permissions and keyboard access,
week/list edit consistency, versioned roster save payloads, source-index
removal, unknown staff records, and load retries. The responsive Configuration
list cards were checked in the shared preview at desktop and mobile widths,
including opening an Edit
dialog without submitting changes. Mutation outcomes and exhaustive UI state
coverage remain separate from these visual checks.

Bookings table Booked item cells show only a single-line package name and stay
type. Accommodation quantities and assigned units are available in Details;
actionable unit-assignment warnings remain in the Status column.

Rental type table actions use fixed Details, Edit, stock, and status slots.
Individual tracking leaves the stock slot empty; read-only users see only Details.
All table actions use neutral buttons, with equal-width Activate/Deactivate labels.

Front Desk uses shared page-header description spacing. Equipment Assets uses
a flat table without redundant profile group headers. Rental review highlights
Record return and Settle balance in primary blue, while other actions remain
secondary. Booking Extras reserves equal-width status actions so View and Edit
stay aligned across active and inactive rows. Shared buttons retain pointer
cursors when enabled and unavailable cursors when disabled.

Package forms retain two columns on desktop: details/pricing on the left and
accommodations on the right, with images spanning both columns below. Narrow
screens stack the sections. Included accommodation types have editable unit counts
and explicit removal. An inline searchable, five-item paginated browser adds types;
inactive/unavailable choices are hidden by default, while saved inactive selections
stay visible for correction. Included rooms scroll within a 320px maximum-height list; the count, add control,
and capacity feedback remain outside it. Capacity feedback,
collapsed optional copy, saved fields, and pricing/requirement rules are preserved.

Dashboard search/filter submissions use primary-blue buttons. Table headers
retain their plain white styling and muted labels; table bodies, neutral tabs,
and secondary Clear/Reset actions are unchanged.

Accommodations, Equipment, Payments, and the reservation list/calendar switch
now share neutral segmented navigation with white, subtly elevated active
items, muted inactive labels, visible keyboard focus, and narrow-screen wrapping.

Physical Units now uses a flat table in backend response order, without
accommodation-type group headers. The Type column, filters, and pagination remain.

Accommodation type forms use consistent section spacing and one Images
header. Gallery file selection now reveals upload controls before existing
images, scrolls them into view, and focuses the alternative-text field.
Cancel clears the pending file; failed uploads retain it for retry. Pending
uploads show a local thumbnail beside the filename and alternative-text field,
stacked on mobile, with object URLs released on replacement, cancel, or close.

Table View, Review, Details, and equipment-profile Edit actions now retain
their label footprint while loading through the shared Button spinner state,
preventing loading text from widening action columns or shifting rows.

The operations dashboard now includes a permission-gated, read-only My
housekeeping tasks panel. It queries tasks assigned through the authenticated
staff profile using the backend `mine=true` filter,
supports status filtering and pagination, and displays unit, priority, status,
booking reference, and notes with loading, empty, error, retry, and refresh states.
It requires only `housekeeping:read`; it grants no task or inventory mutations.

Contract reconciliation and reliability: keep response validation aligned with the live backend and finish remaining public booking integrations without disturbing completed admin workflows.

Housekeeping and materials integration now uses the current inventory-unit,
task-type, and task-disposition contract. The frontend retains the validated
task and room-readiness boundaries while the operational catalog, movement,
configuration, and task workflows use backend-owned quantities and state.

Housekeeping Phase 2 is complete. Authorized staff can load the backend task
queue with pagination and status, priority, source, unit, assignee, and
reservation filters, then inspect a read-only task detail. Creation and task
lifecycle actions remain intentionally unavailable until Phase 3.

Housekeeping Phase 3 is complete. Permission-gated controls now create manual
tasks, claim work, assign or unassign staff, start, complete, or cancel open
tasks with a reason. Every mutation reloads the authoritative queue and
handles conflicts as stale task state rather than assuming a client transition.

Housekeeping inventory catalog integration is complete. Authorized inventory
users can manage material units and consumable/reusable material records using
`unitId`; the catalog displays authoritative available and in-use quantities,
outstanding holdings, and stock states without client-side quantity edits.

Housekeeping movement integration is complete at `/inventory` (with
`/inventory/movements` retained as a compatibility route).
Authorized staff can view immutable history, record stock-in, issue, reusable
transfer, return, consume, dispose, and stock adjustment movements, and inspect
available/in-use before-and-after balances with holding snapshots. Selectors
load complete material data rather than the visible catalog page. Each
mutation uses a payload-bound idempotency key; a conflict refreshes state.

Housekeeping configuration and task completion integration is complete. Users
with configuration permission can replace task-type templates, room-type
standards, and physical-unit additions without changing stock. Task creation
supports optional task types, task lists distinguish source from type, and
completion requires a disposition for every positive task holding before the
backend transaction can settle the task.

Accommodation-type create and edit forms now also expose the room-standard
material list, and the accommodation-type details modal displays the saved
configuration read-only. The form saves the standard after the accommodation
type exists,
including standards-only edits, validates active catalog materials and decimal
quantities, and keeps a failed standard save retryable without duplicating the
accommodation type. Validation
feedback remains alongside editable material rows, and quantity inputs filter
non-numeric characters before submission.

Housekeeping Phase 6 regression reconciliation is complete. Focused tests
cover independent task and inventory permissions, validated response
boundaries, all documented movement endpoints, holding-aware payloads, and
idempotency helper behavior. Destructive, credentialed browser checks remain
intentionally manual and are listed in the handoff verification steps.

Housekeeping assignment compatibility is complete. Task filters and assignment
forms use HRIS staff-profile IDs through the backend assignee-discovery route,
show staff department, job title, workload, and informational availability
warnings, and surface tasks that need reassignment. Lookup requests remain
permission-aware and show an explicit unavailable state when the signed-in role
cannot load a list.

HRIS configuration Phase 2 is complete. Authorized HRIS administrators can
create and update departments, job titles, leave types, and Manila shift
templates, and assign active manager accounts to departments. Department
configuration explicitly controls housekeeping eligibility. Staff profiles,
rosters, attendance, leave, and self-service remain later phases.

HRIS staff profiles Phase 3 is complete. Authorized users can search the
privacy-safe personnel directory and inspect profile details. HR, admin, and
superadmin users with `staff:manage` can create and update profiles, link or
unlink an existing login account, and end or rehire employment using the
backend-required version and reason fields. Conflicts reload the current
profile for review. Personnel revision history remains unavailable because its
response schema is absent from both the integration guide and live OpenAPI.

HRIS roster planning Phase 4 is complete. Users with `hris:schedule` can load
their accessible department-week draft, add or remove staff shifts and day
offs in Manila time, save the complete versioned draft, and publish the saved
revision. A stale save or publish reloads the authoritative roster for review.

HRIS attendance Phase 5 is complete. Authorized users can load published duties,
record first attendance in Manila time, submit versioned corrections, and review
pending correction requests when they have approval permission.

HRIS leave Phase 6 is complete. Users with `hris:leave` can create and filter
whole-day leave requests, while authorized approvers can approve or reject them.
Approval explicitly asks whether conflicting published duties must be released;
pending and approved requests can be cancelled with an audit reason.

Attendance and Leave now share Manila-time date presets, custom-range controls,
department filtering, and status buttons with selected/hover feedback. Attendance
status filtering derives Late, Present, Absent, and approved On Leave from the
published duty and leave records; Leave status filtering remains local to the
returned request set, including Withdrawn when the backend provides it.

HRIS self-service Phase 7 is complete. Linked employees can view their own
profile, published duties, and date-range attendance totals. The frontend uses
the `/hris/me` scope only and does not allow an employee to select another
staff profile.

HRIS Phase 8 regression reconciliation is complete. Focused API tests verify
staff profile privacy, versioned personnel/roster writes, and self-service
requests that cannot include another employee's staff identifier. Staff details
now load the backend's manager-only versioned personnel history contract, while
read-only viewers retain the privacy-scoped profile summary.

Phase 1 of the payment-first contract reconciliation is complete. Reservation
responses accept current stay statuses and schedule/lifecycle snapshots while
retired reservation payment deadlines and `EXPIRED` are absent from public
parsers. New frontend actions no longer call the retired unpaid reservation
creation endpoint. API fallbacks explicitly recognize `410 Gone`, and
payload-bound idempotency state is available for mutations.

Phase 2 is also complete. Resort settings now use the current day-tour
capacity, Manila stay clocks, rental operating-hour, booking-fee and reservation
downpayment contracts without sending retired deposit fields. Equipment type administration supports
`PER_INTERVAL` pricing and its 1-to-1440-minute interval.

Phase 3 is complete. Public package details now perform an advisory availability
check and request the current server quote, including saved Manila schedule,
capacity details and payment terms. These calls create no booking or inventory
hold until the customer explicitly starts checkout.

Phase 4 is complete. A successful advisory quote now starts a server checkout
hold with frozen booking details, expiry and inventory state. The hold reference
is retained for reloads and retries; proof submission sends only the hold-bound
fields, exact required amount, external reference, idempotency key and file.
The receipt does not claim that a reservation is confirmed.

Phase 5 is complete. Customers can look up a booking payment request using its
reference, refresh its current review state, and distinguish pending, approved
and rejected outcomes with documented rejection codes. Private proof URLs are
not retained in public browser state.

Phase 6 is complete. Staff with `payments:review` can use a separate review
queue for new booking payment requests, inspect held units and fresh private
proof access, approve eligible pending requests, and reject pending requests
with a reason. Legacy reservation proof review remains available as a separate
workflow.

Phase 7 is complete. Reservation details now expose advisory stay readiness to
authorized staff, translate stable blocker codes into actionable feedback, and
run transactional check-in or check-out with no client-supplied timestamps,
payments, or room allocations. Relevant conflicts refresh both the reservation
and readiness snapshot before another attempt.

Phase 8 is complete. Staff can use a dedicated permission-aware rental queue to
issue prepaid equipment to checked-in stays and inspect active, overdue, and
returned rentals.

Phase 9 is complete. The Front Desk now uses authoritative paginated reservation
queries for today's confirmed arrivals, active stays within their paid time,
and overdue stays. Each queue links into reservation details and the Phase 7
readiness workflow. The queue tabs display backend totals when positive, and a
standalone Walk-in button opens the shared permission-gated booking modal in
fixed walk-in mode. Successful walk-in creation refreshes the current queue and
all tab totals without changing the existing booking contract.

Phase 10 is complete. The rental lifecycle supports full returns with GOOD or
DAMAGED condition capture, manual charges, full-balance payments, payment voids,
and timed extensions. Every mutation retains a payload-bound idempotency key;
conflicts refresh the linked stay, rental, current rate, and capacity before
retry.

Phase 11 is complete. Focused regressions verify authentication recovery and
permission helpers, historical reservation compatibility, null deadlines for
new fully paid bookings, saved Manila clocks and backend overdue state, private
proof refresh responses, and retry/idempotency behavior.

Phase 12 is complete. The Admin equipment catalog now manages rental types and
physical assets directly. Category management and the editable rentable toggle
were removed, rental rates and pricing modes are required, interval pricing is
validated, and the existing issued-rental workflow continues to use calculated
availability state and server-authoritative conflicts.

Milestone 17 Phase 1 is manually verified. The
Booking Extras catalog now has validated API types and request helpers, typed
permission keys, permission-gated navigation, and a protected route shell at
`/booking-extras`.

Milestone 17 Phase 2 is manually verified. The
Booking Extras page now loads the backend catalog with search, lifecycle and
package-type filters, pagination, explicit loading/empty/error states, and a
read-only configuration detail dialog.

Milestone 17 Phase 3 is manually verified.
Permission-aware catalog controls support creation, full configuration edits,
and activation/inactivation. Forms enforce pricing-mode and early-check-in
field combinations, retain prices as decimal strings, map backend validation
feedback, and refresh authoritative catalog state following conflicts.

Milestone 17 Phase 4 is manually verified. Staff
payment-request review now validates and displays immutable saved extra lines,
their pricing modes, unit prices, quantities and subtotals, the authoritative
Extras subtotal and full booking total, and the saved effective Manila
schedule. Existing approval, rejection, reconciliation, and proof-refresh
behavior is unchanged.

Milestone 17 Phase 5 is manually verified.
Reservation details now validate and display immutable saved extra lines, the
authoritative Extras subtotal and full reservation total, and the saved
effective Manila schedule. Historical Extras remain read-only and are never
resolved against the current catalog.

Milestone 17 Phase 6 regression and documentation reconciliation is complete.
Focused tests cover independent Booking Extras permissions, catalog contract
validation and mutations, payment-request snapshot preservation, reservation
snapshot preservation, historical reservation compatibility, and existing
authentication/idempotency behavior. Credentialed and mutation-heavy browser
scenarios remain subject to the documented manual verification checklist.

Payment settlement corrections are connected through the existing payment and
refund void routes. Linked refund correction remains available after checkout,
requires the existing permission and private reason, and reloads the authoritative
ledger so restored settlement obligations are visible. Focused contract and UI
regressions cover the correction boundary and payment-void restriction while a
refund remains active. Live mutation verification remains manual.

## Known issues and blockers

- Front desk and HRIS still contain planned or partial skeleton functionality.
- Inventory connects the housekeeping material catalog and material movements.
  Reconciliation and any future batch or expiration workflows remain pending.
- Housekeeping task queue and lifecycle, material catalog, and material
  movements are connected.
- Past arrival dates are blocked in the public quote and checkout UI, but the backend availability and quote endpoints still accept them. The Admin staff payment-first creation flow is now implemented against the local protected hold contract; the backend date rule and deployed-route rollout remain separate follow-up gates.
- Credentialed physical-device runtime and final UI deletion remain manual
  verification gates. The isolated development API proof permanently deleted
  the known inactive, unreferenced `COTTAGE-04` fixture, verified its `204`
  response, subsequent `404` lookup, absence from inventory, and deletion audit
  event. No production destructive mutation has been submitted.
- `eslint-config-next` remains on major version 15 while Next.js is on major version 16; current checks pass, but dependency alignment should be reviewed separately.

## Next planned tasks

1. Keep unsupported workflows unavailable until the backend publishes a contract.

### Attendance UI polish (2026-10-09)

- Persistent attendance table with staff names (when permitted), scheduled hours,
  future-duty guards and shared 10-row pagination.
- Recording and correction requests use a modal; overnight dates, break limits,
  incomplete records and outcome changes receive concise validation.
- Correction reviews use a reason dialog; the secondary queue is collapsible.
- Focused UI tests cover modal placement, pagination, overnight payloads,
  duplicate-submit protection, correction prefill and retained input on errors.

### Payment UI and filters (2026-10-09)

- All three payment views share the compact Bookings-style filter layout,
  primary Search button and date/clear row.
- The all-reservations ledger uses the live `revenue:read`-protected
  `/revenue/transactions` report. It renders signed receipts/refunds, source,
  void state, and server-owned `includedInTotals`; unsupported legacy guest and
  staff detail fields are not fabricated. Reservation history still uses its
  scoped payments route.
- Review filters use existing status/pagination endpoints. Search, method and
  Manila date ranges filter complete queues locally, with accurate 10-row
  pagination. All-status reads use each supported status rather than an
  unsupported status parameter.
- Reservation payment history remains available for record/refund/void workflows
  and now uses a shared paginated transaction table.

### Booking view reuse and filter actions (2026-10-09)

- List and calendar views share a route-instance cache keyed by filters, range,
  page and size. The current month prefetches after the list loads, joins pending
  reads, and shows existing bookings while remaining calendar data loads.
- Switching views preserves filters, the active queue and list page. Date filters
  apply to both views; the calendar intersects them with its visible month.
- Calendar and derived-queue reads fetch all required pages. Empty months keep
  the calendar visible. Failed reads are not cached, and mutations invalidate
  cached results. Request sequencing prevents stale responses from winning.
- Filter submit buttons consistently use the primary blue Search style,
  including Housekeeping and Audit Logs.

### Staff booking creation (2026-10-16)

- Bookings has a permission-gated Create booking modal with separate phone/advance
  and walk-in paths, authoritative quotes, dates, guest contact, and payment.
  Staff choose Day tour or Overnight, then dates and guest count. Available
  packages of that type load automatically into the searchable inline picker.
  Active extras for the chosen stay type can be selected, including bounded
  per-quantity extras. Package selection fetches the exact total with those
  selections and shows the returned extra subtotal, payment terms and effective
  schedule. Advance creation performs a fresh authoritative quote/resource
  check before entering a separate Payment step and starts one protected
  `STAFF-HOLD-...` hold only there. The server expiry drives the visible timer.
- Paid walk-ins arriving today create confirmed reservations with full payment;
  creation opens reservation details and invalidates both list/calendar caches.
- Walk-in reservation details can request optional non-cash payment evidence
  through the permission-gated signed endpoint; refresh replaces the temporary
  URL and expiry, and missing screenshots are shown as an explicit empty state.
- Phone/advance submissions require email, an active receiving account, payment
  proof and an external reference. Protected staff completion records the
  payment and creates a confirmed reservation immediately; it does not enter
  payment review. Public package checkout remains a separate customer flow.
- Staff hold and completion retries preserve idempotency for identical inputs;
  changed account, reference or proof is a new intent. Contact email can be
  absent for walk-ins and guest profiles.
- Direct unpaid advance creation remains unsupported.

### Payment method and account handling (2026-11-08)

- Staff advance, walk-in, reservation ledger, rental issuance/balance/extension,
  and refund forms now use the backend payment methods `CASH`, `BANK_TRANSFER`,
  `E_WALLET`, `CARD`, and `OTHER`.
- Protected forms load active staff payment accounts from Settings and filter
  bank-transfer and e-wallet choices by method. Cash, card, and other payments
  never send an account; non-cash references are required, and advance bookings
  additionally require proof for every non-cash method.
- Payment and rental serializers normalize money to two decimal places and retain
  idempotency behavior. Historical payment, refund, and rental displays use the
  saved receiving/payout account snapshots rather than current account details.

Payment Management (`/payment-management`) under Finance contains New booking
review, Remaining balance review, and Refund Review. Payments retains revenue
and ledger views.
The shared dashboard provider reads pending queue pagination totals for the
booking and balance-review subtabs and traverses approved settlement pages for
the outstanding refund count. These counts and their sidebar sum refresh after
review/refund decisions, on focus and every minute while visible. Failed counts
display as unavailable, and an inaccessible refund queue is excluded from the
sidebar sum. Legacy Payments review URLs redirect with their notification
identifier preserved.

Financial Reports (`/payments`) now separates Overview, Sales Summary,
and Transaction History. Existing report endpoints and financial definitions
are unchanged. Report filters persist between summary tabs, and the transaction
view stays mounted after first use to retain filters, pagination, and actions.
The cash trend chart uses server values with an exact-value table. Text search
is explicitly limited to the loaded transaction page; server filters retain
their full-history scope. Sales snapshot warnings remain in Sales Summary.

Financial Reports Overview now uses Manila-time date presets (year-to-date by
default), compact collection metrics, and collection/refund bar charts with
chart-local grouping (monthly by default) and exact values. Weekly presentation groups returned daily
rows into Monday weeks using integer centavos; API groupBy remains DAY or MONTH.
Breakdown bars scale visually while monetary labels retain server decimal strings.
Transaction History keeps its existing UI and actions.

Sales Summary now shows completed-service recognition and separate cancellation
fees, with period-based dates and visible missing-snapshot warnings. The existing
completedSales value excludes cancellation fees; no total is recalculated.
Overview retains period Net Collections with a small all-time net-collected note
and a separate cumulative unpaid-refund summary, clearly distinct from refunds
paid in the selected period. The transaction workflow and backend are unchanged.

Overview and Sales Summary reuse the date-preset filter component (Today, This
Week, This Month, This Year, Custom), defaulting to year-to-date with Apply and
Reset. Sales Summary exposes dates only because recognized-sales queries do not
support collection source or payment-method filters. Existing date validation,
shared report state, recognition values, and transaction actions are preserved.

Transaction History now reuses the report preset filter layout, defaulting to
year-to-date. Status and transaction-type filters remain available alongside
source and payment method. Apply, presets, and Reset retain pagination reset
behavior. The loaded-page search, transaction details, recording, and backend
query contracts remain unchanged. Payment Review retains its existing filters.

Refund Review is the third Payment Review subtab (`?view=refunds`). It reads
existing approved booking-change settlements across all pages and uses the
server-provided agreed, refunded, and remaining values without recomputing them.
Guest names/references are resolved once per reservation with at most four
concurrent reads. Failures remain unavailable; partial queue loads show an error.
The existing payment-review route gate remains, and settlement access additionally
requires booking-change review permission; booking metadata requires reservation
read permission. No new permission or backend endpoint is introduced.
Overview labels its unchanged outstanding total Pending Guest Refunds and links
authorized staff directly to the queue. View Booking opens existing booking
details; Reservation payments opens the existing permission-gated workflow via
`/payments?view=ledger&reservationId=...`. Refund recording, checkout restrictions,
and ledger semantics are unchanged. Payment Review badges include booking,
balance, and accessible outstanding refund-obligation counts.

The Pending Guest Refunds action card keeps the authoritative all-time amount
next to Review Refunds, with a compact title badge, scope tooltip, and neutral
zero state. Review Refunds uses normal client navigation to the refund queue;
its existing payment-review permission gate and financial calculation remain
unchanged.

## Package accommodation content (2026-11-16)

Package create/edit and detail views now preview included accommodation
quantities, capacities, inherited images and active amenities, together with the
effective customer-facing cover. Package uploads are labeled optional promotional
photos and inclusions explain their separate role for meals/activities. Source
photos and amenities are not copied into package records. Existing package-cover
selection and accommodation-cover fallback use the current backend unchanged;
arbitrary cross-owner cover references remain unsupported by that API.

Verification: eight focused package-form/inherited-content tests, typecheck,
lint and production build pass. Changed source/test files pass formatting.
Repository-wide format checking still reports 19 existing unformatted files
outside the changed package source. Backend files are unchanged and no catalog
or media mutations were performed during verification.

Package gallery clarification (2026-11-16): inherited accommodation galleries now
mark only the effective package cover, suppressing their source cover badge when
a promotional package cover takes priority. Photo groups are labeled
Accommodation photos / Package promotional photos, and inherited amenity chips
have an explicit Amenities heading. Source accommodation cover settings are
unchanged.

Package presentation cleanup (2026-11-17): removed the customer-facing cover
summary card, repeated promotional-photo heading and inheritance instructions.
Included accommodation facts, amenities, photos and the effective cover badge
remain visible alongside the existing package image controls.

Staff booking guest form (2026-11-17): main guest phone uses a fixed +63 prefix
with ten national digits and no leading zero;
pasted local/international numbers are normalized before display and submission.
Both advance checkout and final booking submission validate trimmed names,
required/optional email by booking mode, the canonical phone and special-request
length before mutation. Field errors clear when edited. No tests or backend
files changed; authenticated browser verification was not performed.

Record-payment context hierarchy (2026-11-17): booking reference and balance due
have separate labels above the form. The reference uses emphasized wrapping text;
the balance uses a larger tabular peso amount with thousands separators. The
summary stacks on narrow screens. Payment amounts and submission behavior are
unchanged; no test files changed.

Optional-extra row alignment (2026-11-17): each extra now has details on the left
and a right-hand price/quantity column. Quantity is inline beside its label,
avoiding a separate full-width row and the resulting empty space. Lists with
more than five extras measure the first five row heights and scroll after that
boundary; ResizeObserver keeps the limit correct when selection, descriptions or
viewport width changes. Quantities remain whole units within the catalog limit.
All extras remain available. No test files changed.
Validation: typecheck, lint, build and changed-file formatting pass. A browser
fixture rendered the actual admin picker with eight options: five rows determined
the scroll height, all eight remained present, and the quantity and price right
edges aligned. The 390px viewport had no horizontal page overflow. No real
booking, catalog or payment operations were performed.

Booking-detail action hierarchy (2026-11-17): eligible Record payment is a visible
primary toolbar action beside the soft-accent Quick booking actions dropdown,
with a chevron that reflects open state. Payment was removed from the dropdown
to avoid duplication. Guest-list completion, unit assignment, readiness refresh
and notes use soft-primary accents. Existing permissions, positive-balance and
lifecycle checks, busy guards and shared payment dialog remain unchanged. No test
files changed; authenticated browser verification was not performed.

Transaction-history payment action (2026-11-17): the reservation payment ledger
now hides Record payment when the ledger reports a zero balance, matching the
booking-page action. Permissions and confirmed/checked-in lifecycle requirements
remain in force. Backend overpayment rejection is unchanged. No test files changed.

Reservation additional-charge workflow (2026-11-17): Add charge is available beside
payment actions for confirmed/checked-in bookings with `reservations:update`.
Overview and Payments show saved charge names, descriptions, quantities, unit
prices, subtotals, recording staff and dates. The form validates the existing
backend limits and uses payload-bound idempotency. Unknown results retain their
request for exact retry; confirmed saves followed by refresh failure cannot be
resubmitted as a new charge. Booking balance, readiness and embedded payment
history refresh after creation. Payment summaries distinguish the original
booking total from the backend-reported additional charges. No inventory or
backend changes were made.

Validation: typecheck, lint and production build pass. Browser fixtures exercised
a ₱500 charge and history/balance update, lost-response replay without duplicate
charges, refresh-only recovery without another POST, and invalid-name/zero-price
rejection with no POST. A 390px dialog inspection showed no horizontal overflow.
These were isolated frontend fixtures, not authenticated deployed API or database
verification. No test files were created or modified and no live financial
records were written.

Booking-detail color balance (2026-11-17): Quick booking actions now uses the
solid primary blue. Add charge, assignment, readiness refresh and notes return
to neutral white buttons; Record payment and Complete guest list retain soft
blue accents. Dialog submit actions keep the existing primary treatment.
