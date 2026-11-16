# QA-05: Accommodations, Packages, Booking Extras, and Public Catalog

Status: ready for manual execution

Scope source: repository state as of 2026-11-02.

This subsystem covers accommodation types, physical accommodation units,
amenities, unit deactivation, package composition and lifecycle, seasonal
pricing, booking extras, and the public catalog and quote discovery flow. It
explicitly includes business scenarios and edge cases: inactive catalog
records, package capacity limits, date boundaries, price-rule overlap,
deactivation of an occupied or held unit, stale availability, and preserving
historical values after catalog changes.

Package quote results are advisory until the checkout hold or staff booking
workflow confirms the server result. Public payment-request checkout is covered
by QA-09. Staff booking creation and held-unit expiry are covered by QA-03.
Payment review, payment deadlines, refunds, and financial consequences are
covered by QA-04. Housekeeping task execution and inventory consumption are
covered by QA-07; this document verifies only the accommodation data shown by
this subsystem.

## Test setup

### Required accounts

Use accounts with exact permission combinations. The frontend may hide a
control, but the backend remains authoritative for every catalog, capacity,
pricing, lifecycle, and deactivation result.

| Fixture | Permissions needed | Purpose |
| --- | --- | --- |
| A-A | `accommodations:read` | Accommodation types, units, and amenities read-only access |
| A-B | `accommodations:create` | Create accommodation types and physical units |
| A-C | `accommodations:update` | Edit, activate, and deactivate accommodation records |
| A-D | `housekeeping:configure` | Room-standard/material configuration shown in accommodation forms |
| A-E | `housekeeping-inventory:read` | Inventory-backed room-standard context where enabled |
| P-A | `packages:read` | Package administration read-only access |
| P-B | `packages:create` | Create draft packages |
| P-C | `packages:update` | Edit, activate, deactivate, delete, and manage seasonal pricing |
| X-A | `booking-extras:read` | Booking extras read-only access |
| X-B | `booking-extras:create` | Create booking extras |
| X-C | `booking-extras:update` | Edit and activate/inactivate booking extras |
| R-A | `reservations:read` | Reservation context used in unit deactivation preview |
| R-B | `reservations:assign` | Assignment changes required by unit deactivation |
| FULL | All applicable permissions above | Full subsystem execution, including deactivation with affected bookings |
| NONE | Authenticated account with none of the above | Permission isolation and denied-state checks |
| PUBLIC | Unauthenticated browser | Public catalog, package detail, availability, and quote discovery |

`accommodations:update` unit deactivation also checks the reservation read and
assignment permissions in the current UI. Run deactivation cases with FULL and
with those permissions removed separately. Do not infer a business rule from a
hidden button; record the backend response if an API request is made directly.

### Required records

Create or identify backend records and record their IDs, slugs, codes, and
references before testing. Do not use real guest data or production images.

- Accommodation types with one and multiple active units, different maximum
  guest capacities, amenities, images, and descriptions.
- An inactive accommodation type with no active units, an inactive type with
  inactive units, and a type referenced by an active package.
- Physical units in `ACTIVE`, `INACTIVE`, and `MAINTENANCE` status. Include
  clean, dirty, and cleaning housekeeping states; an open checkout/manual task;
  a unit with a current checked-in occupant; a unit assigned to a future
  reservation; and a unit held by a pending payment request.
- At least one deactivation candidate with a compatible suggested replacement,
  one with no replacement, one with a catalog minimum-unit blocker, and one
  with a checked-in occupant.
- Active and inactive amenities, including an amenity assigned to a type.
- Draft, active, and inactive day-tour packages; include per-person and fixed
  day-tour pricing, included guests, inclusions, images, and accommodation
  requirements.
- An overnight package with requirements and a maximum guest count; include a
  package whose requested capacity is greater than the active room capacity.
- Packages with active and inactive weekday/date-range seasonal rules,
  overlapping rules, open-ended rules if supported by the fixture, and a rule
  that crosses a month or year boundary.
- Booking extras using `FLAT`, `PER_GUEST`, `PER_NIGHT`, and `PER_QUANTITY`,
  with day-tour, overnight, and both package-type applicability. Include a
  quantity-limited extra and a valid overnight-only early-check-in extra.
- A public catalog with multiple pages, no active packages, an active package
  with no package image but an accommodation cover image, and a package with
  no cover image anywhere.

### Time, browser, and evidence setup

- Confirm backend date/time behavior in Asia/Manila. Use today, yesterday,
  tomorrow, a month boundary, a year boundary, and an overnight stay whose
  checkout date is the following day.
- Use desktop width at least 1280 px and a mobile viewport such as 390 x 820.
- Keep network tools available to inspect request payloads, response IDs,
  retry behavior, stale data, and whether a quote or hold was actually created.
- Use disposable JPEG, PNG, and WebP images under and over the documented size
  limit. Never upload real guest or resort-identifying material.
- For each mutation, record the server-side ID and reload the affected list or
  detail view. A toast is not proof that the catalog, capacity, or price was
  saved.

## Current subsystem boundaries

These are repository-derived boundaries for this release. If the backend
contract or product policy differs, update the expected result and cite that
source in the test record.

- `/accommodations` and `/accommodations/types` render the accommodation type
  administration view. `/accommodations/units` renders physical units and
  `/accommodations/amenities` renders amenities. The section navigation links
  back to `/accommodations`, not to a separate type-only URL.
- Public catalog endpoints expose active accommodation types and active
  packages only. Admin drafts, inactive packages, inactive accommodation
  types, and inactive extras must not appear in public discovery.
- A new accommodation type creates generated physical units and is reported by
  the UI as inactive. Activation requires at least one active physical unit.
  Increasing unit count provisions additional units; lowering the requested
  count does not automatically delete existing units.
- Unit status is physical inventory state. Deactivating a unit is a separate
  preview/confirmation workflow. It may require individually selected
  replacements for reservations or pending booking holds, and the backend
  rechecks the preview before final confirmation.
- Package creation starts as a draft. Overnight packages require compatible
  accommodation requirements and their maximum guest count cannot exceed the
  combined configured room capacity. Package activation remains backend
  authoritative.
- Seasonal pricing uses inclusive start and end dates in the UI. The API
  represents the exclusive end boundary as needed. Rules are deactivated or
  replaced; they are not silently deleted. Active overlapping rules require an
  explicit replacement confirmation.
- Booking extras apply to selected package types and can affect quote pricing.
  Early check-in is overnight-only and requires a valid local time. Inactive
  extras disappear from future public discovery; saved payment requests and
  reservations retain their historical values.
- Availability and quote responses are advisory and date-specific. The server
  returns the authoritative package, entrance, extra, total, payment terms,
  capacity, and Manila schedule values. The browser must not be treated as the
  source of truth for totals or availability.

## Route and navigation inventory

