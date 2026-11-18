# Route Integration Status

## Booking date blocks (2026-11-14)

Admin and Superadmin users can create and reopen global date-only booking blocks
through the permission-gated `/booking-date-blocks` route. The UI uses the
backend's exclusive end-date contract but presents an inclusive blocked-through
date. Reasons are optional and reopening has no reason input.

| Method | API route                             | Frontend usage                                    |
| ------ | ------------------------------------- | ------------------------------------------------- |
| GET    | `/booking-date-blocks`                | Active/inactive list with date and status filters |
| POST   | `/booking-date-blocks`                | Create a global block for new bookings            |
| POST   | `/booking-date-blocks/:id/deactivate` | Reopen an active block                            |

Public package availability and quote responses now accept
`BOOKING_DATE_BLOCKED` and `bookingDateBlock`; the package detail view shows a
readable blocked date range. The create endpoint rejects overlaps with blocking
reservations, unexpired checkout holds, and unexpired booking-change inventory
holds, while checked-out and cancelled reservations are allowed. It returns
readable references, date ranges, and hold expiry times for the admin dialog.
Existing reservations remain unchanged.

## Checkout room-material accountability (2026-11-12)

The admin now follows the checkout room-material contract. Stay readiness shows
room-standard LINEN materials, current quantities, and stockroom availability;
the check-in confirmation lets staff edit and submit one issue quantity per
material, including zero. The backend owns validation and leaves room standards
unchanged. Open housekeeping tasks are shown as a non-blocking warning, remain
linked from booking/unit details, and can continue after guest check-in.
Overnight checkout releases remaining room assignment availability while
preserving history; day-tour capacity remains consumed for the used date.
Checkout collects usable, damaged, and missing quantities and sends them to the
reservation checkout endpoint. The backend records usable transfers to laundry,
damaged disposal, and missing adjustments. Checkout does not create a task in
its transaction; the backend creates post-checkout housekeeping work afterward.
No separate shortage record is created for an unissued check-in quantity.

Housekeeping task detail shows saved materials and room requirements only. Task
start accepts only its operation/version fields; room inspection is not part of
the task workflow. Physical-unit material additions and their routes are removed.

## Location inventory replacement (2026-11-10)

Frontend implementation is connected to the replacement backend contract below.
Schema application, development reset/seed, and isolated live workflow
verification are complete; deployed browser proof remains a separate release gate.

| Method | API route                                                                                      | Frontend usage                                                                  |
| ------ | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| GET    | `/housekeeping/inventory-locations`                                                            | Complete paginated location selectors for balances and movement forms           |
| GET    | `/housekeeping/material-balances`                                                              | `/inventory/locations`, filtered and paginated by the backend                   |
| GET    | `/housekeeping/materials`                                                                      | Material summaries with location balances and derived on-hand/in-use quantities |
| POST   | `/housekeeping/material-movements/{stock-in,issue,transfer,return,consume,dispose,adjustment}` | Reviewed, idempotent commands using source/destination location IDs             |
| GET    | `/housekeeping/tasks/:id/start-preview`                                                        | Room balances and authoritative task-start requirements                         |
| GET    | `/housekeeping/tasks/:id/completion-preview`                                                   | Outstanding task allocations for completion and cancellation                    |
| POST   | `/housekeeping/tasks/:id/{complete,cancel}`                                                    | Versioned split material dispositions using `sourceAllocationId`                |

The former `/housekeeping/material-holdings` client and holding-ID controls are
removed from the active frontend. Older sections below describe historical
integration milestones and do not define the replacement payloads.

Housekeeping and inventory contract reconciliation: November 10, 2026. The
frontend now follows the current housekeeping integration guide for task
snapshots, preview/versioned task transitions, location balances, room inventory,
and the code/symbol-only material-unit contract. Local focused verification is
complete; authenticated browser and deployed live-mutation proof remain separate
release gates.

Latest focused reconciliation: October 17, 2026 (rental-equipment catalog contract cleanup).
The remaining route inventory retains its earlier reconciliation scope.

Seasonal package pricing reconciliation: November 14, 2026. The frontend now
uses the current backend package catalog contract (`basePrice` as the regular
fallback), manages package price rules through the nested rule routes, and
renders server-returned dated pricing breakdowns for quotes, holds, saved
reservations, amendment previews, and additional-guest lines. Package forms
capture included guests, optional fixed day-tour overrides, and required
overnight per-guest-per-night rates when capacity permits additional guests.
Client code does not calculate payable totals from catalog prices.

This document tracks frontend usage of the backend routes documented in
`frontend-integration-guide.md`. A route is **connected** only when production
frontend code calls it and exposes an honest user workflow. Route visibility
and actions remain permission-driven, and the backend remains authoritative.

All browser API requests use the same-origin `/api/backend` proxy. The Next.js
server forwards them to the server-only `BACKEND_API_URL`.

## October 16 contract cleanup and October 14 compatibility update

- The admin contract now treats reservation payment deadlines and `EXPIRED` as
  removed. Admin parsers, queues, details, notifications, audit labels and
  actions no longer read or submit those fields/statuses.
- `BookingPaymentRequest.method` is removed from admin/shared request types and
  responses. Public booking-payment requests do not accept or return it;
  authenticated walk-ins continue using the payment method required by their
  separate payment contract.
- Public booking-payment-request intake omits guest payment classification and
  requires an external reference. Admin staff-assisted advance creation uses
  the protected staff checkout-hold contract below; authenticated walk-in
  creation continues to send its required payment method.
- Public catalog checkout creates and refreshes a server-owned checkout hold
  before proof submission. Proof is bound to the hold reference and exact
  required initial amount; customer browser state retains no private proof URL.
- `GET /public/payment-accounts` supplies uncached active receiving-account
  choices for both staff review dialogs. Both approval POSTs send
  `{paymentAccountId}` and refresh stale choices after conflicts.
- The Admin advance-booking modal loads active payment-account records and
  submits only the selected account ID to the protected staff completion route;
  the backend resolves payment method and receiving-account snapshots.
- Review and reservation payment history support nullable classification and
  saved receiving-account snapshots. Balance-proof reservation email/deadline
  fields accept null.
- Existing payment-request lookup sends only `reference`.
- Package/accommodation-type inactive PATCH and physical-unit deactivation
  confirmation include a required trimmed reason.
