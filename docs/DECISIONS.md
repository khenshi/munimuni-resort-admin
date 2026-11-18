# Important Decisions

## Staff-recorded booking-change payments (2026-11-19)

Staff may record a payment directly from an `AWAITING_PAYMENT` amendment in the
Booking Changes detail view. The action reuses the existing payment method,
receiving-account, external-reference, note, and idempotency rules; it accepts
only the saved required or full amount. The backend records the payment and
finalizes the amendment in one transaction, so a normal reservation payment
cannot accidentally leave the change unresolved. No schema change is needed.

## Configurable voucher redemption limits (2026-11-18)

Vouchers use a nullable maximum redemption count: positive values cap
successful bookings, while `null` means unlimited. Active checkout holds reserve
capacity and released holds return it; completed uses remain consumed after
cancellation or refund. The backend owns capacity checks under the existing
voucher row lock.

## Required staff profile contacts (2026-11-18)

Staff profiles require email, phone, emergency contact name, and emergency
contact phone at the API and database boundaries. Scoped staff-directory
responses may omit private contact fields, but persisted profiles cannot store
null contact values.

## Derived reservation occupant category (2026-11-18)

Reservation occupant inputs require `dateOfBirth`; `category` is not accepted
as an editable or persisted field. The backend derives the response-only
`ADULT`/`MINOR` label from the guest's birth date and the reservation's
`startDate`. This keeps pricing/display classification consistent without
duplicating manually maintained category data.

## Location-based inventory (2026-11-09)

Replace issuance-owned housekeeping stock holdings with one authoritative
material/location balance and separate task allocations. Movements preserve new
stock history; completion/cancellation settle allocation quantities across split
outcomes atomically. Keeping material in a room settles responsibility without
duplicating physical stock. Staff select locations rather than issuance IDs.

The user authorized resetting the configured development database for the new
schema. Old database records need no conversion or compatibility layer. Verify
the exact development target before the reset, preserve shared migration history,
and keep production outside the reset scope. This decision does not claim that
the reset or live verification has already completed.

| Decision                                                                           | Reason                                                                                                                    | Consequences                                                                                                                                                                                                                                           |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Route backend traffic through same-origin `/api/backend/*`.                        | Keeps the upstream URL server-only and simplifies cookie authentication and CORS.                                         | Deployments must set `BACKEND_API_URL`; client code must not call the upstream directly.                                                                                                                                                               |
| Keep access tokens in memory and refresh through an HTTP-only cookie.              | Reduces exposure of credentials to injected browser scripts while supporting session restoration.                         | A page reload requires refresh-based restoration; authenticated requests use `credentials: "include"`.                                                                                                                                                 |
| Validate responses in domain API modules.                                          | Backend response drift should fail explicitly at the integration boundary, not corrupt UI state.                          | Parsers must be updated with the authoritative contract; mock fallback data is prohibited.                                                                                                                                                             |
| Make the UI permission-driven while treating the backend as authoritative.         | Staff should see only relevant actions without relying on the browser for security.                                       | Every protected operation still requires backend enforcement.                                                                                                                                                                                          |
| Organize integrations by domain and keep route-specific UI co-located.             | Limits coupling and keeps incremental work reviewable.                                                                    | Shared abstractions are introduced only after repeated behavior is proven.                                                                                                                                                                             |
| Preserve money as decimal strings and accept backend-calculated operational state. | JavaScript floating-point arithmetic and duplicated business rules are unsafe for financial workflows.                    | The frontend formats values but does not independently determine totals, availability, expiry, or status transitions.                                                                                                                                  |
| Use two-phase record and gallery mutations for images.                             | Media endpoints are separate from record creation in the backend contract.                                                | Partial upload failure must be reported and retryable; a record may exist before all images finish uploading.                                                                                                                                          |
| Integrate one coherent workflow at a time and retain honest skeletons elsewhere.   | Reduces regression risk while contracts and modules mature independently.                                                 | Route coverage and current state documentation must be maintained after each integration.                                                                                                                                                              |
| Bind idempotency keys to one serialized payload and actor intent.                  | Retrying an ambiguous response must not duplicate a mutation, while changed input must be a new action.                   | Identical retries reuse the key; changing any submitted field or file requires a newly generated UUID.                                                                                                                                                 |
| Use focused Vitest regressions without production mock fallbacks.                  | Security-sensitive helpers and response compatibility need repeatable checks without mutating backend data.               | `npm test` covers deterministic boundaries; destructive credentialed workflows remain explicitly manual.                                                                                                                                               |
| Treat accommodation-type unit provisioning as one authoritative backend mutation.  | Type totals and generated physical units must remain consistent under retries, validation failures, and concurrent edits. | Creation and increases send generation/provisioning instructions, decreases remain backend-enforced, success feedback uses returned unit names/codes, the type list reloads after success, and the Physical Units route fetches backend records fresh. |

