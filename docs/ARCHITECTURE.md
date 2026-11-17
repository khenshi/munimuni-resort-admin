# Architecture

## System overview

The project is a Next.js App Router frontend. Browser requests use a same-origin Next.js proxy, which forwards them to the resort backend using the server-only `BACKEND_API_URL`. The backend owns persistence, authorization, availability, pricing, deadlines, and business-state transitions.

```text
Browser UI -> /api/backend/* -> Next.js proxy -> backend /api/v1
     |                                |
     +-- in-memory access token       +-- HTTP-only refresh cookie
```

## Major areas

- `src/app/(dashboard)`: authenticated admin routes and route-local components
- `src/app/(public)`: public catalog and booking-facing routes
- `src/app/api/backend/[...path]`: same-origin backend proxy
- `src/lib/auth`: session types, request helpers, and response validation
- `src/lib/<domain>`: domain API functions, contract types, and boundary parsers
- `src/components/layout`: dashboard shell, navigation, and account controls
- `src/components/ui`: shared accessible interaction primitives
- `src/app/(dashboard)/design-system`: development-only visual and component reference; resolves to the not-found UI in production. The action-pill playground exercises the shared production action primitives without backend calls.
- `DESIGN.md`: durable dashboard design tokens, component conventions, and visual guardrails
- `tests`: focused Vitest regressions for integration and contract boundaries
- `ROUTE_INTEGRATION_STATUS.md`: detailed backend-to-frontend route coverage

The UI is organized by domain. Pages compose route-local features; presentational components do not call the backend directly. Client components are limited to interactive boundaries, while server components remain the default.

The dashboard shell provides a small navigation-guard context for workflows that
must finish a local mutation before leaving. Rosters registers its outstanding
draft state there; HRIS tab changes and sidebar `Link` navigation use the public
Next.js `onNavigate` hook, while refresh and close use the browser's
`beforeunload` event. App Router does not expose a public Back/Forward guard, so
those history navigations remain browser-controlled.

The dashboard shell keeps permission-gated navigation counts separate by
workflow. `PaymentReviewCountsProvider` owns Finance review badges, while
`BookingChangeCountProvider` reads only the backend `PENDING` booking-change
total with a page size of one. The booking-change count refreshes after review
decisions, on focus and visibility changes, and every minute; failures render as
unavailable rather than zero.

## Data flow

Domain request helpers call the proxy with `credentials: "include"` and validate unknown responses before UI code consumes them. Mutations invalidate or reload affected domain state using existing local patterns. API failures remain visible; integrations do not fall back to sample records.

Media workflows are generally two-phase: create or update the domain record, then upload images to its gallery endpoint. Per-file failures remain retryable without pretending the whole operation succeeded.

Money crosses the frontend as decimal-safe strings. Calculated totals and operational rules come from the backend.

Inventory uses physical locations and one material balance per location. The
backend calculates physical quantities, quantities available after task
allocations, and stockroom/in-use summaries. Housekeeping tasks carry separate
material allocations rather than owning physical stock balances. Completion and
cancellation submit split outcomes against those allocations in one versioned
operation. Frontend quantity comparisons use thousandths represented as BigInt;
the backend remains the stock and task-state authority.

Stay-room LINEN accountability is separate from housekeeping task supplies.
Room-type standards provide the checkout inspection requirements; check-in
issues any deficit to the occupied room, and checkout records usable, damaged,
and missing quantities through the backend reservation action. Usable LINEN is
transferred to laundry, damaged stock is explicitly disposed, and missing stock
uses an adjustment. Housekeeping task start only issues the saved task snapshot;
it does not inspect the room.

Booking date blocks are managed through the dedicated `/booking-date-blocks`
route and `src/lib/booking-date-blocks`, with the `reservations:block-dates`
permission. The backend owns date-range overlap, Manila date policy, and
availability enforcement; the admin only displays and submits date ranges. The
public catalog renders the backend's `BOOKING_DATE_BLOCKED` reason and range.

