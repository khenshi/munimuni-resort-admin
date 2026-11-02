# QA-07: Inventory, Housekeeping, Materials, and Room Readiness

Status: ready for manual execution

Scope source: repository state as of 2026-11-02.

This subsystem covers housekeeping tasks, task types and material templates,
room-type standards, physical-unit additions, material units and catalog
records, immutable material movements, material holdings, room inventory, task
start inspections, material shortages, completion dispositions, cancellation,
and room-readiness verification. It includes business scenarios and edge cases
such as checkout-created work, stale task versions, depleted stock, inactive
materials, missing/damaged room items, reusable transfers, consumable usage,
disposal, concurrent operators, and recovery after an uncertain mutation.

Accommodation and physical-unit administration is covered in QA-05. Reservation
check-in/out and the stay-readiness page are covered in QA-03; this document
tests the housekeeping and room-inventory effects visible from this subsystem.
Equipment rentals and rental inventory are covered in QA-06. HRIS staff
profiles, shifts, leave, and attendance are covered in QA-08.

## Test setup

### Required accounts

Use accounts with exact permission combinations. The frontend hides many
controls by permission, but the backend owns quantities, holdings, task
versions, room readiness, and every state transition.

| Fixture | Permissions needed | Purpose |
| --- | --- | --- |
| H-A | `housekeeping:read` | Task queue, task details, room inventory, and configuration read boundary |
| H-B | `housekeeping:create` | Create manual housekeeping tasks |
| H-C | `housekeeping:update` | Claim, start, complete, edit pending task materials, and ordinary task updates |
| H-D | `housekeeping:assign` | Assign or unassign eligible housekeeping staff |
| H-E | `housekeeping:cancel` | Cancel open tasks with required dispositions and reason |
| H-F | `housekeeping:configure` | Task types, templates, room standards, and unit additions |
| I-A | `housekeeping-inventory:read` | Inventory routes, materials, holdings, and movement history read access |
| I-B | `housekeeping-inventory:manage` | Create/edit material catalog records and material lifecycle |
| I-C | `housekeeping:configure` | Material-unit configuration; this permission also controls housekeeping configuration |
| I-D | `housekeeping-inventory:stock-in` | Stock-in movement |
| I-E | `housekeeping-inventory:issue` | Issue, transfer, and consume movements |
| I-F | `housekeeping-inventory:return` | Return-to-stock movement |
| I-G | `housekeeping-inventory:adjust` | Dispose and adjustment movements |
| A-A | `accommodations:read` | Active accommodation type/unit lookup and room targets |
| R-A | `reservations:read` | Reservation lookup and checkout-task context |
| ADMIN | `housekeeping:read`, `housekeeping:update`, `housekeeping:cancel`, and role `ADMIN` or `SUPERADMIN` | Administrator amendment and room-readiness verification paths |
| FULL | All applicable permissions above | Complete subsystem execution |
| NONE | Authenticated account with none of the above | Permission isolation and denied-state checks |

The Inventory layout requires `housekeeping-inventory:read`. The Housekeeping
layout requires `housekeeping:read`. `housekeeping:configure` controls both
housekeeping configuration and material-unit configuration in the current
frontend. Run H-A without A-A, R-A, or I-A to verify partial lookup behavior.

### Required records

Create or identify records and record their IDs, versions, references, and
quantities before testing. Use disposable data only.

- Active and inactive material units with code and optional symbol; include a
  unit already referenced by a material.
- Active consumable and reusable materials in `IN_STOCK`, `LOW_STOCK`, and
  `OUT_OF_STOCK` states; include zero on-hand, nonzero in-use, holdings in
  rooms/general use/laundry/maintenance, and an inactive material.
- Active and inactive housekeeping task types with every priority, empty and
  non-empty templates, room-material inclusion enabled/disabled, and reusable
  plus consumable template lines.
- Active accommodation types and physical units, including a room with
  standards, a room with unit additions, an inactive/maintenance room, and a
  room with no requirements.
- A checkout-created pending task, a manual pending task, an assigned task,
  an unassigned task, an in-progress task, a completed task, a cancelled task,
  and a task marked `needsReassignment`.
- Tasks with saved material requirements, room targets, current room holdings,
  no materials, inactive material snapshots, and at least one linked
  reservation.
- A pending task that can start, one with a material shortage, one blocked by
  room inspection, one whose room is unavailable, and one whose task version
  changes during the workflow.
- An in-progress task with consumable, reusable, and room holdings so every
  completion/cancellation disposition can be tested: return to stock, consume,
  keep in room, transfer to laundry/maintenance, and dispose.
- Material movement history for `STOCK_IN`, `ISSUE`, `TRANSFER`,
  `RETURN_TO_STOCK`, `CONSUME`, `DISPOSE`, `ADJUSTMENT_IN`, and
  `ADJUSTMENT_OUT`, including movement references, reasons, source/destination
  holdings, linked tasks, rooms, and actors.

### Time, browser, and evidence setup

- Confirm date/time formatting in Asia/Manila. Use a desktop width of at least
  1280 px and a mobile viewport such as 390 x 820.
- Keep network tools available to inspect expected versions, operation keys,
  idempotency keys, movement payloads, retry behavior, and error details.
- For every mutation, record the task/material/movement/holding ID, version,
  before and after quantities, and server response. A success notice is not
  enough to verify inventory accounting.
- Never record real guest data, staff personal data, credentials, or production
  inventory identifiers in screenshots.

## Current subsystem boundaries

These boundaries are derived from the current repository and integration notes.
The backend contract remains authoritative if it differs.

- Housekeeping Tasks is `/housekeeping`; Configuration is
  `/housekeeping/configuration`. Inventory Movements is `/inventory` with
  `/inventory/movements` as a compatibility route; Materials is
  `/inventory/materials`.
- Checkout-created tasks and manual tasks are distinct sources. A task snapshot
  saves its material requirements, room targets, version, reservation context,
  and inspection history. Editing a pending task replaces that task’s plan; it
  does not change a global task type, room standard, or unit addition template.
- Starting a task uses a read-only start preview and then an atomic,
  versioned/idempotent operation. If stock is short, no partial stock is issued.
  Room-target tasks require inspection quantities that add up to each target.
