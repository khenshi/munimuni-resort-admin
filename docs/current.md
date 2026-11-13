# Current plan: checkout room-material accountability and post-checkout housekeeping

Status: Implemented across the backend contract and admin frontend. Prisma
migration/reset deployment and authenticated browser verification remain release
checks.

Date: 2026-11-12

Archived predecessor: The completed location-based inventory balance plan is
preserved below in this file.

Implementation note: checkout readiness now carries room-standard LINEN
materials, check-in issues deficits to the room, and checkout submits usable,
damaged, and missing quantities. The backend records transfer/disposal/
adjustment movements transactionally and creates post-checkout housekeeping
tasks after the checkout transaction. Housekeeping task start no longer accepts
room inspection data.

## Objective

Separate two workflows that are currently coupled:

1. Stay-room materials are issued at check-in and inspected during checkout.
2. Housekeeping task supplies are issued only when a post-checkout cleaning task
   starts and are settled when that task completes or is cancelled.

The checkout flow must finish room-material inspection before the reservation
can become checked out. Checkout must not create a housekeeping task. A later
post-checkout action creates the cleaning task from the authoritative room
standard and task-type configuration.

This plan includes coordinated backend, database, API-contract, and admin
frontend changes. Compatibility with the current development schema and current
inspection-at-task-start contract is not required. A development database reset
is allowed; production data is outside this scope.

## Decisions locked by the user

- Room standards determine the materials and required quantities for a room.
- Add a separate material purpose/category for LINEN. Keep the existing
  consumable/reusable kind independent from this purpose; LINEN identifies
  materials eligible for stay-room issuance and checkout inspection.
- Only LINEN materials from room standards are issued to rooms at check-in.
- At checkout, usable LINEN quantities transfer automatically to LAUNDRY.
  Damaged quantities use explicit disposal, and missing quantities use an
  explicit inventory adjustment.
- Specific physical-unit additions are removed from housekeeping. The supported
  configuration becomes room standards only.
- Check-in is the point at which the defined room materials are issued to the
  assigned room and reservation.
- Checkout is blocked until the room-material inspection is completed.
- Checkout inspection has only usable, damaged, and missing quantity inputs.
- Checkout does not create a housekeeping task.
- A housekeeping task is created automatically only after checkout succeeds,
  through a separate post-commit backend action or job. It is not created
  inside the checkout transaction.
- Missing and damaged results use explicit inventory mutations. Nothing is
  silently removed; usable LINEN is the approved automatic transfer to laundry.
- Room inspection is removed from housekeeping task start.
- Backend changes are in scope, including the published API contract and
  transactional behavior.
- Unused database tables, fields, enums, and relations may be removed. A
  development reset is acceptable; compatibility adapters and legacy-data
  preservation are not required.

## Current behavior to replace

- StartHousekeepingTaskInput requires an inspection array, and the start dialog
  collects usable, missing, and damaged quantities before issuing the saved
  task plan.
- POST /housekeeping/tasks/:id/start is responsible for both room inspection
  facts and housekeeping task-supply issuance.
- Reservation check-in and check-out currently submit empty request bodies and
  do not accept room-material inspection or inventory effects.
- Checkout-created tasks are currently represented as housekeeping tasks tied
  to the checkout source before the proposed post-checkout task workflow.
- Room inventory combines room standards and physical-unit additions.
- Housekeeping configuration and accommodation administration expose
  unit-addition records and APIs.
- Housekeeping task snapshots include room-material targets and room inspection
  history even though those facts belong to the stay-room workflow under this
  plan.

## Target lifecycle

### 1. Room configuration

- Keep accommodation-type room standards as the only source of expected
  room-material quantities.
- Remove physical-unit material additions from housekeeping configuration,
  accommodation administration, API clients, parsers, schema, fixtures, and
  navigation.
- Keep task-type material templates for cleaning-task supplies. Retain the
  task-type room-material inclusion setting for post-checkout snapshots; it now
  reads room standards only and never creates unit-specific additions.

### 2. Check-in

- The backend evaluates the assigned room's current balance against its room
  standards.
- The check-in transaction issues or replenishes the configured room materials
  to the room with reservation/stay context, but only materials classified as
  LINEN are eligible for this stay-room issuance.
- The operation is idempotent and atomic with the reservation check-in, or uses
  a separately reviewed, idempotent room-material issue command immediately
  before check-in. It must not issue duplicate stock after a timeout or retry.
- The response and movement history identify the reservation, room, actor,
  materials, quantities, and resulting balances.
- Check-in must not create a housekeeping task.

### 3. Checkout inspection

