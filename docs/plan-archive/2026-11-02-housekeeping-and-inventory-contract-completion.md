# Current plan: housekeeping and inventory contract completion

**Status:** Implemented in the frontend contract and task workflow. Local
focused verification passes; authenticated browser and live mutation proof are
still separate follow-up gates.

**Date:** 2026-10-31

**Source of truth:** `docs/frontend-integration-guide.md`. The backend owns
permissions, quantities, task state, stock, holdings, room readiness, and all
state transitions.

## Objective

Complete one safe staff workflow for configuring materials, creating and
operating housekeeping tasks, and recording independent inventory movements.
The frontend must validate responses at the API boundary, preserve decimal
quantities as strings, use the same-origin proxy, and refresh authoritative
state after mutations.

## Current implementation audit

Already implemented in the frontend:

- `/housekeeping` task queue with pagination, filters, source/type display,
  details, creation, claim, assignment, start, completion, and cancellation.
- `/housekeeping/configuration` for task types, task-type material templates,
  room standards, and unit additions.
- Accommodation-type create/edit modal room-standard material section.
- `/inventory` as the default Movements page and `/inventory/materials` as the
  catalog page; `/inventory/movements` remains a compatibility route.
- Material units using `code`, `symbol`, `isActive`, pagination, and no `name`
  column; material forms use `unitId`.
- Movement filters for housekeeping task ID and creator name.
- Stock-in as the primary movement action with other actions in a dropdown.
- Holding selectors showing origin movement, location, accommodation unit,
  quantity, and housekeeping task ID.
- Task snapshots now expose `version`, saved material requirements, room
  targets, and room inspections.
- Task types now configure whether room standards and unit additions are
  included in new task snapshots.
- Manual task creation supports task-specific additional materials.
- Pending tasks support complete material-plan replacement; administrators can
  amend requirements with a reason and expected version.
- Task start uses a start preview, room inspection inputs, structured shortage
  details, operation keys, and expected versions. Start remains atomic and does
  not issue partial stock.
- Completion and cancellation use completion preview, full holding
  dispositions, operation keys, expected versions, and cancellation readiness
  verification for administrators.
- Room inventory and material-holdings routes are connected at the API boundary;
  room inventory is visible in task details and completion/cancellation use the
  dedicated completion preview instead of scanning material pages.
- Route status and project state now reflect the updated guide.

## Navigation and user workflow

1. **Housekeeping → Tasks** — `/housekeeping` — queue, assignment, previews,
   start, completion, and cancellation.
2. **Housekeeping → Configuration** — `/housekeeping/configuration` — task
   types/templates, room standards, and unit additions.
3. **Inventory → Movements** — `/inventory` — stock-in and independent issue,
   return, transfer, consume, dispose, and adjustment operations.
4. **Inventory → Materials** — `/inventory/materials` — material/unit catalog,
   balances, stock state, and holdings inspection.

### Administrator setup

1. Configure active material units and materials in Inventory → Materials.
2. Configure task types and their material templates.
3. Configure room-type standards and physical-unit additions.
4. Do not expect configuration saves to move stock.
5. If a record becomes inactive while a form is open, preserve it for display
   but require an active replacement before saving.

### Create and prepare a task

1. Create or open a task and show source, task type, room, reservation,
   priority, assignee, saved material requirements, and room targets.
2. For manual tasks, start with the backend-generated snapshot and allow the
   user to add, remove, or change quantities before starting.
3. Save edits as a complete final material list. Do not mutate the global
   task-type, room-standard, or unit-addition templates.

### Start a task

1. Load `start-preview` and show current stock, room targets, blockers, and
   possible shortages.
2. For room targets, collect one inspection line per target: usable, missing,
   damaged, and optional note.
3. If stock is short, show every shortage with required, available, shortage,
   and unit values. Offer restock-and-retry, authorized requirement editing, or
   leaving the task pending.
4. Submit the inspection, `operationKey`, and latest `expectedVersion`.
5. On success, refresh task, holdings, material balances, room state, and
   movement history. Never issue only the available quantity.

### Complete or cancel a task

1. Load `completion-preview` or the task holdings endpoint.
2. Require exactly one full-quantity disposition for every positive holding.
3. For cancellation, collect the required reason and dispositions for issued
   holdings; never imply cancellation automatically restores stock.
4. Submit the latest `expectedVersion` with one stable `operationKey`.
5. Refresh all affected surfaces after success or conflict. Keep the task open
   when the backend rejects the transaction.

### Independent inventory work

Inventory staff use Movements for operations not automatically caused by task
start or task completion. A normal task start already issues its saved plan;
staff must not issue the same materials manually a second time.

## Implementation parts

### Part 1 — API boundary — complete

Update `src/lib/housekeeping/types.ts`, the housekeeping API parsers/modules,
and tests to match the guide:

- add task version, material snapshot, room targets, inspections, and preview
  types;
- add `additionalMaterials`, pending material replacement, administrator
  amendment, start-preview, completion-preview, room-inventory, and holdings
  requests;
- add structured shortage and stale-version error parsing;
- add operation-key and expected-version inputs for start, complete, and cancel;
- add `includeRoomMaterials` to task-type types and forms.

Acceptance: valid current responses parse, malformed responses fail at the
boundary, and every documented request payload is asserted.

### Part 2 — Task material plan UI — complete

Replace the create-modal read-only task-type preview with the resolved saved
task plan. Add quantity editing, material addition, removal, and full-list
replacement for pending tasks. Clearly distinguish task supplies from room
targets where the API provides that distinction.

Acceptance: users can adjust a pending task without changing any global
template, and an empty final list is supported.

### Part 3 — Start-preview, inspection, and shortage workflow — complete

Add the start-preview dialog and inspection form. Handle:

- room inspection requirements;
- structured multi-material shortage errors;
- stale task versions;
- same-operation retries;
- room start conflicts;
- atomic backend failure without optimistic state changes.

Acceptance: users can understand and resolve a shortage without guessing which
material failed, and a shortage leaves the task pending with no partial issue.

### Part 4 — Completion, cancellation, and holdings — complete

Prefer the paginated material-holdings endpoint or completion-preview over
scanning material catalog pages. Add versioned, idempotent completion and
cancellation requests, cancellation dispositions, and administrator
room-readiness verification.

Acceptance: every positive task holding receives one full disposition; failed
transactions leave the task and inventory unchanged.

### Part 5 — Verification and documentation — local gates complete

Route status, project state, and focused fixtures now match the contract work.
Focused housekeeping/navigation tests, typecheck, lint, and changed-file
formatting pass. Full build and authenticated browser checks for read-only,
housekeeping-operator, inventory-operator, manager, and configuration-admin
roles remain separate evidence gates.

Keep local tests, browser QA, deployed OpenAPI verification, and live mutation
proof as separate evidence. Do not mark the feature complete from health checks
or compilation alone.

## Stop condition

The implementation portion is complete when the guide's task snapshot, material
editing, start-preview, inspection, shortage, version, idempotency, completion,
cancellation, holdings, and room-inventory flows are connected. Browser and
live mutation verification are intentionally not claimed by local checks.

## Risks

- Authenticated browser QA and deployed-contract verification remain open.
- Backend/OpenAPI remains authoritative if the guide and deployed contract
  differ.
