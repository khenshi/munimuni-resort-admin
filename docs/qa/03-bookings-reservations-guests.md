# QA-03: Bookings, Reservations, Stay Operations, and Guests

Status: ready for manual execution

Scope source: repository state as of 2026-11-02.

This subsystem covers the unified Bookings route, reservation detail and
mutation flows, occupant registration, stay readiness and check-in/check-out,
staff advance and walk-in booking creation, and the Guests directory. Payment
receipt approval, ledger operations, refund settlement, catalog management, and
public checkout are separate subsystems. This document checks that payment
information is shown or hidden correctly at booking boundaries; it does not
replace the payment checklist.

## Test setup

### Required accounts

Use accounts with the exact permission combinations below where the backend
allows them. Reuse QA-01 accounts when possible. The UI may hide a control, but
the backend remains the authority; direct URLs and stale screens must not grant
access.

| Fixture | Permissions needed                                                       | Purpose                                                       |
| ------- | ------------------------------------------------------------------------ | ------------------------------------------------------------- |
| B-A     | `reservations:read`                                                      | Read Bookings and reservation details                         |
| B-B     | `reservations:read`, `reservations:update`                               | Add or edit internal notes                                    |
| B-C     | `reservations:read`, `reservations:cancel`                               | Preview and submit cancellation                               |
| B-D     | `reservations:read`, `reservations:amend`                                | Revision history, revision hold, and amendment entry point    |
| B-E     | `reservations:read`, `reservations:assign`                               | Physical-unit assignments                                     |
| B-F     | `reservations:read`, `reservations:check-in`                             | Stay readiness and check-in                                   |
| B-G     | `reservations:read`, `reservations:check-out`                            | Stay readiness and check-out                                  |
| B-H     | `reservations:read`, `reservations:create`, `payments:create`            | Staff advance and walk-in creation                            |
| B-I     | `guests:read`                                                            | Guest directory and occupant read-only views                  |
| B-J     | `guests:read`, `guests:update`                                           | Canonical guest profile updates                               |
| B-K     | `reservations:read`, `guests:read`, `guests:update`                      | Occupant registration edits                                   |
| B-L     | `reservations:read`, `payments:review`                                   | Booking payment-proof panel visibility and review entry point |
| B-M     | `reservations:read`, `payments:read`                                     | Walk-in payment-evidence access                               |
| B-N     | Authenticated account with none of the above                             | Permission isolation and honest empty states                  |
| B-FULL  | B-A + all relevant reservation, guest, payment, and creation permissions | End-to-end happy paths                                        |

For cancellation, amendment, assignment, check-in, check-out, and guest
changes, do not infer access from a role name. Record the exact permission set
used for the run.

### Required records

Prepare or identify backend-created records and record their references before
testing. Do not use real guest personal data.

- A confirmed day-tour reservation arriving today in Asia/Manila.
- A confirmed overnight reservation starting today and another ending today.
- A checked-in reservation with a valid active stay.
- A checked-out reservation and a cancelled reservation.
- A pending booking-payment request and a rejected request.
- Confirmed reservations with zero balance, non-zero balance, and a refund or
  payout obligation where the backend supports the state.
- Reservations with complete occupants, incomplete occupants, zero occupants,
  and more than five occupants.
- A confirmed accommodation booking with physical-unit requirements, available
  active units, inactive previously assigned units, and an overlapping/occupied
  unit where possible.
- A booking with saved extras, a saved effective schedule, a pricing breakdown,
  internal notes, and at least one revision-history entry.
- A walk-in booking with and without submitted non-cash evidence.
- A guest profile with reservation history, one with no history, and one with
  long names, long contact values, and optional address data.
- At least one empty result state for the list, calendar, occupants, guest
  directory, revision history, and payment-evidence panel.
- Enough bookings and guests to exercise more than one page and the 10/20/50
  page-size options.

### Time and browser setup

- Confirm the test system date and backend date in Asia/Manila.
- Use a desktop viewport of at least 1280 px and a mobile viewport such as
  390 x 820.
- Keep browser network tools available for confirming query parameters,
  duplicate-submission prevention, stale-response protection, and request IDs.
- Use a clean browser profile for permission cases. Use the same profile only
  when testing refresh, navigation persistence, or multi-tab behavior.
- When a test changes a record, record its booking reference and restore or
  isolate the fixture before running another case.

## Current data boundaries testers must know

These are implementation-backed boundaries, not replacement business rules:

- The Bookings list is a unified paginated response containing reservation rows
  and booking-payment-request rows. Source is selected with
  `RESERVATION`, `BOOKING_PAYMENT_REQUEST`, or `ALL`.
- List rows use server status, source, stay dates, payment fields, and booking
  reference. The browser must not recalculate authoritative totals,
  availability, balance, deadlines, or lifecycle transitions.
- Arrivals and departures queues are reservation-only and use today in
  Asia/Manila. Incomplete-guests and balance queues are derived from the
  reservation source. Assignment is the pending booking-payment-request source.
- The Bookings filter card exposes Payment status > Payment due as the visible
  entry point to the existing balance queue. It uses only positive,
  backend-reported reservation balances; booking-payment requests are excluded.
- Derived queues load the required booking pages and may load reservation
  details for occupant completeness. A visible derived count is not a promise
  of a global count beyond the loaded response contract.
- The calendar checks whether a booking stay intersects each visible day. It
  loads up to 100 items and displays a notice when more items exist than the
  calendar result can show.
- Reservation details use saved historical extras, schedule, pricing, and
  deposit/balance values. These values must not silently change because current
  package or extra configuration changed.
- Assignment replaces the complete physical-unit assignment set. The backend
  performs the final availability and overlap check.
- Stay readiness is advisory. The backend checks every requirement again when
  check-in or check-out is submitted and may reject a previously ready result.
- Check-in and check-out use the backend’s current Manila timestamp. The user
  does not enter a custom timestamp, payment, or unit assignment in these
  actions.
- Occupant PUT operations replace the complete occupant list. A finished
  reservation is read-only in the occupant panel.
- A staff advance hold is server-owned and expires according to the hold
  response. A successful advance completion creates a confirmed reservation
  directly; it is not a payment-review queue item.
- A walk-in is for today in Manila, is fully paid, and is confirmed immediately.
  It does not register occupants or check the guest in automatically.
- Canonical guest profile edits do not rewrite historical reservation snapshots.

## Route and navigation inventory