- Stay readiness exposes a checkout inspection preview containing the room's
  LINEN standards, current/accountable room quantities, and any blockers.
- Staff enter only usable, damaged, and missing quantities for each required
  LINEN room-standard material.
- The backend validates that each required material is present in the
  inspection and that the three quantities satisfy the approved accounting
  rule. Checkout remains blocked until the inspection is complete and valid.
- The checkout mutation commits the inspection and reservation state change
  transactionally. A failed or conflicting request changes neither the
  reservation status nor inventory.
- Usable, damaged, and missing outcomes are recorded with reservation, room,
  material, quantity, actor, and timestamp.
- Usable LINEN transfers to LAUNDRY automatically as part of the checkout
  inventory effect. Damaged LINEN requires explicit DISPOSE with a reason.
  Missing LINEN requires explicit ADJUSTMENT_OUT or the approved discrepancy
  record; missing material is never represented as physical disposal.
- Checkout creates no housekeeping task and does not issue housekeeping task
  supplies.

### 4. Post-checkout housekeeping task

- After checkout commits successfully, a separate post-commit backend action
  automatically creates the cleaning task.
- The task receives a stable snapshot of its room, reservation, source,
  priority, notes, task-type supplies, and room standards when enabled by the
  task type.
- The task no longer owns room inspection targets or room inspection history.
- The task may still be identified as checkout-originated for filtering and
  audit, but its creation happens after the reservation is checked out.
- If task creation fails, checkout remains completed, the failure is observable,
  and the job is retryable with an idempotency key or unique reservation/task
  constraint. The system must not create duplicate tasks or pretend that a task
  exists before creation succeeds.

### 5. Housekeeping task start and settlement

- Task start preview checks task status, assignee, task-supply availability,
  room state, and other backend blockers.
- Task start accepts only the operation key and expected task version needed
  for the atomic task-supply issue. It no longer accepts room inspection.
- Starting issues the saved housekeeping task plan atomically. Short stock
  never results in a partial issue.
- Completion and cancellation still require explicit accounting for every
  positive task allocation. Return, consume, keep in room, transfer, and
  damaged/lost disposal remain task-supply outcomes and are separate from the
  checkout room inspection.

## Backend and API contract work

Publish and verify the contract before changing the admin client.

### Reservation and room-material operations

- Extend stay-readiness or add a dedicated checkout-inspection preview that
  returns only the room-standard materials, current/accountable quantities,
  required quantities, inspection version, and blockers.
- Extend the check-in operation, or add a distinct pre-check-in command, to
  issue eligible LINEN room-standard materials with reservation and room
  context.
- Extend the checkout operation to accept the inspection inputs and any
  approved automatic usable-LINEN transfer, explicit damaged disposal, and
  explicit missing adjustment actions.
- Add operation keys, expected versions, conflict responses, and retry
  semantics to check-in material issuance and checkout inspection.
- Ensure reservation check-in/out permissions remain authoritative and that
  inventory effects cannot be invoked by a user lacking the required
  permissions.
- Keep room-standard quantities and all inventory quantities decimal-safe
  strings. The backend owns target calculations, availability, validation, and
  state transitions.

### Housekeeping task operations

- Remove inspection from the start request and remove room-inspection
  blockers/validation from start preview.
- Remove room-material target and inspection fields from task creation,
  task-detail, start-preview, and task-start response/request contracts if no
  remaining consumer needs them.
- Preserve task-material snapshots, task allocations, material shortages,
  idempotent start, split completion/cancellation dispositions, and conflict
  handling.
- Make post-checkout task creation an automatic post-commit action after
  checkout commits. Do not put task creation inside the checkout transaction;
  protect it with the unique reservation-room checkout-task identity and allow
  a retry of the already checked-out reservation to repair a missing task.

### Room standards and unit additions

- Keep room-standard read/replace endpoints and their validated response
  shapes.
- Remove unit-addition routes, request/response types, parsers, controllers,
  permissions if dedicated only to that feature, and frontend callers.
- Remove any derived room-inventory fields that exist only to report standard
  plus unit-addition composition.
- Update OpenAPI/integration documentation and route status after the new
  contract is verified.

## Database and reset plan

Before destructive schema work, inspect the backend schema and map every reader,
writer, foreign key, fixture, and audit reference.

- Retain accommodation-type room standards.
- Add a material purpose/category field or relation that can identify LINEN
  independently from consumable/reusable kind. Enforce that only LINEN
  materials can be used for stay-room issuance and checkout inspection.
- Add a durable stay-room inspection/accountability record linked to the
  reservation, accommodation unit, material, inspection version, actor, and
  timestamp.
