# Current plan: location-based inventory balances

**Status:** Implementation is complete in the admin frontend and backend.
Frontend location balances, movement forms, and split task settlement are connected
to the replacement contract. The development schema reset, fixture reseed, and
isolated live verification are complete.

**Date:** 2026-11-10

**Archived predecessor:** [Protected booking-management contract alignment](plan-archive/2026-11-09-protected-booking-management-contract-alignment.md)

## Objective

Replace issuance-based stock holdings with one current balance per material and
physical location. Staff select a location, material, quantity, and action;
the system maintains balances and records the full movement history.

## Implementation record

- Replaced frontend holding types and API clients with inventory locations,
  material balances, and task allocations. Movement commands use source/destination
  location IDs; task dispositions use allocation IDs.
- Added `/inventory/locations` with server-paginated material/location balances,
  physical and available quantities, filters, and optional zero balances.
- Added location-first movement forms with multiple materials, quantity shortcuts,
  confirmation summaries, retained drafts, and payload-bound retry keys.
- Completion and cancellation share a split-outcome material settlement form;
  decimal-safe checks require exact accounting of each outstanding allocation.
- Initial focused frontend verification: 82 tests pass across inventory quantity,
  workflow, history filters, housekeeping contracts, and accommodation standards.
- Backend focused housekeeping and inventory service verification passes 70 tests;
  backend format, lint, and production type-check pass. The location migration is
  applied to the approved development database and the old holding table is gone.
- Development fixture reseed completed with all required schema and enum coverage.
- Isolated live verification passed concurrency, balance merging, idempotency,
  task allocation settlement, and transactional rollback checks.

Issuing or transferring material to an existing location increases its existing
balance. It does not create another holding for that issuance. The first arrival
of a material at a location may create its balance record. Retain zero balances
internally and hide them by default in operational lists.

This plan covers a replacement backend schema, a development database reset,
coordinated API/frontend changes, inventory screens, room inventory,
housekeeping task accountability, and verification.
It is a proposed implementation plan, not evidence of a deployed contract.

**Database decision:** The user permits resetting the development database for
this change. Previous data does not need compatibility or preservation. Remove
the issuance-based holding table and replace it with location balances; do not
build legacy holding adapters, backfills, or historical ID mappings. This document
does not execute a reset. During implementation, resolve and verify the exact
development database target before resetting it; production is outside this scope.

## Current behavior and reasons for change

- The backend creates a holding on every issue or transfer and retains an
  `originMovementId`. Movement lines and task dispositions reference holding IDs.
- Inventory action forms require staff to choose a specific source holding.
  Repeated issues therefore create repeated stock choices for the same material
  and destination.
- A movement currently permits each material once and selects one source holding
  per material. Combined returns across separate issuances are awkward.
- Task completion requires a full disposition for every outstanding holding.
  Repeated issues repeat the same staff decisions and cannot be split between
  outcomes in one completion disposition.
- Room inventory already calculates totals across holdings. The new model makes
  that location total the operational balance rather than a presentation group.

## Target model and invariants

### Locations

Use a stable location identity with a type and readable name. Reuse existing
room identifiers and supported location concepts before introducing additional
configuration screens.

| Location | Identity and behavior |
| --- | --- |
| Stockroom | Central available stock; preserve current on-hand semantics |
| Room | A specific accommodation unit, such as Room 101 |
| Laundry | Existing processing location; separate locations only if needed |
| Maintenance | Existing repair location; separate locations only if needed |
| General use | Preserve current general-use stock and clarify its staff label |

A housekeeping task is an activity and responsibility context, not a physical
location. If supplies are carried separately before use, explicitly represent
the real destination, such as general use or a future trolley; do not invent a
task location simply to accommodate the old schema.

### Material balances

- Exactly one balance per `materialId + locationId`, enforced in the database.
- A location record alone cannot represent stock: each material still needs a
  decimal quantity at that location.
- A balance is shared across all issuances and tasks that use that location.
  It has no single original issuance owner.