- Completing or cancelling a task requires a full disposition for every
  positive issued holding. A failed completion/cancellation must leave task and
  inventory state unchanged. Cancellation requires a reason; administrators
  may optionally verify room readiness with a separate reason.
- Material movements are immutable history. Available stock and in-use stock
  change only through authorized movement operations. Movement quantities are
  decimal-safe strings with up to three decimal places in the current client
  contract.
- Consumables can be consumed and reusable materials can be transferred or
  returned. Disposal and stock adjustments require an authorized reason.
  Transfer destinations are Laundry or Maintenance; room issue must match a
  linked task room when both are supplied.
- Room inventory combines accommodation-type standards, physical-unit
  additions, current room quantity, holdings, shortage, and excess. Saving
  standards/additions changes configuration only; it does not move stock.
- Inactive materials remain visible in historical task snapshots and movement
  history. They are not valid new template/task/movement choices.

## Route and navigation inventory

| Entry point | Target/result | Expected behavior |
| --- | --- | --- |
| Housekeeping tasks | `/housekeeping` | Opens Rooms & tasks queue, filters, task details, task creation, assignment, start, completion, and cancellation |
| Housekeeping configuration | `/housekeeping/configuration` | Opens Task types, Room standards, and Unit additions tabs |
| Inventory movements | `/inventory` | Opens immutable movement history and movement actions |
| Inventory movements compatibility route | `/inventory/movements` | Opens the same movements page, not a different ledger |
| Inventory materials | `/inventory/materials` | Opens material catalog, stock states, holdings, and material-unit configuration |
| Housekeeping notification deep link | `/housekeeping?taskId=<task-id>` | Fetches and opens the referenced task detail when permitted |
| Task room inventory | Housekeeping task Details | Loads combined room standards/additions/holdings/shortage/excess for the task room |
| Accommodation configuration boundary | Accommodation type/unit forms | Room standards/additions may also be configured from accommodation workflows; QA-05 covers the surrounding route |

## Permission and access checks

| Case | Steps | Expected result |
| --- | --- | --- |
| ACCESS-001 | Open `/housekeeping` with H-A. | Task queue and details load; create, assignment, task actions, and cancellation controls follow their separate permissions. |
| ACCESS-002 | Open `/housekeeping/configuration` with H-A. | Configuration is readable; create/edit task-type and requirement controls are unavailable without H-F. |
| ACCESS-003 | Open `/inventory` with I-A. | Movement history, movement details, and read-only material context load; movement actions follow separate permissions. |
| ACCESS-004 | Open `/inventory/materials` with I-A. | Material catalog, holdings, and unit list load; material/unit mutations are unavailable. |
| ACCESS-005 | Open `/housekeeping` without `housekeeping:read`. | Route guard denies access and no task or room-inventory data is exposed. |
| ACCESS-006 | Open `/inventory` without `housekeeping-inventory:read`. | Route guard denies access and no material movement or stock data is exposed. |
| ACCESS-007 | Add H-B without H-C. | Create cleaning task appears; claim/start/complete/edit-plan controls remain unavailable. |
| ACCESS-008 | Add H-C without H-B. | Existing task actions appear where state permits; Create cleaning task remains unavailable. |
| ACCESS-009 | Add H-D without H-C. | Assignment controls appear; claim/start/complete controls remain governed by H-C. |
| ACCESS-010 | Add H-E without H-C. | Cancel task appears for open tasks; ordinary task mutations still require their own permission. |
| ACCESS-011 | Add H-F without inventory or accommodation read permissions. | Configuration can be opened, but missing material/room choices show a clear limited-data state rather than invented options. |
| ACCESS-012 | Add I-B without I-A. | Material management controls do not bypass the inventory route read boundary. |
| ACCESS-013 | Add I-D, I-E, I-F, and I-G one at a time. | Stock-in, issue/transfer/consume, return, and dispose/adjustment actions appear only for corresponding permissions. |
| ACCESS-014 | Open task details with and without A-A, R-A, and I-A. | Unit, reservation, and room-inventory enrichment follows available read permissions; task metadata remains separate and accurate. |
| ACCESS-015 | Open an administrator amendment path as a non-admin with H-C, then as ADMIN. | Only the administrator path requires the role-based amendment/readiness behavior; ordinary pending-plan replacement remains distinct. |
| ACCESS-016 | Remove a permission in another session while a form is open, then save. | Backend rejects the mutation safely; no false notice or stale successful state appears. |
| ACCESS-017 | Switch users after loading task details, holdings, and movement history. | Staff names, private references, controls, and selected task/movement state do not leak across accounts. |

## Navigation, filters, and shared list behavior

| Case | Steps | Expected result |
| --- | --- | --- |
| NAV-001 | Use Housekeeping Tasks and Configuration links. | Each link reaches its documented route and only the current section is marked active. |
| NAV-002 | Use Inventory Movements and Materials links. | `/inventory` and `/inventory/materials` show the correct page; `/inventory/movements` resolves to the same movement workflow. |
| NAV-003 | Refresh all four primary routes directly. | Each route reloads independently and preserves its permission boundary. |
| NAV-004 | Use browser Back/Forward between tasks, configuration, materials, and movements. | The correct page and filters render without cross-page state contamination. |
| NAV-005 | Trigger task/material/movement/configuration load failure and Retry. | Error state is clear, no fake records appear, and Retry reloads the current safe request. |
| NAV-006 | Use task status, priority, source, task type, unit, assignment, and reservation filters. | Search submits the selected combination and results match server filters. |
| NAV-007 | Use Assigned to me, Unassigned, Needs reassignment, and a specific staff filter. | Assignment filters are mutually represented correctly and no task is labeled “mine” without server assignment. |
| NAV-008 | Clear task filters after a multi-filter search. | Query and draft filters reset to page 1 with the full task list. |
| NAV-009 | Use material search, kind, catalog status, and stock-state filters. | Results match `CONSUMABLE`/`REUSABLE`, active/inactive, and `IN_STOCK`/`LOW_STOCK`/`OUT_OF_STOCK`. |
| NAV-010 | Use movement type, material, location, room, current holding, task ID, creator name, from date, and to date filters. | Each filter is sent correctly; date bounds cover the selected Manila calendar dates. |
| NAV-011 | Submit leading/trailing spaces and empty filter values. | IDs/names are trimmed where documented and clearing a value removes it from the query. |
| NAV-012 | Produce no matching tasks/materials/movements. | The no-results state explains the current filter context and does not imply records were deleted. |
| NAV-013 | Change page size or page number from a later page. | The list resets or moves within valid bounds and displays server pagination totals. |
| NAV-014 | Open and close details/dialogs with Cancel, Escape, and mobile width. | Unsaved data is discarded on cancel; dialogs and action menus remain keyboard/touch usable. |
| NAV-015 | Reload after any mutation. | Server state, balances, holdings, task status, and movement history are shown from a fresh response. |