- Stay readiness accepts `BOOKING_REQUEST_PENDING`, `AWAITING_CONTACT` and
  `REFUND_PAYOUT_DUE` alongside the existing blockers.

## October 17 rental-equipment catalog contract

- The Admin catalog now treats every equipment type as rental equipment with a
  required positive rate and pricing mode. Category management and the stored
  rentable toggle are removed from the frontend contract.
- Type and asset administration uses direct `Types` and `Assets` sections;
  `/equipment` redirects to `/equipment/types` without calling the removed
  category resource.
- Rental issuance continues to use calculated availability `rentable` state,
  operating hours, stock, checked-in reservations, exact upfront payment, and
  the existing idempotent transaction workflow.

Revenue summary/trends/sales, booking-change/
settlement workflows, notifications, recovery and remaining public workflows
remain outside this equipment integration update; the paginated revenue
transaction report is connected below.

## Connected backend routes

### Authentication

| Method  | API route               | Frontend usage                                                   |
| ------- | ----------------------- | ---------------------------------------------------------------- |
| `POST`  | `/auth/login`           | Staff login and automatic login after a required password change |
| `POST`  | `/auth/refresh`         | Startup session restoration and one-time `401` recovery          |
| `POST`  | `/auth/logout`          | Current-session logout                                           |
| `POST`  | `/auth/change-password` | Required temporary-password replacement                          |
| `PATCH` | `/auth/me`              | Update the signed-in staff member's first and last name          |

### Staff administration and audit

| Method  | API route                   | Frontend usage                            |
| ------- | --------------------------- | ----------------------------------------- |
| `GET`   | `/users`                    | Paginated staff list, search, and filters |
| `GET`   | `/users/:id`                | Staff account details                     |
| `POST`  | `/users`                    | Create a staff account                    |
| `PATCH` | `/users/:id`                | Update name, email, or role               |
| `PATCH` | `/users/:id/status`         | Suspend or reactivate an account          |
| `POST`  | `/users/:id/reset-password` | Assign a temporary password               |
| `GET`   | `/roles`                    | Load backend-authorized role options      |
| `GET`   | `/permissions`              | Load the assignable permission catalog    |
| `PUT`   | `/roles/:key/permissions`   | Replace a role's complete permission set  |
| `GET`   | `/audit-logs`               | Audit filters, pagination, and details    |

### Public catalog

| Method | API route                                 | Frontend usage                                                      |
| ------ | ----------------------------------------- | ------------------------------------------------------------------- |
| `GET`  | `/public/accommodation-types`             | Public accommodation catalog                                        |
| `GET`  | `/public/packages`                        | Filtered and paginated active package catalog                       |
| `GET`  | `/public/packages/:slug`                  | Public package details by slug                                      |
| `GET`  | `/public/payment-accounts`                | Uncached active payment instructions and optional QR images         |
| `GET`  | `/public/packages/:slug/availability`     | Advisory date, guest, and physical-capacity check                   |
| `POST` | `/public/reservations/quote`              | Advisory quote, payment terms, and saved Manila schedule            |
| `POST` | `/public/checkout-holds`                  | Create one short-lived hold with frozen booking and amount          |
| `GET`  | `/public/checkout-holds/:reference`       | Refresh hold expiry, inventory state, frozen booking and amount     |
| `POST` | `/public/booking-payment-requests`        | Hold-bound multipart proof without payment classification           |
| `POST` | `/public/booking-payment-requests/lookup` | Reference-only request status without private proof URL persistence |

### Authenticated staff advance booking

| Method | API route                                   | Frontend usage                                                        |
| ------ | ------------------------------------------- | --------------------------------------------------------------------- |
| `POST` | `/checkout-holds/staff`                     | Start one server-owned Admin hold before the Payment step             |
| `GET`  | `/checkout-holds/staff/:reference`          | Refresh the server expiry and hold state while Payment is open        |
| `POST` | `/checkout-holds/staff/:reference/complete` | Upload proof, record the selected account payment and confirm booking |

### Accommodation administration

- `GET /accommodation-units/:id/deactivation-preview`: permission-gated booking and inventory-hold review.
- `POST /accommodation-units/:id/deactivate`: approved suggested assignments and preview token; conflicts reload the preview and require renewed approval. No direct inactive PATCH is issued.

| Method   | API route                                  | Frontend usage                                                              |
| -------- | ------------------------------------------ | --------------------------------------------------------------------------- |
| `GET`    | `/amenities`                               | Search, filter, and paginate amenities                                      |
| `POST`   | `/amenities`                               | Create an amenity                                                           |
| `PATCH`  | `/amenities/:id`                           | Edit or change amenity lifecycle                                            |
| `GET`    | `/accommodation-types`                     | Search, filter, paginate, and refresh types after mutations                 |
| `GET`    | `/accommodation-types/:id`                 | Type details and gallery refresh                                            |
| `POST`   | `/accommodation-types`                     | Create a type and report generated unit names/codes                         |
| `PATCH`  | `/accommodation-types/:id`                 | Edit details, safely increase unit totals, and report generated units       |
| `POST`   | `/accommodation-types/:id/images`          | Upload one type image                                                       |
| `PUT`    | `/accommodation-types/:id/images/order`    | Replace the complete gallery order                                          |
| `PATCH`  | `/accommodation-types/:id/images/:imageId` | Edit alt text or select a cover                                             |
| `DELETE` | `/accommodation-types/:id/images/:imageId` | Delete an image with confirmation                                           |
| `GET`    | `/accommodation-units`                     | Fresh backend search, filtering, pagination, and validated cleanliness data |
| `GET`    | `/accommodation-units/:id`                 | Physical-unit details with validated cleanliness data                       |
| `GET`    | `/accommodation-units/:id/bookings`        | Upcoming and checked-in bookings shown in the physical-unit detail modal    |
| `POST`   | `/accommodation-units`                     | Create a physical unit                                                      |
| `PATCH`  | `/accommodation-units/:id`                 | Edit unit details or operational status                                     |
| `DELETE` | `/accommodation-units/:id`                 | Permanently delete an inactive, unreferenced unit                           |

### Package administration