- All quantities retain the existing material unit and decimal precision.
  Use decimal-safe arithmetic in the backend and preserve strings at API boundaries.
- Physical transfers decrease the source and increase the destination by the
  same quantity. They do not change the material's total physical stock.
- Consumption, disposal, receipt, and authorized adjustments have explicit
  movement types and reasons under the existing business rules.
- Location balances are the authoritative quantities. Derive stockroom on-hand
  and non-stockroom in-use totals from them; do not retain independently writable
  material-level quantity fields as a second stock authority. Response summaries
  may retain familiar labels if they are calculated from the balances.

### Replacement schema

The following model names describe the intended responsibilities; finalize their
exact names in the backend schema and published contract.

| Record | Responsibility and constraints |
| --- | --- |
| Inventory location | Stable location ID, type, readable name, and room relation where applicable; unique room identity and stable identities for shared locations |
| Material location balance | Material ID, location ID, decimal quantity; unique material/location pair and nonnegative balance |
| Material movement and lines | Immutable action history with source/destination locations, material, quantities, actor, task context, reason, and idempotency metadata |
| Task material allocation | Outstanding material responsibility by task and physical location, independent of issuance batches |
| Task disposition | Quantities settled into eligible outcomes, linked to the task/allocation and resulting movements when stock changes |

Remove `HousekeepingMaterialHolding` and its issuance-owned `originMovementId`
relationship. Replace holding foreign keys in movement lines and task dispositions
with the appropriate location, balance, or task-allocation references. Remove old
holding-based request/response fields, endpoints, queries, and fixtures. No active
table or API should continue to require `sourceHoldingId`.

Retain material catalog, units, room standards, task requirements, permission
rules, and task lifecycle behavior, adapting their stock references to the new
schema. A reset clears old records; it does not remove these supported features.

### Movement history

Keep immutable history with actor, timestamp, action, material, unit, quantity,
source and destination context, task reference when applicable, and reason.
History starts with the reset database and its valid seed/opening-stock records.
New movements and dispositions must remain readable for the lifetime of the new
system. Historical location labels must remain understandable after a room is renamed.

Correct mistakes with an authorized compensating movement rather than editing
or deleting prior history. Balance records summarize current stock; movement
records explain how it changed.

### Task accountability

Maintain task material allocations/usage separately from physical balances.
An allocation describes what a task must account for and must not add another
copy of stock to the room total.

Before implementing, document exactly when materials become task-accountable:
new issues, additional issues, existing room stock used during work, and transfers
between tasks or locations. Existing room contents must not automatically become
the responsibility of every new task.

Outstanding allocations reduce the quantity available for conflicting actions
where needed. A task must never settle quantities belonging to another task.
Keeping materials in the same room settles task responsibility without making a
physical transfer. Record that settlement separately from stock movements.

## Staff workflow

### Stock by location

Replace staff-facing "Stock holding" selectors with "From location" and
"To location". Inventory provides a stock-by-location view and a separate
movement-history view. Show readable room names and codes, material names,
units, current quantities, and eligible actions. Keep raw record IDs in details
or support context rather than normal form choices.

Filter by material and location; paginate authoritative balances on the server.
Show zero balances only when requested. Location totals must not depend on
which page of records the frontend has loaded.

### Issue, return, transfer, use, or disposal

1. Open an action from a location or material, carrying that context into the form.
2. Select one source location and the eligible destination when applicable.
3. Add multiple materials, each with its unit and server-returned available
   quantity. Offer an "All available" shortcut for appropriate return/transfer
   actions. Keep one material row per source/destination operation.
4. Enter quantities and any required reason. Show only actions valid for each
   material kind, destination, permissions, and task context.
5. Review a readable summary, for example "Send 4 towels from Room 101 to laundry."
6. Submit one atomic operation. Retain input after failure and refresh availability
   after a conflict so staff can review and retry.

Use labels such as "Issue supplies", "Return to stockroom", "Send to laundry",
"Send to maintenance", "Record used supplies", and "Record damaged/lost items".
Do not describe physical transfers as consumption or damage by implication.