## Housekeeping task queue and task details

| Case | Steps | Expected result |
| --- | --- | --- |
| TASK-001 | Open `/housekeeping` with a full task fixture. | Queue displays room/unit, source, task type, priority, status, assignee, created time, and Details action. |
| TASK-002 | Inspect Pending, In progress, Completed, and Cancelled tasks. | Status badges and available actions match the task state; completed/cancelled priority is shown as N/A. |
| TASK-003 | Filter Checkout and Manual source. | Checkout-created and manually created tasks remain distinguishable. |
| TASK-004 | Filter every priority, task type, unit, reservation, and status. | Only matching server records appear. |
| TASK-005 | Filter a task marked `needsReassignment`. | It appears in the reassignment queue and is not presented as safely startable. |
| TASK-006 | Open a task from a list row. | Details fetch authoritative task version, room, source, type, priority, reservation, assignee, notes, saved materials, room targets, and timestamps. |
| TASK-007 | Open `/housekeeping?taskId=<valid-id>`. | The task is fetched and opened even if it is not on the current list page. |
| TASK-008 | Open an invalid, deleted, or unauthorized task ID. | Safe error appears; no unrelated task is selected. |
| TASK-009 | Inspect linked reservation/no-linked-reservation task. | Reservation reference appears only when present; no reservation is invented for a manual/general task. |
| TASK-010 | Inspect task created/started/completed/cancelled actor snapshots. | Actor names and timestamps match server snapshots and remain readable after account changes. |
| TASK-011 | Inspect a task with saved material requirements. | Each material, SKU, unit, and decimal quantity is shown. |
| TASK-012 | Inspect a task with room-material targets and room inspections. | Room targets/inspection history are distinguished from task supply lines. |
| TASK-013 | Inspect room inventory from task details with I-A/H-A. | Combined standards, unit additions, room quantities, holdings, shortage, and excess load for the task room. |
| TASK-014 | Load room inventory with no requirements, no holdings, shortage, and excess. | Each state is visible and does not make an empty room look fully ready. |
| TASK-015 | Trigger room inventory failure from task details. | Task metadata remains visible and the inventory error is isolated/clear. |
| TASK-016 | Open task details without I-A. | Room inventory is not requested or is clearly unavailable; task material snapshot remains visible. |
| TASK-017 | Trigger lookup failure for units, staff, reservations, task types, or materials. | A lookup notice identifies limited filter/options; current task results remain available. |
| TASK-018 | Paginate a large task queue. | Counts, page size, and page transitions match server pagination. |
| TASK-019 | Apply filters while on a later page. | Page resets to first page and no stale rows from the old query remain. |
| TASK-020 | Open task details while another task detail is loading. | Loading state prevents accidental action on the wrong task and final detail matches the clicked task. |
| TASK-021 | Reload after another operator changes task status/assignment. | List and detail show current version/state rather than stale action buttons. |
| TASK-022 | Trigger 403, 404, 429, and 503 task-list responses. | The error message is specific, no task data is fabricated, and Retry is safe. |
| TASK-023 | Trigger malformed task/room-inventory response. | API boundary rejects it as unexpected; corrupt task state is not rendered as valid. |

## Task creation, assignment, and pending material plans

| Case | Steps | Expected result |
| --- | --- | --- |
| TASK-024 | With H-B/A-A, open Create cleaning task. | Form provides physical unit, priority, active task type, optional additional materials, and notes. |
| TASK-025 | Create a minimal manual task for an active room with no task type. | A pending manual task is created with backend-generated snapshot and no invented template lines. |
| TASK-026 | Create a task with an active task type. | Snapshot contains the selected type’s resolved materials and room targets according to the template/configuration at creation time. |
| TASK-027 | Add valid additional active materials to a manual task. | Additional lines appear in the saved task snapshot without changing the global task type. |
| TASK-028 | Add a duplicate material, inactive material, blank material, zero, negative, decimal-invalid, and overprecision quantity. | Validation rejects invalid/duplicate lines; no partial task is created. |
| TASK-029 | Enter notes at blank, normal, maximum, and over-limit values. | Supported note boundaries save; over-limit input is blocked/rejected. |
| TASK-030 | Create for inactive, maintenance, missing, or unauthorized room. | Backend rejects an invalid target; task is not created for an unavailable room. |
| TASK-031 | Create with Low, Normal, High, and Urgent priority. | Priority persists and appears in queue/details until terminal state. |
| TASK-032 | Cancel task creation. | No task or movement is created. |
| TASK-033 | Double-submit task creation or retry after timeout. | One task is created or the uncertain result can be identified; no duplicate task is silently created. |
| TASK-034 | Assign an unassigned pending task to an eligible staff profile. | Assignee snapshot, workload context, and task list update after save. |
| TASK-035 | Assign a task to staff with approved leave, day off, absent/excused attendance, no shift, or high workload warnings. | Warnings are visible; backend decides whether assignment is allowed; UI does not hide the warning or claim availability. |
| TASK-036 | Unassign an open task. | Assignee becomes unassigned and assignment filters reflect the result. |
| TASK-037 | Assign a task while another operator assigns it. | Conflict/version error refreshes task; old assignment is not silently overwritten. |
| TASK-038 | Claim an open pending unassigned task as signed-in staff. | Task becomes assigned to the signed-in staff account if backend permits; claim is not offered for an already assigned task. |
| TASK-039 | Claim a task that another operator claimed first. | Backend conflict is shown and latest assignee is loaded. |
| TASK-040 | Start editing a pending task’s material plan. | Form clearly says it replaces the complete pending plan and does not change global templates. |
| TASK-041 | Replace plan with a valid active material list. | Task snapshot changes, version/state refreshes, and global task type/standards remain unchanged. |
| TASK-042 | Replace plan with an empty list. | Empty plan is supported as documented; start preview shows no task-supply issue unless room targets require work. |
| TASK-043 | Replace a plan containing inactive material, duplicate material, zero, negative, malformed, or overprecision quantity. | Save is blocked/rejected; pending task remains unchanged. |
| TASK-044 | Replace a plan on a task with room-material targets. | Warning explains that replacing the plan removes room-material inspection targets; saved result reflects the explicit replacement. |
| TASK-045 | Amend a pending plan as ADMIN with a reason and expected version. | Amendment saves with reason/version and is distinguishable from ordinary replacement. |
| TASK-046 | Attempt administrator amendment without reason, with whitespace reason, or as non-admin. | Validation/backend rejects it; no silent plan change occurs. |
| TASK-047 | Edit plan while another operator changes the task version. | Backend returns conflict; latest task is reloaded and old plan is not overwritten. |
| TASK-048 | Edit a task type/template after a task snapshot exists. | Existing task snapshot remains unchanged; only newly created tasks use the changed template. |
| TASK-049 | Edit room standards/additions after a task snapshot exists. | Existing task targets/snapshot remain stable; new tasks/room inventory use the new configuration according to backend timing. |
| TASK-050 | Reload after creation, assignment, claim, plan replacement, or amendment. | Queue/detail shows authoritative task version, assignee, plan, and status. |