| Method   | API route                           | Frontend usage                                                  |
| -------- | ----------------------------------- | --------------------------------------------------------------- |
| `GET`    | `/packages`                         | Search, filter, and paginate packages                           |
| `GET`    | `/packages/:id`                     | Package details and gallery refresh                             |
| `POST`   | `/packages`                         | Create a draft package                                          |
| `PATCH`  | `/packages/:id`                     | Edit composition, pricing, and lifecycle                        |
| `POST`   | `/packages/:id/images`              | Upload one package image                                        |
| `PUT`    | `/packages/:id/images/order`        | Replace the complete gallery order                              |
| `PATCH`  | `/packages/:id/images/:imageId`     | Edit alt text or select a cover                                 |
| `DELETE` | `/packages/:id/images/:imageId`     | Delete an image with confirmation                               |
| `GET`    | `/packages/:id/price-rules`         | List seasonal rules in package details (`packages:read`)        |
| `POST`   | `/packages/:id/price-rules`         | Create a seasonal rule (`packages:update`)                      |
| `PATCH`  | `/packages/:id/price-rules/:ruleId` | Edit, deactivate, or reactivate a rule; rules are never deleted |

### Booking Extras administration

| Method  | API route             | Frontend usage                                               |
| ------- | --------------------- | ------------------------------------------------------------ |
| `GET`   | `/booking-extras`     | Search, status/package filters, pagination, and catalog list |
| `GET`   | `/booking-extras/:id` | Read-only catalog configuration details                      |
| `POST`  | `/booking-extras`     | Permission-gated creation with conditional configuration     |
| `PATCH` | `/booking-extras/:id` | Permission-gated edit and active/inactive lifecycle changes  |

### Housekeeping task queue

| Method  | API route                                    | Frontend usage                                                                                               |
| ------- | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `GET`   | `/housekeeping/tasks`                        | Permission-gated task queue with source/type filters and pagination                                          |
| `GET`   | `/housekeeping/tasks/:id`                    | Task detail with version, saved material snapshot, room requirements, unit, reservation, and staff snapshots |
| `POST`  | `/housekeeping/tasks`                        | Manual task creation with backend-generated snapshot and optional additional materials                       |
| `POST`  | `/housekeeping/tasks/:id/claim`              | Signed-in staff claim an open task                                                                           |
| `GET`   | `/housekeeping/assignees`                    | Eligible HRIS staff-profile discovery with workload and availability warnings                                |
| `PATCH` | `/housekeeping/tasks/:id/assignee`           | Authorized staff assign or unassign an open task by HRIS staff-profile ID                                    |
| `PUT`   | `/housekeeping/tasks/:id/materials`          | Replace the complete pending-task material plan                                                              |
| `PATCH` | `/housekeeping/tasks/:id/requirements`       | Administrator amendment of a pending task plan with version                                                  |
| `POST`  | `/housekeeping/tasks/:id/start-preview`      | Read-only saved-material stock and blocker preview                                                           |
| `POST`  | `/housekeeping/tasks/:id/start`              | Versioned, idempotent atomic start that issues the saved task plan; no room inspection payload               |
| `POST`  | `/housekeeping/tasks/:id/completion-preview` | Read-only outstanding-holding and blocker preview                                                            |
| `POST`  | `/housekeeping/tasks/:id/complete`           | Versioned, idempotent completion with full holding dispositions and refreshed state                          |
| `POST`  | `/housekeeping/tasks/:id/cancel`             | Versioned, idempotent cancellation with reason, dispositions, and optional admin room-readiness verification |

### Housekeeping materials

| Method  | API route                     | Frontend usage                                                                  |
| ------- | ----------------------------- | ------------------------------------------------------------------------------- |
| `GET`   | `/housekeeping/materials`     | Permission-gated catalog search, filters, pagination, and stock-state display   |
| `GET`   | `/housekeeping/materials/:id` | Read-only material detail                                                       |
| `POST`  | `/housekeeping/materials`     | Permission-gated material creation with WORK_SUPPLY or LINEN purpose            |
| `PATCH` | `/housekeeping/materials/:id` | Permission-gated catalog metadata, purpose, and active/inactive lifecycle edits |

### Housekeeping configuration

| Method  | API route                                     | Frontend usage                                                     |
| ------- | --------------------------------------------- | ------------------------------------------------------------------ |
| `GET`   | `/housekeeping/material-units`                | Discover authoritative material units for catalog forms            |
| `POST`  | `/housekeeping/material-units`                | Create a configured material unit                                  |
| `PATCH` | `/housekeeping/material-units/:id`            | Update symbol or active/inactive state of a material unit          |
| `GET`   | `/housekeeping/task-types`                    | Load task types and complete material templates                    |
| `POST`  | `/housekeeping/task-types`                    | Create a task type                                                 |
| `PATCH` | `/housekeeping/task-types/:id`                | Update task type metadata and lifecycle                            |
| `PUT`   | `/housekeeping/task-types/:id/materials`      | Replace a task-type material template, including an empty template |
| `GET`   | `/accommodation-types/:id/material-standards` | Inspect room-type material standards                               |
| `PUT`   | `/accommodation-types/:id/material-standards` | Replace room-type material standards                               |
| `GET`   | `/housekeeping/rooms/:id/inventory`           | Read-only room standards and current room stock requirements       |

### Housekeeping material movements

| Method | API route                                     | Frontend usage                                                                                             |
| ------ | --------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `GET`  | `/housekeeping/material-movements`            | Permission-gated immutable history with holding, location, room, task, actor, date, and pagination filters |
| `GET`  | `/housekeeping/material-movements/:id`        | Read-only detail with available/in-use balances and holding snapshots                                      |
| `POST` | `/housekeeping/material-movements/stock-in`   | Permission-gated available-stock receipt with a payload-bound idempotency key                              |
| `POST` | `/housekeeping/material-movements/issue`      | Permission-gated issue to a room or use location with optional task context                                |
| `POST` | `/housekeeping/material-movements/transfer`   | Permission-gated reusable-holding transfer to a destination                                                |
| `POST` | `/housekeeping/material-movements/return`     | Permission-gated partial or full holding return to available stock                                         |
| `POST` | `/housekeeping/material-movements/consume`    | Permission-gated consumable holding consumption                                                            |
| `POST` | `/housekeeping/material-movements/dispose`    | Adjust-authorized in-use holding disposal with a required reason                                           |
| `POST` | `/housekeeping/material-movements/adjustment` | Adjust-authorized available-stock correction with a required reason                                        |
| `GET`  | `/housekeeping/material-holdings`             | Paginated holding queue with origin movement, location, room, task, and material context                   |