- Add reservation/stay context to room-material movements where the current
  movement model cannot explain check-in issuance or checkout outcomes.
- Record automatic usable-LINEN transfers to LAUNDRY, explicit damaged
  disposals, and missing adjustments in immutable movement history with the
  reservation, room, actor, and reason context required by the contract.
- Remove task-owned room-material target and inspection tables/columns if they
  have no remaining consumer.
- Remove accommodation-unit material-addition tables, relations, enums, and
  seed data.
- Retain the task-type room-material inclusion field for post-checkout room
  standard snapshots; remove only obsolete physical-unit addition fields.
- Preserve task material allocations and location balances. They remain the
  accountability model for housekeeping task supplies.
- Remove obsolete indexes, foreign keys, DTO fields, parser fixtures, and
  audit event variants only when no supported workflow uses them.
- Apply the new schema to a verified development target, reset it, regenerate
  the database client, and reseed only required configuration and operational
  fixtures.
- Verify repeated seed runs do not duplicate standards, locations, balances,
  reservations, or inspection fixtures. Do not claim the reset is recoverable;
  recovery is a fresh schema recreation and reseed.

## Frontend implementation areas

Update the validated API boundary first, then route UI:

- src/lib/reservations/reservations-api.ts
- src/lib/reservations/types.ts
- src/lib/housekeeping/housekeeping-api.ts
- src/lib/housekeeping/types.ts
- src/lib/housekeeping/room-inventory-api.ts
- src/lib/housekeeping/material-standards-api.ts
- src/lib/housekeeping/material-additions-api.ts
- src/app/(dashboard)/bookings/components/stay-operations.tsx
- src/app/(dashboard)/housekeeping/components/housekeeping-view.tsx
- src/app/(dashboard)/housekeeping/components/task-settlement-dialog.tsx
- src/app/(dashboard)/housekeeping/components/housekeeping-configuration-view.tsx
- src/app/(dashboard)/accommodations/components/accommodation-types-view.tsx

Required UI changes:

- Add checkout inspection preview, validation, loading, error, forbidden,
  conflict, and retry states to stay operations.
- Block the final checkout action until every required room-standard material
  has a valid usable/damaged/missing split.
- Remove room inspection fields, room targets, and room-readiness inspection
  copy from task start.
- Show automatic post-checkout task creation state and retry/error feedback
  when the backend reports an asynchronous creation failure.
- Remove unit-addition configuration and all obsolete room-inventory labels.
- Keep task-supply completion/cancellation disposition controls unchanged except
  for copy that distinguishes task supplies from stay-room materials.

## Implementation sequence

### Phase 1: contract decisions and backend design

- Confirm the open questions below.
- Inspect the backend schema, controllers, services, OpenAPI, and tests.
- Define room-material quantity/accountability semantics for check-in and
  checkout.
- Publish request/response examples, permission rules, idempotency keys,
  expected-version behavior, and failure semantics.

Acceptance: one complete example is unambiguous from reservation creation
through check-in, checkout inspection, post-checkout task creation, task start,
and task settlement.

### Phase 2: schema and backend implementation

- Add checkout inspection/accountability persistence and transactional service
  operations.
- Move room-material issuance to check-in according to the approved quantity
  rule.
- Remove task-start inspection and unit-addition dependencies.
- Implement explicit damaged/missing inventory actions and audit history.
- Implement automatic post-checkout task creation as a durable post-commit
  operation with idempotent retries and duplicate-task protection.
- Reset and reseed the development database after the schema is verified.

Acceptance: backend tests cover permissions, exact decimal accounting,
concurrent check-in/out attempts, idempotent retries, checkout blocking,
explicit inventory mutations, no task creation during checkout, and task start
without inspection.

### Phase 3: frontend contract migration

- Replace frontend types/parsers against the approved contract.
- Update check-in/check-out UI and housekeeping task start.
- Remove unit-addition screens and callers.
- Add post-checkout task creation and refresh behavior.
- Update focused tests and manual QA cases.

Acceptance: no frontend request sends task-start inspection, checkout cannot
complete without inspection, and no UI presents a housekeeping task as created
when post-checkout creation failed.

### Phase 4: verification and documentation

- Run focused reservation, housekeeping, inventory, and contract tests.
- Run npm run format:check, npm run typecheck, npm run lint, and npm run build.
- Execute authenticated browser verification with real permissions and seeded
  room standards.
- Update docs/PROJECT_STATE.md, docs/ARCHITECTURE.md,
  docs/DECISIONS.md, docs/qa/03-bookings-reservations-guests.md,
  docs/qa/07-inventory-housekeeping-room-readiness.md, and
  ROUTE_INTEGRATION_STATUS.md only after the verified contract is live.