## Start preview, room inspection, and material shortages

| Case | Steps | Expected result |
| --- | --- | --- |
| START-001 | Open Start task on an assigned pending task. | A read-only start preview loads current version, status, material required/available/shortage/issue quantities, room targets, holdings, and blockers. |
| START-002 | Open Start on an unassigned task. | Start is unavailable or preview blocks the operation until assignment is resolved. |
| START-003 | Open Start on completed, cancelled, or in-progress task. | Start action is unavailable; no duplicate issue occurs. |
| START-004 | Preview a task with enough stock and no room targets. | `canStart` is true when all other blockers are clear; no partial or guessed issue quantity is shown. |
| START-005 | Preview a task with enough stock and room-material targets. | Inspection rows appear for every target with target/current quantities and usable/missing/damaged fields. |
| START-006 | Enter inspection values whose usable + missing + damaged equals target for each line. | Start can submit with each complete inspection line and optional notes. |
| START-007 | Enter inspection values whose sum is less than target. | Start is blocked; the UI explains quantities must add up to the target. |
| START-008 | Enter inspection values whose sum is greater than target. | Start is blocked; no stock is issued. |
| START-009 | Enter blank, negative, malformed, or overprecision inspection quantities. | Validation rejects them; the room inspection is not saved partially. |
| START-010 | Enter a 500-character inspection note and then exceed the limit. | Valid note saves; over-limit input is blocked/rejected. |
| START-011 | Preview a material shortage. | Every shortage shows required, available, shortage, unit, and a clear restock/edit-plan path. |
| START-012 | Attempt Start with a shortage. | Operation is blocked or atomically rejected; no available partial quantity is issued. |
| START-013 | Restock the shortage in Inventory, refresh preview, then start. | New available amount is shown and start succeeds if all other blockers clear. |
| START-014 | Edit the pending task plan to reduce/remove shortage, refresh preview, then start. | New snapshot/version is used; old shortage data is not submitted. |
| START-015 | Make a required material inactive while preview is open. | Preview/submit rejects or refreshes; inactive material is not issued as active supply. |
| START-016 | Make target room inactive/maintenance while preview is open. | Start is blocked by current room state; no stock is issued for an unavailable room. |
| START-017 | Change room holdings/standards while inspection is open. | Fresh preview/version is required; old inspection cannot overwrite new room state. |
| START-018 | Change task plan/version between preview and Start. | Backend rejects stale expected version; UI refreshes task/preview and requires review. |
| START-019 | Double-click Start or retry after timeout. | One operation key protects the atomic issue; task is either started once or remains pending without duplicate movement. |
| START-020 | Inspect a successful Start after reload. | Task is in progress, operation actor/time/version are current, material holdings/movements are created, and room inspections are saved. |
| START-021 | Verify start movement for multiple materials. | Each saved plan line is issued at the full required quantity, with task/room destination context and before/after balances. |
| START-022 | Trigger 403, 404, 409, 429, 503, and structured shortage errors. | UI shows appropriate error; 409 reloads current task; shortage details identify materials; no false start appears. |
| START-023 | Close Start after preview without submitting. | No task status, inspection, holding, or movement changes. |

## Completion, cancellation, dispositions, and room readiness