Admin table pagination defaults to 10 rows and uses one shared footer for ranges,
page labels, navigation and 10/20/50 row choices. Size changes reset to page one
and preserve filters; backend counts and limits remain authoritative. Calendar
and lookup reads use their own limits rather than the table default.

Use composable native table primitives rather than a single data-fetching grid.
Shared components own layout, spacing, truncation and pinned cells; each route
owns column budgets, data, permissions and actions. Short descriptive values may
ellipsis with full-text disclosure; references, monetary values and action labels stay complete.
Keep tables full width. Use minimum content budgets and distribute surplus width
equally among data columns; fixed action columns keep their declared widths.
Observe container resizing to resolve native table column widths in pixels.
Headers, values and actions remain left aligned with tabular numeric formatting.
Readable minimum widths permit horizontal scrolling without clipping references.
Pinned cells have no divider shadows.

Use one neutral action pill for repeated table controls. View/Details (blue eye),
Edit (neutral dark pencil), and Review (blue eye) stay visible as icons with
accessible labels and tooltips. Rows with one to three permitted actions show all controls directly. Rows with
four or more keep View/Details, Review and Edit visible and move secondary
actions into a labeled ellipsis menu on all screen sizes. Every inline action,
including Activate/Deactivate, uses an icon with a tooltip and accessible label.
Single icon actions use matching circular controls.
Only icons carry semantic color; pill surfaces and menu text remain neutral.
Permissions, confirmation workflows and loading guards remain route-owned.

Roster Publish saves pending local edits and then publishes the returned saved
version. Save draft remains a separate private action. The two API calls are
not atomic: publication failure keeps the saved draft and retry uses its current
version. Drag-and-drop and modal edits change only the local draft until one of
these explicit persistence actions; backend validation remains authoritative.

Payment review filters stay within the existing backend contract. Advanced
filters read complete status queues before client filtering, rather than
filtering only the current page or sending unsupported query parameters. The
global ledger uses the backend's `revenue:read` transaction report rather than
the absent `/payments` collection route; its signed amounts, void inclusion
and source/direction fields are rendered from the report response.

Booking view switches reuse loaded records and prefetch the visible month's
complete result. Filters and list pagination survive presentation changes.
Calendar date ranges intersect the same filters with the visible month.
Keep this cache local to the mounted route; clear it after mutations and explicit
refreshes. A 60-second freshness limit avoids indefinitely reusing old reads.
Filter submission actions use the primary blue Search button consistently.

Staff-assisted creation exposes the two supported backend paths explicitly:
fully paid walk-ins arriving today, and phone/advance payment requests requiring
proof and approval. The retired generic reservation POST is never used. Walk-in
creation requires both `reservations:create` and `payments:create`, leaves
occupant registration/check-in to existing workflows, and permits absent email.
Identical uncertain retries retain their original UUID and file-content digest,
including across Manila midnight. Changed details are a new intent; conflicts
require a fresh quote. Prices and payment amounts remain server decimal strings.

Staff booking discovery starts with stay type, dates and guest count. Existing
per-package GET availability reads discover eligible packages; only the chosen
package uses POST quote, avoiding catalog-wide calls to the rate-limited quote
route. Cached discovery is short-lived and local to the modal. The selected quote
and final backend submission remain authoritative; no backend routes are added.

Voucher pricing is immutable server evidence, separate from the editable catalog.
Boundary validation accepts absent historical fields and legacy aggregate rows,
but validates present discount evidence. Customer conflicts remain generic;
staff diagnostics stay in staff forms. Changing or deliberately clearing a code
invalidates the quote/preview and follows the existing payload-bound idempotency
lifecycle; the frontend never calculates a replacement discount or redemption.

## Booking details as a dedicated route (2026-11-12)

Reservation details now live at `/bookings/[id]` because payments, guest
registration, stay readiness, amendments, and history no longer fit one modal.
Use a persistent summary and four tabs; retain dialogs for individual actions.
Carry the list state in a validated local return URL. Reuse current API handlers
and permissions; this change requires no backend deployment.