### HRIS configuration

Catalog administration is available in the Configuration tab at `/hris`,
reached through Team under People. It uses a settings-style section menu;
`/hris/configuration` remains a compatibility entry into that tab. The existing
backend calls and mutation permissions are unchanged.

| Method  | API route                                       | Frontend usage                                                       |
| ------- | ----------------------------------------------- | -------------------------------------------------------------------- |
| `GET`   | `/hris/departments`                             | Load department configuration                                        |
| `POST`  | `/hris/departments`                             | Create a department with explicit housekeeping eligibility           |
| `PATCH` | `/hris/departments/:id`                         | Edit department lifecycle and housekeeping eligibility               |
| `GET`   | `/hris/departments/:id/managers`                | Load manager scope assignments                                       |
| `PATCH` | `/hris/departments/:id/managers`                | Assign or remove an active manager account                           |
| `GET`   | `/hris/job-titles`, `/hris/leave-types`         | Load HRIS catalog configuration                                      |
| `POST`  | `/hris/job-titles`, `/hris/leave-types`         | Create catalog records                                               |
| `PATCH` | `/hris/job-titles/:id`, `/hris/leave-types/:id` | Edit names and active lifecycle                                      |
| `GET`   | `/hris/shift-templates`                         | Load Manila shift templates                                          |
| `POST`  | `/hris/shift-templates`                         | Create a shift template                                              |
| `PATCH` | `/hris/shift-templates/:id`                     | Edit a shift template                                                |
| `GET`   | `/hris/user-options`                            | Load active manager-account options for department scope assignments |

### HRIS staff profiles

| Method  | API route               | Frontend usage                                                               |
| ------- | ----------------------- | ---------------------------------------------------------------------------- |
| `GET`   | `/staff`                | Search, filter, paginate, and display the privacy-safe staff directory       |
| `POST`  | `/staff`                | Create a personnel profile without creating credentials                      |
| `GET`   | `/staff/:id`            | Reload an authoritative profile following an optimistic-concurrency conflict |
| `PATCH` | `/staff/:id`            | Edit a profile with its current `version` and an audit `reason`              |
| `PATCH` | `/staff/:id/user`       | Link or unlink an existing login account with version and reason             |
| `POST`  | `/staff/:id/employment` | End employment or rehire with version, reason, and end date when applicable  |
| `GET`   | `/staff/:id/history`    | Load immutable personnel history for users with `staff:manage`               |

The frontend validates the versioned history response, including the recording
account's name and email, and loads it from the staff details dialog only for
users with `staff:manage`. Read-only staff viewers can still see the
privacy-scoped profile summary without requesting this route.

### HRIS roster planning

The schedule reads published duties for the selected week to detect changes to
recorded shifts. Publishing adjusted hours includes `correctionReason`; recorded
duties cannot be removed or reassigned in the frontend. All-department saves and
publishes remain separate backend operations with per-department results.
Successful departments stay completed when others fail; failed edits are retained.

| Method | API route                   | Frontend usage                                                |
| ------ | --------------------------- | ------------------------------------------------------------- |
| `GET`  | `/hris/rosters`             | Load an accessible department's Monday-to-Sunday roster draft |
| `POST` | `/hris/rosters`             | Save the complete versioned draft with shifts and day offs    |
| `POST` | `/hris/rosters/:id/publish` | Publish a saved roster revision using its current version     |

`GET /hris/rosters/:id/history` is not yet requested because its revision
response schema is not published in the current integration guide or OpenAPI.

### HRIS attendance

Team routes self-corrections through `/hris/me/attendance/:id/corrections`
when the selected staff profile is linked to the current account. Other staff
use the operational route. Returned status determines the submission notice, including auto-approved
Admin/Superadmin requests on behalf of another employee. Approved requests
display their final status and do not open a review step.
Review controls exclude both the requester and the employee concerned.

Attendance history uses the existing `GET /hris/attendance/:id/history` endpoint
with `hris:read`. The frontend validates its version, actor ID, nullable reason,
timestamp and snapshot record, then displays applied revisions separately from
correction requests. Actor names use the authenticated user and already-authorized
staff-profile reads; unavailable identities remain explicitly unavailable.
With `users:read`, unknown history actors additionally resolve through the existing
`GET /users/:id` API, deduplicated with up to four concurrent reads. Failed actor
reads retain history with a name-unavailable label. Missing snapshot fields are
distinct from explicitly null clock times and zero-minute breaks.
There is no direct admin-correction endpoint in the inspected controller; all
corrections retain the existing request/review workflow.

| Method | API route                          | Frontend usage                                             |
| ------ | ---------------------------------- | ---------------------------------------------------------- |
| `GET`  | `/hris/duties`                     | List published duties and their attendance state           |
| `GET`  | `/hris/summary`                    | Load staff-scoped attendance totals for the profile dialog |
| `POST` | `/hris/duties/:id/attendance`      | Record first attendance                                    |
| `POST` | `/hris/attendance/:id/corrections` | Submit a versioned correction proposal                     |
| `GET`  | `/hris/corrections`                | List correction requests for the selected range            |
| `POST` | `/hris/corrections/:id/review`     | Approve with optional reason; reject with required reason  |

### HRIS leave

Selecting the current account's linked staff profile uses `/hris/me/leaves`;
other staff requests use `/hris/leaves`. Admin/Superadmin delegated requests
may return Approved immediately; notices and refreshed rows reflect that result.
For other requests, notices reflect the returned status,
and self-review actions are excluded.

| Method | API route                 | Frontend usage                                                                |
| ------ | ------------------------- | ----------------------------------------------------------------------------- |
| `GET`  | `/hris/leaves`            | Filter leave requests by Manila date range, staff, and department             |
| `POST` | `/hris/leaves`            | Submit an administrative staff leave request with dates and reason            |
| `POST` | `/hris/leaves/:id/review` | Approve or reject; approval releases overlapping duties transactionally       |
| `POST` | `/hris/leaves/:id/cancel` | Administratively cancel a request with a required reason; no duty restoration |

`GET /hris/leaves/:id/history` remains unavailable pending a published
response schema.

### HRIS employee self-service