## Acceptance scenarios

1. A room with standards but no current balance receives the configured
   materials at check-in exactly once, including a safe retry after an uncertain
   response.
2. A room with existing balance is not double-issued at check-in; the backend
   applies the approved full-issue or replenish-shortfall rule.
3. Checkout readiness shows every room-standard material and blocks checkout
   until each has usable, damaged, and missing quantities.
4. Invalid, negative, missing, overprecision, or non-accounting inspection
   values block checkout and change neither reservation nor inventory.
5. A valid checkout records inspection facts and explicit inventory effects,
   changes the reservation to checked out, and creates no task inside the
   checkout mutation; the post-commit job then creates exactly one task.
6. A damaged quantity is disposed only through an explicit authorized
   inventory action with the required reason.
7. A missing quantity follows the approved explicit discrepancy/adjustment
   policy and is never silently removed.
8. A failed post-checkout task creation leaves checkout completed, reports the
   failure, and supports a safe retry without duplicate tasks.
9. A started housekeeping task issues only its saved cleaning supplies; no room
   inspection is requested or stored on the task.
10. Task completion/cancellation accounts for every issued task allocation and
    keeps task-supply disposal separate from checkout room-material inspection.
11. Only LINEN room-standard materials are issued at check-in; non-LINEN
    catalog materials cannot enter the stay-room issuance path.
12. Checkout automatically transfers usable LINEN to LAUNDRY, explicitly
    disposes damaged LINEN with a reason, and records missing LINEN as an
    explicit adjustment.
13. Removing unit additions leaves room-standard configuration, room inventory,
    check-in issuance, checkout inspection, and automatic post-checkout task
    creation internally consistent.

## Open clarifications before implementation

1. The latest message says “issued upon checkout,” but the plan treats this as
   “issued upon check-in,” since checkout is where the room is inspected.
   Please confirm that interpretation.
2. At check-in, should the backend issue the full room standard every time, or
   issue only the shortfall needed to bring the current room balance up to the
   standard? The recommended default is replenish only the shortfall to avoid
   duplicate stock.
3. At checkout, should usable + damaged + missing equal the quantity issued at
   check-in, the current room balance, or another backend-accountable quantity?
4. Should room standards be restricted to LINEN materials, or may they contain
   non-LINEN materials that are not part of check-in/checkout accountability?
5. Are inspection notes intentionally removed, leaving only the three quantity
   inputs, or should an optional note remain for exceptional cases?
6. Should room-standard changes affect only future check-ins, or also the
   expected quantity for an already occupied reservation at checkout? The
   recommended default is to snapshot the expected quantity at check-in.

## Stop condition

Stop when room standards are the only room-material configuration, check-in
issuance and checkout inspection are transactional and idempotent, checkout
cannot complete without valid inspection, explicit inventory effects are
auditable, usable LINEN transfers to LAUNDRY, damaged LINEN is explicitly
disposed, missing LINEN is explicitly adjusted, checkout creates no task inside
its transaction, automatic post-checkout task creation is durable and retryable,
task start no longer accepts inspection, obsolete
unit-addition/task-inspection schema and APIs are removed, the development
database reset and reseed are verified, and frontend/backend documentation
matches the released contract.

---

# Archived plan: location-based inventory balances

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

| Location    | Identity and behavior                                           |
| ----------- | --------------------------------------------------------------- |
| Stockroom   | Central available stock; preserve current on-hand semantics     |
| Room        | A specific accommodation unit, such as Room 101                 |
| Laundry     | Existing processing location; separate locations only if needed |
| Maintenance | Existing repair location; separate locations only if needed     |
| General use | Preserve current general-use stock and clarify its staff label  |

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

| Record                      | Responsibility and constraints                                                                                                               |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Inventory location          | Stable location ID, type, readable name, and room relation where applicable; unique room identity and stable identities for shared locations |
| Material location balance   | Material ID, location ID, decimal quantity; unique material/location pair and nonnegative balance                                            |
| Material movement and lines | Immutable action history with source/destination locations, material, quantities, actor, task context, reason, and idempotency metadata      |
| Task material allocation    | Outstanding material responsibility by task and physical location, independent of issuance batches                                           |
| Task disposition            | Quantities settled into eligible outcomes, linked to the task/allocation and resulting movements when stock changes                          |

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
| -------- | -------------: | -----------: | -----: | ------: | -----------: |
| Towels   |              5 |            2 |      0 |       2 |            1 |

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