### Room inventory and replenishment

Show one row per material with target, current room quantity, shortage, and excess
where applicable. Use backend-owned room standards, additions, and shortage
calculations. Provide a reviewed "Replenish missing items" operation; opening
the preview must not issue stock.

Distinguish current physical room quantity from quantities assigned to an open
task. Clearly label any task responsibility information beside the material.

### Housekeeping task completion

Show one row per task-accountable material, combining repeated issues. Let staff
split its quantity across eligible outcomes:

| Material | To account for | Keep in room | Return | Laundry | Damaged/lost |
| --- | ---: | ---: | ---: | ---: | ---: |
| Towels | 5 | 2 | 0 | 2 | 1 |

Consumables offer "Used" and "Return unused" plus other backend-permitted
outcomes. Repair and disposal require their applicable destinations or reasons.
Display the remaining quantity to account for. Require the outcome quantities to
equal the outstanding task quantity, with no negative or excess values.

The backend validates and commits all dispositions and task completion together.
A failure must not leave some stock moved while the task remains incomplete.
Keep-in-room changes responsibility only; other outcomes create the appropriate
physical movement or usage record.

## Implementation phases

### Phase 1: confirm rules and publish the backend contract

- Inventory current balance, issue, return, transfer, consume, dispose, adjustment,
  room preview/replenishment, task start/completion/cancellation, and history paths.
- Agree on location identities, general-use semantics, stockroom representation,
  task allocations, availability calculation, and derived material summaries.
- Specify grouped task completion inputs and material/location action payloads.
  Staff commands must not require original issuance IDs.
- Publish validated response models, permissions, quantity precision, pagination,
  idempotency, version/conflict behavior, and error examples in OpenAPI/integration
  documentation. Endpoint names remain proposals until the backend contract exists.

Acceptance: representative room, processing, consumable, and concurrent-task
examples have unambiguous balance and responsibility outcomes.

### Phase 2: replace the schema and reset the development database

- Add location/balance identity and uniqueness constraints with safe creation
  under concurrent first issues to the same location.
- Add the task accountability representation and support split dispositions.
- Remove the old holding model and replace its references throughout backend
  services, DTOs, response schemas, task dispositions, and tests.
- Create a schema migration using the repository's established migration workflow.
  A fresh database must apply the resulting migration history successfully; do
  not rewrite shared migration history merely because development data is disposable.
- Resolve the configured database host/name and verify it is the intended
  development target without exposing credentials. Document that the reset deletes
  its current records across the database, not just inventory holdings.
- Reset that development database and regenerate the database client using the
  established project commands. No old-data conversion or preservation is required.
- Update seed scripts for the new schema: required access/configuration records,
  shared locations, room location identities, material units/catalog, and valid
  opening-stock movements as needed. Never seed unrelated production mock data.
- Verify seed reruns do not duplicate locations, balances, or opening stock.
  Rebuild test fixtures around location balances and task allocations.
- Document recovery as recreating and reseeding the development database. Do not
  claim this restores deleted records. Transaction rollback on failed operational
  actions remains required even though legacy-data rollback is out of scope.

Acceptance: a fresh development database applies the schema and seeds successfully,
the holding table is absent, each material/location pair is unique, and no service
or fixture depends on legacy holding IDs.

### Phase 3: backend operations and task lifecycle

- Implement atomic location-based material operations and completion dispositions.
- Lock affected balances, materials, rooms, and tasks in a consistent order;
  prevent negative quantities, double settlement, and task allocation theft.
- Preserve payload-bound idempotency and reject changed payloads using an old key.
- Return current availability and actionable conflicts when quantities or task
  state changed. The server remains authoritative for all eligibility checks.
- Release the backend and frontend contract changes together. Remove old holding
  commands instead of maintaining adapters or parallel write paths.

Acceptance: simultaneous issues/returns, retries after uncertain responses, and
split task completion produce one consistent balance and complete history.

### Phase 4: frontend integration