`/inventory` is the Materials landing route, while `/inventory/movements` keeps
the movement workflow and `/inventory/locations` reads server-paginated
balances. Inventory movements use source/destination location IDs and readable
location snapshots in history. Task settlement and inventory movement dialogs are
route-local components;
`src/lib/housekeeping` validates the replacement contract. The backend and admin
contract must be released together after the authorized development schema reset.

Bookings and Front Desk navigate to `/bookings/[id]`, protected by reservation-read
permission. `BookingDetailPage` fetches fresh details through the existing API.
The shared reservation presentation supports Overview, Guests, Payments, and
History in page mode; its legacy dialog wrapper remains available for existing
consumers. Small action dialogs retain their mutation handlers. A validated
`returnTo` query restores Bookings filters/calendar/pagination or Front Desk
queue/pagination. The page blocks its back control, tab changes, and guarded
sidebar navigation during tracked submissions and warns on browser unload.
Native browser history navigation remains browser-controlled.

Reservation details embed the existing balance-proof review content without a
second dialog. A permission-gated receipt panel loads all pending submission
pages using the existing endpoint and filters them by reservation ID locally.
It retains the review result and reloads the reservation after
approval, rejection, or conflict. Its busy state also prevents closing the
reservation dialog during review. The payment queue keeps the same review
content in its standalone dialog.

The Bookings table checks the existing pending-proof queue once per mount and
after forced booking reloads, independently of list/calendar filtering and
pagination. It matches reservation IDs and replaces the Payment subtext with
the receipt-review indicator or an unavailable message, preserving the amount
and two-line cell. Stale requests cannot overwrite a newer receipt check.

## Authentication and authorization

The access token is held in memory. Session restoration and renewal use the backend refresh cookie through the proxy; failed authenticated requests may refresh once and retry once. The auth provider exposes the current user and permission set to the dashboard.

Route guards and `hasPermission` checks control navigation, visibility, and interaction states. They improve UX but do not replace backend authorization. Refresh credentials must remain HTTP-only and no credential may be stored in local or session storage.

## Constraints

`GalleryManager` supports an embedded mode and configurable heading for
form composition without duplicate section headings or extra separators.
Pending upload controls precede the gallery and receive focus after selection.

Shared `Button` supports an opt-in `loading` state that disables activation,
marks the control busy, and overlays a reduced-motion-aware spinner while
retaining the original label's layout footprint and accessible name. Table
detail and edit actions use this instead of replacing labels with loading text.

- Preserve established contracts and completed integrations during incremental work.
- Validate external data at API boundaries; do not couple views to unchecked response shapes.
- Do not invent business records, availability, totals, or successful operations.
- Keep unfinished modules as honest skeletons until a backend contract exists.
- Keep secrets and backend base URLs out of client bundles.
- Maintain keyboard access, visible focus, labeled inputs, and explicit loading/error/forbidden states.

Physical-unit deactivation uses validated domain API contracts and a route-local review dialog. Backend suggestions are selected individually and confirmation rechecks all availability. A payload-free BroadcastChannel notification plus a same-tab event reloads mounted reservation and held-unit views after success; normal route mounts also fetch fresh data. No payment details are broadcast.