| Method | API route                             | Frontend usage                                               |
| ------ | ------------------------------------- | ------------------------------------------------------------ |
| `GET`  | `/hris/me/profile`                    | Load the authenticated employee's staff profile              |
| `GET`  | `/hris/me/summary`                    | Display own date-range attendance totals                     |
| `GET`  | `/hris/me/duties`                     | Display own published duties and attendance states           |
| `GET`  | `/hris/me/leaves`                     | List the authenticated employee's leave requests             |
| `POST` | `/hris/me/leaves`                     | Submit own leave dates and required reason                   |
| `POST` | `/hris/me/leaves/:id/withdraw`        | Withdraw a pending own leave request with an optional reason |
| `POST` | `/hris/me/attendance/:id/corrections` | Submit an own versioned attendance correction                |

### Equipment administration

| Method   | API route                              | Frontend usage                                                     |
| -------- | -------------------------------------- | ------------------------------------------------------------------ |
| `GET`    | `/equipment-types`                     | Search, filter, and paginate rental types                          |
| `GET`    | `/equipment-types/:id`                 | Rental-type details and gallery refresh                            |
| `POST`   | `/equipment-types`                     | Create an inactive rental type with required rate and pricing mode |
| `PATCH`  | `/equipment-types/:id`                 | Edit rental type, rate, pricing mode, and lifecycle                |
| `PATCH`  | `/equipment-types/:id/stock`           | Set quantity-tracked stock                                         |
| `POST`   | `/equipment-types/:id/images`          | Upload one type image                                              |
| `PUT`    | `/equipment-types/:id/images/order`    | Replace the complete gallery order                                 |
| `PATCH`  | `/equipment-types/:id/images/:imageId` | Edit alt text or select a cover                                    |
| `DELETE` | `/equipment-types/:id/images/:imageId` | Delete an image with confirmation                                  |
| `GET`    | `/equipment-assets`                    | List individually tracked rental assets                            |
| `GET`    | `/equipment-assets/:id`                | Individual asset details                                           |
| `POST`   | `/equipment-assets`                    | Create an individual rental asset                                  |
| `PATCH`  | `/equipment-assets/:id`                | Edit identity, condition, or lifecycle                             |

### Reservations and unit assignment

| Method  | API route                       | Frontend usage                                                                                                                 |
| ------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `GET`   | `/bookings`                     | Unified paginated bookings list combining reservations and unapproved booking-payment requests                                 |
| `GET`   | `/reservations`                 | Reservation-only reads retained for reservation-specific supporting flows                                                      |
| `GET`   | `/reservations/:id`             | Reservation, booking version/change status, saved Extras/pricing, schedule, lifecycle, and legacy deposit details              |
| `PATCH` | `/reservations/:id/status`      | Reservation cancellation through the booking-change preview/settlement workflow; generic confirmation/rejection is not exposed |
| `PATCH` | `/reservations/:id/notes`       | Replace or clear internal notes                                                                                                |
| `PUT`   | `/reservations/:id/assignments` | Replace the complete physical-unit assignment set                                                                              |

The frontend displays backend-owned unified booking status, reservation status,
payment balance and readiness state. The Bookings route reads `/bookings` and
uses source-qualified rows to choose reservation or payment-request actions.
It does not synthesize expiry, cancellation or payment deadlines, and the
admin contract does not read or submit removed deadline fields.

Advance creation uses the protected staff hold routes above. A successful
completion returns a confirmed reservation directly and does not enter the
payment-review queue. Walk-in creation remains a separate final-validation
flow.

Milestone 17 Phase 5 validates and renders immutable reservation `extras`, the
saved `pricing.extrasSubtotal`, full total, and effective schedule. Reservation
details do not query the current Booking Extras catalog and do not offer edits
to historical extra lines.

### Stay operations