| Case | Steps | Expected result |
| --- | --- | --- |
| COMPLETE-001 | Open Complete task for an in-progress task. | Completion preview loads current version, blockers, and every outstanding positive holding. |
| COMPLETE-002 | Complete a task with no outstanding holdings. | UI explains no holdings need settlement and allows completion if preview says `canComplete`. |
| COMPLETE-003 | Choose Return to stock for a reusable holding. | Full holding quantity returns to available stock and creates immutable return movement. |
| COMPLETE-004 | Choose Consume for a consumable holding. | Full holding quantity is consumed; on-hand/in-use balances and movement history update. |
| COMPLETE-005 | Attempt Consume for a reusable holding. | UI excludes it or rejects it; reusable stock is not consumed. |
| COMPLETE-006 | Choose Keep in room for a holding located in the task room. | Full quantity remains in the room and room inventory reflects the holding. |
| COMPLETE-007 | Attempt Keep in room for a holding in another location/room. | Option is unavailable or backend rejects it; material is not assigned to the wrong room. |
| COMPLETE-008 | Choose Transfer for a reusable holding to Laundry. | Full quantity transfers to Laundry and records destination holding/movement. |
| COMPLETE-009 | Choose Transfer for a reusable holding to Maintenance. | Full quantity transfers to Maintenance and records destination holding/movement. |
| COMPLETE-010 | Attempt Transfer for a consumable holding. | Option is unavailable or rejected; no invalid reusable holding is created. |
| COMPLETE-011 | Choose Dispose and enter a valid reason. | Full quantity is disposed and reason is retained in disposition/movement history. |
| COMPLETE-012 | Choose Dispose with blank, whitespace, 500-character, and over-limit reason. | Blank/over-limit reason is rejected; valid boundary saves. |
| COMPLETE-013 | Leave one holding without a disposition. | Completion is blocked; no other disposition is applied partially. |
| COMPLETE-014 | Submit a disposition quantity different from the full holding quantity through a manipulated request. | Backend rejects incomplete settlement; task remains in progress and holding remains outstanding. |
| COMPLETE-015 | Complete with multiple holdings and mixed valid dispositions. | All dispositions apply transactionally; task completes only when every holding is settled. |
| COMPLETE-016 | Make a holding unavailable/changed while completion preview is open. | Version/conflict refreshes preview, clears stale choice, and requires renewed confirmation. |
| COMPLETE-017 | Double-click Complete or retry after timeout. | Operation key prevents duplicate dispositions/movements and task completion occurs at most once. |
| COMPLETE-018 | Complete successfully and reload. | Task is completed, completed actor/time/version and dispositions are visible, holdings are settled, and room state is updated. |
| COMPLETE-019 | Open Cancel task for an open task. | Cancellation form requires reason and loads outstanding holdings for full disposition. |
| COMPLETE-020 | Cancel with blank, whitespace, 500-character, and over-limit reason. | Required/length validation behaves correctly; no cancellation without a valid reason. |
| COMPLETE-021 | Cancel with valid return/consume/keep/transfer/dispose dispositions. | All issued holdings are settled transactionally and task becomes cancelled with reason. |
| COMPLETE-022 | Cancel without a disposition for one holding. | Cancellation is blocked and no holdings are silently restored. |
| COMPLETE-023 | Cancel a pending task with no holdings. | Valid reason is enough unless another blocker applies; no stock movement is invented. |
| COMPLETE-024 | Cancel an in-progress task with outstanding reusable and consumable holdings. | Full disposition rules remain enforced; reusable cannot be consumed and transfer requires destination. |
| COMPLETE-025 | As ADMIN, enable Verify room ready after cancellation without readiness reason. | Cancellation is blocked until readiness reason is entered. |
| COMPLETE-026 | As ADMIN, cancel with readiness verification and valid reason. | Task cancellation and readiness verification follow backend response; room status/readiness is not locally invented. |
| COMPLETE-027 | As non-admin, inspect room-readiness verification control. | The administrator-only verification option is absent/unavailable. |
| COMPLETE-028 | Cancel/complete while task version changes. | Backend rejects stale expected version, reloads task, and leaves original state/holdings unchanged. |
| COMPLETE-029 | Trigger completion/cancellation 403, 404, 409, 429, and 503. | Error is clear; conflict refreshes latest task; no partial disposition is claimed. |
| COMPLETE-030 | Inspect completed/cancelled detail after reload. | Terminal status, reason, actor/time, dispositions, room inventory, and movement history agree. |

## Material catalog, units, stock state, and holdings

| Case | Steps | Expected result |
| --- | --- | --- |
| MATERIAL-001 | Open `/inventory/materials` with I-A. | Catalog shows SKU/name/kind/unit, on-hand/in-use, stock state, status, filters, holdings details, and material-unit list. |
| MATERIAL-002 | Search exact/partial/mixed-case/whitespace SKU or name. | Results match backend search and trim supported values. |
| MATERIAL-003 | Filter consumable/reusable, active/inactive, in-stock/low-stock/out-of-stock. | Rows match each filter; page resets when filters change. |
| MATERIAL-004 | Open material details. | Details show SKU, kind, unit, on-hand, in-use, threshold, stock state, status, description, and outstanding holdings. |
| MATERIAL-005 | Inspect holding with room, general-use, laundry, maintenance, task, origin movement, and quantity context. | Holding context is complete and not flattened into an incorrect room or stock amount. |
| MATERIAL-006 | Create an active consumable material with valid SKU/name/unit/threshold. | Material saves with server ID, unit, zero/known stock, and active catalog state. |
| MATERIAL-007 | Create an active reusable material with valid values. | Kind persists and later movement choices follow reusable rules. |
| MATERIAL-008 | Submit blank/over-limit/duplicate SKU, blank name, inactive/missing unit, and invalid kind. | Validation/backend rejects invalid records; no duplicate material appears. |
| MATERIAL-009 | Enter threshold zero, positive, negative, malformed, four-decimal, and maximum supported quantity. | Non-negative decimal values with supported precision save; invalid values are rejected. |
| MATERIAL-010 | Edit name, description, unit, threshold, and active/inactive status individually. | Changes persist; SKU/kind remain stable on edit and stock/holdings are not reset. |
| MATERIAL-011 | Inactivate a material with no holdings and with active template/holding references. | Future choices are disabled/blocked according to backend; historical snapshots/holdings remain visible. |
| MATERIAL-012 | Reactivate an inactive material. | It becomes available for future valid catalog/template/movement choices only after server success. |
| MATERIAL-013 | Change a material’s unit while stock/holdings exist. | Backend applies or rejects the change safely; quantities are not reinterpreted under a new unit silently. |
| MATERIAL-014 | Add material unit with valid code/symbol, maximum length, invalid characters, blank, duplicate, and over-limit values. | Code follows 1–32 allowed-character rule; invalid/duplicate unit is rejected. |
| MATERIAL-015 | Edit a unit symbol and active state. | Code remains stable; active status and symbol refresh in material forms/details. |
| MATERIAL-016 | Inactivate a unit referenced by a material. | Existing material remains readable; new material creation cannot choose inactive unit and backend protects incompatible updates. |
| MATERIAL-017 | Try to create material with no active units. | Form cannot submit and explains that an active unit is required. |
| MATERIAL-018 | Inspect low-stock threshold crossing after stock-in/issue/return/consume. | Stock state becomes IN_STOCK, LOW_STOCK, or OUT_OF_STOCK from server values, not a client guess. |
| MATERIAL-019 | Inspect zero on-hand but positive in-use material. | On-hand, in-use, holdings, and OUT_OF_STOCK/LOW_STOCK state remain distinct. |
| MATERIAL-020 | Inspect inactive material in historical task/movement details. | Historical reference and unit/quantity remain visible even though new selection is disabled. |
| MATERIAL-021 | Open materials with I-B absent. | Catalog details and holdings load but create/edit/status controls are absent. |
| MATERIAL-022 | Open material units with H-F absent. | Unit list is readable where inventory read permits; add/edit/status controls are absent. |
| MATERIAL-023 | Trigger catalog/unit list, detail, and mutation 403/404/409/429/503. | Error mapping is safe, no fake balance appears, and conflicts refresh catalog data. |
| MATERIAL-024 | Reload after each catalog/unit mutation. | Server values persist and no optimistic stock movement occurs from metadata changes. |
| MATERIAL-025 | Load malformed material/unit response or unknown enum. | API boundary rejects unexpected data rather than rendering corrupt stock or holding state. |