HRIS keeps one top-level tab bar, status-label presentation, and the weekly roster
view beside `/hris`, reached through Team in the People sidebar. Configuration
is a top-level tab showing all four catalog sections as compact list cards in
a responsive grid filling the standard content width: two columns on wide
desktops and one column on smaller screens, with natural card heights and no
nested navigation. A route-local row
component shares name/status/details/action layout; existing catalog dialogs
and permission gates remain unchanged.
The staff details dialog keeps the privacy-scoped profile summary available to
readers and loads versioned personnel history with expandable snapshots only
for users with `staff:manage`; the backend includes the recording account's
name and email so the dialog does not perform per-entry user lookups. Users
with `hris:read` also get a compact,
staff-scoped attendance and leave summary for a selectable Manila date range of
up to 93 days. The summary uses `/hris/summary?staffId=...` and
`/hris/leaves?staffId=...`; attendance recording, correction review, and leave
decisions remain in their Team tabs.
The template form derives `overnight` from valid Manila clock values using
`endTime <= startTime`, matching the backend template schema. Equal times
represent a 24-hour shift and are explicitly labeled in the form. List timing
uses plain Ends next day text, distinct from lifecycle status badges.
`/hris/configuration` composes the same view with Configuration initially selected
as a compatibility entry. The weekly view consumes the same draft entries
as the list and passes original indexes for editing, removal and drag moves.
Weekly duty cards open their edit dialog when pressed, with no inline ellipsis
menu. The edit dialog includes Delete duty for existing entries. The cards
themselves remain draggable. `RosterEntryDialog` edits staff, date, duty kind and Manila hours locally; custom
end times at or before the start automatically end next day. Moving a duty
preserves its duration and template while changing its staff/date. Empty staff
cells open the prefilled dialog; keyboard/touch users can move duties by editing
those same fields. Occupied cells cannot be replaced by drag-and-drop.

Roster controls share one card and a single draft/publication status. Save draft
persists privately. Publish first saves local edits when needed, then publishes
the returned version through the existing API. These are separate backend calls;
a failed publication retains the saved draft for retry. Duplicate submissions,
editing during writes, stale load responses and unsaved filter/refresh changes
are guarded. Backend permission, overlap and attendance rules remain authoritative.
The first active department is selected initially, and an empty week keeps the
staff/date grid visible. Shared `Select` supports
native option children for backend identifiers as well as its existing
string-options API, so HRIS can reuse the durable control styling.

Leave approval/rejection uses a route-local `LeaveReviewDialog` with the shared
Dialog primitive. `src/lib/hris/leave-review.ts` loads an advisory duty preview,
including the previous duty date for overnight overlap and batching long leave
ranges within the backend read limit. Backend review remains authoritative for
permissions, overlap, attendance and atomic duty release. The dialog presents
the preview as advisory, submits an approval-only payload, keeps errors in
context and guards duplicate submission and dismissal while the decision is in
flight.

Leave creation uses a route-local `LeaveRequestDialog`, opened from the requests
card header. It owns transient form state and calls the administrative or
self-service HRIS create helper; the parent keeps filters, queue loading and
success feedback. Errors remain inside the form, and successful submission
closes the dialog and reloads the queue. Staff withdrawal stays on the
self-service route, while administrative cancellation remains a separate,
reason-required action.

Paginated admin tables use shared `TablePagination` and `DEFAULT_PAGE_SIZE` (10)
from `src/components/ui`. Routes retain authoritative backend totals and page
counts, their existing filters and request helpers. The footer reports the loaded
result range and a 10/20/50 size selector. Every paginated table owns size state
and resets to page one on a size change, keeping filters. Client-filtered booking
queues slice their existing snapshot for display;
calendar and discovery requests are separate from table pagination.

Dashboard table presentation is centralized in `src/components/ui/table.tsx`:
Table owns keyboard-focusable horizontal scrolling and a fixed column layout.
Its client boundary observes container size to share extra width equally between
explicit data-column budgets, while fixed action columns keep their declared
widths. Tables fill their cards; mobile control budgets and readable minimums
preserve horizontal scrolling. Weekly roster days remain equally flexible.
Header/Body/Row/Head/Cell preserve native semantics, uniform left alignment,
spacing, tabular numeric formatting and horizontal row borders. Routes own column
budgets and permission-aware controls. Pinned cells have no divider shadow;
reservation/payment/rental references remain complete. `TruncatedText` is a
separate client boundary that
measures clipping, keeps full values intact and exposes a portal tooltip on hover,
focus or tap. It adds a focusable control only for clipped text, dismisses on Escape,
outside interaction or table scrolling, and permits hovering/scrolling the tooltip.
Page queries, permission checks and record actions remain route-owned.