| Entry point | Target/result | Expected behavior |
| --- | --- | --- |
| Accommodation administration | `/accommodations` | Opens accommodation types and the section navigation |
| Accommodation types alias | `/accommodations/types` | Opens the same accommodation type view and preserves access guard |
| Physical units | `/accommodations/units` | Opens physical unit list, filters, details, lifecycle, and deactivation actions |
| Amenities | `/accommodations/amenities` | Opens amenity list, search/filter, create/edit, and active-state actions |
| Packages | `/packages` | Opens package administration with Packages and Seasonal pricing tabs |
| Booking extras | `/booking-extras` | Opens booking-extra administration |
| Public catalog | `/catalog` | Opens active accommodation and package discovery without authentication |
| Public package detail | `/catalog/packages/<slug>` | Opens the selected active package, or a safe unavailable state for an invalid/inactive slug |
| Public payment request | `/catalog/payment-request` | Boundary link only; full payment-request lookup is QA-09 |
| Public reservation | `/catalog/reservation` | Boundary link only; full reservation follow-up is QA-09 |
| Public booking management | `/catalog/booking-management` | Boundary link only; full management workflow is QA-09 |
| Staff package picker | Booking create flow | Uses the same active package/availability/quote contract; full booking cases are QA-03 |

## Permission and access checks

| Case | Steps | Expected result |
| --- | --- | --- |
| ACCESS-001 | Open `/accommodations` with A-A. | Types list loads; create/edit/status controls are absent when their update permissions are missing. |
| ACCESS-002 | Open `/accommodations/types` with A-A. | The same types view loads; no duplicate or divergent type data is shown. |
| ACCESS-003 | Open `/accommodations/units` with A-A. | Units list and read-only details load; create/edit/status actions are unavailable. |
| ACCESS-004 | Open `/accommodations/amenities` with A-A. | Amenities list and read-only view load; create/edit/status actions are unavailable. |
| ACCESS-005 | Open any accommodation route with NONE. | The permission guard denies access and no accommodation data request is treated as successful. |
| ACCESS-006 | Open `/packages` with P-A. | Packages and seasonal pricing are readable; create/edit/lifecycle controls are unavailable. |
| ACCESS-007 | Open `/packages` without `packages:read`. | The route is denied and package names, prices, requirements, and seasonal rules are not exposed. |
| ACCESS-008 | Open `/booking-extras` with X-A. | The list and details are readable; create/edit/status controls are unavailable. |
| ACCESS-009 | Open `/booking-extras` without `booking-extras:read`. | The route is denied and no extras catalog data is exposed. |
| ACCESS-010 | Add A-B without A-C. | Create controls appear only for create-capable records; edit, lifecycle, and deactivation controls remain unavailable. |
| ACCESS-011 | Add A-C without A-B. | Existing accommodation records can be edited according to backend rules; create controls remain unavailable. |
| ACCESS-012 | Add P-B without P-C. | Draft package creation is available; edit, activation, seasonal pricing, and deletion controls remain unavailable. |
| ACCESS-013 | Add X-B without X-C. | Booking-extra creation is available; edit and active-state controls remain unavailable. |
| ACCESS-014 | Open unit deactivation with A-C but without R-A or R-B. | The UI does not falsely present a complete reassignment workflow; the backend denies or limits the operation safely. |
| ACCESS-015 | Remove a permission in another session while a form or deactivation preview is open, then submit. | The mutation is rejected safely; no false success notice or stale successful state is shown. |
| ACCESS-016 | Switch accounts in the same browser after loading lists, dialogs, and public quote state. | User-specific permissions, private admin data, and in-flight mutations do not leak to the next account. |

## Navigation and shared list behavior

| Case | Steps | Expected result |
| --- | --- | --- |
| NAV-001 | Use the accommodation section links from `/accommodations`. | Types, Physical units, and Amenities links go to the documented routes and mark only the current section as active. |
| NAV-002 | Refresh each accommodation route directly. | The route reloads without requiring navigation from the dashboard and retains its permission boundary. |
| NAV-003 | Use browser Back and Forward across the three accommodation sections. | The correct section, list state, and route render without mixing data from another section. |
| NAV-004 | Open `/packages` and switch between Packages and Seasonal pricing. | The correct local tab content appears; changing tabs does not submit or mutate a package. |
| NAV-005 | Refresh the Packages tab and Seasonal pricing tab. | The selected tab behavior is consistent with the current route implementation and does not show stale content as current. |
| NAV-006 | Open a package detail/edit dialog, close it with Cancel or Escape, and reopen it. | Unsaved form values are discarded unless the user saved them; reopening reads current server data. |
| NAV-007 | Open an accommodation or extra detail dialog, close it, and reopen it after another user changes the record. | The reopened detail fetch reflects the current server record rather than the old list snapshot. |
| NAV-008 | Apply each search field with leading/trailing spaces and an empty value. | Search submits the trimmed value; clearing search returns the unfiltered list. |
| NAV-009 | Search with no matches. | The page shows a no-results state that identifies active filters and does not claim there are no records globally. |
| NAV-010 | Change a status/type filter while on page 2 or later. | The page resets to page 1 and results match the new filter. |
| NAV-011 | Change page size from the available pagination controls. | The page resets appropriately, requests the new limit, and displays correct total/page information. |
| NAV-012 | Use Previous, Next, and direct page controls at the first and last page. | Disabled controls cannot move outside the available range; the displayed total remains server-provided. |
| NAV-013 | Trigger a list request failure, then use Retry. | Error state is visible, no fake rows are shown, and Retry reloads the current filters/page. |
| NAV-014 | Narrow the browser to mobile width and scroll a list horizontally if needed. | Headers, sticky actions, dialogs, filters, and pagination remain usable without hidden destructive controls. |
| NAV-015 | Reload after a successful create, edit, status change, image change, or deletion. | The result persists or is absent exactly as the backend reports; a success toast is not the only evidence. |

## Accommodation types and gallery