## Immutable material movements and holdings

| Case | Steps | Expected result |
| --- | --- | --- |
| MOVE-001 | Open `/inventory` with I-A. | Movement history shows type/reference or reason, material lines/quantities, actor, Manila timestamp, filters, pagination, and View actions. |
| MOVE-002 | Open `/inventory/movements`. | The same movement workflow loads and does not create a separate history source. |
| MOVE-003 | Filter every movement type. | `STOCK_IN`, `ISSUE`, `TRANSFER`, `RETURN_TO_STOCK`, `CONSUME`, `DISPOSE`, `ADJUSTMENT_IN`, and `ADJUSTMENT_OUT` results are distinguishable. |
| MOVE-004 | Filter by material, location, room, current holding, task ID, creator, from date, and to date. | Results reflect server filters and Manila date boundaries. |
| MOVE-005 | Open movement details. | Detail shows type, source movement, task/reference/reason, actor/time, each line before/after quantity/in-use balance, and source/destination holding snapshots. |
| MOVE-006 | Open a movement deleted/unauthorized by another user. | Safe not-found/access error appears; no unrelated movement detail opens. |
| MOVE-007 | With I-D, stock in one active consumable/reusable material. | Positive stock-in creates immutable movement, raises on-hand, and creates no room holding. |
| MOVE-008 | Stock in multiple material lines once each. | All lines save in one movement; duplicate line/material is rejected. |
| MOVE-009 | Stock in zero, negative, malformed, four-decimal, and valid three-decimal quantity. | Only positive supported decimal quantity saves. |
| MOVE-010 | Enter optional stock-in reference at blank, 150, and over 150 characters. | Valid reference saves; over-limit input is rejected. |
| MOVE-011 | Double-click stock-in or retry after timeout. | Payload-bound idempotency creates one movement and one stock change. |
| MOVE-012 | With I-E, issue material to General use. | Holding is created at GENERAL_USE, available/on-hand/in-use balances update, and movement is immutable. |
| MOVE-013 | Issue reusable material to Laundry or Maintenance. | Destination holding is created if backend permits; location and material kind remain accurate. |
| MOVE-014 | Issue material to a Room with explicit destination room. | Holding attaches to that active room and movement detail shows destination room. |
| MOVE-015 | Issue material to a Room using linked task room. | Destination matches the linked task room and task context is saved. |
| MOVE-016 | Supply both a linked task room and a different explicit room. | Client/backend rejects mismatched destination; no holding is created in the wrong room. |
| MOVE-017 | Issue consumable to Laundry or Maintenance. | Client/backend rejects it because consumables may only be issued to Room or General use. |
| MOVE-018 | Issue more than available, zero, negative, malformed, or overprecision quantity. | Backend rejects insufficient/invalid stock and no partial issue is recorded. |
| MOVE-019 | Link issue to pending/in-progress task and to completed/cancelled task. | Valid task context is saved; invalid terminal task context is rejected or not offered. |
| MOVE-020 | With I-E, transfer a reusable holding to Laundry and Maintenance. | Full/valid quantity moves from source holding to destination holding and source balance decreases. |
| MOVE-021 | Transfer a consumable holding. | Client/backend rejects transfer because only reusable materials can be transferred. |
| MOVE-022 | Transfer without holding, wrong material’s holding, or over holding quantity. | Validation/backend rejects the request and leaves source holding unchanged. |
| MOVE-023 | With I-F, return partial reusable/holding quantity to stock. | `RETURN_TO_STOCK` movement reduces holding and increases available stock by the returned amount. |
| MOVE-024 | Return full holding quantity to stock. | Holding is closed/removed as appropriate and full quantity becomes available. |
| MOVE-025 | Return zero, negative, over holding quantity, or wrong holding. | Backend rejects invalid return; no stock is created from nonexistent material. |
| MOVE-026 | Consume a consumable holding. | `CONSUME` movement reduces in-use holding and records consumption; no available-stock increase is falsely shown. |
| MOVE-027 | Consume reusable holding. | Client/backend rejects the invalid kind/action combination. |
| MOVE-028 | Dispose a holding with I-G and valid reason. | Full/valid quantity is disposed with reason; source holding/balance updates and immutable history retains reason. |
| MOVE-029 | Dispose with blank, whitespace, 500, and over-limit reason. | Reason is required; valid boundary saves and over-limit/blank values fail. |
| MOVE-030 | Adjust stock in with I-G. | Available stock increases through `ADJUSTMENT_IN` and reason is required. |
| MOVE-031 | Adjust stock out with I-G. | Available stock decreases through `ADJUSTMENT_OUT` and reason is required; it cannot reduce below valid stock. |
| MOVE-032 | Adjust with no reason, insufficient stock, zero, negative, malformed, and overprecision quantity. | Invalid adjustment is rejected with no balance change. |
| MOVE-033 | Submit multiple material lines with duplicate material IDs. | Form blocks duplicate lines and backend receives one line per material at most. |
| MOVE-034 | Add 1, 100, and 101 movement lines. | Supported line limit is enforced and no unusable excess form state is saved. |
| MOVE-035 | Load movement action menu with no active materials. | Actions are disabled and UI explains no active materials are available. |
| MOVE-036 | Load task/room lookup failure inside issue/transfer dialog. | Error identifies unavailable lookup; backend validation remains authoritative and no wrong room/task is preselected. |
| MOVE-037 | Change material after selecting a holding. | Holding selection clears and must be reselected for the new material. |
| MOVE-038 | Change destination from Room to non-room. | Room selection clears and no room ID is submitted for General use/Laundry/Maintenance. |
| MOVE-039 | Cancel any movement dialog after editing lines/reference/reason. | No movement or stock change occurs. |
| MOVE-040 | Trigger movement 403, 404, 409, 429, and 503. | Error is clear; 409 refreshes material/movement data and no partial mutation is claimed. |
| MOVE-041 | Retry the same movement after a timeout. | Same idempotency key is reused for unchanged payload; one movement results. |
| MOVE-042 | Change a movement payload after a failed attempt. | New payload gets a new idempotency attempt and old values are not mixed into the request. |
| MOVE-043 | Verify immutable history after a material name/unit/status edit. | Historical movement retains original material/quantity/actor/snapshot context according to backend history contract. |
| MOVE-044 | Verify movement before/after available and in-use balances against material detail. | Movement detail and material summary agree with server values; browser does not recalculate a conflicting balance. |
| MOVE-045 | Filter by from date equal to to date and across a month/year boundary. | The selected Manila calendar day/range is included correctly. |
| MOVE-046 | Display long references, reasons, task IDs, and holding IDs on mobile. | Full identifiers remain accessible and action controls do not disappear behind clipping. |