| Entry point                       | Target or result                                                                          | Expected behavior                                                                                      |
| --------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Sidebar Bookings                  | `/bookings`                                                                               | Opens the unified booking list with the default list view                                              |
| Dashboard search action           | `/bookings?action=search`                                                                 | Opens Bookings and focuses or requests focus for booking search                                        |
| Dashboard queue link              | `/bookings?queue=arrivals`, `departures`, `incomplete-guests`, `assignment`, or `balance` | Opens the matching queue and applies its queue behavior                                                |
| Notification reservation link     | `/bookings?reservationId=<id>`                                                            | Loads Bookings and opens the matching reservation detail                                               |
| Notification payment-request link | `/bookings?bookingPaymentRequestId=<id>`                                                  | Loads Bookings and opens the booking-payment review dialog when permitted                              |
| Front Desk Review                 | Current Front Desk page                                                                   | Loads the reservation by ID and opens the same reservation dialog used by Bookings, without navigation |
| Booking row View                  | Current Bookings page                                                                     | Opens reservation detail or booking-payment review according to source                                 |
| Calendar booking item             | Current Bookings calendar                                                                 | Opens the same detail/review behavior as the list row                                                  |
| Create booking                    | Current Bookings page                                                                     | Opens staff advance/walk-in creation when both create permissions exist                                |
| Reservation payment proof         | Reservation detail panel                                                                  | Opens payment-proof review when `payments:review` is present                                           |
| Walk-in evidence                  | Reservation detail panel                                                                  | Loads signed evidence when `payments:read` is present                                                  |
| Reservation amendment             | Reservation detail action                                                                 | Opens the amendment flow when `reservations:amend` is present                                          |
| Sidebar Guests                    | `/guests`                                                                                 | Opens the canonical guest directory when `guests:read` is present                                      |
| Guest row View                    | Guest detail dialog                                                                       | Loads the selected guest profile and reservation history                                               |
| Reservation guest list            | Reservation detail panel                                                                  | Reads or edits occupants according to guest permissions and reservation status                         |

## Permission and visibility checks

| Case     | Steps                                                                | Expected result                                                                                                                                                                         |
| -------- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PERM-001 | Open `/bookings` with B-A.                                           | The Bookings route loads and can read the unified booking list.                                                                                                                         |
| PERM-002 | Open `/bookings` with B-N.                                           | The route guard prevents booking data from loading and shows the permission-denied state.                                                                                               |
| PERM-003 | Open `/guests` with B-I.                                             | The guest directory loads and guest rows can be viewed.                                                                                                                                 |
| PERM-004 | Open `/guests` with B-N.                                             | The route guard prevents guest data from loading.                                                                                                                                       |
| PERM-005 | Open a reservation with B-A only.                                    | Read-only reservation sections are visible; note, cancel, amend, assignment, stay mutation, and occupant-edit controls are not exposed unless their permissions exist.                  |
| PERM-006 | Open a confirmed reservation with B-B, B-C, B-D, and B-E separately. | Each account sees only its matching action: internal notes, cancellation, amendment/history, or assignment. No unrelated action appears.                                                |
| PERM-007 | Open a confirmed reservation with B-F and then B-G.                  | The first account can see the check-in operation when eligible; the second can see check-out when eligible. Neither permission is inferred from the other.                              |
| PERM-008 | Open reservation occupants with B-I, B-K, and B-N.                   | B-I can read; B-K can edit an unfinished reservation; B-N cannot load the occupant data.                                                                                                |
| PERM-009 | Open the Guests edit dialog with B-I and B-J.                        | B-I can view only; B-J sees Correct profile and can save canonical contact changes.                                                                                                     |
| PERM-010 | Open a reservation with B-A and B-L.                                 | Payment-proof review UI is present only when `payments:review` is present. Test approval/rejection in QA-04.                                                                            |
| PERM-011 | Open a walk-in reservation with B-A, B-M, and B-A alone.             | B-M can access View payment evidence only with reservation read plus `payments:read`; B-A alone cannot use the evidence action.                                                         |
| PERM-012 | Open Bookings with B-H.                                              | Create booking is available only when both `reservations:create` and `payments:create` are present. Removing either permission hides the entry point and backend access remains denied. |

## Test cases: Bookings list and navigation

| Case     | Steps                                                                                                          | Expected result                                                                                                                                                                                             |
| -------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BOOK-001 | Open `/bookings` with B-A.                                                                                     | The page loads the unified list, shows the list view by default, and does not display a fake loading result as an empty list.                                                                               |
| BOOK-002 | Load the list with a delayed response.                                                                         | Loading state is visible; filters remain understandable; rows do not appear until the response is authoritative.                                                                                            |
| BOOK-003 | Inspect the search control.                                                                                    | Placeholder is `Reference, package, or guest`; input accepts up to 100 characters; Search submits the entered value.                                                                                        |
| BOOK-004 | Search for an exact booking reference.                                                                         | The matching row appears and the query is reflected in the request; unrelated rows are not shown as matches.                                                                                                |
| BOOK-005 | Search with leading/trailing spaces and different letter case.                                                 | The UI trims the submitted search; matching behavior follows the backend contract without creating duplicate or stale rows.                                                                                 |
| BOOK-006 | Search for a package name and a guest name.                                                                    | Rows matching the supported server search fields appear; the page does not claim a match when the backend returns none.                                                                                     |
| BOOK-007 | Submit a 100-character search and then attempt a longer value.                                                 | The input enforces its maximum without corrupting the query or layout.                                                                                                                                      |
| BOOK-008 | Select each status: All, PENDING, REJECTED, CONFIRMED, CHECKED_IN, CHECKED_OUT, and CANCELLED.                 | The selected status is sent to the list query and only matching returned rows are shown. Labels remain human-readable and status is not silently remapped.                                                  |
| BOOK-009 | Select each source: All, RESERVATION, and BOOKING_PAYMENT_REQUEST.                                             | The query uses the selected source and the source label in each row identifies the record type.                                                                                                             |
| BOOK-010 | Select All, DAY_TOUR, and OVERNIGHT booking type.                                                              | The query uses the selected type; a day tour has its same-day stay representation and an overnight booking shows its end date.                                                                              |
| BOOK-011 | Set a from date and to date around known stays.                                                                | The list filters by stay start date according to the current implementation; verify the request and returned membership rather than assuming date-range intersection.                                       |
| BOOK-012 | Set only from or only to.                                                                                      | The one-sided date filter is sent correctly and the other boundary remains unset.                                                                                                                           |
| BOOK-013 | Set a from date later than the to date.                                                                        | The UI does not silently produce an unrelated result. It either prevents submission/indicates an invalid range or sends the values and displays the backend validation error. Record the observed contract. |
| BOOK-014 | Apply several filters, move to page 2, then click Clear filters.                                               | Clear removes search, status, source, type, and dates; pagination resets to page 1 and the unfiltered list reloads.                                                                                         |
| BOOK-015 | Change page size from 10 to 20 and then 50.                                                                    | The shared pagination uses the selected size, resets to page 1 where appropriate, and displays the correct range and total.                                                                                 |
| BOOK-016 | Use Previous and Next at the first, middle, and last pages.                                                    | Buttons are disabled at boundaries; rows do not duplicate or retain rows from a previous page.                                                                                                              |
| BOOK-017 | Use a response with no rows and no filters.                                                                    | The page shows `No bookings found` with the unfiltered empty-state explanation.                                                                                                                             |
| BOOK-018 | Use a response with no rows after applying filters.                                                            | The page shows `No bookings found` and explains that the current filters can be cleared or changed.                                                                                                         |
| BOOK-019 | Make the booking list request fail with a request ID.                                                          | An error alert shows a useful message and the request ID when supplied; the page does not present the failed result as an empty list; Retry is available.                                                   |
| BOOK-020 | Click Retry after a list failure.                                                                              | The same current query is requested again and successful rows replace the error.                                                                                                                            |
| BOOK-021 | Delay an older request, change filters, and let the older response finish last.                                | The newer filter result remains visible; the stale response cannot overwrite it.                                                                                                                            |
| BOOK-022 | Inspect a reservation row.                                                                                     | It shows booking reference/source, guest/contact email, package/type, stay dates, status, payment amount/balance/state, and the correct View action.                                                        |
| BOOK-023 | Inspect a pending booking-payment-request row with B-A only.                                                   | The row remains readable, but its action says `Review permission required` rather than exposing an unauthorized review action.                                                                              |
| BOOK-024 | Inspect a pending booking-payment-request row with `payments:review`.                                          | View opens the booking-payment review dialog; it does not incorrectly open a reservation detail dialog for the request record.                                                                              |
| BOOK-025 | Click View on a reservation row.                                                                               | The reservation detail dialog opens for the selected reservation and displays its reference; another row’s data is not reused.                                                                              |
| BOOK-026 | Click a row View, close the detail, and open a different row.                                                  | The second dialog loads fresh data and does not retain notes, occupants, readiness, or actions from the first reservation.                                                                                  |
| BOOK-027 | Open `/bookings?action=search`.                                                                                | Bookings loads and the search field receives the intended focus/requested focus.                                                                                                                            |
| BOOK-028 | Open `/bookings?search=<encoded reference>` from Front Desk or Dashboard.                                      | The reference is decoded into the search input/query correctly, including spaces and reserved characters.                                                                                                   |
| BOOK-029 | Open `/bookings?queue=arrivals`, `departures`, `incomplete-guests`, `assignment`, and `balance` one at a time. | The corresponding banner/filter behavior is applied and the page does not accidentally combine a prior queue with the new one.                                                                              |
| BOOK-030 | Open an unknown queue value.                                                                                   | The page falls back to the normal unqueued list without loading an unintended queue.                                                                                                                        |
| BOOK-031 | Open `/bookings?reservationId=<valid id>`.                                                                     | Bookings loads and opens the matching reservation detail after the list/deep-link state is ready.                                                                                                           |
| BOOK-032 | Open `/bookings?reservationId=<missing or inaccessible id>`.                                                   | The user receives a clear not-found/forbidden/error state; no unrelated reservation is opened.                                                                                                              |
| BOOK-033 | Open `/bookings?bookingPaymentRequestId=<valid id>` with and without `payments:review`.                        | The permitted account opens the review dialog; the other account receives the permission-safe result and no unauthorized payment details.                                                                   |
| BOOK-034 | Choose `Payment status > Payment due` in the Bookings filter card.                                             | Only reservation rows with a positive backend-reported balance appear; the queue works with the current filters and can be cleared back to the normal unified list.                                         |