| Case | Steps | Expected result |
| --- | --- | --- |
| TYPE-001 | With A-B, open `/accommodations` and select Add accommodation type. | The create dialog opens with required name, maximum guests, unit generation, amenities, and optional image/room-standard fields. |
| TYPE-002 | Submit the create form with required values, one unit, and no optional values. | The type and generated physical unit are created according to the server response; the UI reports the generated unit code/name. |
| TYPE-003 | Reload after TYPE-002 and inspect status and unit count. | The type is shown as inactive as indicated by the current UI, with the generated unit count and IDs preserved. |
| TYPE-004 | Create a type with multiple generated units and a code prefix. | All generated units have distinct server IDs and codes/names following the backend generation contract. |
| TYPE-005 | Create a type with a blank name, blank max guests, zero, negative, decimal, and an excessive guest count. | Client or backend validation prevents invalid values; the error identifies the field and no partial type is created. |
| TYPE-006 | Enter names, descriptions, and code prefixes at their documented maximum lengths, then one character beyond. | Boundary values can be submitted; over-limit values are blocked or rejected without truncating into a different value. |
| TYPE-007 | Create a type using duplicate or conflicting names/prefixes. | The backend conflict is shown as an error; no duplicate type or ambiguous generated unit set is presented as successful. |
| TYPE-008 | Select active and inactive amenities during type creation. | The form displays the available choices according to the backend contract; saved amenity associations match the server response. |
| TYPE-009 | Create a type with images including cover, alt text, multiple positions, and a failed upload. | Successful images save with metadata; failed images are identified and can be retried without recreating the type. |
| TYPE-010 | Upload an unsupported, oversized, corrupt, and empty image file. | Each invalid file fails safely with a useful error; other valid uploads and the type record are not duplicated. |
| TYPE-011 | Retry only failed initial images after a partial upload. | Already uploaded images are not uploaded a second time; only failed files retry. |
| TYPE-012 | Set two initial images as cover images. | The backend/UI resolves one cover deterministically; no duplicate cover state is presented as authoritative. |
| TYPE-013 | Open a type from the list using Details. | Details show status, capacity, active/total units, amenities, description, and gallery data from the server. |
| TYPE-014 | Edit name, description, maximum guests, amenities, and images. | Changed fields persist; unchanged fields remain unchanged; the type list reflects the updated cover and counts. |
| TYPE-015 | Submit an edit without changing any field. | The UI reports that no details changed or otherwise avoids a meaningless mutation. |
| TYPE-016 | Reduce the requested generated unit count below the existing count. | The form rejects the reduction and explains that existing physical units are not removed automatically. |
| TYPE-017 | Increase the requested unit count. | Additional units are provisioned; existing units retain their IDs, names, codes, status, history, and assignments. |
| TYPE-018 | Increase unit count with a code prefix that would collide with existing codes. | The backend rejects or resolves the conflict explicitly; no duplicate physical unit code is silently created. |
| TYPE-019 | Edit a type while another user changes it. | The backend conflict or latest authoritative result is shown; the UI does not overwrite unseen changes without an explicit retry. |
| TYPE-020 | Activate a type with at least one active physical unit. | Activation succeeds if all backend rules pass; the type becomes eligible for public/package configuration as applicable. |
| TYPE-021 | Attempt to activate a type with zero active units. | Activation is blocked with the current “needs at least one active physical unit” behavior. |
| TYPE-022 | Deactivate a type with no active package dependency. | A confirmation dialog appears; after confirmation the type becomes inactive and is removed from public active accommodation discovery. |
| TYPE-023 | Attempt to deactivate a type referenced by an active package or required minimum. | The backend blocks the change or returns the dependency message; the UI does not claim it was deactivated. |
| TYPE-024 | Cancel activation/deactivation. | No status mutation occurs and the list/detail still shows the original status after reload. |
| TYPE-025 | Deactivate a type with active and inactive units. | The type-level status change follows the backend contract; unit statuses are not silently changed unless the backend explicitly returns that result. |
| TYPE-026 | Open Delete permanently for an inactive, unreferenced type, then cancel. | The delete warning is explicit and Cancel leaves the type intact. |
| TYPE-027 | Delete an inactive, unreferenced type and reload the list. | The type and only its deletable generated records are removed according to the backend response. |
| TYPE-028 | Attempt to delete an active type or a type with package/unit/history references. | The action is unavailable or rejected; the error explains the blocking dependency and no data is silently removed. |
| TYPE-029 | Open the type form without `housekeeping:configure`. | Room-standard/material configuration is hidden or unavailable while ordinary accommodation fields remain usable. |
| TYPE-030 | Open the type form with A-D and configure valid room standards/materials. | The configuration saves through its supported workflow and is visible after reload without duplicating the accommodation type. |
| TYPE-031 | Submit invalid or incomplete room-standard/material configuration. | The standard-specific error is shown; the type remains intact and a retry does not duplicate prior successful configuration. |
| TYPE-032 | Upload, reorder, edit alt text, choose a cover, delete, and reload type images. | Each supported gallery operation persists; cover selection is reflected in list cards and public accommodation/package fallback images. |
| TYPE-033 | Delete the current cover image while another image remains. | The remaining cover-selection behavior is deterministic and the UI does not display a broken deleted-image URL. |
| TYPE-034 | Load a type with no images, an image missing alt text, and an image URL that fails. | Placeholder/fallback behavior is usable; image failure does not block type data or make an inactive record appear active. |
| TYPE-035 | Request a type detail for an ID deleted by another user. | The error is clear, the dialog closes or offers retry safely, and no stale details are presented as current. |

## Physical units and deactivation