## Housekeeping configuration and room readiness data

| Case | Steps | Expected result |
| --- | --- | --- |
| CONFIG-001 | Open `/housekeeping/configuration` with H-F/I-A/A-A. | Task types, Room standards, and Unit additions tabs load with current records. |
| CONFIG-002 | Open Task types tab without H-F. | Task types are readable; Add/Edit controls are unavailable. |
| CONFIG-003 | Create a task type with valid code/name/default priority. | Task type is created and its material template can be saved separately. |
| CONFIG-004 | Submit blank, duplicate, over-limit, or malformed task-type code/name. | Validation/backend rejects invalid type without leaving a partial template. |
| CONFIG-005 | Set default priority Low/Normal/High/Urgent and include-room-materials on/off. | Settings persist and affect new task snapshots only. |
| CONFIG-006 | Create a task type with empty template. | Empty template is supported and starting it issues no task supplies unless room targets apply. |
| CONFIG-007 | Add active consumable/reusable template lines. | Each line saves with positive quantity and unit. |
| CONFIG-008 | Add inactive/blank/duplicate/zero/negative/malformed/overprecision template line. | Save is blocked/rejected; prior template remains unchanged. |
| CONFIG-009 | Edit a task type and replace its complete template. | Existing tasks keep their saved snapshot; future tasks use the new template. |
| CONFIG-010 | Deactivate a task type referenced by existing tasks. | Existing task snapshots remain readable; new task-type choices exclude it. |
| CONFIG-011 | Reactivate task type. | It returns to future active choices after successful save. |
| CONFIG-012 | Open Room standards with no active accommodation types. | Empty state explains an active accommodation record is required. |
| CONFIG-013 | Save valid standards for an active accommodation type. | Standards replace the complete list and affect future room targets/inventory; stock does not move. |
| CONFIG-014 | Save empty standards. | Existing standards are removed for that type without creating a stock movement. |
| CONFIG-015 | Add duplicate/inactive/blank/invalid/zero/negative/overprecision standard line. | Validation blocks the save and preserves previous standards. |
| CONFIG-016 | Open Unit additions with active units and save valid additions. | Additions replace the complete unit-specific list and room inventory updates after reload. |
| CONFIG-017 | Save empty unit additions. | Existing additions are removed; no stock movement occurs. |
| CONFIG-018 | Choose an inactive room or material while the form is open. | Inactive options are disabled/rejected; existing saved line is preserved until valid replacement. |
| CONFIG-019 | Change standards/additions while a pending task’s start preview is open. | Existing task snapshot remains stable; new preview/version determines whether start can continue. |
| CONFIG-020 | Change standards/additions and inspect room inventory. | Target, shortage, excess, and holdings are recalculated from current configuration and current stock. |
| CONFIG-021 | Trigger configuration/material/accommodation lookup failure. | Page shows a clear error or limited-data state; it does not save IDs from another target. |
| CONFIG-022 | Race two users saving the same task type/standards/additions. | Backend conflict or last-authoritative result is shown; no silently merged duplicate lines appear. |
| CONFIG-023 | Refresh after each configuration mutation. | Saved complete lists, active state, and target selection match backend. |

## Business scenarios and cross-subsystem edge cases

These cases are mandatory for sign-off. They verify operational outcomes across
tasks, room readiness, stock, holdings, and movement history. Record all
affected IDs, versions, quantities, operation keys/idempotency keys, and
server-side before/after values.