### Derived booking queues

| Case      | Steps                                                                                         | Expected result                                                                                                                                                                                                  |
| --------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| QUEUE-001 | Open `queue=arrivals` with a confirmed reservation whose saved start date is today in Manila. | The reservation appears in Arrivals; the queue is reservation-only.                                                                                                                                              |
| QUEUE-002 | Compare a reservation starting yesterday, today, and tomorrow.                                | Only the record whose saved stay start date is today belongs to Arrivals. The browser does not use the tester’s local timezone.                                                                                  |
| QUEUE-003 | Open `queue=departures` with a stay ending today.                                             | The reservation appears in Departures; a reservation ending on another Manila date does not.                                                                                                                     |
| QUEUE-004 | Open `queue=incomplete-guests` with complete and incomplete reservation details.              | Only reservations whose backend `occupantRegistration.complete` is false appear.                                                                                                                                 |
| QUEUE-005 | Include a reservation whose occupant-detail enrichment fails.                                 | The UI reports the failed enrichment or skips it according to the error contract; it must not silently label a failed read as incomplete.                                                                        |
| QUEUE-006 | Open `queue=balance` with zero-balance and non-zero-balance reservations.                     | Only reservations with a backend-reported balance greater than zero appear; decimal-safe values remain accurate.                                                                                                 |
| QUEUE-007 | Open `queue=assignment` with pending booking-payment requests and ordinary reservations.      | The queue uses booking-payment requests with pending status; ordinary reservations are excluded.                                                                                                                 |
| QUEUE-008 | Clear a queue banner.                                                                         | The queue-specific filters are removed and the normal list returns without stale queue rows.                                                                                                                     |
| QUEUE-009 | Use enough records to require more than one derived-queue page.                               | Derived queue pagination changes the visible subset without duplicating records; the displayed total matches the loaded/derived contract and is not described as a global count unless the backend provides one. |
| QUEUE-010 | Switch from a derived queue to Calendar and back to List.                                     | The selected queue/filter intent remains coherent; the view switch does not show records from an unrelated prior queue.                                                                                          |

### Calendar view

| Case    | Steps                                                                             | Expected result                                                                                                                                                     |
| ------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CAL-001 | Switch from List to Calendar.                                                     | The calendar shows the current Manila month and the active compatible filters.                                                                                      |
| CAL-002 | Click Previous month, Next month, and This month.                                 | The month label and visible days change correctly; This month returns to the current Manila month.                                                                  |
| CAL-003 | Inspect a day-tour booking.                                                       | It appears on its single stay date.                                                                                                                                 |
| CAL-004 | Inspect an overnight booking spanning several days.                               | It appears on every intersecting visible day according to its saved start and end dates.                                                                            |
| CAL-005 | Inspect today.                                                                    | Today has the current-day visual treatment; date calculations use Asia/Manila.                                                                                      |
| CAL-006 | Apply status, source, type, and date filters in Calendar.                         | Calendar results honor the active filters and visible-month intersection behavior; unrelated items are not shown.                                                   |
| CAL-007 | Apply a from/to filter that does not intersect the visible month.                 | The calendar displays no matching items or the correct empty state; it does not show a booking solely because it exists in another month.                           |
| CAL-008 | Use more than 100 matching calendar items.                                        | The calendar shows the loaded items and a clear `Showing the first ... bookings` notice instructing the tester to refine filters.                                   |
| CAL-009 | Click a calendar reservation item.                                                | The reservation detail opens for that item.                                                                                                                         |
| CAL-010 | Click a calendar booking-payment-request item with and without review permission. | The permitted account opens review; the other account sees the permission-safe action.                                                                              |
| CAL-011 | Open Calendar at a 390 x 820 viewport.                                            | The calendar can be horizontally scrolled within its intended area; day labels and booking items remain usable and the whole page does not become unusably clipped. |
| CAL-012 | Change month while a previous month request is delayed.                           | The latest selected month wins; an older response cannot replace the current calendar.                                                                              |