| Case | Steps | Expected result |
| --- | --- | --- |
| UNIT-001 | Open `/accommodations/units` with A-A. | The table shows code, name, accommodation type, status, housekeeping summary, filters, pagination, and permitted details actions. |
| UNIT-002 | Search by exact code, partial code, name, mixed case, and surrounding spaces. | Results match the backend search behavior and the submitted value is trimmed; unrelated units are not shown. |
| UNIT-003 | Filter by accommodation type and by `ACTIVE`, `INACTIVE`, and `MAINTENANCE`. | Each filter returns only the requested server status/type; changing filters resets pagination. |
| UNIT-004 | Load units while the accommodation-type options request fails. | The list error is visible; Add physical unit is disabled rather than opening a form with missing type choices. |
| UNIT-005 | With A-B, create an active physical unit for an existing type. | The unit is created with a server ID and appears in the correct type/status filter. |
| UNIT-006 | Create a unit with inactive type, blank type, blank code/name, duplicate code, and excessive field lengths. | Invalid or conflicting submissions are blocked/rejected; no partial unit is created. |
| UNIT-007 | Create a unit with lower-case and mixed-case code. | The saved code follows the backend normalization contract, documented by the form as uppercase. |
| UNIT-008 | Create a unit initially as `INACTIVE` and as `MAINTENANCE`. | The selected initial status persists; the unit is not treated as public availability merely because it exists. |
| UNIT-009 | Edit a unit description, name, code, and accommodation type one at a time. | Each supported change persists; the new type and capacity shown in details come from the server. |
| UNIT-010 | Submit a unit edit without changing anything. | The form reports no physical unit details changed and makes no unnecessary mutation. |
| UNIT-011 | Move a unit to another accommodation type with different capacity while it has no assignments. | The backend allows or rejects the move according to its contract; if allowed, package/type capacity views update after reload. |
| UNIT-012 | Attempt to move a unit with active reservations, holds, maintenance, or audit references. | The backend prevents an unsafe move or reports the dependency; existing assignment/history is not silently detached. |
| UNIT-013 | Open unit Details for active, inactive, and maintenance units. | Details show code, ID, status, name, housekeeping state/task, type, capacity, and description. |
| UNIT-014 | Open Details with and without update permission. | Update actions, including permanent deletion where eligible, follow the permission boundary. |
| UNIT-015 | Change an active unit to `MAINTENANCE`. | The unit status changes only if allowed and becomes unavailable for package availability as dictated by backend capacity rules. |
| UNIT-016 | Change a maintenance or inactive unit to `ACTIVE`. | The status mutation follows backend eligibility; active counts and downstream availability refresh after reload. |
| UNIT-017 | Attempt a direct status change to `INACTIVE` for a unit that needs deactivation review. | The UI routes through the deactivation preview/confirmation workflow rather than silently issuing an unsafe direct change. |
| UNIT-018 | Cancel a unit status dialog before saving. | The unit status and active count do not change. |
| UNIT-019 | Open deactivation preview for a unit with no affected reservations or pending holds. | The preview shows the unit, no affected assignments, reason/approval controls, and allows confirmation only when all required inputs are valid. |
| UNIT-020 | Leave deactivation reason blank or whitespace-only. | Confirm deactivation is disabled or no request is sent. |
| UNIT-021 | Enter a deactivation reason at 1,000 characters and then over 1,000 characters. | The maximum valid reason is accepted; over-limit input is blocked/rejected and does not create a partial deactivation. |
| UNIT-022 | Leave the approval checkbox unchecked. | Confirmation remains unavailable even when there are no affected assignments. |
| UNIT-023 | Preview a unit with a future reservation assigned. | The reservation reference, dates, status, required capacity, and compatible suggested replacement are shown; each replacement must be selected explicitly. |
| UNIT-024 | Preview a unit with a pending payment-request hold. | The pending booking reference/status and held assignment are shown separately from a confirmed reservation, with a compatible replacement choice where available. |
| UNIT-025 | Preview a unit with multiple affected reservations/holds. | Every assignment appears, every required replacement is independently selected, and the final request includes the complete selected plan. |
| UNIT-026 | Change one suggested replacement to another compatible unit. | The changed selection is retained, approval is reset if required, and only the selected replacement is submitted for that assignment. |
| UNIT-027 | Leave one replacement unselected. | Confirmation is disabled or rejected; no partial reassignment/deactivation is reported as successful. |
| UNIT-028 | Preview a unit with a checked-in occupant. | The checked-in blocker is prominent, the unit cannot be deactivated, and the UI directs the tester to resolve the stay through the proper workflow. |
| UNIT-029 | Preview a unit with a catalog minimum-unit blocker. | The catalog blocker explains that the minimum active units required by the type/package must be preserved; confirmation is unavailable. |
| UNIT-030 | Preview a unit with an unresolved assignment or no suggested replacement. | The blocker is explicit and the unit cannot be confirmed until the assignment is resolved manually or the preview changes. |
| UNIT-031 | Refresh the deactivation preview after another user books or releases a unit. | Old selections and approval are cleared; the new preview is authoritative and must be reviewed again. |
| UNIT-032 | Confirm a valid deactivation with no affected assignments. | The unit becomes inactive, the active-unit count refreshes, a success notice appears, and dependent lists receive the current state. |
| UNIT-033 | Confirm a valid deactivation with selected replacements. | Reassignments and unit deactivation occur as one backend-authoritative operation, or the operation fails without claiming completion. |
| UNIT-034 | Make an affected replacement unavailable between preview and confirmation. | The backend rejects the stale plan, the UI shows any request/assignment IDs, reloads the preview, clears approval, and does not retry automatically. |
| UNIT-035 | Double-click Confirm deactivation or submit while saving. | Only one mutation is sent; the controls are disabled while saving and no duplicate audit/deactivation result appears. |
| UNIT-036 | Close the deactivation dialog while saving, refresh the page, or navigate away. | The UI does not claim cancellation if the request was already sent; after reload the server state is shown. |
| UNIT-037 | Open a deactivated or maintenance unit and delete permanently, then cancel. | Delete is offered only for a non-active unit; Cancel preserves it. |
| UNIT-038 | Delete an eligible inactive/unreferenced unit and then try to open its old URL/detail. | The list removes it; the old detail returns a safe not-found/error state and no stale unit can be edited. |
| UNIT-039 | Attempt to delete an active unit or a unit with references. | The action is unavailable or rejected; the unit and its history/assignments remain intact. |
| UNIT-040 | Trigger a unit list or detail 403, 404, 409, 429, and 503 response. | The UI shows an appropriate error, preserves no false mutation, and offers retry/refresh where the operation can safely be repeated. |
| UNIT-041 | Verify a deactivation from a reservation/held-unit screen in another tab. | The supported refresh signal updates mounted reservation/hold views without exposing payment details or stale unit assignment. |

## Amenities

| Case | Steps | Expected result |
| --- | --- | --- |
| AMEN-001 | Open `/accommodations/amenities` with A-A. | The list, search, active filter, status, and pagination load. |
| AMEN-002 | Search exact, partial, mixed-case, whitespace, and no-match amenity names. | Results follow server search behavior; no-match state identifies the filter and does not imply deletion. |
| AMEN-003 | Filter all, active, and inactive amenities. | Each result has the matching `isActive` state and pagination resets when the filter changes. |
| AMEN-004 | Create an amenity with a valid name and optional description. | The amenity appears with the saved name/description and active state returned by the backend. |
| AMEN-005 | Submit blank, whitespace-only, maximum-length, over-limit, and duplicate amenity values. | Invalid values are blocked/rejected; duplicate/conflict behavior is explicit and no duplicate row is shown as successful. |
| AMEN-006 | Edit only the name, only the description, and clear the optional description. | Each change persists; clearing description is represented as empty/null according to the API. |
| AMEN-007 | Submit an edit without changes. | The UI reports no amenity details changed and does not send a meaningless update. |
| AMEN-008 | Activate an inactive amenity. | The confirmation explains it will be available for accommodation-type configuration; after save it is active. |
| AMEN-009 | Deactivate an active amenity assigned to a type. | The amenity becomes unavailable for future configuration while existing type associations follow the backend contract; no unrelated association is silently removed. |
| AMEN-010 | Cancel create, edit, and active-state dialogs. | No mutation occurs and the prior row remains unchanged after reload. |
| AMEN-011 | Attempt an amenity mutation with a permission removed or a stale record. | The backend rejects it safely and the UI shows the error without a false success notice. |
| AMEN-012 | Use amenities while creating/editing a type in another tab, then deactivate one. | The type form refreshes or receives a clear stale-choice error; it cannot save an unavailable amenity as if it were current. |

## Packages and package lifecycle