| Case | Business scenario and steps | Expected result |
| --- | --- | --- |
| BIZ-001 | A guest checks out of a room with configured standards and unit additions. Open Housekeeping. | A checkout-sourced task appears with the correct room/reservation context and backend-generated snapshot. |
| BIZ-002 | A staff member creates a manual cleaning task for the same room. | Manual source is distinct from checkout source and does not duplicate/overwrite the checkout task. |
| BIZ-003 | A task type template changes after a checkout task is created. | Existing task’s saved materials/targets remain unchanged; only future task creation uses the new template. |
| BIZ-004 | A room standard changes after a task has been started. | Existing task holdings/inspection are not rewritten; room inventory/new tasks reflect current configuration separately. |
| BIZ-005 | A pending task is assigned to a worker on approved leave. | Availability warning is visible and backend decides whether assignment is allowed; no warning is hidden. |
| BIZ-006 | A worker claims a task while a manager assigns it to someone else. | One authoritative assignment wins; the other operator sees conflict and reloads before action. |
| BIZ-007 | A pending task’s material plan is edited by two users. | Version conflict prevents silent overwrite and latest complete plan is shown. |
| BIZ-008 | A task needs five units of a consumable but only three are available. | Start preview reports shortage 2 and Start does not issue three as a partial task. |
| BIZ-009 | Staff restocks exactly the shortage, then retries Start. | Preview shows no shortage; one atomic Start issues the full saved plan. |
| BIZ-010 | Staff restocks while Start request is in flight. | Backend rechecks atomically; there is no duplicate or partial issue. |
| BIZ-011 | Start request times out after stock may have been issued. | Retrying with same operation key yields one task start/movement set; reload determines the committed state. |
| BIZ-012 | A room-target task has target 5, current room quantity 3, and inspection values usable 3, missing 1, damaged 1. | Inspection sums to target and starts with recorded inspection facts. |
| BIZ-013 | Inspection reports missing/damaged items while the room has enough supply stock. | Start records facts and issues the saved task plan; it does not mistake missing room items for stock shortage. |
| BIZ-014 | Inspection values exceed the room target. | Start is blocked and no stock/holding changes. |
| BIZ-015 | A room becomes maintenance during Start preview. | Start is blocked or conflict-refreshed; no task is started for an unavailable room. |
| BIZ-016 | A started task has consumable holding remaining. Choose Consume on completion. | Full holding is consumed and room/task status completes transactionally. |
| BIZ-017 | A started task has reusable holding returned in good condition. Choose Return to stock. | Full reusable quantity returns to available stock with movement history. |
| BIZ-018 | A reusable item must go to Laundry after cleaning. Choose Transfer to Laundry. | Source holding closes/reduces and Laundry holding is created; no available stock increase is falsely recorded. |
| BIZ-019 | A reusable item needs Maintenance. Choose Transfer to Maintenance. | Maintenance holding is created and quantity remains out of available stock. |
| BIZ-020 | A consumable is selected for Transfer or a reusable item for Consume. | Invalid business action is blocked/rejected; no holdings change. |
| BIZ-021 | A room item is kept in the same room after task completion. | Keep in room is offered only for a holding in the task room and room inventory reflects it. |
| BIZ-022 | A damaged holding is disposed during completion. | Disposal requires reason and full quantity; history preserves the disposal reason. |
| BIZ-023 | Completion is attempted with one outstanding holding left unset. | Task remains in progress and no other disposition is partially committed. |
| BIZ-024 | Cancellation occurs after stock was issued but before work completes. | Cancellation requires reason and full dispositions; it does not automatically restore stock without explicit disposition. |
| BIZ-025 | ADMIN cancels a task and verifies room readiness. | Readiness verification requires its own reason and backend updates/readiness result are shown. |
| BIZ-026 | Non-admin tries to verify readiness during cancellation. | Verification control is unavailable and no unauthorized readiness assertion is sent. |
| BIZ-027 | A task version changes after completion preview. | Complete/cancel returns conflict, reloads latest holdings/version, and requires new decisions. |
| BIZ-028 | An inventory movement is recorded while task Start is in flight. | Backend stock/version authority decides; task does not start with a partial or stale balance. |
| BIZ-029 | A material is inactivated while a pending task plan still references it. | Historical/pending snapshot remains visible, but new replacement/template/movement choices require an active material. |
| BIZ-030 | A material unit is inactivated while materials use it. | Existing quantities remain interpretable; new catalog entries cannot choose the inactive unit. |
| BIZ-031 | A room’s standard and unit addition both include the same material. | Room inventory sums standard + addition correctly and does not duplicate the material as separate incorrect rows. |
| BIZ-032 | Room inventory has excess material. | Excess is displayed separately from shortage; no automatic disposal or stock mutation occurs. |
| BIZ-033 | Room inventory has shortage but no room holding. | Shortage is visible and actionable through configuration/task/movement workflows; page does not claim room readiness. |
| BIZ-034 | A movement is recorded to a room with no linked task, then a task is created. | Holding retains room/location context; task snapshot does not retroactively claim the independent movement. |
| BIZ-035 | A movement is linked to a task but destination room differs from task room. | Validation rejects mismatch and no holding is created in the wrong room. |
| BIZ-036 | Two operators return the same holding concurrently. | One movement succeeds; the other gets conflict/current-holding error and does not increase stock twice. |
| BIZ-037 | Stock adjustment out would make available stock negative. | Backend rejects unsafe adjustment and preserves prior balances/history. |
| BIZ-038 | A consumable is issued to a room, consumed on completion, and later inspected as missing. | Each state is represented by the correct holding/movement/inspection record; no operation rewrites earlier history. |
| BIZ-039 | A reusable item is transferred to Maintenance, then returned to stock after repair. | Transfer and return are separate immutable movements; available stock increases only on return. |
| BIZ-040 | A failed movement request returns 409 after another operator changes stock. | UI refreshes material/movement data and requires a new review; it does not retry automatically with stale quantity. |
| BIZ-041 | Material movement request times out after server commit. | Same idempotency key is reused for unchanged payload and exactly one movement remains after reload. |
| BIZ-042 | A completed task’s linked material is renamed or deactivated. | Completed task snapshot and movement history retain stable material identity/quantity; live catalog state is separate. |
| BIZ-043 | A checkout task is cancelled because the stay is cancelled. | Task cancellation uses the task workflow with reason/dispositions; it is not silently deleted by reservation status change. |
| BIZ-044 | A pending task is opened in two tabs; one starts it. | The other tab cannot start stale task version and refreshes to in-progress state. |
| BIZ-045 | A room is deactivated/put into maintenance while it has open housekeeping tasks. | Task and room state remain visible; new actions are backend-validated and no open task is silently lost. |
| BIZ-046 | Movement history is filtered across Manila midnight and a month/year boundary. | From/to filters include exactly the intended calendar dates and timestamps display in Manila. |
| BIZ-047 | A material has three-decimal quantities and is moved through stock/holding/return paths. | Decimal precision is preserved as server strings; no binary/rounding drift changes inventory. |
| BIZ-048 | A malformed API response includes an unknown task status, movement type, material kind, or location. | Boundary parser fails safely and no invalid business state is shown as a successful record. |

## Execution and defect notes

For every failure, capture the case ID, route, account permissions, task and
material IDs, room/unit ID, reservation reference if present, task version,
movement/holding IDs, Manila date/time, browser/viewport, exact observed result,
and request ID when shown. For every stock or readiness defect, include before
and after on-hand, in-use, available holding, shortage, excess, task status,
task version, and movement history values. Record whether the failure affected
configuration, a task snapshot, a task transition, room readiness, stock,
holdings, or immutable audit history.