## Test cases: Reservation detail

| Case    | Steps                                                                             | Expected result                                                                                                                                                 |
| ------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RES-001 | Open a confirmed reservation detail.                                              | The title includes the booking reference; the dialog shows guest name, status, stay dates, balance, and the correct action area.                                |
| RES-002 | Open a walk-in reservation.                                                       | A Walk-in badge is visible and the detail identifies the booking as a walk-in without implying that it was checked in automatically.                            |
| RES-003 | Open a cancelled reservation.                                                     | The dialog says the reservation is cancelled and no longer consumes availability; active stay actions are not offered.                                          |
| RES-004 | Open a checked-in and checked-out reservation.                                    | Lifecycle status is shown accurately; only the applicable stay operation is offered.                                                                            |
| RES-005 | Open a detail request with a delayed response.                                    | Loading is visible and fields from another reservation are not displayed as current.                                                                            |
| RES-006 | Make the detail request fail with 403, 404, or 503.                               | The dialog shows the corresponding permission/not-found/temporary-failure message and a retry path where supported.                                             |
| RES-007 | Inspect the Booking section.                                                      | Status, booking version, change status, package, arrival, checkout/day-tour information, guest count, and registered/expected guest count match backend values. |
| RES-008 | Inspect Contact with and without email and special requests.                      | Name, phone, email, and special requests display; missing optional values use the documented empty representation rather than invented text.                    |
| RES-009 | Inspect saved extras.                                                             | Each saved extra shows historical name, pricing mode, unit price, quantity, and subtotal; no-extras state is explicit.                                          |
| RES-010 | Compare a reservation whose current extra catalog differs from the saved booking. | Reservation detail continues to show the saved historical extra/pricing values, not a recalculated current catalog value.                                       |
| RES-011 | Inspect saved effective schedule.                                                 | Check-in/out times and Asia/Manila timezone display from the saved schedule.                                                                                    |
| RES-012 | Inspect deposit, balance, and payment status.                                     | Total, package/entrance/extras subtotals, balance due, deposit percentage/status, and payment status match server values without floating-point drift.          |
| RES-013 | Inspect server pricing breakdown.                                                 | The saved pricing breakdown is visible and internally consistent with the backend response; the browser does not recalculate a replacement total.               |
| RES-014 | Open a detail with `payments:review`.                                             | The payment-proof panel can load pending proofs for that reservation; receipt approval/rejection belongs to QA-04.                                              |
| RES-015 | Open the same detail without `payments:review`.                                   | The payment-proof review panel is not exposed, while permitted non-review payment summary data remains governed by the API response.                            |
| RES-016 | Open a walk-in with `payments:read` and with no `payments:read`.                  | Walk-in evidence action is available only to the permitted account; no private signed URL is requested for the other account.                                   |
| RES-017 | Open a walk-in without submitted screenshot evidence.                             | The evidence panel says no payment screenshot was submitted; it does not show a broken image or fabricated link.                                                |
| RES-018 | Open a walk-in with evidence and refresh its access.                              | The signed URL/evidence expiry displays in Manila time; Refresh access obtains a current signed URL and the object link opens in a new tab when applicable.     |
| RES-019 | Inspect physical-unit requirements with no assignments.                           | Requirements and a clear no-assigned state are shown; no unit is invented.                                                                                      |
| RES-020 | Close and reopen the detail after changing the list filters.                      | The dialog opens for the selected record and the parent list remains consistent with the current filters.                                                       |
| RES-021 | Start a reservation mutation and attempt to close the dialog.                     | While a mutation or payment review is busy, closing is disabled or safely prevented; after completion the dialog can close normally.                            |
| RES-022 | Trigger a successful reservation mutation from the detail and return to the list. | The parent list/calendar cache is invalidated or refreshed; stale status, balance, notes, assignments, or occupants are not shown.                              |

## Test cases: Reservation actions

### Internal notes

| Case    | Steps                                                       | Expected result                                                                                                                                     |
| ------- | ----------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| ACT-001 | Open a reservation with B-B and choose Add notes.           | The notes editor opens with the current value or an empty field, and the 2,000-character limit is visible/enforced.                                 |
| ACT-002 | Save a normal internal note.                                | The note is trimmed and saved; `Internal notes updated.` is shown; reopening the detail displays the saved note.                                    |
| ACT-003 | Edit an existing note.                                      | The replacement value persists and the old value is no longer displayed as current.                                                                 |
| ACT-004 | Submit whitespace-only notes.                               | The value is treated as clear/null according to the current UI/API behavior; no whitespace-only note is presented as meaningful.                    |
| ACT-005 | Try more than 2,000 characters or save with a failed PATCH. | The limit prevents invalid input or the backend validation is shown; on failure the editor retains the entered value and no false success is shown. |
| ACT-006 | Open with an account without `reservations:update`.         | Add/Edit notes is not exposed and a direct unauthorized mutation is rejected by the backend.                                                        |

### Physical-unit assignments

| Case    | Steps                                                                                     | Expected result                                                                                                                          |
| ------- | ----------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| ACT-007 | Open a confirmed accommodation reservation with B-E and choose assignments.               | The dialog loads active units for each accommodation requirement type and retains existing assignments in the options.                   |
| ACT-008 | Open a non-accommodation or non-confirmed reservation.                                    | Assignment action is not offered when there are no accommodation requirements or the status is not CONFIRMED.                            |
| ACT-009 | Select fewer units than required, exactly the required count, and attempt to select more. | Selection controls allow the valid range; once a requirement quantity is full, additional options are disabled or prevented.             |
| ACT-010 | Use a requirement with no active units.                                                   | The UI clearly says no active units are available and does not create a fake selectable unit.                                            |
| ACT-011 | Retain an inactive previously assigned unit.                                              | The existing assignment remains visible/selectable for safe editing, while new inactive units are not offered as active choices.         |
| ACT-012 | Save a changed complete assignment set.                                                   | PUT replaces the complete assignment set; success says `Physical-unit assignments updated.` and the detail reflects the new assignments. |
| ACT-013 | Submit an assignment with a backend overlap/availability conflict.                        | The conflict is shown, the reservation and assignment data reload, and the UI does not claim the conflicting unit was assigned.          |
| ACT-014 | Double-click Save assignments or change selection while saving.                           | Duplicate submissions are prevented and the saved result is not applied twice.                                                           |
| ACT-015 | Use B-A without `reservations:assign`.                                                    | Assignment controls are hidden or the backend denies the action; no assignment changes occur.                                            |

### Cancellation