| Case | Steps | Expected result |
| --- | --- | --- |
| PKG-001 | Open `/packages` with P-A. | Package list loads with search, type/status filters, pagination, Packages/Seasonal pricing tabs, and read-only actions. |
| PKG-002 | Search by package name and package code with case/whitespace variations. | Results match the supported search behavior and are trimmed. |
| PKG-003 | Filter all, day-tour, overnight, draft, active, and inactive packages. | Each result matches both requested type/status values; changing filters resets pagination. |
| PKG-004 | Open package details for draft, active, and inactive packages. | Details show status, code, type, pricing, guest coverage, descriptions, inclusions, requirements, and gallery from the server. |
| PKG-005 | With P-B, create a minimal day-tour per-person package. | The package is created as a draft; the server ID/slug is retained and the draft appears in admin. |
| PKG-006 | Create a day-tour fixed-price package with included guests. | The included guest count is saved and displayed as package coverage; quote behavior uses the server pricing contract. |
| PKG-007 | Create an overnight package with valid requirements and maximum guests. | The package is created as a draft with fixed pricing and selected accommodation quantities. |
| PKG-008 | Change package type from day tour to overnight and inspect pricing fields. | Overnight behavior uses fixed pricing, requires maximum guests and accommodation requirements, and does not leave incompatible day-tour fields authoritative. |
| PKG-009 | Submit blank, over-limit, malformed, duplicate, and whitespace-only package name/slug values. | Validation prevents invalid records; slug/name conflicts are shown without creating a second package. |
| PKG-010 | Enter zero, negative, three-decimal, comma-formatted, very large, and valid two-decimal prices. | Only a positive valid money value with the documented precision is accepted; saved money remains decimal-safe. |
| PKG-011 | Enter maximum guest and included guest boundaries at 1, 100, 0, negative, decimal, and over 100. | Valid range is enforced; invalid values do not create or update a package. |
| PKG-012 | Create a day-tour with no accommodation requirement. | The package saves as a draft if the backend permits day tours without rooms; no fake room requirement is added. |
| PKG-013 | Create an overnight package with no accommodation requirement. | The form blocks submission with the overnight requirement error. |
| PKG-014 | Select inactive or zero-active-unit accommodation types in package requirements. | They are disabled/unavailable or the backend rejects them; an inactive/empty type is not saved as an active package dependency. |
| PKG-015 | Set a requirement quantity to zero, one, the active-unit maximum, and one above the maximum. | Zero removes the requirement; allowed quantities save; over-limit quantities are blocked with the type-specific capacity message. |
| PKG-016 | Set overnight maximum guests exactly equal to combined room capacity. | The capacity boundary is accepted if all other rules pass. |
| PKG-017 | Set overnight maximum guests one above combined room capacity. | The form blocks save and identifies both maximum guests and requirements as the conflicting fields. |
| PKG-018 | Reduce active units after a package requirement has been configured. | The package is not silently rewritten; activation/availability returns the authoritative dependency/capacity error. |
| PKG-019 | Edit package details, pricing, requirements, descriptions, inclusions, and guest limits. | Changes persist and package details/list reflect the server response. |
| PKG-020 | Edit a package with no changes. | No meaningless update is sent or the backend safely reports no changes. |
| PKG-021 | Enter zero, one, 100, 101, and overlong inclusion lines. | Inclusions accept the documented limit and reject more than 100 lines or more than 300 characters per line. |
| PKG-022 | Create a package with initial images, cover image, alt text, and mixed upload success/failure. | The draft is created once; successful images remain and failed images can be retried without resubmitting package details. |
| PKG-023 | Retry only failed package image uploads. | Uploaded images are not duplicated and the draft remains the same server record. |
| PKG-024 | Reorder, cover, alt-text edit, delete, and reload package images. | Gallery operations persist; public card/detail cover behavior reflects the current image selection. |
| PKG-025 | Open package image controls without update permission. | Read-only users cannot mutate gallery data. |
| PKG-026 | Attempt to activate an incomplete draft. | Activation is blocked with the missing/invalid pricing, guest coverage, accommodation, or capacity dependency; the package remains draft. |
| PKG-027 | Activate a complete day-tour package. | The status becomes active only after backend validation; it appears in public package discovery after reload. |
| PKG-028 | Activate a complete overnight package with sufficient active units. | Activation succeeds if server validation passes and public discovery shows the package with correct pricing/coverage. |
| PKG-029 | Activate a package whose accommodation type becomes inactive or has too few active units. | Activation is blocked or the backend returns the dependency conflict; no active package is falsely shown. |
| PKG-030 | Deactivate an active package and provide a valid reason. | The package becomes inactive, the reason is accepted by the backend, and it disappears from public active package discovery. |
| PKG-031 | Deactivate with blank, whitespace-only, 1,000-character, and over-limit reasons. | Blank/over-limit reasons are rejected; the valid boundary is accepted and saved as required. |
| PKG-032 | Cancel package activation/deactivation. | Status and public visibility do not change. |
| PKG-033 | Delete a draft or inactive package after opening its delete confirmation. | Cancel preserves it; confirmed delete removes it only when backend reference rules permit. |
| PKG-034 | Attempt to delete an active package. | The UI requires deactivation first or the backend rejects it; no active package is removed. |
| PKG-035 | Attempt to delete a package referenced by reservations, payment requests, or historical snapshots. | The backend preserves required history and returns a clear dependency error. |
| PKG-036 | Change package status in another session while an edit/status dialog is open. | A conflict refreshes the package or requires explicit retry; stale status is not overwritten silently. |
| PKG-037 | Trigger package list/detail 403, 404, 409, 429, and 503 responses. | The UI displays a safe error, preserves existing data, and offers retry only when retry is safe. |
| PKG-038 | Open public catalog before and after activating/deactivating a package. | Only active state changes public visibility; public data matches the active server catalog after refresh. |
| PKG-039 | Change an active package’s base price while a quote is open in another browser. | The next availability/quote request returns current server pricing; the old quote is not treated as a permanent price lock. |
| PKG-040 | Change a package requirement while a public quote or staff picker is open. | Stale availability/quote is invalidated or refreshed; checkout/booking must recheck the current contract. |

## Seasonal pricing