`ActionPill` composes permission-filtered `ActionButton` children, including fragments.
Rows with up to three permitted controls show every action inline. Larger sets
keep View/Details, Edit and Review visible while secondary controls portal into
an ellipsis menu. Every inline action is icon-only with a tooltip and accessible
label; menu actions retain text. Counts are computed after permission filtering.
`RecordActions` adapts catalog Details/Edit/Change status callbacks to this shared
composition. `ActionAppearance` supplies standalone, segment or menu styling.
Menus support arrow/Home/End navigation, skip disabled controls, restore focus
and dismiss on Escape, outside interaction, scrolling or resizing. Table action
budgets remain compact and consistent on desktop and mobile.

`ActionButton` owns icons, semantic icon colors and hover/focus portal tooltips;
`Button` retains loading, disabled and focus behavior. Pill and menu surfaces stay
neutral. `ActionLink` supplies the matching circular Review control while keeping
front-desk navigation a real link. The development-only design-system route uses
these same primitives for three-control, two-control and single-control examples.

My Schedule defaults to the current Monday–Sunday week in Manila time. Its
route-local `ScheduleWeek` shows seven dated day cards even without duties,
in columns on wide desktops and stacked rows on smaller screens. Week arrows
navigate complete weeks; Today returns to the current week. A shared Week/List
switch retains the paginated table and custom date-range controls in List.
Days without records say No published duty, separately from explicit day offs,
leave and released duties. Calendar attendance labels identify attendance
status rather than implying that a shift is pending publication.

The page reads only `/hris/me` endpoints for the authenticated account's linked
staff profile. Roster draft assignments become staff duties only after save and
publication; the calendar does not infer duties from drafts. HRIS domain labels
are reused from the Team status component. Date-only values and timestamp hours
format in Asia/Manila. List mode paginates the returned array in memory using
shared table, loading, empty-state and pagination primitives.

The route-local shift highlight derives only from unreleased shift records in
the selected range. Employee metadata sits in the page header; attendance totals
use a native details section below the schedule. A request sequence prevents
stale range results from replacing the latest view. EmptyState supports an
optional contextual icon while retaining its default for existing callers.

`ApiRequestError.message` is presentation-safe and concise; `detail`, `body` and
`requestId` retain diagnostic context. HTTP/network failures and technical or
lengthy messages receive short fallbacks. Form adapters use
`getValidationErrorMessage` without altering authoritative validation paths.

Attendance uses the shared table and pagination, with persistent headers during
loading, failures and empty results. Staff lookup follows `staff:read` and loads
all pages. Route-local attendance and correction-review dialogs keep mutations
in forms with guarded submission. Actual timestamps use explicit Manila dates
to support overnight work; corrections retain the attendance version.

Payment views share a route-local filter form. Existing review endpoints only
accept status and paging, so `filterReviewList` reads every required page before
filtering and paginating locally; unfiltered single-status reads retain remote
pagination. The global ledger uses the `revenue:read`-protected
`/revenue/transactions` report and keeps its signed movement, void, source and
`includedInTotals` fields intact. Missing reports show an error, never mock
transactions.

The reservation payment picker uses the shared table and booking-list API with
source=RESERVATION. Outstanding-balance selection follows the existing booking
queue pattern: read all matching pages through the booking-view cache, filter on
server-reported balance, then paginate locally. All-reservation selection retains
server pagination. The picker stays mounted while a ledger is open to preserve
search and page state; returning or saving a payment invalidates its cache. A
record shortcut opens the existing dialog only after refreshing current ledger
and reservation eligibility. Staff without reservation-read access retain the
existing direct-ID lookup. Financial Reports provides a navigation action slot
beside its tabs; Record payment and nested ledger back buttons render there while
Transaction History is active. The transaction table omits the redundant card
heading. Embedded ledgers outside that page retain local navigation.