| Case    | Steps                                                                                          | Expected result                                                                                                                                                           |
| ------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ACT-016 | Open a CONFIRMED reservation with B-C.                                                         | Cancel booking is available; it is not offered for a cancelled, checked-in, checked-out, or otherwise ineligible status unless the backend contract explicitly allows it. |
| ACT-017 | Open cancellation and leave the internal reason or guest-facing message empty.                 | Preview is blocked and each required field is identified; no cancellation request is sent.                                                                                |
| ACT-018 | Enter a reason/message below 1 character, above 1,000 characters, and with surrounding spaces. | Length validation is enforced; valid values are trimmed or sent according to the established form behavior.                                                               |
| ACT-019 | Click Preview cancellation.                                                                    | The server preview returns the cancellation quote/token; the UI shows applied fee, maximum refund, balance due, and expiry. It does not calculate the quote locally.      |
| ACT-020 | Enter an agreed refund amount outside the server-allowed value or leave it blank.              | Submit is blocked or the backend validation is shown; the preview token is not treated as approval by itself.                                                             |
| ACT-021 | Let the preview expire, then submit.                                                           | The expired preview is rejected; the user can request a new preview and no cancellation is falsely reported.                                                              |
| ACT-022 | Submit a valid cancellation once, then double-click or retry rapidly.                          | Idempotency prevents duplicate cancellation effects; one authoritative result is shown.                                                                                   |
| ACT-023 | Submit a valid cancellation with a backend conflict.                                           | The dialog clears/requires a fresh preview, reloads the reservation, and shows the conflict; status is not changed optimistically.                                        |
| ACT-024 | Submit successfully and reopen the reservation.                                                | Status and cancellation result match the backend; availability/payment summary and list/calendar state are refreshed.                                                     |
| ACT-025 | Open cancellation without `reservations:cancel`.                                               | The action is not visible and direct access cannot submit a cancellation.                                                                                                 |

### Revision hold and amendment entry

| Case    | Steps                                                                          | Expected result                                                                                                                                                                        |
| ------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ACT-026 | Open a CONFIRMED reservation with B-D.                                         | Amendment/revision controls and View history are available according to the account permission.                                                                                        |
| ACT-027 | Open revision hold and leave either required message empty.                    | Apply is blocked; internal reason and guest-facing message are both required with the 1–1,000 character constraint.                                                                    |
| ACT-028 | Apply a valid revision hold.                                                   | The hold uses an idempotent request, preserves the current booking, marks it for guest contact, and shows `Revision hold placed.` on success.                                          |
| ACT-029 | Apply revision hold twice rapidly or after a conflict.                         | Duplicate effects are prevented; conflicts reload the reservation and do not show a false success.                                                                                     |
| ACT-030 | Open amendment on a non-CONFIRMED reservation or without `reservations:amend`. | Amendment is unavailable; the UI does not allow an unsupported lifecycle change.                                                                                                       |
| ACT-031 | Open View history with no revisions, revisions, and a failed request.          | The panel shows an explicit empty state, lists version/source/Manila time/reason and before/after data when present, or shows a retryable error.                                       |
| ACT-032 | Open amendment, close it without saving, and reopen.                           | Unsaved changes are not presented as applied; reopening starts from authoritative reservation data. Detailed amendment field behavior belongs to the amendment checklist when created. |

## Test cases: Stay readiness and check-in/check-out

| Case     | Steps                                                                                | Expected result                                                                                                                                             |
| -------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| STAY-001 | Open a CONFIRMED reservation with B-F.                                               | Stay readiness loads automatically and is labelled advisory; it includes evaluated Manila time, guest count, balance, and schedule.                         |
| STAY-002 | Open a CHECKED_IN reservation with B-G.                                              | Stay readiness offers check-out evaluation rather than check-in.                                                                                            |
| STAY-003 | Open a reservation in an ineligible status or without the relevant stay permission.  | Stay operations are absent or read-only; no readiness mutation request is sent.                                                                             |
| STAY-004 | Click Refresh readiness.                                                             | A fresh readiness request is made, the control is busy while loading, and the current reservation remains associated with the result.                       |
| STAY-005 | Use a backend-ready reservation with every requirement satisfied.                    | Ready state is visible and the applicable Check in guest or Check out guest action is enabled.                                                              |
| STAY-006 | Use a reservation with `BOOKING_REQUEST_PENDING`.                                    | Readiness is Blocked and explains that a booking request is pending; the mutation is not enabled.                                                           |
| STAY-007 | Use a reservation with `AWAITING_CONTACT` or `REFUND_PAYOUT_DUE`.                    | The specific blocker is shown; the UI does not collapse it into a generic successful-ready state.                                                           |
| STAY-008 | Use a reservation with `WRONG_STATUS` or `OUTSIDE_BOOKED_DATES`.                     | Readiness is Blocked and shows the backend blocker; the browser does not override lifecycle/date eligibility.                                               |
| STAY-009 | Test just before check-in time, during the valid window, and after the window.       | `BEFORE_CHECK_IN_TIME` or `CHECK_IN_WINDOW_ENDED` appears where returned; boundary behavior follows backend time in Manila, not the local machine timezone. |
| STAY-010 | Use incomplete occupants.                                                            | `INCOMPLETE_OCCUPANTS` appears and the check-in operation is not presented as ready.                                                                        |
| STAY-011 | Use a reservation with payment due.                                                  | `PAYMENT_DUE` appears with the backend balance/payment state; the browser does not invent a payment or allow a bypass.                                      |
| STAY-012 | Use invalid assignments, an occupied unit, or a room with an open housekeeping task. | `INVALID_ASSIGNMENTS` or `UNIT_OCCUPIED` blocks check-in; `HOUSEKEEPING_PENDING` appears as a non-blocking warning for the open task.                       |
| STAY-013 | Use outstanding rental items or rental payment.                                      | `RENTAL_ITEMS_OUTSTANDING` or `RENTAL_PAYMENT_DUE` appears and remains distinct from ordinary reservation balance.                                          |
| STAY-014 | Inspect a readiness response with multiple blockers.                                 | All returned blockers are understandable and no single blocker hides the others needed for remediation.                                                     |
| STAY-015 | Click Check in guest or Check out guest.                                             | A confirmation prompt explains that the backend uses the current Manila timestamp and that no custom time, payment, or unit assignment is entered.          |
| STAY-016 | Cancel the confirmation.                                                             | No mutation is sent and the reservation status/readiness remains unchanged.                                                                                 |
| STAY-017 | Confirm check-in once.                                                               | The control is disabled while busy; success refreshes reservation and readiness and the status becomes CHECKED_IN when the backend confirms it.             |
| STAY-018 | Confirm check-out once.                                                              | The control is disabled while busy; success refreshes reservation and readiness and the status becomes CHECKED_OUT when the backend confirms it.            |
| STAY-019 | Double-click Confirm or submit with two tabs.                                        | Duplicate submission is prevented or safely handled by backend idempotency; the UI does not show two conflicting lifecycle results.                         |
| STAY-020 | Return a 409 during check-in or check-out.                                           | The reservation/readiness reloads and the conflict message is shown; the UI does not retain an optimistic status.                                           |
| STAY-021 | Return 403, 429, and 503 for readiness or mutation.                                  | Permission, rate-limit, and temporary-service messages are distinct and actionable; no fake success is shown.                                               |
| STAY-022 | Close/reopen detail after successful check-in/out.                                   | The new status, schedule, guest count, and available actions come from a fresh reservation response.                                                        |