- Update types and parsers in `src/lib/housekeeping/` from the approved contract.
- Replace holding selectors in inventory movement forms with location selectors.
- Update material detail, inventory filters, room inventory, task start/completion,
  cancellation, and movement history consumers affected by the contract.
- Reuse existing form controls, permissions, dialogs, and feedback patterns.
  Include loading, empty, forbidden, unavailable, stale-data, and validation states.
- Prevent duplicate submissions, retain drafts after errors, show explicit success
  summaries, and refresh dependent stock/task views after a successful operation.
- Replace obsolete holding-based controls and clients in the same implementation
  slice. Show new issuance details through movement history rather than selectors.

Primary frontend areas:

- `src/app/(dashboard)/inventory/components/inventory-view.tsx`
- `src/app/(dashboard)/inventory/components/material-movements-view.tsx`
- `src/app/(dashboard)/housekeeping/components/housekeeping-view.tsx`
- `src/lib/housekeeping/types.ts`
- `src/lib/housekeeping/material-holdings-api.ts`
- `src/lib/housekeeping/material-movements-api.ts`
- `src/lib/housekeeping/room-inventory-api.ts`
- `src/lib/housekeeping/housekeeping-api.ts`

Acceptance: routine staff actions require no holding or original issuance ID and
operate against complete, server-calculated location quantities.

### Phase 5: verification and rollout

- Backend: fresh-schema setup, reset/seed repeatability, uniqueness, decimal precision, permissions,
  idempotency, transactional rollback, concurrent balance updates, and task lifecycle.
- Frontend: contract parsing, location selection, quantity validation, split
  outcomes, readable history, permission visibility, and retained drafts on conflicts.
- Browser: stock and task workflows at desktop and mobile widths with real staff
  permissions and populated room/laundry/maintenance data.
- Run focused tests plus repository-required formatting, typecheck, lint, and build
  checks. Record existing failures separately; do not weaken checks to pass rollout.
- Update `docs/PROJECT_STATE.md`, `docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, and
  `ROUTE_INTEGRATION_STATUS.md` when implementation and contract changes are verified.
- Enable the workflow after the new schema, development reset, seed, and coordinated
  backend/frontend gates pass. Reconcile seeded and newly created balances against
  movement history; no legacy-data compatibility gate is required.

## Acceptance scenarios

1. Issue 2 towels to Room 101, then 3 more. One room balance shows 5; history shows
   both issues. Return 4 in one action; room shows 1 and stockroom gains 4.
2. Transfer 4 towels from a room to laundry. Source decreases and destination
   increases atomically; repeated arrivals reuse the laundry balance.
3. A task receives 5 towels through separate issues. Complete with 2 kept, 2 sent
   to laundry, and 1 disposed with a reason. All 5 are accounted for once.
4. Keeping materials in a room closes the task obligation without increasing
   the room balance a second time. A new task does not inherit that obligation.
5. Two staff attempt to use the same available quantity. Only valid stock movement
   succeeds; the other form retains its draft and explains the updated availability.
6. Retrying the same submitted operation after a lost response creates no duplicate
   movement or balance change. Changed input gets a new idempotency key.
7. Zero balances disappear from normal lists but their full history remains visible.
8. A reset development database starts successfully with required configuration
   and locations. Seeded stock and new room/processing balances reconcile with
   their movement history, and repeated seed runs do not duplicate stock.
9. Cancellation settles or explicitly transfers task responsibility under the
   approved rules; it never silently drops an obligation or changes physical stock.

## Scope limits and stop condition

Do not add purchase orders, costing, expiry/batch tracking, barcode scanning,
individual asset tracking, or arbitrary location-management screens in this slice.
Rental equipment remains a separate domain.

Stop when issuance-based holdings are retired from current operational writes,
one material/location balance is authoritative, staff can perform combined
quantity actions and split task completion, the old holding table and API references
are removed, fresh database setup/reset/seeding is verified, and new movement
history and verification/documentation gates are recorded. Previous database data
does not need preservation or compatibility. Keep unverified live or reset checks
explicitly pending.