Non-cash transaction details also render the saved external reference and use
the payment-read permission to request a short-lived private payment or refund
evidence link. Cash details do not request evidence, and the report exposes
only the `hasEvidence` indicator rather than a permanent media URL.

`src/lib/payment-accounts` validates uncached public receiving-account choices
and saved account snapshots used by payment boundaries. The route-local
`payment-account-choice.tsx` shares explicit account selection between both proof
review dialogs. An uncertain approval retains its selected account for an
identical retry; a confirmed conflict refreshes choices and requires selection
again. Public proof intake leaves method classification to staff approval;
authenticated walk-ins continue recording their verified method directly.

`createReservationViewCache` is owned by each mounted Bookings view. It keys
results by API query and read scope, joins in-flight reads, expires entries after
60 seconds and bounds retained queries. Calendar/derived-queue reads collect
all pages. View switching reuses fresh results; explicit searches, retry and
mutations invalidate them. Background month prefetch does not replace list
pagination. Request sequencing guards rendering independently of the cache.

Staff booking creation lives beside Bookings in `create-booking-dialog.tsx`.
`src/lib/reservations/create-booking.ts` owns the authenticated multipart walk-in
request and evidence fingerprint; existing catalog/payment domain helpers own
quotes and advance payment-proof submissions. Both creation permissions are
required. Confirmed walk-ins invalidate the list/calendar cache and open existing
reservation details from Bookings. The Front Desk standalone Walk-in button
opens this same component in modal, fixed walk-in mode; successful creation
refreshes the current queue and its backend-derived tab totals. Advance requests
retain their review/reconciliation outcome and never synthesize a reservation.
Nullable email is validated at reservation and guest-profile boundaries.

The route-local PackagePicker presents catalog names, type badges and starting
prices in a searchable, bounded inline panel. The package input filters options directly;
selection keeps focus in the same input; Escape closes the picker before the dialog.
Displayed starting prices are catalog guidance; the quote remains authoritative.

The route-local `useBookingAvailability` checks the selected stay type and date/guest
criteria automatically, with a 150 ms debounce and a bounded 30-second cache.
`loadAvailableBookingPackages` uses existing public availability reads with at most
four concurrent requests; failed reads report an error rather than a partial list.
Abort signals and request identity prevent older results replacing current criteria.
Only the selected package is quoted, and Continue waits for that exact quote.
Back navigation and booking conflicts refresh availability.

Payment Management (`/payment-management`) under Finance contains New booking
review and Remaining balance review. Payments retains revenue and ledger views.
The shared dashboard provider reads pending queue pagination totals for both
subtab counts and their sidebar sum, refreshing after review decisions, on focus
and every minute while visible. Failed counts display as unavailable. Legacy
Payments review URLs redirect with their notification identifier preserved.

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
Report filters group presets and dates with aligned actions. Transaction History
uses the compact list-filter pattern: search, status, and transaction type in the
first row; dates, source, method, and actions in the second row.
The visible inputs replace redundant filter summaries, with a pending-change
indicator shown only while edits have not been applied. Net collections and recognized sales receive
primary emphasis; completed-service breakdowns and cancellation settlements are
visually separate. Transaction History retains its actions, with non-cash details
showing the external reference and permission-gated private evidence preview.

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
ledger semantics, and receipt-only navigation badges remain unchanged. Eligible
rows also expose a direct Record refund action gated by reservation-read,
payment-read, and payment-refund permissions. It refreshes the current
reservation/payment state, requires an explicit non-voided payment when needed,
and keeps the row's settlement fixed while reusing the existing refund dialog.