## Test cases: Reservation occupants

| Case    | Steps                                                                                                                        | Expected result                                                                                                                                               |
| ------- | ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OCC-001 | Open a reservation with `guests:read`.                                                                                       | Occupant panel loads from the reservation occupants endpoint and does not use a stale guest directory result.                                                 |
| OCC-002 | Open with a failed occupants request.                                                                                        | A useful error is shown with retry where supported; no empty guest list is presented as authoritative.                                                        |
| OCC-003 | Open a reservation with no occupants and expected count greater than zero.                                                   | The panel says no guests have been added/recorded, shows the registration gap, and offers Add first guest only when editing is allowed.                       |
| OCC-004 | Open a reservation with complete occupants.                                                                                  | Progress says Guest list complete and registered/expected counts match the backend.                                                                           |
| OCC-005 | Open a reservation with incomplete occupants.                                                                                | Progress says Guest information needed and the exact registered/expected counts remain visible.                                                               |
| OCC-006 | Open a reservation with more than five occupants.                                                                            | The first five are visible; Show N more and Show fewer change only the display, not the saved list.                                                           |
| OCC-007 | Open a CONFIRMED reservation with B-K and choose Edit guest list.                                                            | Editable fields open; Add another guest is unavailable once expected count is reached.                                                                        |
| OCC-008 | Open a CHECKED_IN, CHECKED_OUT, or CANCELLED reservation.                                                                    | Occupants are read-only; edit, add, remove, and save controls are unavailable.                                                                                |
| OCC-009 | Enter valid first/last names, category, optional DOB, email, and phone.                                                      | Values remain in the form with the documented maximums and are included in the complete replacement payload.                                                  |
| OCC-010 | Leave required first or last name empty, use invalid email, phone shorter than 7 or longer than 30, or name longer than 100. | Browser/form validation identifies the field and prevents an invalid save.                                                                                    |
| OCC-011 | Use a DOB/category combination that conflicts with backend validation.                                                       | The error says category and date of birth do not match or uses the backend’s equivalent; the invalid record is not treated as saved.                          |
| OCC-012 | Add guests up to expected count and attempt one more.                                                                        | Add another guest is disabled/prevented at the expected count; the form does not silently exceed the booking guest count.                                     |
| OCC-013 | Remove one occupant and save.                                                                                                | The complete list is replaced with the remaining occupants; reservation detail and readiness refresh.                                                         |
| OCC-014 | Remove all occupants where the form permits it and save.                                                                     | Observe the backend contract: either an empty list is accepted and shown as incomplete, or a clear validation error prevents it. No false success is allowed. |
| OCC-015 | Save a valid list, then double-click Save.                                                                                   | Duplicate PUTs are prevented or safely idempotent; one authoritative occupant list remains.                                                                   |
| OCC-016 | Return 403 or 404 on occupant save.                                                                                          | The UI shows permission or missing-reservation guidance, retains unsaved values where possible, and does not show success.                                    |
| OCC-017 | Refresh or reopen after a successful occupant save.                                                                          | Saved values and registration completeness come from the backend and are reflected in the readiness panel.                                                    |

## Test cases: Staff booking creation

### Entry, dates, package, extras, and quote

| Case       | Steps                                                                                | Expected result                                                                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CREATE-001 | Open Create booking with B-H.                                                        | The dialog offers Phone / advance booking and Walk-in today with their payment/confirmation descriptions.                                                        |
| CREATE-002 | Open with only `reservations:create` or only `payments:create`.                      | The Create booking entry point is hidden or backend access is denied; no partial flow is presented as usable.                                                    |
| CREATE-003 | Select Day tour and Overnight.                                                       | Day tour uses one date; Overnight exposes a departure date with a minimum after the arrival date.                                                                |
| CREATE-004 | Attempt an arrival date before today.                                                | The UI prevents it or shows backend validation; no quote or reservation is created.                                                                              |
| CREATE-005 | Select Walk-in today and attempt another date.                                       | Walk-in remains today in Asia/Manila and cannot be changed to another date.                                                                                      |
| CREATE-006 | Select an overnight departure before or equal to arrival.                            | The invalid range is blocked and no authoritative quote is accepted.                                                                                             |
| CREATE-007 | Set guest count to 1, 1,000, 0, a negative value, a decimal, and a value over 1,000. | Valid integer bounds are accepted; invalid values are blocked or rejected without a request that could create bad data.                                          |
| CREATE-008 | Load packages and availability with loading, empty, and error responses.             | Loading, no-available-package, and retryable error states are distinct; no fake package is selectable.                                                           |
| CREATE-009 | Select a package and inspect the quote.                                              | The quote comes from the authoritative quote/availability response and shows the exact amount and included values for the selected dates/guest count.            |
| CREATE-010 | Select and remove active extras.                                                     | Only active extras for the selected package type can be chosen; the quote refreshes from the server and does not use client-side total math as authority.        |
| CREATE-011 | Change stay type, dates, guest count, package, or extras after quoting.              | The prior quote is invalidated/rechecked; Continue cannot use a quote for different inputs.                                                                      |
| CREATE-012 | Cause availability or price to change before Continue.                               | The server conflict resets or refreshes quote/availability and asks the tester to review the new authoritative result; no booking is created from stale pricing. |

### Guest details and advance payment