| Case | Steps | Expected result |
| --- | --- | --- |
| SEASON-001 | Open the Seasonal pricing tab with P-A. | Rules load grouped by package with active/inactive status and date/weekday scope. |
| SEASON-002 | Open the Seasonal pricing tab with no rules. | An empty state explains that seasonal pricing can be added; no fabricated prices appear. |
| SEASON-003 | Open Seasonal pricing without package read access or with package loading failure. | The page shows the access/service error and does not offer a package selector with incomplete data. |
| SEASON-004 | With P-C, open Add seasonal pricing. | The form shows name, an explicit Recurring weekday/Date range choice, inclusive start/end dates, the relevant weekday or all-days scope, quick adjustment, package price rows, and the supported pricing unit. |
| SEASON-005 | Submit blank, whitespace, maximum-length, and over-limit seasonal names. | Required/length validation behaves correctly and no rule is partially created. |
| SEASON-006 | Set start date before end date, equal dates, end before start, and month/year boundaries. | Equal and cross-boundary inclusive ranges follow the backend contract; reversed ranges are rejected. |
| SEASON-007 | Choose Recurring weekday, then select no weekdays, one weekday, all weekdays, and toggle days repeatedly. | At least one weekday is required for recurring rules; the selected set is saved exactly once with no duplicate weekday rule. Date-range rules skip weekday selection and apply to every day. |
| SEASON-008 | Add a day-tour per-person package rule. | The rule uses `PER_GUEST` and the selected amount is displayed as the seasonal price. |
| SEASON-009 | Add a day-tour fixed package rule. | The rule uses `PER_PACKAGE` and does not incorrectly multiply the amount by guests. |
| SEASON-010 | Add an overnight package rule. | The rule uses `PER_NIGHT` and quote behavior applies the server’s dated/nightly interpretation. |
| SEASON-011 | Enter zero, negative, three-decimal, malformed, and valid two-decimal seasonal prices. | Only positive decimal-safe prices with the supported precision save. |
| SEASON-012 | Apply a valid flat adjustment using the original base price. | The calculated field value uses the original package price and cent-safe arithmetic; Save is still required to persist it. |
| SEASON-013 | Apply a valid percentage adjustment, including zero and a fractional percentage. | The adjustment is calculated from the original base price with the documented precision and does not mutate the base price. |
| SEASON-014 | Apply an adjustment that creates zero/negative or invalid output. | The adjustment error is shown and the invalid price is not saved. |
| SEASON-015 | Add multiple packages to one seasonal pricing submission. | Each package can be selected once, each has its own amount/unit, and duplicate package selections are unavailable/rejected. |
| SEASON-016 | Try to add more package rows than available compatible packages. | Add-another is disabled at the supported limit and no empty unusable row is saved. |
| SEASON-017 | Save a non-overlapping rule. | The rule is created and appears in the correct package group with active state and inclusive scope. |
| SEASON-018 | Save a rule that overlaps an active rule for the same package, weekday, kind, unit, and date range. | The page shows the conflict details and asks for explicit replacement confirmation; it does not silently deactivate the old rule. |
| SEASON-019 | Cancel overlap replacement. | Existing rules remain active and the proposed rule is not persisted. |
| SEASON-020 | Confirm overlap replacement. | Existing conflicting rules are deactivated through supported operations, the new rule is saved, and the history remains inspectable. |
| SEASON-021 | Save overlapping rules for different packages or non-overlapping weekdays. | Rules remain independent when the backend contract says they do not conflict. |
| SEASON-022 | Edit a weekday rule’s name, dates, weekdays, amount, and status. | Supported changes persist; the rule group reflects the authoritative result. |
| SEASON-023 | Open a date-range rule and inspect edit availability. | The UI exposes the edit action, preserves the date-range/all-days semantics, and submits supported changes without exposing delete. |
| SEASON-024 | Deactivate a rule, then create another rule over the same dates/weekdays. | An inactive rule does not block the new active rule unless the backend explicitly treats it as a conflict. |
| SEASON-025 | Reactivate an overlapping inactive rule. | Backend overlap validation applies; reactivation is blocked or requires the supported replacement path. |
| SEASON-026 | Cause a multi-package save to fail after one rule is created. | The UI reports the failure and the supported rollback deactivates created rules rather than leaving an unexplained partial active set. |
| SEASON-027 | Retry after a partial failure or refresh. | Existing created/deactivated rules are not duplicated and the tester can distinguish rollback from a successful second save. |
| SEASON-028 | Query a public quote on the first date, last inclusive date, day before, and day after a seasonal range. | The quote uses seasonal pricing exactly within the inclusive range and regular pricing outside it, as returned by the server. |
| SEASON-029 | Query a package across a date range containing a seasonal boundary. | The authoritative quote applies the correct seasonal price per applicable date/night and shows the server breakdown. |
| SEASON-030 | Change or deactivate a seasonal rule while a quote is open. | A new quote request reflects the current rule; an old advisory quote is not treated as current without revalidation. |

## Booking extras administration

| Case | Steps | Expected result |
| --- | --- | --- |
| EXTRA-001 | Open `/booking-extras` with X-A. | List loads with search, status/package-type filters, price, pricing mode, applicability, status, details, and pagination. |
| EXTRA-002 | Search exact, partial, mixed-case, and whitespace names. | Results match the list contract and no-match state is clear. |
| EXTRA-003 | Filter active/inactive and day-tour/overnight applicability. | Rows match the requested server filters; changing filters resets pagination. |
| EXTRA-004 | With X-B, create a valid flat, per-guest, per-night, and per-quantity extra. | Each saved row preserves its pricing mode and price; the mode is visible in details/list. |
| EXTRA-005 | Create with blank, over-limit, malformed, and duplicate names; edit with blank, malformed, duplicate, and invalid slug values. | Create does not require a slug and the server derives one from the name; edit validation keeps slugs lowercase with single hyphens, and conflicts do not create duplicates. |
| EXTRA-006 | Use neither package type, one type, and both types. | At least one package type is required; saved applicability matches exactly what was selected. |
| EXTRA-007 | Create `PER_QUANTITY` with maximum quantity 1, 100, 0, decimal, and 101. | Only integer limits 1–100 save; other values are rejected with a field error. |
| EXTRA-008 | Switch away from `PER_QUANTITY` after entering a maximum quantity. | The quantity field clears/is not submitted, and details do not show a stale limit for another pricing mode. |
| EXTRA-009 | Create a `NONE` effect extra. | No schedule change is shown and early-check-in time is null/absent. |
| EXTRA-010 | Select `EARLY_CHECK_IN`. | Applicability is restricted to overnight only and a valid early-check-in time becomes required. |
| EXTRA-011 | Submit early-check-in with day-tour applicability, both types, blank time, invalid time, 00:00, and 23:59. | Only overnight-only valid `HH:mm` values save; invalid combinations are blocked. |
| EXTRA-012 | Create an inactive extra and inspect admin details. | It is visible to authorized admins but not to the public active extras endpoint. |
| EXTRA-013 | Create an active extra with valid configuration. | It appears in the applicable public extras response for the selected package type after reload. |
| EXTRA-014 | Edit name, slug, description, price, applicability, pricing mode, limit, effect, and status individually. | Supported changes persist; fields that become inapplicable are cleared or rejected rather than retained invisibly. |
| EXTRA-015 | Submit an edit without changing values. | No meaningless update is sent or the backend safely reports no changes. |
| EXTRA-016 | Open details for each pricing/effect mode. | Details show slug, active state, description, price, pricing mode, applicable package types, quantity limit where relevant, and early-check-in time where relevant. |
| EXTRA-017 | Activate an inactive extra from the status dialog. | Confirmation explains future eligible quotes; after save it is discoverable for applicable public package types. |
| EXTRA-018 | Inactivate an active extra. | Confirmation explains future discovery/quote impact; existing payment requests and reservations are not rewritten. |
| EXTRA-019 | Cancel activation/inactivation. | Status and public discovery remain unchanged. |
| EXTRA-020 | Change an extra’s pricing/applicability while a quote is open. | A new quote uses the current server extra definition; the open old quote is advisory and must not be treated as current. |
| EXTRA-021 | Inactivate an extra selected in a pending payment request or saved reservation. | Historical selected extra, quantity, and amount remain visible according to the saved snapshot; future discovery excludes it. |
| EXTRA-022 | Attempt an extra mutation with stale version/conflict, 403, 404, 429, and 503 responses. | The UI shows a safe error, refreshes on conflict where supported, and does not claim a false save. |
| EXTRA-023 | Double-submit create/edit/status actions. | Only one mutation is sent and no duplicate extra or duplicate status transition appears. |
| EXTRA-024 | Load public extras for day tour and overnight packages. | Only active extras applicable to that package type are returned; early check-in is never offered for day tours. |
| EXTRA-025 | Public extras endpoint fails or returns invalid data. | The quote UI shows the explicit optional-extras error and allows continuing without extras; it does not invent prices. |