| Method | API route                          | Frontend usage                                                                                                        |
| ------ | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/reservations/:id/stay-readiness` | Advisory readiness with editable check-in issue lines, checkout inspection lines, blockers, and non-blocking warnings |
| `POST` | `/reservations/:id/check-in`       | Permission-gated check-in with staff-edited LINEN issue quantities, including zero; open housekeeping is allowed      |
| `POST` | `/reservations/:id/check-out`      | Permission-gated checkout with usable/damaged/missing room-material inspection                                        |

### Equipment-rental operations

| Method | API route                                          | Frontend usage                                      |
| ------ | -------------------------------------------------- | --------------------------------------------------- |
| `GET`  | `/equipment-rentals`                               | Active, overdue, within-time, and returned queues   |
| `GET`  | `/equipment-rentals/availability/:equipmentTypeId` | Advisory capacity, rate, and operating-hours check  |
| `POST` | `/equipment-rentals`                               | Issue prepaid equipment to a checked-in reservation |
| `GET`  | `/equipment-rentals/:id`                           | Rental detail, assignments, charges, and payments   |
| `POST` | `/equipment-rentals/:id/return`                    | Full return with asset or quantity condition data   |
| `POST` | `/equipment-rentals/:id/charges`                   | Staff-assessed positive rental charge               |
| `POST` | `/equipment-rentals/:id/payments`                  | Full remaining-balance settlement                   |
| `POST` | `/equipment-rentals/:id/payments/:paymentId/void`  | Reasoned payment void                               |
| `POST` | `/equipment-rentals/:id/extensions`                | Rate- and due-time-aware prepaid extension          |

Every rental mutation uses a payload-bound idempotency key. A `409` refreshes
the current rental, linked stay, rate, and capacity before staff retry. Return
forms capture GOOD or DAMAGED for every individual asset, or the damaged
quantity for quantity-tracked equipment.

The retired `POST /reservations` route is not called. New customer bookings use
the payment-first booking-request workflow above.

### Guests and occupants

| Method  | API route                     | Frontend usage                                                                       |
| ------- | ----------------------------- | ------------------------------------------------------------------------------------ |
| `GET`   | `/guests`                     | Search and paginate canonical guest records                                          |
| `GET`   | `/guests/:id`                 | Guest profile and reservation history                                                |
| `PATCH` | `/guests/:id`                 | Correct canonical guest information                                                  |
| `GET`   | `/reservations/:id/occupants` | Load the reservation's full guest list, including a derived Adult/Minor label        |
| `PUT`   | `/reservations/:id/occupants` | Replace the complete guest list with required birth dates; category is not submitted |

### Payments and proof review

| Method | API route                          | Frontend usage                                                                                   |
| ------ | ---------------------------------- | ------------------------------------------------------------------------------------------------ |
| `GET`  | `/reservations/:id/payments`       | Balance, settlement obligations and transaction history                                          |
| `POST` | `/reservations/:id/payments`       | Record an externally collected payment                                                           |
| `POST` | `/payments/:id/refunds`            | Settlement-linked refund/evidence UI                                                             |
| `GET`  | `/payments/:id/evidence`           | Permission-gated private payment evidence viewer                                                 |
| `POST` | `/payments/:id/void`               | Void an incorrect payment                                                                        |
| `POST` | `/payment-refunds/:id/void`        | Void an incorrect refund                                                                         |
| `GET`  | `/payment-refunds/:id/evidence`    | Permission-gated private evidence viewer                                                         |
| `GET`  | `/payment-submissions`             | Review queue with booking-change linkage labels; pending pages matched by reservation ID locally |
| `GET`  | `/payment-submissions/:id`         | Submission details, linked-change state, and signed proof access                                 |
| `POST` | `/payment-submissions/:id/approve` | Receiving-account approval after linked-change/amount checks                                     |
| `POST` | `/payment-submissions/:id/reject`  | Reject proof with a required reason                                                              |

Ledger and proof mutations reload reservation/payment state so automatic
confirmation and assignment results come from the backend response rather than
frontend assumptions.

Private proof URLs remain temporary. Public lookup and staff detail refresh the
signed URL and its expiry rather than persisting a permanent proof URL.

### Revenue transactions

| Method | API route               | Frontend usage                                  |
| ------ | ----------------------- | ----------------------------------------------- |
| `GET`  | `/revenue/transactions` | `revenue:read` global signed transaction ledger |

The global ledger does not call the absent `/payments` collection route. It
renders receipt/refund direction, booking or rental source, signed decimal
amounts, void state, `includedInTotals`, external references and `hasEvidence`.
Private evidence contents and URLs remain outside the report response; the
details modal requests them only through the permission-gated payment/refund
evidence routes.

### Resort settings

| Method   | API route                           | Frontend usage                                                                                               |
| -------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `GET`    | `/settings`                         | Load Manila stay clocks, rental hours, booking policy, cutoff windows, payment window, and day-tour capacity |
| `PATCH`  | `/settings`                         | Submit changed current-contract fields, including protected booking policy windows                           |
| `GET`    | `/settings/payment-accounts`        | List active and inactive receiving accounts for settings                                                     |
| `POST`   | `/settings/payment-accounts`        | Create a receiving account                                                                                   |
| `PATCH`  | `/settings/payment-accounts/:id`    | Edit details, order, or active status                                                                        |
| `POST`   | `/settings/payment-accounts/:id/qr` | Upload or replace the optional public QR image                                                               |
| `DELETE` | `/settings/payment-accounts/:id/qr` | Remove the optional public QR image                                                                          |

### Payment-first booking review

| Method | API route                               | Frontend usage                                      |
| ------ | --------------------------------------- | --------------------------------------------------- |
| `GET`  | `/booking-payment-requests`             | Permission-gated staff queue with status pagination |
| `GET`  | `/booking-payment-requests/:id`         | Review details, held units, and fresh proof access  |
| `POST` | `/booking-payment-requests/:id/approve` | Confirm an eligible booking payment request         |
| `POST` | `/booking-payment-requests/:id/reject`  | Reject a pending booking payment request            |

Milestone 17 Phase 4 validates and renders the immutable
`booking.extras` snapshot, `booking.pricing.extrasSubtotal`, full booking total,
saved effective schedule and payment terms returned by the queue/detail and
mutation responses. The review UI never resolves historical extra IDs against the
live Booking Extras catalog.

## Additional documented route inventory

These route groups retain their existing inventory notes and are separate from
the connected checkout-hold flow above.

### Booking Extras catalog

Milestone 17 Phases 1 through 3 add the validated domain client, permission
keys, permission-gated navigation, catalog list/details, and create, edit, and
lifecycle workflows. The related public discovery route remains a cross-app
contract that is not used by this admin catalog workflow:

| Method | API route                | Current frontend status                                                     |
| ------ | ------------------------ | --------------------------------------------------------------------------- |
| `GET`  | `/public/booking-extras` | Active extras loaded by package type for public and staff booking selection |

### Booking-change request API boundary

The validated protected domain client and review UI cover the current staff
request contract, including fee-quote v2, payment-gated statuses, cutoff and
deadline data, saved settlements, and reservation-detail preview/decision
callers. Public booking-management routes remain documented separately.

| Method | API route                                           | Current frontend status                                               |
| ------ | --------------------------------------------------- | --------------------------------------------------------------------- |
| `GET`  | `/booking-change-requests`                          | Permission-gated v2-aware booking-change queue                        |
| `GET`  | `/booking-change-requests/:id`                      | Permission-gated detail with payment/cutoff/settlement state          |
| `POST` | `/booking-change-requests/:id/approve`              | Quoted guest-request approval with payment-gated outcome              |
| `POST` | `/booking-change-requests/:id/reject`               | Guest-request rejection and payment-blocked amendment cancellation UI |
| `POST` | `/booking-change-requests/:id/payment`              | Staff-recorded accepted payment that finalizes an awaiting amendment  |
| `POST` | `/reservations/:id/change-preview`                  | Protected reservation change preview                                  |
| `POST` | `/reservations/:id/amend`                           | Protected reservation amendment preview/submit                        |
| `POST` | `/reservations/:id/cancel`                          | Protected reservation cancellation workflow                           |
| `POST` | `/reservations/:id/revision-hold`                   | Reservation detail hold UI                                            |
| `POST` | `/reservations/:id/revision-hold/:changeId/dismiss` | Awaiting-contact hold cancellation UI in request detail               |
| `GET`  | `/reservations/:id/revisions`                       | Reservation detail immutable revision history                         |

### Housekeeping tasks and materials

Phases 1–5 add validated task, material, and movement API boundaries,
permission keys, navigation gates, unit-cleanliness response compatibility,
the non-blocking `HOUSEKEEPING_PENDING` stay-readiness warning, task lifecycle,
material catalog, and immutable movement history with idempotent mutations.

### Public reservation workflow

| Method | API route                                         | Current frontend status                                                                        |
| ------ | ------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `POST` | `/public/reservations/lookup`                     | Reference-only reservation overview and refreshed balance in `/catalog/reservation`            |
| `POST` | `/public/reservations/occupants/lookup`           | Reference-only guest list in `/catalog/reservation`                                            |
| `PUT`  | `/public/reservations/occupants`                  | Contact-email-authorized guest-list replacement with required birth dates; category is derived |
| `POST` | `/public/reservations/payment-submissions`        | Remaining-balance proof upload with stable retry identity in `/catalog/reservation`            |
| `POST` | `/public/reservations/payment-submissions/lookup` | Guest-safe proof history in `/catalog/reservation`                                             |

### Public booking management workflow

| Method | API route                                          | Current frontend status                                                                   |
| ------ | -------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `POST` | `/public/booking-management/otp`                   | OTP request in `/catalog/booking-management`                                              |
| `POST` | `/public/booking-management/otp/verify`            | OTP verification and memory-only management token in `/catalog/booking-management`        |
| `GET`  | `/public/booking-management/fee-policy`            | Server fee policy displayed before preview in `/catalog/booking-management`               |
| `POST` | `/public/booking-management/preview`               | Server-calculated amendment/cancellation preview in `/catalog/booking-management`         |
| `POST` | `/public/booking-management/requests`              | Explicit fee acknowledgement and stable retry submission in `/catalog/booking-management` |
| `GET`  | `/public/booking-management/requests`              | Guest-safe request history in `/catalog/booking-management`                               |
| `POST` | `/public/booking-management/requests/:id/withdraw` | Pending guest-request withdrawal in `/catalog/booking-management`                         |

### Retired reservation creation

| Method | API route              | Current frontend status                          |
| ------ | ---------------------- | ------------------------------------------------ |
| `POST` | `/public/reservations` | Retired with `410`; no frontend call or fallback |
| `POST` | `/reservations`        | Retired with `410`; no frontend call or fallback |

### Staff-assisted booking creation

| Method | API route                                     | Current frontend status                                                                                                                                                               |
| ------ | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST` | `/reservations/walk-ins`                      | Bookings modal; both reservation-create and payment-create permissions, today in Manila, full verified payment, selected extras, optional non-cash screenshot, safe identical retries |
| `GET`  | `/reservations/walk-ins/:id/payment-evidence` | Reservation details; optional signed evidence with both reservation-read and payment-read permissions, refreshable expiry                                                             |
| `GET`  | `/public/packages/:slug/availability`         | Automatic package discovery for staff stay-type/date/guest criteria                                                                                                                   |
| `POST` | `/public/reservations/quote`                  | Authoritative pricing/availability check for the selected package and selected extras; returned subtotal and schedule are displayed                                                   |
| `POST` | `/public/checkout-holds`                      | Phone/advance mode creates a server hold from guest details, selected extras and payment option                                                                                       |
| `POST` | `/public/booking-payment-requests`            | Phone/advance mode submits hold-bound proof; approval creates the reservation                                                                                                         |