The Pending Guest Refunds action card keeps the authoritative all-time amount
next to Review Refunds, with a compact title badge, scope tooltip, and neutral
zero state. Review Refunds uses normal client navigation to the refund queue;
its existing payment-review permission gate and financial calculation remain
unchanged.

Rental Equipment uses one `/equipment` sidebar destination for Types, Assets and
Rentals. Route matching uses complete path segments so each nested equipment
route selects that destination. The authenticated landing route redirects catalog
readers to Types and rental-only readers to Rentals; section navigation retains
its existing independent read-permission checks and deep links. Tab-specific
actions share the same responsive row as Types/Assets/Rentals navigation,
wrapping below the tabs on small screens.

Inventory routes share the route-local `InventoryHeader` above section navigation.
Inventory and Housekeeping retain their module titles across tabs; descriptions
explain the selected tab while actions remain in the tab toolbar.
Section navigation accepts tab-specific actions in the same responsive toolbar,
wrapping below the tabs on mobile and staying above filters;
the Movements view does not repeat the selected tab as a content heading.

Housekeeping configuration separates cleaning-template previews (up to five)
from saved-requirement cards for room-type materials and room-specific extras.
These cards preview three targets and three materials per row, with independent
heights. View all opens searchable five-target pages. Only visible requirements
are read, and saves refresh summaries; row actions select that target in the editor.
Task type management filters the complete catalog and paginates five records at a time. Requirements editors live in dialogs and bound material-row
height while preserving the entire replacement payload and existing permissions.

Voucher definitions and mutations live in `src/lib/vouchers`; `/vouchers` owns
catalog/form state and permission-based actions. Pricing boundaries share
`hasValidVoucherPricing`, preserving optional historical evidence while rejecting
malformed present fields. `VoucherPricingEvidence` renders immutable server
snapshots without consulting the current voucher or package catalogs. Discount
allocations retain their returned dates and decimal strings; legacy rows without
line identity remain aggregate evidence. Conflict messages distinguish staff
and customer contexts. Existing quote/preview identity and payload-bound
idempotency lifecycles include voucher input. A staff hold replaces advisory
quote pricing with the returned frozen evidence before the payment review step.

Shared Dialog keyboard handling applies only to the top visible modal. Its focus
lifecycle follows mounting, preserves child autofocus, skips hidden/disabled
controls, and restores the opener on close. Handled Escape events remain owned
by inner controls. Packages keeps a persistent tab bar; Seasonal pricing portals
its action into that toolbar so navigation never remounts during tab changes.

Booking rows and stay readiness share `RecordReservationPaymentDialog`, which
reuses the ledger mutation form with a fixed reservation ID. Payment creation
requires `payments:create`; successful saves refresh the booking list or the
reservation and stay readiness. The form preserves ledger validation and
idempotency and blocks dismissal while submitting.

## Inherited package content

Package create/edit and detail dialogs render `PackageInheritedContent` from
selected accommodation requirements and the existing accommodation catalog.
Room photos and active amenities remain owned by their accommodation; optional
package promotional images remain editable through the existing package gallery.
Cover previews share `selectPackageCoverImage` with the package list. No media
is copied and no amenities are written into editable inclusions. Missing catalog
access is shown explicitly while package-returned room photos remain visible.
The existing API cannot persist an arbitrary accommodation image as a
package-specific cover; changing an inherited cover belongs to its source room.

## Reservation additional charges

`src/lib/payments/additional-charges-api.ts` validates the existing additional-charge
GET/POST responses. `ReservationCharges` owns charge history and a nested Add
charge form. The booking toolbar exposes creation only for users with
`reservations:update` on confirmed/checked-in bookings; closed bookings retain
history. Unknown submission results lock edits and reuse the same request key;
a confirmed save followed by a read failure offers refresh without another POST.
Booking refresh updates the server-owned balance and readiness; a charge revision
remounts the embedded payment ledger. Its summary separately displays the API's
additional-charge total without recomputing payable balances in the browser.