## Public catalog, package detail, availability, and quote discovery

| Case | Steps | Expected result |
| --- | --- | --- |
| PUBLIC-001 | Open `/catalog` in a clean unauthenticated browser. | Active accommodation types and active packages load without admin authentication. |
| PUBLIC-002 | Inspect the catalog with inactive/draft package and accommodation records. | Inactive/draft records are absent from public cards and active accommodation sections. |
| PUBLIC-003 | Use All, Day tour, and Overnight package filters. | The active package list and page count match the selected type; changing type resets to page 1. |
| PUBLIC-004 | Navigate public package pagination at first, middle, and last page. | Previous/Next state and displayed page totals match the server pagination response. |
| PUBLIC-005 | Load an empty active package catalog. | The page shows the explicit no-active-packages state rather than a fake offer. |
| PUBLIC-006 | Load active accommodation types with amenities, no amenities, one cover image, multiple images, and no images. | Cards show active data, capacity, active amenities, deterministic cover/fallback behavior, and usable placeholders. |
| PUBLIC-007 | Trigger catalog package/accommodation failure, then Retry. | Error state is visible and Retry reloads without showing stale or invented records. |
| PUBLIC-008 | Select View details for a package whose slug contains encoded characters or a long slug. | Navigation uses the encoded slug safely and opens the corresponding detail or a safe unavailable state. |
| PUBLIC-009 | Open an active package detail. | The page shows type, name, description, price/coverage, inclusions, accommodation composition, and quote card. |
| PUBLIC-010 | Open an invalid, deleted, draft, or inactive slug. | The page shows “Package unavailable”/equivalent safe state with retry/back navigation; no private admin data is exposed. |
| PUBLIC-011 | Use Back to catalog from package detail. | The browser returns to the catalog without accidentally submitting quote data. |
| PUBLIC-012 | Load package details while the API returns 404, 409, 429, or 503. | The UI maps each failure to a safe unavailable/refresh/rate-limit/service state and does not present partial pricing as final. |
| PUBLIC-013 | Load the quote card before extras finish loading. | Loading state is clear; the tester can see whether continuing without extras is supported and no unchecked extra is priced. |
| PUBLIC-014 | Load extras successfully for a package type. | Only applicable active extras appear, with correct labels, pricing mode, and quantity controls. |
| PUBLIC-015 | Select and deselect a flat extra. | Selected state changes clearly and the next quote includes/excludes it according to the server response. |
| PUBLIC-016 | Select a per-guest and per-night extra. | The UI sends selection; the quote breakdown proves the backend applied guest/night pricing, not a browser calculation. |
| PUBLIC-017 | Select a per-quantity extra at minimum, maximum, zero, decimal, and above maximum. | Quantity is clamped/validated to the supported range; the final quote remains server-authoritative. |
| PUBLIC-018 | Choose an early-check-in extra and inspect schedule output. | It is available only overnight; the returned Manila schedule reflects the server’s effect/time. |
| PUBLIC-019 | Enter arrival today, tomorrow, yesterday, blank, and malformed date. | Past/invalid arrival is blocked; valid dates are sent in the expected calendar format. |
| PUBLIC-020 | Enter overnight checkout equal to arrival, before arrival, after arrival, blank, and malformed. | Overnight checkout is required and must be after arrival; valid date ranges proceed. |
| PUBLIC-021 | Enter guest counts 1, package maximum, 100, maximum+1, 0, negative, decimal, and blank. | The input follows the package/UI bounds; the availability endpoint remains authoritative for actual guest limits. |
| PUBLIC-022 | Check availability for a valid day-tour date and guest count. | The server response shows available state and any capacity summary; no hold or booking is created by this check. |
| PUBLIC-023 | Check availability for guest limit exceeded. | The unavailable state identifies `GUEST_LIMIT_EXCEEDED` or equivalent and does not enable checkout/quote continuation. |
| PUBLIC-024 | Check availability when day-tour capacity is exhausted or insufficient. | The UI identifies `DAY_TOUR_CAPACITY_EXCEEDED` and displays server limit/reserved/remaining values where returned. |
| PUBLIC-025 | Check availability when accommodation units are unavailable. | The UI identifies `ACCOMMODATION_UNAVAILABLE` and shows required/active/reserved/available capacity details where returned. |
| PUBLIC-026 | Check availability at an exact unit/capacity boundary. | Exact available capacity is accepted; one guest/unit beyond it is unavailable according to the backend. |
| PUBLIC-027 | Change date, checkout, guest count, or selected extras after an available result. | Existing availability/quote/hold-restoration state is cleared and the tester must check again. |
| PUBLIC-028 | Check availability, then request a quote for the same values. | Quote is requested only after availability succeeds and contains package/entrance/extras subtotals, total, payment terms, and Manila schedule. |
| PUBLIC-029 | Request quote with no selected extras. | Extras subtotal is zero/absent according to the response and the quote is otherwise complete. |
| PUBLIC-030 | Request quote with selected extras changed after availability. | The UI rechecks the changed selection; it does not submit a stale availability result as current. |
| PUBLIC-031 | Inspect per-person, fixed, day-tour, and overnight quote breakdowns. | Server-returned pricing applies the correct unit, included guest coverage, nights, entrance, and extras semantics; no client total is treated as authoritative. |
| PUBLIC-032 | Inspect full-payment and down-payment terms. | Both payment amounts and due/expiry/schedule values are displayed from the server and formatted as decimal-safe money. |
| PUBLIC-033 | Cross a Manila day boundary and browser timezone boundary with a valid quote. | Dates and schedule are rendered as Manila calendar/time values without shifting the stay dates due to browser timezone. |
| PUBLIC-034 | Reopen the same package in two browser tabs and change catalog data in admin. | Each new availability/quote request reflects current server state; the tabs do not share stale totals or selection state incorrectly. |
| PUBLIC-035 | Refresh the package detail after checking availability but before quote. | The page does not imply a quote/hold exists; the tester must re-enter or restore only state supported by the current route. |
| PUBLIC-036 | Throttle or interrupt availability and quote requests, then retry. | Loading/error state prevents duplicate requests, allows a safe retry, and never displays a partial successful quote as final. |
| PUBLIC-037 | Submit the same availability/quote action repeatedly. | The request behavior is idempotent or safely repeatable; no hold/booking is created solely by quote discovery. |
| PUBLIC-038 | Confirm the package detail’s navigation links to payment request, reservation, and booking management. | Links reach the documented public routes; full workflows remain in QA-09 and do not unexpectedly bypass quote/hold rules. |

## Business scenarios and cross-subsystem edge cases

These cases are mandatory for sign-off. They test real operational scenarios,
not only form validation. For each case record the affected IDs and compare
both the user-visible result and the server-side state after reload.