Nullable emails are accepted for reservation contacts and guest profiles.
Walk-ins are labeled in booking rows and details. No direct unpaid advance
booking is exposed, and creating a walk-in does not register or check in guests.

### Authentication and diagnostics

| Method | API route          | Current frontend status                           |
| ------ | ------------------ | ------------------------------------------------- |
| `GET`  | `/auth/me`         | Not used; refresh restores the authenticated user |
| `POST` | `/auth/logout-all` | No “log out all devices” control                  |
| `GET`  | `/health/live`     | Manual diagnostics only                           |
| `GET`  | `/health/ready`    | Manual database-readiness diagnostics only        |

Swagger routes (`GET /docs` and `GET /docs-json`) are development references,
not application workflows.

### Remaining revenue reports

| Method | API route          | Current frontend status                   |
| ------ | ------------------ | ----------------------------------------- |
| `GET`  | `/revenue/summary` | Summary cards are not implemented         |
| `GET`  | `/revenue/trends`  | Cash-movement trends are not implemented  |
| `GET`  | `/revenue/sales`   | Completed-sales report is not implemented |

## Frontend application routes

### Connected to backend data

| Frontend route              | Integration status                                                                              |
| --------------------------- | ----------------------------------------------------------------------------------------------- |
| `/dashboard`                | Permission-aware reservation/payment overview and read-only assigned housekeeping tasks         |
| `/login`                    | Staff authentication                                                                            |
| `/change-password`          | Required password change                                                                        |
| `/staff-access`             | Staff and role administration                                                                   |
| `/audit-logs`               | Permission-guarded audit history                                                                |
| `/settings`                 | Permission-guarded resort operational settings                                                  |
| `/accommodations`           | Accommodation-type administration, galleries, and room-standard material configuration          |
| `/accommodations/types`     | Accommodation-type administration, galleries, and room-standard material configuration          |
| `/accommodations/amenities` | Amenity administration                                                                          |
| `/amenities`                | Redirect alias for accommodation amenity administration                                         |
| `/accommodations/units`     | Physical-unit administration                                                                    |
| `/packages`                 | Package administration and galleries                                                            |
| `/booking-extras`           | Booking Extras catalog list, filters, pagination, and details                                   |
| `/equipment`                | Redirect alias to Rental Equipment Types                                                        |
| `/equipment/types`          | Rental type, rate, stock, status, and gallery administration                                    |
| `/equipment/assets`         | Individually tracked rental asset administration                                                |
| `/equipment/rentals`        | Rental lifecycle, payments, returns, and extensions                                             |
| `/bookings`                 | Unified staff bookings list, source-aware review, reservations, occupants, and unit assignments |
| `/front-desk`               | Confirmed arrivals, active stays, and overdue-stay queues                                       |
| `/guests`                   | Guest directory, profiles, history, and corrections                                             |
| `/payments`                 | Payment ledger and payment-proof review                                                         |
| `/catalog`                  | Public accommodation and package browsing                                                       |
| `/catalog/packages/:slug`   | Package details, availability, quote, and payment-proof checkout                                |
| `/catalog/payment-request`  | Public payment-request lookup and state display                                                 |

`/dashboard` composes contract-backed reservation and payment queues. Its
payment-proof total comes from backend pagination metadata; unit-assignment and
balance alerts are derived only from the loaded reservation page and are
labeled as loaded-queue information rather than global metrics.

### Partially connected and honest skeleton routes