| Case       | Steps                                                                            | Expected result                                                                                                                                                                                     |
| ---------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CREATE-013 | Continue to guest details with a ready quote.                                    | First name, last name, phone, email/special-request fields appear with the documented required/optional rules.                                                                                      |
| CREATE-014 | Submit missing name or invalid phone.                                            | Required and length validation prevents moving forward; no hold or reservation is created.                                                                                                          |
| CREATE-015 | Submit an advance booking without email.                                         | Email is required for advance booking and blocks continuation.                                                                                                                                      |
| CREATE-016 | Enter a valid email, phone, and special request at the 2,000-character boundary. | Valid values continue; values over the limit are prevented or validated without truncating silently.                                                                                                |
| CREATE-017 | Choose advance payment Full and Downpayment.                                     | Both options appear when allowed; if the quote requires full payment, Downpayment is unavailable and the reason is clear.                                                                           |
| CREATE-018 | Continue to advance payment with no active receiving account.                    | The flow stops with `Add an active receiving account before taking payment.` and does not create a hold or reservation.                                                                             |
| CREATE-019 | Start an advance payment hold.                                                   | A server-owned `STAFF-HOLD-...` hold starts, the server amount/timer is shown, and the first active receiving account is selected.                                                                  |
| CREATE-020 | Wait for the payment timer to approach expiry and refresh visibility.            | The displayed remaining time follows the server hold state; the UI does not extend the hold using a client clock.                                                                                   |
| CREATE-021 | Enter blank/overlong payment reference or omit proof.                            | Required reference/proof validation prevents completion; proof accepts only JPEG/PNG/WebP up to 5 MB.                                                                                               |
| CREATE-022 | Upload a valid proof and complete with the server-required amount.               | The completion request uses the hold and server amount; success creates a confirmed reservation directly and does not create a pending payment-review item.                                         |
| CREATE-023 | Change receiving account, reference, amount, or proof after a hold is active.    | Changed payment intent is not silently treated as the original identical retry; the UI/backend follows the hold/idempotency contract and clearly reports any new intent requirement.                |
| CREATE-024 | Retry identical hold completion after timeout or uncertain network result.       | The same details are safe to retry; the UI resolves to one authoritative reservation/result and does not duplicate the reservation.                                                                 |
| CREATE-025 | Let the hold expire or return 410.                                               | The hold is cleared, the flow returns to guest details, and Restart payment is available. No reservation is reported as created.                                                                    |
| CREATE-026 | Change date across Manila midnight or use a stale hold.                          | The quote/hold is revalidated against the current Manila date; an invalid/stale hold cannot complete silently.                                                                                      |
| CREATE-027 | Try to close the dialog during active hold/payment submission.                   | Close/cancel controls respect busy state and do not discard an in-flight completion; after completion or expiry the dialog can be safely closed/restarted according to the hold lifecycle contract. |

### Walk-in payment

| Case       | Steps                                                                               | Expected result                                                                                                                                        |
| ---------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| CREATE-028 | Choose Walk-in today and continue to payment.                                       | Payment received is the full server total and is read-only; the walk-in cannot be created as unpaid.                                                   |
| CREATE-029 | Select each payment method: CASH, BANK_TRANSFER, E_WALLET, CARD, OTHER.             | All supported methods are selectable; non-cash methods require a payment reference and support optional screenshot evidence.                           |
| CREATE-030 | Select non-cash and omit the reference; use a reference over 150 characters.        | Completion is blocked with the required/maximum validation.                                                                                            |
| CREATE-031 | Upload invalid type or a file over 5 MB as walk-in evidence.                        | The file is rejected; no walk-in is created with an invalid proof.                                                                                     |
| CREATE-032 | Complete a valid cash walk-in.                                                      | The walk-in is created for today in Manila, fully paid, and CONFIRMED immediately; it does not register occupants or check in the guest.               |
| CREATE-033 | Complete a valid non-cash walk-in with optional evidence.                           | The booking is confirmed with the full amount and selected method; evidence is available through the permitted walk-in evidence action when submitted. |
| CREATE-034 | Submit identical walk-in details twice or retry after an uncertain network result.  | Idempotency prevents duplicate reservations/payments; the final result links to one reservation.                                                       |
| CREATE-035 | Change quote inputs or cause availability/price conflict before walk-in completion. | The flow requires a fresh authoritative quote and does not create a booking from stale inputs.                                                         |
| CREATE-036 | Return 403, 409, 422, 429, 503, and uncertain network errors during creation.       | Each error is shown in plain language, no false success is shown, and retry guidance preserves safe identical retry behavior where supported.          |
| CREATE-037 | Complete either flow successfully and inspect the parent list/calendar.             | The new reservation opens in detail and Bookings list/calendar caches are invalidated or refreshed so the new record is discoverable.                  |

## Test cases: Guests directory and canonical profile

| Case      | Steps                                                                                              | Expected result                                                                                                                                                       |
| --------- | -------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GUEST-001 | Open `/guests` with B-I.                                                                           | The directory loads with search, table, page-size control, and View actions.                                                                                          |
| GUEST-002 | Load with a delayed or failed list response.                                                       | Loading and error states are distinct; Retry reloads the current query; failure is not shown as an empty directory.                                                   |
| GUEST-003 | Search by name, email, and phone.                                                                  | The query is trimmed and sent to the supported guest search; matching profiles appear without exposing unrelated profiles.                                            |
| GUEST-004 | Submit a 200-character search and attempt more.                                                    | The input enforces its maximum and the layout remains usable.                                                                                                         |
| GUEST-005 | Click Clear after a search and on an already empty search.                                         | Search resets to the default list, page resets to 1, and no stale query remains.                                                                                      |
| GUEST-006 | Use 10, 20, and 50 page sizes and navigate pages.                                                  | The selected size and range/total are correct; Previous/Next disable at boundaries and rows do not duplicate.                                                         |
| GUEST-007 | Use an empty directory response.                                                                   | The page shows the intended no-guests empty state without an unauthorized create/edit claim.                                                                          |
| GUEST-008 | Inspect rows with missing optional email/address, long names, reservations, and no reservations.   | Guest name/contact, reservation count, and last reservation Manila date or None render without layout breakage or invented values.                                    |
| GUEST-009 | Click View for a guest.                                                                            | The correct guest detail dialog loads; the View control shows busy state while loading and does not open the wrong profile.                                           |
| GUEST-010 | Inspect guest detail with and without reservation history.                                         | Email, phone, address, reservation count, and history rows display; empty history is explicit.                                                                        |
| GUEST-011 | Inspect reservation history rows.                                                                  | Booking reference, package, status, start/end dates, guest count, and total match saved backend history; dates use Manila presentation.                               |
| GUEST-012 | Open Correct profile with B-I and B-J.                                                             | B-I cannot edit; B-J sees the canonical profile editor.                                                                                                               |
| GUEST-013 | Edit valid first/last name, email, phone, and optional address with B-J.                           | Required/maximum rules are respected; blank optional email/address values map to their documented empty representation; PATCH success refreshes both detail and list. |
| GUEST-014 | Try invalid names, email, phone shorter than 7 or longer than 30, and address over 500 characters. | Validation prevents save or displays the backend error; no false success appears.                                                                                     |
| GUEST-015 | Save a profile with a backend 409 conflict.                                                        | The backend message is shown, entered values remain available where possible, and the user can resolve/retry without silently overwriting another update.             |
| GUEST-016 | Save with 403, 404, and 503 responses.                                                             | Permission, removed-profile, and temporary-failure messages are distinct; the list/detail do not show unsaved values as persisted.                                    |
| GUEST-017 | Change canonical contact information, then inspect a historical reservation snapshot.              | The guest profile reflects the canonical update while historical reservation contact/snapshot fields remain unchanged.                                                |
| GUEST-018 | Refresh the list after a successful profile update.                                                | The updated searchable name/contact appears where the backend returns it; pagination and search state remain coherent.                                                |
| GUEST-019 | Open the guest detail at a mobile viewport with long history data.                                 | The dialog remains scrollable and usable; fields/buttons are not clipped or inaccessible.                                                                             |
| GUEST-020 | Close a busy edit/detail operation or press Escape.                                                | Close/cancel follows busy-state rules; an in-flight save cannot be accidentally discarded or reported as cancelled after success.                                     |