| Case | Business scenario and steps | Expected result |
| --- | --- | --- |
| BIZ-001 | A type has one active room and one inactive room. Try to activate the type, then activate the inactive room. | Type activation is blocked until the required active-unit condition is met; after a valid unit activation, the type may be activated if no other rule blocks it. |
| BIZ-002 | A type’s only active room is needed by an active overnight package. Try to deactivate that room. | Deactivation preview exposes the catalog minimum blocker; the room is not made unavailable in a way that breaks an active package. |
| BIZ-003 | A future confirmed reservation is assigned to the room being deactivated. Select a compatible replacement and confirm. | The reservation remains preserved with the selected replacement and the original room becomes inactive, or the backend rejects the whole operation without partial success. |
| BIZ-004 | A pending payment request holds the room being deactivated. Select a replacement and confirm. | The pending booking hold is preserved/reassigned as supported; it is not silently cancelled or converted into a confirmed reservation. |
| BIZ-005 | A room has a checked-in occupant. Attempt deactivation. | The checked-in blocker prevents deactivation; staff must use the stay workflow before inventory lifecycle change. |
| BIZ-006 | Two staff members open the same deactivation preview; one books the suggested replacement before the other confirms. | The second confirmation fails safely, refreshes preview, clears approval, and does not silently assign an incompatible room. |
| BIZ-007 | A future reservation has no compatible replacement. Open deactivation. | The preview explains unresolved assignment/manual intervention and prevents deactivation until the business conflict is resolved. |
| BIZ-008 | A package requires two units of a type; one unit is deactivated after a package quote was viewed. Request a new quote. | New availability reflects the reduced active capacity; the old advisory quote is not treated as a guaranteed booking. |
| BIZ-009 | A package is inactive while a customer tries to open its old public slug. | Public detail is unavailable and no quote can be requested for the inactive package. |
| BIZ-010 | An active package is deactivated while a customer has its detail page open. | Existing page may show stale data until refresh, but new availability/quote requests are rejected or refreshed; no new hold is falsely created. |
| BIZ-011 | Base package price changes after a seasonal rule was configured. Open seasonal pricing and request a quote. | Seasonal rule behavior follows the backend’s saved rule/price contract; quick adjustment uses the original current package base price as implemented, and the quote remains authoritative. |
| BIZ-012 | A seasonal range ends on June 30. Quote June 30, July 1, and an overnight stay crossing the boundary. | Inclusive UI date behavior is honored and the server applies the correct dated/nightly price on each applicable date. |
| BIZ-013 | Two active seasonal rules overlap for Saturday. Create a replacement. | The conflict names affected package/day/range/price; old rules remain until explicit confirmation, then are deactivated through supported operations. |
| BIZ-014 | A seasonal save partially fails for a multi-package submission. | Created rules are rolled back/deactivated according to the implementation; retry does not duplicate active pricing. |
| BIZ-015 | An extra is inactivated after a customer selected it but before quote. | The new quote excludes/rejects the stale extra and returns current server pricing; the customer is not charged for an unavailable catalog item. |
| BIZ-016 | An extra is inactivated after a payment request or reservation saved it. | Historical request/reservation keeps its saved extra, quantity, and amount; future public extras exclude it. |
| BIZ-017 | An early-check-in extra is accidentally configured for a day tour through a direct API request. | Backend rejects the invalid business combination; the public catalog never exposes it for day tours. |
| BIZ-018 | A per-quantity extra is requested at its maximum and above its maximum from a manipulated browser request. | Client clamps ordinary input, while backend validation remains authoritative and rejects an out-of-range quantity. |
| BIZ-019 | A day-tour has no accommodation requirement but its day-tour capacity is full. | Availability returns day-tour capacity exhaustion rather than inventing room capacity or allowing a quote. |
| BIZ-020 | An overnight package has enough total room capacity but one required type has no available units for the dates. | Availability identifies accommodation unavailability with per-type capacity details; total combined capacity does not override per-type shortage. |
| BIZ-021 | An overnight package maximum guest count is edited above room capacity. | Admin save/activation blocks the invalid configuration; public catalog does not expose an impossible active offer. |
| BIZ-022 | A public quote is requested with a stale package ID/slug after package deletion or recreation. | The server returns unavailable/not-found or conflict; no quote uses a different package merely because the name matches. |
| BIZ-023 | A guest opens a package detail in one timezone while the backend operates in Manila and selects today’s date. | The UI blocks only dates that are past in the business timezone and does not shift valid dates because of browser timezone. |
| BIZ-024 | A package has no package image but its required accommodation type has a cover image. | Public package card/detail uses the documented accommodation-cover fallback; no broken image or unrelated image is shown. |
| BIZ-025 | A package and all required accommodation types have no images. | Public card/detail uses a stable placeholder/fallback and remains fully usable. |
| BIZ-026 | A catalog list request succeeds but one image URL expires or fails. | Text, price, capacity, and quote actions remain usable; image failure does not remove or activate the wrong record. |
| BIZ-027 | A staff member edits package requirements while another staff member is activating it. | Backend conflict or validation wins; the final status and requirements are internally consistent after reload. |
| BIZ-028 | A unit is changed to maintenance while a package availability check is in flight. | A new check reflects maintenance/unavailability; a prior in-flight result cannot be used to bypass the current capacity state. |
| BIZ-029 | A user loses package update permission after opening the activation dialog. | Submit is rejected or hidden safely; no status change is reported as successful. |
| BIZ-030 | A customer checks availability and then waits past any quote/hold validity before checkout. | Quote/hold expiry and revalidation are handled by the checkout workflow; this page does not promise permanent availability or price. |
| BIZ-031 | A package is made inactive after a historical reservation was created from it. | Historical reservation/package snapshot remains available in staff workflows; only future catalog discovery and new quotes are affected. |
| BIZ-032 | An amenity is renamed or deactivated after a package/accommodation configuration uses it. | Existing saved configuration/history remains coherent; future choices follow active amenity state and no unrelated type is silently rewritten. |
| BIZ-033 | A unit deactivation succeeds while reservation, payment-review, and held-unit screens are open. | Supported refresh notifications update unit assignment/inventory views without broadcasting private payment details. |
| BIZ-034 | A quote returns an amount that differs from a browser-side expected calculation due to entrance, seasonal, extra, or payment rules. | The server quote is treated as authoritative; the UI shows the returned breakdown and does not “correct” it client-side. |
| BIZ-035 | A request times out after the server may have committed a create/update/status change. Retry once and reload the list. | The tester can detect whether the first request committed; the UI does not blindly create a duplicate or show a false second success. |

## Execution and defect notes

For every failed case, capture the case ID, route, account permissions, record
IDs/slugs/codes, Manila date/time, browser viewport, exact observed result, and
the request ID when shown. For capacity, pricing, seasonal, and deactivation
failures, include the server response or a backend record comparison. Record
whether the failure affected only presentation, the admin catalog, public
discovery, quote output, an existing reservation/payment request, or historical
data.