| Frontend route                | Backend capability not covered by the current guide                                                                                              |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/front-desk`                 | Stay queues and positive backend-derived tab totals are connected; the standalone Walk-in button opens the shared permission-gated booking modal |
| `/inventory`                  | Materials and material-unit catalog with authoritative balances, holdings, and permission-gated catalog edits; default Inventory page            |
| `/inventory/materials`        | Compatibility route for the material catalog workflow                                                                                            |
| `/inventory/movements`        | Permission-gated immutable movement history and independent stock operations                                                                     |
| `/housekeeping`               | Permission-gated task queue and lifecycle with source/type display, HRIS-staff assignment, and holding-aware completion                          |
| `/housekeeping/configuration` | Permission-aware task-type templates, room-type standards, and physical-unit additions are connected; saves do not issue stock                   |
| `/hris`                       | Daily HRIS workflows and Configuration catalog administration are connected; history schemas remain pending                                      |
| `/hris/configuration`         | Compatibility entry into the Configuration tab at `/hris`                                                                                        |
| `/my-hris`                    | Linked employee self-service profile, summary, and published duties are connected                                                                |

## Regression reconciliation

The Phase 11 Vitest suite verifies these frontend contract boundaries:

- one-time authentication refresh/retry and permission-based UX checks;
- removed reservation deadline fields and `EXPIRED` statuses;
- saved `Asia/Manila` timestamps and backend-provided overdue state at the
  exact scheduled departure minute;
- refreshed private-proof URLs and expiries; and
- stable idempotency keys for identical retries and new keys for changed intent.

Exact overdue calculation remains backend-owned. The frontend sends lowercase
`overdue=true` or `overdue=false`, displays the returned state, and does not
recalculate the departure boundary in browser time.

Milestone 17 regression coverage additionally verifies:

- independent `booking-extras:read`, `booking-extras:create`, and
  `booking-extras:update` UX gates;
- validated catalog records, pagination, create requests, and PATCH lifecycle
  mutations;
- immutable payment-request extra snapshots and authoritative Extras totals;
  and
- immutable reservation extra snapshots alongside the saved Manila schedule.

Housekeeping Phases 1–6 regression coverage additionally verifies:

- independent task, material-catalog, and movement-action permission gates;
- validated task, material, and immutable-movement response boundaries;
- catalog/list filter serialization and all documented movement mutation paths;
  and
- payload-bound idempotency-key reuse for an unchanged retry.

The Booking Extras catalog, payment-review snapshot display, and reservation
snapshot display are implemented. Manual verification determines whether a
workflow is marked verified; compilation alone is not treated as verification.

## Comparison rule

When comparing this file with live Swagger:

- A route in **Connected backend routes** should exist with the documented
  method, path, authentication, permission, request, and response schema.
- A route in **Contract routes not currently connected** exists in the agreed
  contract but still needs a frontend workflow.
- A backend route absent from both sections is not represented in the current
  frontend contract and should be reviewed before integration.
- Do not infer frontend support merely because a similarly named page or
  disabled control exists.

Payment UI note (2026-10-14): the all-reservations ledger uses the live
`/revenue/transactions` report and `revenue:read`; the absent `/payments`
collection route is not called. Reservation history and financial mutations
retain their existing endpoints. The two review queues apply advanced filters
to complete status/pagination reads; unsupported filter parameters are not sent
to those endpoints.

## October 24 booking-change reference display

The booking-change queue resolves visible and selected `reservationId` values through
the existing `GET /reservations/:id` integration to display `bookingReference`.
This enrichment requires `reservations:read` in addition to the queue's existing
review permission. Failed or unauthorized enrichment never blocks request review
and never substitutes the internal UUID into the reference column. Reads are
deduplicated, limited to four concurrently and cached only as reference strings
within the mounted queue. No backend route coverage was added.

Payment review queues now live at `/payment-management`; `/payments` retains
ledger views. Existing backend queue and review endpoints are unchanged.

Refund Review reuses GET `/booking-change-requests?status=APPROVED`, including
existing pagination and settlement fields, plus permitted GET reservation details.
Its optional all-time summary reuses GET `/revenue/summary` with `revenue:read`.
No dedicated bulk refund queue endpoint exists: complete queue loads traverse
approved change pages, and guest metadata uses bounded per-reservation reads.
Staff without booking-change review access see an explicit access limitation.
No API route, contract, financial calculation, or backend file is changed.

## October 30 voucher integration

- `/vouchers`: GET `/vouchers`, GET `/vouchers/:id`, POST `/vouchers` and PATCH
  `/vouchers/:id` are connected with `vouchers:read`, `vouchers:create` and
  `vouchers:update`. Voucher creation has no reason input; update, activation and
  deactivation changes may include an optional reason. No deletion/bulk generation.
- Existing staff/public quote, hold, walk-in and amendment-preview flows send
  voucher codes. Saved pricing boundaries validate line and legacy evidence.
- `/payments` Sales Summary reads server gross, discount and net booking sales;
  ledger routes and cash movements are unchanged. This supersedes earlier notes
  calling the already-connected revenue report unimplemented.
- Existing public proof rejection recovery requires a fresh quote/hold and new
  proof intent. No failed mutation is automatically retried with a new key.

Authenticated runtime mutation verification remains manual. See
`docs/VOUCHER_VERIFICATION.md` for contract findings and release steps.

## Dedicated booking detail page — November 12, 2026

`/bookings/[id]` replaces reservation detail modals opened by Bookings and Front
Desk. It reuses reservation detail/readiness, guests, payment ledger/proof, and
revision history APIs with existing permissions; no new backend contract.
Return URLs retain the originating list state. Booking-payment-request review
continues in its existing dialog until approval creates a reservation.

## Reservation additional charges (2026-11-17)

| Method | Route                                  | Frontend workflow                                                                                                        |
| ------ | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| GET    | `/reservations/:id/additional-charges` | Additional-charge history on booking Overview/Payments, gated by `reservations:update`                                   |
| POST   | `/reservations/:id/additional-charges` | Add charge for confirmed/checked-in bookings, with quantity, unit price, optional description and stable idempotency key |

The existing backend computes saved subtotals and outstanding balance. A saved
charge refreshes booking details, readiness and the embedded payment ledger;
recording its payment remains the normal reservation payment workflow. Inventory
damage recording is separate and does not automatically bill the guest. The
additional-charge decline route is not integrated in this workflow.