## Business scenarios and edge cases

These scenarios are the business-state sign-off layer for this subsystem. Run
the referenced cases with records deliberately prepared in each state; a page
loading successfully is not evidence that the business scenario works.

| Scenario                                                     | Cases to run                                                                                              | Business result to verify                                                                                                                                                                                 |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Booking lifecycle from request to stay completion            | QUEUE-007, RES-003–RES-004, STAY-001–STAY-003, STAY-017–STAY-022                                          | Pending, confirmed, checked-in, checked-out, and cancelled records expose only valid next actions and refresh to the backend lifecycle state.                                                             |
| Booking is attempted with stale price or availability        | CREATE-009–CREATE-012, CREATE-035–CREATE-036                                                              | The server quote/availability result wins; stale inputs cannot create a reservation or claim a price that is no longer valid.                                                                             |
| Advance payment hold expires or completion is uncertain      | CREATE-019–CREATE-027                                                                                     | Server hold expiry, 410 handling, timer visibility, required proof, changed payment intent, identical retries, and uncertain network results do not create duplicate or phantom bookings.                 |
| Walk-in requires full payment and immediate confirmation     | CREATE-028–CREATE-037                                                                                     | Walk-ins are today in Manila, fully paid, confirmed once, and do not silently register occupants or check in the guest. Non-cash reference/evidence rules are enforced.                                   |
| Cancellation has a server-calculated fee/refund outcome      | ACT-016–ACT-025                                                                                           | Required reasons, preview expiry, agreed refund amount, duplicate submits, conflicts, status change, and resulting balance/refund state follow the backend quote and token.                               |
| Reservation cannot proceed because stay readiness is blocked | STAY-005–STAY-014                                                                                         | Pending requests, contact, refund payout, dates/times, occupants, payment, assignments, occupied units, and rental blockers prevent an unsafe check-in/out decision; open housekeeping is a warning only. |
| Physical-unit assignment races with availability             | ACT-007–ACT-015                                                                                           | Complete replacement assignments are validated against current availability; overlap/conflict does not appear as a successful assignment.                                                                 |
| Occupant list is incomplete or replaced concurrently         | QUEUE-004–QUEUE-005, OCC-003–OCC-017, CROSS-004                                                           | Registration completeness controls the applicable workflow, finished reservations are immutable, and a failed/conflicting replacement never becomes a false save.                                         |
| Guest canonical profile changes after historical booking     | GUEST-010–GUEST-018                                                                                       | Current guest contact data can be corrected without rewriting historical reservation snapshots or silently changing booking facts.                                                                        |
| Duplicate, unauthorized, or stale mutation is attempted      | PERM-005–PERM-012, ACT-006, ACT-014, ACT-022, ACT-029, STAY-019–STAY-021, CREATE-034, CROSS-007–CROSS-008 | Permission, idempotency, conflict, session-expiry, and retry behavior protect the server record and give the tester an authoritative outcome.                                                             |

## Cross-cutting checks for this subsystem

| Case      | Steps                                                                                                                         | Expected result                                                                                                                                   |
| --------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| CROSS-001 | Use keyboard only through Bookings filters, list actions, dialogs, occupant editor, booking creation, and Guests.             | Focus order is understandable; visible focus is retained; Enter/Space activates controls; Escape closes dismissible dialogs without submitting.   |
| CROSS-002 | Use a mobile viewport with long references, guest names, package names, and error messages.                                   | Content wraps or scrolls within its intended region; primary actions remain reachable; no accidental horizontal page overflow hides controls.     |
| CROSS-003 | Refresh Bookings, a reservation detail, an occupant editor, booking creation, and Guests at their major loading/error states. | Refresh either safely restores the route/list state or returns to a clear initial state; no stale mutation is claimed as saved.                   |
| CROSS-004 | Open the same reservation in two tabs and mutate notes, occupants, assignment, or lifecycle in one tab.                       | The second tab does not silently overwrite newer server data; its next refresh/retry shows the authoritative conflict or updated record.          |
| CROSS-005 | Inspect all displayed money amounts with values such as `0.10`, `10.05`, and large totals.                                    | Decimal-safe server strings render accurately; no binary floating-point artifacts or client-only total overrides appear.                          |
| CROSS-006 | Cause a failed request that includes a request ID.                                                                            | The error preserves the request ID in the visible diagnostic where the shared error contract supports it, without exposing credentials or tokens. |
| CROSS-007 | Sign out or let the session expire while a Bookings/Guests request is pending.                                                | The app does not show the protected response as current; authentication handling follows QA-01 and no mutation is retried with stale credentials. |
| CROSS-008 | Navigate away and back during an in-flight creation or mutation.                                                              | The app does not show an unconfirmed success; the tester can reconcile the server record by reference/idempotency result before retrying.         |

## Known implementation questions to resolve with product/backend owners

These are not failures by themselves. Record the agreed answer before treating
the corresponding case as a release gate:

- What is the required user-visible behavior for a from-date later than a
  to-date in the Bookings list?
- For derived queues, should the displayed total be a global backend count or
  the loaded/derived snapshot count?
- What is the intended lifecycle of an advance hold when the user closes the
  payment dialog without completing or explicitly restarting payment?
- Is an empty occupant list valid for any reservation state, or must the
  backend always require at least one occupant?
- What exact boundary defines the check-in window and the check-out readiness
  window? The browser must follow the backend result.
- Which cancellation status values remain cancellable beyond CONFIRMED, if any?
- Should an inactive previously assigned unit remain selectable for every
  assignment edit, or only for preserving an existing assignment?
- Which guest contact fields are intentionally copied into a reservation
  snapshot, and which always resolve from the canonical guest profile?
- Should a successful non-cash walk-in with no screenshot be treated as fully
  reviewable, informational only, or blocked by business policy?

## Source references

- [Project state](../PROJECT_STATE.md)
- [Architecture](../ARCHITECTURE.md)
- [Route integration status](../../ROUTE_INTEGRATION_STATUS.md)
- [`src/app/(dashboard)/bookings/page.tsx`](<../../src/app/(dashboard)/bookings/page.tsx>)
- [`src/app/(dashboard)/bookings/components/bookings-view.tsx`](<../../src/app/(dashboard)/bookings/components/bookings-view.tsx>)
- `ReservationDialog` is shared by Bookings and Front Desk in [`src/app/(dashboard)/bookings/components/reservation-dialog.tsx`](<../../src/app/(dashboard)/bookings/components/reservation-dialog.tsx>)
- [`src/app/(dashboard)/guests/page.tsx`](<../../src/app/(dashboard)/guests/page.tsx>)
- [`src/app/(dashboard)/guests/components/guests-view.tsx`](<../../src/app/(dashboard)/guests/components/guests-view.tsx>)
