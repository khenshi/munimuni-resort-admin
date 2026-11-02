# QA-08: HRIS, Staff Profiles, Schedules, Attendance, Leave, and My HRIS

Status: ready for manual execution

Scope source: repository state as of 2026-11-02.

This subsystem covers the Human resources page, staff profiles, HRIS
configuration, department manager scope, weekly roster planning and
publication, attendance recording and corrections, attendance history, leave
requests/reviews/cancellation/withdrawal, and the linked employee's My HRIS
self-service route. It includes business scenarios and edge cases such as
overnight shifts, Manila date boundaries, late punches, invalid break values,
leave overlap, released duties, self-review prevention, stale versions,
duplicate submissions, partial all-department publication, ended employment,
and recovery after uncertain saves.

Accommodation, reservation, payment, inventory, housekeeping, equipment, and
account-password workflows are covered by the other QA documents. The backend
contract remains authoritative if it differs from this frontend-derived
checklist.

## Test setup

### Required accounts

Use separate browser profiles or private windows. Permissions below are the
minimum useful combinations; use the real role/permission assignment mechanism
for the environment.

| Fixture | Permissions or role | Purpose |
| --- | --- | --- |
| H-A | `hris:read` | Read HRIS configuration, attendance history, and HRIS context |
| S-A | `staff:read` | Staff directory and profile read boundary |
| S-B | `staff:manage` plus an HRIS administrator role (`ADMIN`, `SUPERADMIN`, or `HR`) | Create/edit staff profiles, employment, account links, and personnel history |
| SCH-A | `hris:schedule` | Weekly roster read, edit, save, and publish |
| ATT-A | `hris:attendance` | Duties, attendance recording, and correction submission |
| LEAVE-A | `hris:leave` | Leave listing and leave request/cancel operations |
| APPROVE | `hris:approve` plus the relevant read permission | Review attendance corrections and leave requests |
| USERS-A | `users:read` plus `hris:read` | Resolve attendance-history actor names when needed |
| MANAGER | active `MANAGER` account assigned to one department | Department-scoped operational behavior |
| SELF | account linked to an active staff profile | My HRIS, self leave, and self attendance correction |
| FULL | All applicable permissions above | Complete workflow execution |
| NONE | Authenticated account without the HRIS/staff permissions above | Denied-state and leakage checks |

`staff:manage` alone does not make an account an HRIS administrator in the
current frontend. Configuration and staff mutations also require the allowed
administrator role. Department-manager assignment only offers active manager
accounts. Backend authorization must still be checked separately from hidden
controls.

### Required records

Create or identify disposable records before execution. Record IDs, versions,
dates, linked account IDs, and department IDs in the test log.

- An active department with housekeeping disabled, an active department with
  housekeeping enabled, and an inactive department.
- Active and inactive job titles.
- Active same-day shift templates, an overnight template such as 22:00-06:00,
  and a 24-hour template where start equals end.
- Active linked staff in several employment types, an active unlinked staff
  profile, an ended staff profile with an end date, and a profile using an
  inactive department or job title historically.
- At least two active manager accounts, one assigned to a department and one
  unassigned; include a manager account already assigned to another department
  if the backend permits multiple scope records.
- A published roster containing shifts, day-off entries, a future unreleased
  duty, an overnight duty, a duty in the past, and a duty with recorded
  attendance.
- Duties in `PENDING`, `INCOMPLETE`, `RECORDED`, and `NOT_REQUIRED` states.
  Include `PRESENT`, `ABSENT`, and `EXCUSED` attendance outcomes, a late
  attendance, an undertime attendance, and an attendance correction in each
  pending/approved/rejected state.
- A leave request in every visible status: `PENDING`, `APPROVED`, `REJECTED`,
  `WITHDRAWN`, and `CANCELLED`; include a request submitted by the current
  reviewer and a request for the current reviewer's own staff profile.
- An approved leave overlapping an unreleased shift, an overlap with an
  attendance record, an overnight shift crossing into the leave range, and a
  leave whose dates are outside the default filter.
- A record whose version is changed by a second browser during an edit, plus
  an API/network failure fixture for save, publish, review, and cancellation.

### Time, browser, and evidence setup

- Confirm all displayed dates and times use Asia/Manila. Test around midnight
  in Manila and around the daylight-saving transitions of the tester's local
  machine; Manila itself does not observe DST.
- Use a desktop viewport of at least 1280 px and a mobile viewport such as
  390 x 820. Test keyboard-only operation for every dialog and table action.
- Keep request/response inspection available. For mutations, capture the
  server ID, version before and after, request ID when shown, and the final
  server state. A toast or success notice alone is not evidence.
- Never record passwords, access tokens, real staff personal data, or real
  emergency contacts in screenshots or test notes.

## Current subsystem boundaries

- `/hris` is the main HRIS workflow route. Its tabs are Staff profiles,
  Weekly schedule, Attendance, Leave, and Configuration. Tabs are permission
  filtered; Configuration is the entry point for Departments, Job titles, and
  Shift templates.
- `/hris/configuration` is a compatibility entry point that opens the
  Configuration tab of the same HRIS view. It is not a separate catalog.
- `/my-hris` is employee self-service for the linked active staff profile. It
  loads the profile, summary, published duties, leave panel, and attendance
  correction actions.
- HRIS configuration data is active/inactive rather than deleted from the
  current UI. Inactive records remain discoverable and editable but should not
  be offered as new selections where the form excludes them.
- Staff profile creation does not create a login account. A profile can be
  linked to one existing account; account activation/deactivation remains a
  separate access workflow.
- Rosters are weekly Monday-Sunday drafts. Save draft does not expose changes
  to staff; Publish creates the staff-visible schedule. The all-departments
  view saves and publishes each active department separately.
- Attendance and leave dates are interpreted in Manila. Attendance history is
  separate from correction requests. A correction request retains the base
  attendance version and requires a reason.
- Approval of leave releases overlapping unreleased duties transactionally.
  Cancelling approved leave does not restore released shifts; schedule changes
  must be made separately.
- A recorded shift cannot be removed, reassigned, date-changed, or converted
  to day off. Its hours may be changed only with a schedule correction reason
  before publication.

## Route and navigation inventory

| Entry point | Target/result | Expected behavior |
| --- | --- | --- |
| Human resources | `/hris` | Opens the HRIS page and selects the first accessible workflow tab or the requested initial tab. |
| HRIS configuration compatibility route | `/hris/configuration` | Opens the same HRIS page with Configuration selected. |
| My HRIS | `/my-hris` | Opens linked employee self-service profile, summary, published duties, leave, and corrections. |
| HRIS Staff profiles tab | `/hris` tab `Staff profiles` | Directory, filters, profile details, and staff-manager actions. |
| HRIS Weekly schedule tab | `/hris` tab `Weekly schedule` | Weekly roster editor/read-only view, draft save, and publication. |
| HRIS Attendance tab | `/hris` tab `Attendance` | Published duties, attendance states, recording, correction requests, and history. |
| HRIS Leave tab | `/hris` tab `Leave` | Leave date/status filters, requests, review, cancellation, and notices. |
| HRIS Configuration tab | `/hris` tab `Configuration` | Departments, job titles, shift templates, management lists, and manager scope. |
| Browser refresh/direct route | Any route above | Reconstructs the page from server data without relying on stale in-memory tab or form state. |

## Permission and access checks

| Case | Steps | Expected result |
| --- | --- | --- |
| ACCESS-001 | Open `/hris` with NONE. | An access-denied state is shown; no HRIS records, staff names, schedules, attendance, or leave data are exposed. |
| ACCESS-002 | Open `/hris/configuration` with NONE. | The compatibility route does not bypass the HRIS read boundary; no configuration data is exposed. |
| ACCESS-003 | Open `/my-hris` with NONE and no linked staff profile. | The page explains that the account is not linked to an active staff profile; no other employee data appears. |
| ACCESS-004 | Open `/hris` with H-A only. | Configuration and history-readable HRIS data load according to backend authorization; mutation controls are absent. |
| ACCESS-005 | Open `/hris` with S-A only. | Staff profiles are visible; staff mutations, roster, attendance, and leave tabs are not granted by staff read alone. |
| ACCESS-006 | Open `/hris` with SCH-A only. | Weekly schedule is available for the permission; other workflow tabs remain hidden unless separately permitted. |
| ACCESS-007 | Open `/hris` with ATT-A only. | Attendance is available; record controls follow attendance permission and no unrelated leave or staff controls appear. |
| ACCESS-008 | Open `/hris` with LEAVE-A only. | Leave is available; request/cancel controls follow leave permission and unrelated workflows remain hidden. |
| ACCESS-009 | Add `hris:approve` without attendance or leave read permission. | Review permission does not expose a page or records that the account cannot read. |
| ACCESS-010 | Use S-B with `staff:manage` but a non-HRIS-administrator role. | Staff/configuration mutation controls remain unavailable according to the current role gate. |
| ACCESS-011 | Use S-B with `staff:manage` and an allowed HRIS administrator role. | Add/edit staff, employment, account-link, catalog, and manager-scope controls appear where permitted. |
| ACCESS-012 | Use APPROVE on a pending attendance correction submitted by another employee. | Approve/reject actions are available only when the request is not a self-review. |
| ACCESS-013 | Use APPROVE on a pending attendance correction submitted by or concerning the current reviewer. | Review buttons are hidden and the self-review explanation is shown. |
| ACCESS-014 | Use APPROVE on a pending leave request for another employee. | Approve/reject controls appear; the reviewer cannot review their own request or own staff profile request. |
| ACCESS-015 | Use a manager assigned to Department A and load staff, roster, attendance, and leave data for Department B. | Backend scope is enforced; no cross-department records or mutation options are leaked. |
| ACCESS-016 | Remove a permission in another session while a form is open, then submit. | The backend rejects the operation safely; no false success notice or stale local mutation remains. |
| ACCESS-017 | Use S-A to open a staff Details dialog. | Profile summary is readable; personnel history states that history is available to staff managers when the permission is absent. |
| ACCESS-018 | Use H-A without `users:read` to open attendance history with an unknown actor. | History remains readable; unresolved actor identity does not crash the dialog or expose unauthorized user data. |
| ACCESS-019 | Add USERS-A and reopen the same attendance history. | Authorized actor names are resolved, deduplicated, and displayed without changing the recorded history. |
| ACCESS-020 | Call each route directly while unauthenticated or after session expiry. | The normal authentication/session boundary applies; no protected HRIS response is rendered as a valid page. |

## Navigation, loading, filtering, and shared behavior

| Case | Steps | Expected result |
| --- | --- | --- |
| NAV-001 | Open `/hris` and inspect the tab bar with FULL. | Staff profiles, Weekly schedule, Attendance, Leave, and Configuration are shown in the documented order. |
| NAV-002 | Open `/hris` with a single workflow permission. | Only the permitted workflow plus Configuration is shown; inaccessible workflow tabs are not selectable. |
| NAV-003 | Open `/hris/configuration`. | The same HRIS page renders with Configuration selected, not a duplicate or blank route. |
| NAV-004 | Move between all HRIS tabs. | Each tab mounts the correct subsystem and does not display data or filters from the previous tab. |
| NAV-005 | Use browser Back and Forward between tabs and `/my-hris`. | The correct route/page and current data state return without mixing employee self-service with administrative state. |
| NAV-006 | Refresh `/hris` while each tab is selected. | The page reloads safely; the initial route contract is respected and accessible data remains available. |
| NAV-007 | Refresh `/my-hris` after changing its date range and view. | The account/profile load is retried; no fake cached duties or leave result appears. |
| NAV-008 | Trigger a configuration load failure and choose Retry. | The error is actionable, retry uses the current permission scope, and no invented catalog entries appear. |
| NAV-009 | Trigger a staff, roster, attendance, leave, or self-service load failure. | The relevant section shows loading/error/empty state distinctly; unrelated sections remain usable where possible. |
| NAV-010 | Click Refresh during an active load. | Duplicate loads are prevented or safely ignored; the final response is not overwritten by an older request. |
| NAV-011 | Change a filter while an older request is still in flight. | Results correspond to the latest filter generation; stale results do not replace current data. |
| NAV-012 | Use keyboard focus through tabs, filters, tables, and dialogs. | Focus order is logical, controls have usable labels, and Escape/Cancel closes dialogs without submitting. |
| NAV-013 | Open a dialog, begin entering data, then press Escape or Cancel. | The dialog closes without mutation and unsaved form values do not appear after reopening. |
| NAV-014 | Submit a mutation and click the submit control repeatedly. | Only one server mutation is created; the dialog locks duplicate actions while saving. |
| NAV-015 | Submit a mutation, then close the dialog immediately. | Dismissal is blocked until the request completes; the final server result is surfaced. |
| NAV-016 | Cause a failed mutation with a filled form, then retry. | Input is preserved, the error identifies the failed operation, and retry does not lose the user's data. |
| NAV-017 | Use a long name/reason within the documented field limit. | The permitted value is retained and displayed without layout breakage. |
| NAV-018 | Enter leading/trailing spaces in names, reasons, and search. | Mutation values are trimmed where the client trims them; search/filter behavior remains understandable. |
| NAV-019 | Use a 390 px viewport on every primary route. | Tables scroll or reflow without hiding critical actions, dates, statuses, or dialog buttons. |
| NAV-020 | Open the same record in two browser sessions and mutate it from both. | The stale session receives a conflict/error path and does not claim a successful update over newer data. |

## HRIS configuration

### Configuration cards, management lists, and statuses

| Case | Steps | Expected result |
| --- | --- | --- |
| CONFIG-001 | Open Configuration with H-A. | Departments, Job titles, and Shift templates load read-only; add/edit/manager controls are absent. |
| CONFIG-002 | Open Configuration with S-B. | Add/edit controls appear only when the account satisfies both permission and role gates. |
| CONFIG-003 | Load more than five records in a configuration category. | The card shows the first five and a View all count; no records are silently represented as the whole list. |
| CONFIG-004 | Choose View all for Departments, Job titles, and Shift templates. | The correct management dialog opens with the total item count, search, status filter, pagination, and close control. |
| CONFIG-005 | Search each management dialog for an exact name. | Only matching names are shown after submitting the search. |
| CONFIG-006 | Search with different casing and leading/trailing spaces. | Matching is case-insensitive and the submitted search is trimmed. |
| CONFIG-007 | Search for a nonexistent catalog item. | A clear no-matching-items state appears with a way to clear or change filters. |
| CONFIG-008 | Filter each management list to Active. | Only active records appear and pagination totals match the filtered result. |
| CONFIG-009 | Filter each management list to Inactive. | Inactive records remain discoverable and are not treated as deleted. |
| CONFIG-010 | Use All after Active or Inactive. | The complete accessible list returns and page resets safely. |
| CONFIG-011 | Change page size and navigate to the last page. | The page count, visible records, and item totals remain consistent. |
| CONFIG-012 | Search, change status, paginate, then clear filters. | Search text, status, page, and results reset to the complete list. |
| CONFIG-013 | Open an inactive item for edit. | The inactive item is selectable and its current values are preserved. |
| CONFIG-014 | Edit a configuration item and cancel. | No server change occurs and the original card/list values remain. |
| CONFIG-015 | Save a valid configuration edit. | The dialog closes, a success notice appears, and a reload shows the server value. |
| CONFIG-016 | Return a validation error from a configuration save. | Field-level and general errors are shown; the dialog stays open with entered values. |
| CONFIG-017 | Fail a configuration save due to a stale/duplicate server state. | No false success is shown; retry remains possible and the current list can be refreshed. |

### Departments

| Case | Steps | Expected result |
| --- | --- | --- |
| CONFIG-018 | Add a department with a valid name, Active on, Housekeeping off. | The department is created with the selected flags and appears in the list. |
| CONFIG-019 | Add a department with Housekeeping enabled. | The enabled flag is saved and the department is identified as housekeeping-enabled in the card and management list. |
| CONFIG-020 | Submit a blank or whitespace-only department name. | Native/client validation or backend validation prevents creation; no blank record appears. |
| CONFIG-021 | Submit a department name at the 100-character limit. | The value is accepted if the backend accepts the contract limit and remains usable in lists. |
| CONFIG-022 | Submit a department name beyond the 100-character limit. | The control prevents or clearly rejects the value; no truncated duplicate is silently created. |
| CONFIG-023 | Create a duplicate department name. | The backend's uniqueness/business rule is respected; duplicate creation does not produce a false success. |
| CONFIG-024 | Edit a department from Active to Inactive. | The inactive status is saved; the department remains historical but is no longer offered where active-only selection applies. |
| CONFIG-025 | Edit an inactive department back to Active. | The department becomes available in active department filters and selectors after reload. |
| CONFIG-026 | Toggle Housekeeping enabled off for a department used by housekeeping workflows. | The server rule is enforced; if blocked, the error is clear and no partial flag change occurs. |
| CONFIG-027 | Open Managers for a department while manager loading fails. | A clear error and Retry managers action appear; no guessed assignment state is shown. |
| CONFIG-028 | Open Managers with no active MANAGER accounts. | The dialog explains that an active manager account must exist before scope can be assigned. |
| CONFIG-029 | Open Managers with assigned and unassigned active managers. | Each active manager shows assigned/unassigned state, email, and linked-profile indication. |
| CONFIG-030 | Assign an active manager. | The assignment saves once, updates the row, and scopes that manager only as the backend defines. |
| CONFIG-031 | Remove an assigned manager. | The removal saves once and the row changes to Assign after success. |
| CONFIG-032 | Inspect inactive, non-MANAGER, or disabled user options. | They are not offered as assignable department managers. |
| CONFIG-033 | Fail manager assignment or removal. | The row retains its prior state and the error is actionable; no optimistic false assignment remains. |

### Job titles and shift templates

| Case | Steps | Expected result |
| --- | --- | --- |
| CONFIG-034 | Add, edit, activate, and deactivate a job title. | The name/status lifecycle behaves like the catalog contract and inactive history remains discoverable. |
| CONFIG-035 | Create a staff profile after deactivating a job title. | The inactive title is excluded from new selections; existing staff history remains readable. |
| CONFIG-036 | Edit a job title currently used by staff. | The catalog name changes without changing the staff profile ID or silently reassigning people. |
| CONFIG-037 | Add a shift template with 08:00-17:00. | The dialog labels it same-day and the saved template displays Manila times. |
| CONFIG-038 | Add a shift template with 22:00-06:00. | The dialog labels it Ends next day; the stored/displayed overnight behavior is correct. |
| CONFIG-039 | Add a shift template with identical start and end times. | The dialog labels it a 24-hour shift ending next day; the backend decision is respected. |
| CONFIG-040 | Leave a shift-template name, start time, or end time blank. | Required validation prevents save and identifies the missing field. |
| CONFIG-041 | Use malformed or unsupported time values through browser/API manipulation. | The backend rejects invalid time data; no malformed roster template is displayed. |
| CONFIG-042 | Toggle a shift template inactive. | The template remains visible in management/history but is excluded from new roster template choices. |
| CONFIG-043 | Edit an inactive template to active and reopen the roster editor. | The template becomes selectable for new roster entries with its saved hours. |
| CONFIG-044 | Select a shift template in a roster entry, then change start or end manually. | The selection switches to Custom hours and the manual times are the values that will be applied. |
| CONFIG-045 | Refresh after creating/editing a department, job title, or template. | The server value, status, and timing flags persist; no success message depends only on local state. |

## Staff profiles

| Case | Steps | Expected result |
| --- | --- | --- |
| STAFF-001 | Open Staff profiles with S-A. | Paginated staff directory, search, department filter, employment-status filter, and Refresh are available read-only. |
| STAFF-002 | Open Staff profiles with S-B. | Add staff profile and row actions Details, Edit, Account, and End/Rehire are available. |
| STAFF-003 | Search by exact first/last name. | Matching staff profile appears and unrelated profiles are excluded. |
| STAFF-004 | Search by employee number. | The matching profile appears even when the name is not entered. |
| STAFF-005 | Search with case differences and spaces. | Search remains usable and does not create a mutation or expose unrelated records. |
| STAFF-006 | Filter by department. | Only profiles in that department are returned; pagination totals reflect the filter. |
| STAFF-007 | Filter by Active and Ended employment status. | Each status filter returns only the corresponding profiles. |
| STAFF-008 | Combine search, department, and status filters. | The result satisfies all active filters and page resets after each filter change. |
| STAFF-009 | Change page size and navigate pages. | The correct records and total counts are shown without duplicate or missing rows. |
| STAFF-010 | Refresh after a server-side profile update. | The current filters remain usable and the latest profile data is displayed. |
| STAFF-011 | Trigger staff list failure and choose Retry. | Error state is shown; Retry reloads the same query and no fake staff data appears. |
| STAFF-012 | Open Details for a linked active profile. | Name, employee number, department, job title, status, employment type, start date, and available contact fields are accurate. |
| STAFF-013 | Open Details for an ended profile. | Ended status and end date are visible; the profile is not represented as active. |
| STAFF-014 | Open Details with S-A but without staff management. | The overview is visible and personnel history explains the staff-manager boundary. |
| STAFF-015 | Open Details with S-B. | Personnel history loads with version, Manila timestamp, actor ID, reason, and expandable snapshot values. |
| STAFF-016 | Open Details for a profile with no history. | A no-history state appears without treating the profile as missing. |
| STAFF-017 | Fail history loading and retry by reopening Details. | The error is clear and the profile overview remains readable. |
| STAFF-018 | Add a profile with employee number, names, active department/job title, employment type, and start date. | The profile is created and appears after reload; no login account is created automatically. |
| STAFF-019 | Create a profile with each supported employment type: REGULAR, PROBATIONARY, CONTRACT, SEASONAL, PART_TIME. | The selected type is stored and displayed accurately. |
| STAFF-020 | Create a profile with optional email, phone, emergency name, and emergency phone. | Optional data is saved with correct empty/null behavior and shown only to authorized viewers. |
| STAFF-021 | Create a profile leaving a required field blank. | Save is blocked or rejected with field feedback; no partial staff record is created. |
| STAFF-022 | Create a profile with a duplicate employee number. | Backend uniqueness/business validation wins; no duplicate profile or false success is produced. |
| STAFF-023 | Use an inactive department or job title for a new profile. | The inactive option is not offered for new selection and backend rejects manipulated invalid input. |
| STAFF-024 | Use a historical inactive department/job title on an existing profile and open Edit. | The current historical value remains selectable for that profile, while unrelated inactive options remain excluded. |
| STAFF-025 | Enter the employee-number and name length boundaries. | Values at the supported client limit are handled; over-limit values are prevented or clearly rejected. |
| STAFF-026 | Enter invalid email, unusually long phone, or overlong emergency fields. | Browser/backend validation identifies the invalid field; no malformed profile is saved. |
| STAFF-027 | Cancel Add staff profile after filling all fields. | No profile is created and reopening starts with a clean form. |
| STAFF-028 | Edit a profile and change name, department, job title, employment type, and optional contact values. | The update requires a nonblank reason and creates a versioned personnel-history event. |
| STAFF-029 | Edit a profile without a reason. | Save is blocked; the required reason is not silently defaulted. |
| STAFF-030 | Edit a profile with a reason containing spaces only. | Save is blocked after trimming; no meaningless audit event is created. |
| STAFF-031 | Edit a profile and cancel after changing values. | The old server values remain and no history event is added. |
| STAFF-032 | Change only an optional contact field and save with a reason. | The exact field change is persisted and the audit snapshot records the new version. |
| STAFF-033 | Change the department of an active employee with existing duties. | The backend business rule determines whether it is allowed; if rejected, the profile and roster remain unchanged. |
| STAFF-034 | Submit an edit after another session changes the profile version. | A concurrency conflict is shown, the latest profile is fetched where supported, and the tester must consciously retry. |
| STAFF-035 | Refresh after an edit. | The new values and version are server-confirmed, not just locally retained. |
| STAFF-036 | Open Account for a profile with no linked account. | Existing eligible user options appear; the dialog explains that linking does not create an account. |
| STAFF-037 | Link an eligible account and provide a reason. | The profile shows Linked after reload and the account is linked to only one staff profile. |
| STAFF-038 | Choose an account already linked to another profile. | The option is disabled or backend rejects it; no account is double-linked. |
| STAFF-039 | Unlink an account and provide a reason. | The profile shows Not linked after reload; the user account itself is not accidentally deleted. |
| STAFF-040 | Submit account-link change without a reason. | Save is blocked or rejected and the existing link remains. |
| STAFF-041 | Cause account-link version conflict. | The conflict is shown and no link change is falsely reported. |
| STAFF-042 | End an active profile with a valid end date and reason. | Status becomes Ended, end date is stored, future-duty/session business rules are applied by the backend, and history is recorded. |
| STAFF-043 | End employment without an end date or reason. | Required validation blocks the operation. |
| STAFF-044 | End employment with an end date before the start date. | The backend rejects the invalid employment timeline; profile remains active. |
| STAFF-045 | End employment with a future end date. | The client/server contract decides whether this is allowed; the result must be explicit and consistent with subsequent active-duty behavior. |
| STAFF-046 | End a profile that has future roster duties. | Future duties are handled by the backend rule; no orphaned or silently reassigned duties are shown. |
| STAFF-047 | Rehire an ended profile with a reason. | Status becomes Active, end date is cleared, and the account activation boundary remains separate. |
| STAFF-048 | Rehire without a reason or while the profile version is stale. | Validation/conflict prevents a false rehire and retains the current server state. |
| STAFF-049 | End a profile, then filter Active/Ended and inspect roster selectors. | It appears only in the correct employment filter and is not offered as active roster staff when the backend excludes ended staff. |
| STAFF-050 | Switch an employee's linked account and open My HRIS from both accounts. | Only the currently linked active account receives self-service data; the previous account loses the linked profile boundary. |
| STAFF-051 | Use a missing/unauthorized profile ID in a deep mutation request. | The backend rejects it without exposing another employee's data. |
| STAFF-052 | Use a profile whose private fields are null. | Details show “Not provided”/equivalent safe empty state rather than undefined or stale data. |
| STAFF-053 | Use a profile with a long name, employee number, or department name. | Table truncation/overflow remains usable and Details shows the complete value where intended. |
| STAFF-054 | Delete or attempt to delete a profile from the UI. | No unsupported delete control is presented; lifecycle uses End/Rehire rather than destructive deletion. |
| STAFF-055 | Compare profile version, history snapshot, and list row after three sequential edits. | Versions advance consistently, history is ordered, and the latest list/details state matches the final snapshot. |

## Weekly schedules and roster publication

| Case | Steps | Expected result |
| --- | --- | --- |
| ROSTER-001 | Open Weekly schedule with SCH-A. | Department selector, Monday week start, Week/List views, Refresh, and editing controls load according to permission. |
| ROSTER-002 | Open Weekly schedule without `hris:schedule`. | The tab is hidden or access denied; roster data is not exposed. |
| ROSTER-003 | Use All departments with one active department. | The implementation may resolve to that department's editable view; data and actions remain correct. |
| ROSTER-004 | Use All departments with multiple active departments. | Overview shows department context and explains that save/publish happens separately per department. |
| ROSTER-005 | Use an inactive department in the selector. | Inactive departments are not offered as active roster planning targets. |
| ROSTER-006 | Navigate Previous week and Next week. | The week moves exactly seven days and remains Monday-Sunday. |
| ROSTER-007 | Select a date in the week-of input that is not Monday. | The displayed week normalizes to that date's Monday. |
| ROSTER-008 | Select a week crossing a month or year boundary. | All seven dates and duties remain in the correct Monday-Sunday week. |
| ROSTER-009 | Navigate to a week with no roster. | An empty Draft/no-duties state appears with Add duty available when permitted. |
| ROSTER-010 | Trigger roster load failure and Refresh. | The error state is clear and Retry/Refresh requests the selected department and week only. |
| ROSTER-011 | Switch between Week and List views. | The same entries, staff, dates, duty types, and hours are represented in both views. |
| ROSTER-012 | Inspect the current Manila day in Week view. | Today is marked using Manila date, not the tester's local date. |
| ROSTER-013 | Use the Week view on a mobile viewport. | The schedule table remains horizontally usable and staff/date context is not lost. |
| ROSTER-014 | Open Add duty with no active staff in the department. | Add duty is disabled or the empty state explains why no staff can be selected. |
| ROSTER-015 | Add a same-day shift for an active staff member. | Staff, date, Shift, and custom/template hours appear in the draft exactly once. |
| ROSTER-016 | Add a Day off entry. | No shift times are required; the entry displays Day off and has no hours. |
| ROSTER-017 | Add a duty outside the selected Monday-Sunday week by browser manipulation. | The dialog rejects it and no out-of-week entry is added. |
| ROSTER-018 | Add a duty without staff or date. | Submit remains disabled or validation identifies the missing required field. |
| ROSTER-019 | Add a Shift without start or end time. | Submit is blocked and no incomplete shift enters the draft. |
| ROSTER-020 | Select an active shift template. | Start/end populate from the template and the template ID is retained until custom time is edited. |
| ROSTER-021 | Select a template then change start time. | Template selection clears and the entry is treated as custom hours. |
| ROSTER-022 | Add 22:00-06:00. | The entry displays Ends next day and computes hours across the date boundary. |
| ROSTER-023 | Add 00:00-00:00 or a 24-hour template. | The entry is handled as a 24-hour overnight shift according to the roster contract. |
| ROSTER-024 | Add a same-day Shift with end before start through browser/API manipulation. | The backend/client rejects invalid timing or treats it consistently as overnight; no ambiguous duty is created. |
| ROSTER-025 | Add two entries for the same staff and same date. | The second entry is rejected with the duplicate-duty message; the first remains unchanged. |
| ROSTER-026 | Add entries for different staff on the same date. | Each staff member can have the allowed duty independently; no cross-staff collision is incorrectly reported. |
| ROSTER-027 | Edit a duty's staff, date, duty type, template, and hours. | The edited draft replaces the original entry and the duplicate-date rule is rechecked. |
| ROSTER-028 | Convert an unrecorded Shift to Day off. | The draft updates with no shift timing; save/publish remains available. |
| ROSTER-029 | Convert an unrecorded Day off to Shift. | Required hours are requested and the resulting shift is represented correctly. |
| ROSTER-030 | Delete an unrecorded duty from the dialog and List action. | The duty is removed from the draft after local confirmation/action; server state changes only on Save/Publish. |
| ROSTER-031 | Cancel the Edit duty dialog after changing values. | The draft remains unchanged. |
| ROSTER-032 | Drag a duty to an empty date for the same department. | The move applies only after a valid drop and preserves staff, duty type, and valid hours. |
| ROSTER-033 | Try to drop a duty onto an occupied staff/date cell. | The drop target is rejected and the original duty remains. |
| ROSTER-034 | Hold a duty on touch and move it, then release outside a valid cell. | No accidental reassignment occurs; click/edit behavior remains safe. |
| ROSTER-035 | Press Escape during a touch/drag move. | The move is cancelled and the original entry remains. |
| ROSTER-036 | Drag a duty across departments in All departments view. | Cross-department move is blocked; same-department move remains possible where valid. |
| ROSTER-037 | Use an unavailable/historic staff ID already present in a roster entry. | The entry remains visible with an unavailable indicator; editing does not silently change the staff ID. |
| ROSTER-038 | Inspect an overnight duty in Week and List views. | Date, start/end, next-day indicator, and computed hours agree in both views. |
| ROSTER-039 | Save a changed draft. | Save draft updates the roster version but does not change the staff-visible published version. |
| ROSTER-040 | Refresh after Save draft. | The draft changes remain; staff self-service still shows the prior published schedule until Publish. |
| ROSTER-041 | Publish a new roster with no recorded-shift changes. | The roster becomes staff-visible, publishedVersion advances, and a success result is shown. |
| ROSTER-042 | Publish without dirty changes when an unpublished draft exists. | Publish is available and publishes the existing saved draft. |
| ROSTER-043 | Publish with no roster and no entries. | Publish is disabled or no empty roster is falsely reported as published. |
| ROSTER-044 | Navigate away with unsaved roster changes. | The unsaved-changes dialog offers Keep editing, Discard changes, Save draft and leave, and Publish and leave. |
| ROSTER-045 | Choose Keep editing from the unsaved-changes dialog. | The dialog closes and all local edits remain. |
| ROSTER-046 | Choose Discard changes. | Local edits revert to the last loaded/saved draft and navigation proceeds without a server mutation. |
| ROSTER-047 | Choose Save draft and leave. | The draft saves, remains unpublished, and navigation proceeds only after success. |
| ROSTER-048 | Choose Publish and leave. | The roster publishes and navigation proceeds only after successful publication. |
| ROSTER-049 | Refresh or close the browser with unsaved changes. | Before-unload/navigation protection appears where supported; data is not silently claimed as saved. |
| ROSTER-050 | Start Save/Publish and attempt navigation. | Navigation is blocked until the mutation completes or fails; duplicate saves are not created. |
| ROSTER-051 | Cause save version conflict from a second session. | The save fails safely; local edits remain available for review and no false success is shown. |
| ROSTER-052 | Cause publish version conflict from a second session. | Publish fails safely; the tester can refresh/reconcile and the prior published roster remains intact. |
| ROSTER-053 | Change a recorded shift's hours and attempt Publish without a reason. | Publication is blocked with a required schedule-correction-reason message. |
| ROSTER-054 | Change a recorded shift's hours and publish with a reason. | Publication succeeds if the backend permits it; attendance calculations update and the reason is recorded in history. |
| ROSTER-055 | Change a recorded shift's staff member. | The edit is rejected before publication; the recorded duty remains assigned to the original staff member. |
| ROSTER-056 | Change a recorded shift's date. | The edit is rejected before publication; the recorded duty remains on its original date. |
| ROSTER-057 | Convert a recorded Shift to Day off. | The edit/publication is rejected; no recorded attendance is orphaned. |
| ROSTER-058 | Remove a recorded duty. | Remove is blocked with the recorded-attendance message; the duty remains. |
| ROSTER-059 | Attempt to remove/reassign a released duty with old attendance. | The implementation respects released-duty/backend rules and never silently deletes the attendance record. |
| ROSTER-060 | Publish a change that affects a recorded overnight shift. | The overlap/affected-duty detector identifies it and requires a correction reason before publish. |
| ROSTER-061 | Save draft containing a prohibited recorded-duty change but do not publish. | Draft behavior follows the contract; staff-visible schedule and recorded duty remain safe until publish. |
| ROSTER-062 | Publish All departments with valid changes in all departments. | Each department publishes separately and results identify every successful department. |
| ROSTER-063 | Make one department save/publish fail during All departments operation. | Successful departments remain saved/published, failed edits remain for retry, and per-department results identify the failure. |
| ROSTER-064 | Retry after partial All-department failure. | Already successful departments are not duplicated; remaining edits can be completed safely. |
| ROSTER-065 | Change department/week with dirty edits. | The navigation guard appears; the selected target is not loaded until Keep, Discard, Save, or Publish is chosen. |
| ROSTER-066 | Change department/week while saving. | Navigation controls are disabled or ignored until save completes. |
| ROSTER-067 | Inspect roster data for ended staff. | Ended staff are not offered as new active roster staff; existing historical entries remain visible when required. |
| ROSTER-068 | Inspect an inactive template in an existing roster entry. | Existing entry remains readable; inactive template is not offered for new entries. |
| ROSTER-069 | Compare roster draft version and publishedVersion before/after Save and Publish. | Draft and published lifecycle values change in the expected order. |
| ROSTER-070 | Open List view with zero, one, and many entries. | Empty state, row columns, action availability, pagination/scroll behavior, and hours are correct. |
| ROSTER-071 | Test long staff/department names in Week and List views. | Truncation does not hide the date, duty type, hours, or edit/remove controls. |
| ROSTER-072 | Change the system date across Manila midnight while Week view is open. | Today marker updates on its interval and does not alter roster dates. |
| ROSTER-073 | Refresh after failed publish with correction reason entered. | The reason and remaining local edits follow the documented recovery behavior; the tester can retry without re-entering unexpectedly lost data. |
| ROSTER-074 | Compare staff self-service before and after Publish. | Staff sees only the published roster; draft-only changes remain private. |
| ROSTER-075 | Inspect audit/server records after a schedule correction publication. | The affected attendance snapshot/calculation and correction reason are traceable to the publication actor and time. |

## Attendance, corrections, review, and history

| Case | Steps | Expected result |
| --- | --- | --- |
| ATT-001 | Open Attendance with ATT-A. | Published duties load with Manila dates, scheduled duty, attendance state, outcome, and action column. |
| ATT-002 | Open Attendance without `hris:attendance`. | The tab is hidden or denied and no duty/attendance data is exposed. |
| ATT-003 | Use Today, historical, upcoming, and custom date presets. | The request range matches the selected preset in Manila and the list/notice text identifies the active range. |
| ATT-004 | Apply a custom range of exactly 93 calendar days. | The range is accepted as the maximum read window. |
| ATT-005 | Apply a custom range longer than 93 days. | Loading is blocked with a clear up-to-93-day message; no oversized request is sent. |
| ATT-006 | Set From after To. | The range is invalid and no misleading result is rendered. |
| ATT-007 | Filter by department. | Duties, corrections, and applicable on-leave matches are scoped to that department. |
| ATT-008 | Filter All departments. | Duties from all accessible departments are shown without duplicates. |
| ATT-009 | Filter All, Present, Late, Absent, and On Leave. | Each result matches its status definition; On Leave uses approved leave overlap rather than submission date. |
| ATT-010 | Clear filters after changing date, department, and status. | Filters reset to today, all departments, and All attendance status. |
| ATT-011 | Refresh after a record changes in another session. | The latest duties and correction count are loaded for the current filters. |
| ATT-012 | Trigger duty/correction load failure and Retry. | Error state is clear and no partial/stale result is presented as current. |
| ATT-013 | Inspect a Day off duty. | It appears as a non-shift/Not required state and cannot be recorded as attendance. |
| ATT-014 | Inspect a future Shift whose start time has not arrived. | Record action is disabled; the UI does not allow future attendance. |
| ATT-015 | Inspect a past Shift with no attendance. | Record action is available when permitted and the state is PENDING/INCOMPLETE as returned by the backend. |
| ATT-016 | Record Present with start and end times. | Attendance is recorded once, worked/late/undertime values are server-calculated, and the row reloads with the result. |
| ATT-017 | Record Absent. | No actual times are required; outcome is Absent and break is treated as zero. |
| ATT-018 | Record Excused. | No actual times are required; outcome is Excused and the duty state updates. |
| ATT-019 | Record Present with only a start time. | The backend/client applies the incomplete-time rule; no misleading complete attendance is shown. |
| ATT-020 | Record Present with end before start. | Save is blocked with an actual-end-after-start error. |
| ATT-021 | Record Present with a future start or end. | Save is blocked; future attendance is never accepted. |
| ATT-022 | Record Present with a duration longer than 48 hours. | Save is blocked with the duration limit; no attendance mutation occurs. |
| ATT-023 | Record Present with break 0 minutes and valid times. | Save succeeds and worked minutes reflect zero break. |
| ATT-024 | Record Present with a positive break and valid start/end. | Save succeeds if break does not exceed elapsed time and server totals reflect it. |
| ATT-025 | Enter a negative, fractional, nonnumeric, or over-1,440-minute break. | Client/backend validation rejects it without saving. |
| ATT-026 | Enter a break with no actual start/end. | Save is blocked because a break requires both actual times. |
| ATT-027 | Record a same-day shift crossing midnight via correction-capable flow. | Manila date/end-day representation remains explicit and the end date is next day. |
| ATT-028 | Record a 24-hour shift. | The start/end and worked-minute calculation remain bounded and consistent with the contract. |
| ATT-029 | Submit Record twice quickly. | Only one attendance record exists and the dialog locks while saving. |
| ATT-030 | Fail initial attendance recording. | Dialog stays usable, values are retained, and retry does not create a duplicate. |
| ATT-031 | Open Request correction for an existing attendance record. | The dialog is titled Request attendance correction, preloads current values, and requires a reason. |
| ATT-032 | Submit a correction without a reason. | Save is blocked and no correction request is created. |
| ATT-033 | Submit a correction with a 500-character reason. | The supported limit is handled and the request is created if other values are valid. |
| ATT-034 | Submit a correction beyond the reason limit or only whitespace. | The client/backend rejects it; the original attendance remains unchanged. |
| ATT-035 | Correct outcome from Present to Absent or Excused. | The proposed outcome is visible in the request/review path; original attendance is not changed until approval. |
| ATT-036 | Correct times/break for Present. | Proposal values are validated and retained for review; server version is included. |
| ATT-037 | Submit a correction for an attendance version changed by another session. | The stale correction is rejected; the tester can reload current attendance and create a new proposal. |
| ATT-038 | Submit a self-service correction from `/my-hris`. | The self route is used, the request is pending or auto-approved according to backend authority, and the user cannot self-review. |
| ATT-039 | Submit an admin correction for another employee as ADMIN/SUPERADMIN. | The review status returned by the server is shown; frontend does not predict approval solely from role. |
| ATT-040 | Submit a correction and close/reopen the request list. | Correction requests count and status update after reload; no duplicate request appears. |
| ATT-041 | Open Correction requests for the active range. | The dialog identifies the attendance date, employee when authorized, requested reason, status, and review reason when present. |
| ATT-042 | Filter correction requests to a range excluding an existing request. | The request is absent with no claim that it was deleted; changing the range reveals it. |
| ATT-043 | Review a pending correction as an authorized different reviewer and Approve without reason. | Approval succeeds because approval reason is optional, and the final attendance reflects the approved proposal. |
| ATT-044 | Review a pending correction and Reject without reason. | Rejection is blocked with a required-reason message. |
| ATT-045 | Reject with a valid reason. | The request becomes Rejected, the reason is displayed, and the attendance remains at the prior applied version. |
| ATT-046 | Try to review an already approved/rejected correction. | Review controls are absent; final status is displayed without reopening the decision. |
| ATT-047 | Try to approve/reject a pending correction concerning the reviewer. | Controls remain unavailable and the self-review explanation is visible. |
| ATT-048 | Cause a review concurrency conflict. | The review fails safely, the request is reloaded, and no duplicate decision is applied. |
| ATT-049 | Open attendance history for a recorded attendance. | Versioned revisions show actor, Manila timestamp, nullable reason, and snapshot values. |
| ATT-050 | Open history with no entries or an actor that cannot be resolved. | Empty/unresolved actor state is readable and does not crash the dialog. |
| ATT-051 | Open history with USERS-A and multiple unknown actors. | Actor lookup is authorized, names resolve where available, and lookup is bounded/deduplicated. |
| ATT-052 | Compare correction requests with applied attendance history. | Pending/rejected requests are not presented as applied revisions; approved changes appear in applied history only when actually applied. |
| ATT-053 | Refresh after correction approval. | Outcome, actual times, break, late/undertime, and state reflect the server's approved revision. |
| ATT-054 | Inspect late filter with a late Present record and an on-time Present record. | Only the late record appears in Late; on-time Present remains in Present. |
| ATT-055 | Inspect Absent and On Leave with overlapping approved leave and released duty. | Attendance filter follows actual duty/leave state and does not treat a pending/rejected leave as approved. |
| ATT-056 | Review a correction while the attendance row is outside the current date range. | The review remains scoped correctly; after reload, the request may disappear from the current filter with an understandable result. |
| ATT-057 | Change a published recorded shift's hours with a schedule correction reason, then reload attendance. | Attendance calculations update according to the server and history identifies the schedule correction. |
| ATT-058 | Try to record attendance on a released duty or a non-shift duty. | The backend/UI prevents an invalid record; no duplicate or orphan attendance is created. |
| ATT-059 | Test all row statuses and action availability with ATT-A, H-A, and read-only accounts. | Controls match permission and state; history is available only under the HRIS read boundary. |
| ATT-060 | Use mobile/keyboard interaction for Record, Request correction, history, Correction requests, Approve, and Reject. | All actions are reachable, dialogs remain operable, and the submission lock/close behavior is preserved. |

## Leave requests, review, cancellation, and withdrawal

| Case | Steps | Expected result |
| --- | --- | --- |
| LEAVE-001 | Open Leave with LEAVE-A. | Requests default to leave dates overlapping today through the next 90 days in Manila. |
| LEAVE-002 | Open Leave without `hris:leave`. | The tab is hidden or denied; no leave data is exposed. |
| LEAVE-003 | Use Today, Upcoming 90 days, Past 90 days, and Custom presets. | Each preset sets the correct leave-date range, not a submission-time range. |
| LEAVE-004 | Apply a custom range of exactly 93 days. | The range is accepted. |
| LEAVE-005 | Apply a custom range longer than 93 days. | The apply action is blocked; no oversized leave query is sent. |
| LEAVE-006 | Set custom From after To. | The range remains invalid and results are not misleadingly refreshed. |
| LEAVE-007 | Filter by department and status. | Results satisfy both filters; status includes All, Pending, Approved, Rejected, Withdrawn, and Cancelled. |
| LEAVE-008 | Clear changed leave filters. | The default next-90-days range, all departments, and All status return. |
| LEAVE-009 | Refresh after another user reviews a request. | The current date/department query reloads the latest status. |
| LEAVE-010 | Trigger leave load failure and Retry. | Error state is actionable and no stale list is presented as current. |
| LEAVE-011 | Open Request leave as LEAVE-A. | The request dialog appears with staff, From, To, and required Reason for admin entry. |
| LEAVE-012 | Open Request leave in self-service My HRIS. | Staff selector is absent; the request is for the linked profile only. |
| LEAVE-013 | Submit an admin leave request for another active staff member. | The request is created for the selected staff member and displays Pending/Approved according to server response. |
| LEAVE-014 | Submit a self-service leave request. | `/hris/me/leaves` is used and the request belongs to the linked profile. |
| LEAVE-015 | Submit without staff in admin mode. | Submit is disabled or validation identifies the missing staff member. |
| LEAVE-016 | Submit without From, To, or Reason. | Required validation blocks submission. |
| LEAVE-017 | Submit To before From. | The form blocks the request; no invalid range is sent. |
| LEAVE-018 | Submit a one-day leave. | From and To are equal and the request represents one leave date. |
| LEAVE-019 | Submit a multi-day leave across month/year boundaries. | All dates are retained in Manila date format and overlap filtering works. |
| LEAVE-020 | Submit a reason at the 1,000-character limit. | The supported limit is accepted if the backend accepts it and displayed safely. |
| LEAVE-021 | Submit an overlong or whitespace-only reason. | Validation prevents the request; no empty business reason is stored. |
| LEAVE-022 | Submit the same leave request twice quickly. | Only one request is created; saving locks the dialog. |
| LEAVE-023 | Fail leave request submission. | Form values remain for retry and no success notice or duplicate appears. |
| LEAVE-024 | Submit a request outside the current date/status filters. | Success notice explains that the request is outside current filters and how to find it. |
| LEAVE-025 | Dismiss a leave success notice. | Dismissal clears the notice only and does not cancel or withdraw the leave. |
| LEAVE-026 | Wait for the notice timeout or change filters/refresh. | Notice clears according to the documented timeout/filter behavior without changing leave status. |
| LEAVE-027 | Open a pending request as APPROVE. | Approve/reject controls appear only for a different authorized reviewer. |
| LEAVE-028 | Open a self-request or request submitted by the reviewer. | Review controls are absent because self-review is forbidden. |
| LEAVE-029 | Open Approve for a request with no overlapping unreleased duties. | The dialog allows approval after the server recheck and shows no conflicting duties. |
| LEAVE-030 | Open Approve for a request with overlapping unreleased shifts. | The dialog lists overlapping duties and explains that approval will release them automatically. |
| LEAVE-031 | Approve a request with overlapping attendance not Excused. | Approval is disabled/blocked until attendance is corrected to Excused, per the current workflow. |
| LEAVE-032 | Correct overlapping attendance to Excused, reopen Approve, and approve. | Approval succeeds if all other conditions pass and the overlapping duties are released transactionally. |
| LEAVE-033 | Approve without an approval reason. | Approval succeeds because an approval reason is optional in the current dialog. |
| LEAVE-034 | Reject without a rejection reason. | Reject is disabled/blocked and no status change occurs. |
| LEAVE-035 | Reject with a reason. | Request becomes Rejected and the rejection reason is shown. |
| LEAVE-036 | Approve/reject a request that another reviewer already decided. | The stale action fails safely and the latest final status is shown after reload. |
| LEAVE-037 | Cause overlapping-duty preview failure and click Retry duties. | The approval dialog remains open; approval is unavailable until the preview can be safely loaded. |
| LEAVE-038 | Cause transactional approval conflict after preview. | The server prevents partial release/approval; the UI refreshes duties and permits a safe retry. |
| LEAVE-039 | Approve leave overlapping an overnight shift that starts the prior date. | Conflict detection includes the previous duty date and releases the overlapping duty only when the time intervals overlap. |
| LEAVE-040 | Approve leave adjacent to, but not overlapping, a shift. | The shift is not released merely because dates are adjacent. |
| LEAVE-041 | Cancel a pending admin leave request with a reason. | Status becomes Cancelled and the cancellation reason is retained. |
| LEAVE-042 | Cancel an approved admin leave request with a reason. | Status becomes Cancelled if allowed; the dialog warns that released shifts are not restored. |
| LEAVE-043 | Try admin cancellation without a reason. | Cancel is blocked; the request remains in its prior status. |
| LEAVE-044 | Cancel a rejected, withdrawn, or already cancelled request. | No cancel action is offered or the backend safely rejects it without a false notice. |
| LEAVE-045 | Withdraw a pending self-service request with no reason. | Withdrawal succeeds because self-service reason is optional and status becomes Withdrawn. |
| LEAVE-046 | Withdraw a pending self-service request with a reason. | Withdrawal succeeds and optional reason is retained if the backend exposes it. |
| LEAVE-047 | Try self-service withdrawal of Approved, Rejected, Withdrawn, or Cancelled leave. | Withdrawal is unavailable or safely rejected; no invalid status transition occurs. |
| LEAVE-048 | Choose Keep request in the cancellation/withdrawal dialog. | The dialog closes with no mutation. |
| LEAVE-049 | Fail cancellation or withdrawal. | The original status remains, entered reason is preserved for retry, and no success notice appears. |
| LEAVE-050 | Cancel approved leave after its duties were released. | Released duties are not restored automatically; the tester can verify schedule follow-up is separate. |
| LEAVE-051 | Compare admin and self-service leave lists for the same linked employee. | Admin view includes staff/department scope; self-service shows only the linked employee's requests. |
| LEAVE-052 | Filter to Cancelled and Withdrawn after transitions. | Both statuses remain discoverable when selected; they are not silently removed. |
| LEAVE-053 | Use long reason/staff names in the leave table and dialogs. | Truncation is readable, full reason remains available in the dialog/record, and actions stay usable. |
| LEAVE-054 | Review leave on mobile/keyboard. | Date filters, request, review, cancel, and close controls remain reachable and correctly labelled. |
| LEAVE-055 | Refresh after each approve, reject, cancel, and withdraw transition. | The server status, reason, duty release state, and current filter result are consistent. |

## My HRIS self-service

| Case | Steps | Expected result |
| --- | --- | --- |
| MY-001 | Open `/my-hris` with SELF. | Profile header shows the linked employee name, employee number, employment type, and status. |
| MY-002 | Open `/my-hris` with an account not linked to an active staff profile. | A clear unlinked/inactive-profile message appears instead of another employee's data. |
| MY-003 | Open the default page. | The date range is the current Monday-Sunday week in Manila and the Week view is selected. |
| MY-004 | Use Previous week, Next week, and Today. | The range changes by exactly one week or returns to the current Manila week. |
| MY-005 | Switch Week and List views. | The same published duties appear in the selected representation. |
| MY-006 | Use List From/To with From after To. | The range is invalid and no misleading duties/summary request is treated as current. |
| MY-007 | Use a valid custom list range. | Summary and published duties reload for that exact Manila date range. |
| MY-008 | Click Refresh. | Profile, summary, duties, and leave data refresh safely; loading controls prevent duplicate requests. |
| MY-009 | Fail profile/summary/duty loading and click Retry. | Error state is clear and Retry reissues the current self-service queries. |
| MY-010 | Inspect the Next shift highlight with a future unreleased shift. | The next/current eligible shift is highlighted using Manila times and excludes released duties. |
| MY-011 | Inspect a shift already in progress. | It is eligible as the current shift where the current Manila time is between start and end. |
| MY-012 | Inspect only day-off, released, or past duties. | No incorrect future next-shift highlight appears. |
| MY-013 | Inspect the weekly calendar around today. | Today is marked in Manila and duties appear on the correct dates. |
| MY-014 | Inspect List pagination with more than one page. | Page size, next/previous controls, and total count match the loaded duties. |
| MY-015 | Inspect attendance totals. | Scheduled, present, awaiting attendance, days off, leave days, hours worked, late time, and undertime reflect the summary response. |
| MY-016 | Collapse and reopen Attendance totals. | Only presentation changes; values are not recalculated incorrectly or lost. |
| MY-017 | Open Leave self-service. | The panel uses `/hris/me/leaves`, shows only the linked employee, and has no admin department/staff selector. |
| MY-018 | Submit a self-service leave request. | It appears as Pending/Approved according to the server and the notice explains the outcome. |
| MY-019 | Withdraw a pending self-service leave. | Optional reason behavior works and the request becomes Withdrawn after reload. |
| MY-020 | Attempt to approve/reject own leave from My HRIS. | No approval controls are exposed. |
| MY-021 | Open correction for a duty with no recorded attendance. | Self-service does not allow a correction for an unrecorded attendance; the action is absent/blocked. |
| MY-022 | Open correction for recorded attendance. | The correction form preloads the attendance and requires a reason. |
| MY-023 | Submit self-service correction and reload. | The request status is displayed; the employee cannot review it themselves. |
| MY-024 | Inspect an auto-approved delegated/admin correction. | The final Approved status is shown and no review action is opened. |
| MY-025 | Compare My HRIS duties with the published roster after a draft-only change. | Draft-only changes are not shown to the employee. |
| MY-026 | Compare My HRIS duties after roster publication. | New published duties appear after refresh and date-range selection. |
| MY-027 | End the linked staff profile, then open My HRIS. | The account no longer receives active linked self-service data according to backend enforcement. |
| MY-028 | Switch the linked account while My HRIS is open. | Refresh/session state does not expose the previous employee's data. |
| MY-029 | Use a mobile viewport and keyboard-only navigation. | Calendar/list, metrics, leave, correction, pagination, and dialog controls remain usable. |
| MY-030 | Trigger uncertain leave/correction submission and retry. | Input remains safe, duplicate mutation is prevented, and final state is confirmed from the server. |

## Business scenarios and cross-workflow edge cases

These cases are intentionally business-oriented. They should be run even when
the individual UI happy paths pass.

| Case | Business scenario and steps | Expected result |
| --- | --- | --- |
| BIZ-001 | A new employee is created without a login account. Open the profile, roster, and My HRIS. | The profile can exist for operational planning; no login is implied, and My HRIS remains unavailable until an account is linked. |
| BIZ-002 | Link an account to a profile, then unlink it while the user has an open My HRIS session. | New requests are rejected or re-evaluated by the backend; the old session cannot continue to access employee data incorrectly. |
| BIZ-003 | An employee is ended while future duties exist. | Future-duty handling is explicit, no duty is silently assigned to another person, and the employee's active selectors update. |
| BIZ-004 | Rehire an ended employee after a period with no duties. | End date clears, active status returns, and a new roster/leave workflow can select the employee without rewriting old history. |
| BIZ-005 | A department is deactivated while it has staff, rosters, or historical attendance. | Historical data remains readable; new selections/planning respect inactive status and no records are orphaned. |
| BIZ-006 | A job title or shift template is deactivated while existing profiles/rosters use it. | Existing historical values remain readable; new forms do not offer the inactive option. |
| BIZ-007 | A manager is removed from department scope while their roster page is open. | Subsequent load/mutation is scope-checked by the backend and does not publish unauthorized changes. |
| BIZ-008 | A manager is assigned to Department A, then attempts Department B operations. | Department scope is enforced consistently across staff, roster, attendance, and leave. |
| BIZ-009 | A roster draft is saved Friday but not published. Employee checks My HRIS before and after publication. | Employee sees the old schedule before Publish and the new schedule only after Publish/refresh. |
| BIZ-010 | A published shift is recorded, then a planner tries to delete it to accommodate another employee. | Delete is blocked; the recorded attendance and staff/date identity remain stable. |
| BIZ-011 | A recorded shift's hours are corrected due to a manager scheduling mistake. | Planner must provide a reason; publication updates the attendance calculation and leaves an audit trail. |
| BIZ-012 | A planner changes a recorded shift from Shift to Day off. | The system blocks the unsafe conversion rather than losing attendance. |
| BIZ-013 | A planner moves a recorded overnight duty to another date. | The system blocks the date change even when the visible calendar cell is empty. |
| BIZ-014 | An overnight shift starts before midnight and overlaps leave beginning the next day. | Leave conflict detection includes the cross-midnight interval and does not rely only on equal calendar dates. |
| BIZ-015 | An employee requests leave adjacent to, but not overlapping, an overnight duty. | The duty remains unless the actual time interval overlaps according to the backend rule. |
| BIZ-016 | An employee requests leave overlapping an unreleased duty with no attendance. | Approval releases the overlapping duty transactionally and the released duty is not still presented as available attendance. |
| BIZ-017 | An employee requests leave overlapping a duty already attended as Present. | Approval is blocked until the required attendance outcome rule is satisfied; no partial release occurs. |
| BIZ-018 | An overlapping attendance is corrected to Excused, then leave is approved. | Approval can proceed and the resulting duty/leave/attendance statuses are consistent. |
| BIZ-019 | Approved leave is cancelled after duties were released. | Leave becomes Cancelled if allowed, but released shifts are not restored automatically. |
| BIZ-020 | A leave request expires from the default Upcoming 90 days filter because its dates move into the past. | It disappears from that filter for the correct date reason, remains findable in Past/Custom ranges, and is not treated as deleted. |
| BIZ-021 | A pending leave request is withdrawn by the employee while a reviewer has the approve dialog open. | Approval is rejected safely by the server and the final Withdrawn state wins. |
| BIZ-022 | A reviewer approves while another reviewer rejects the same leave. | Only one final decision is applied; the loser receives a conflict/current-status result. |
| BIZ-023 | A correction request is submitted while another correction changes the attendance version. | Base-version validation prevents an outdated proposal from overwriting the newer applied record. |
| BIZ-024 | A reviewer rejects a correction with a reason, then the employee submits a new correction. | The rejected request remains historical and the new request has its own base version/reason. |
| BIZ-025 | A reviewer tries to approve their own correction through a crafted request, not the UI. | Backend self-review protection rejects it; hiding the button is not the only protection. |
| BIZ-026 | An Admin/Superadmin submits a correction for another employee and the server auto-approves it. | The UI uses returned status, shows Approved, and does not create an unnecessary review step. |
| BIZ-027 | A user loses attendance permission after opening Record attendance. | Submit is rejected by backend; no client-only success state remains. |
| BIZ-028 | A user loses leave permission after opening Request leave. | Submit is rejected safely and the form remains available for evidence/retry only if authorization returns. |
| BIZ-029 | A leave submission succeeds but the response is lost. Refresh the list and repeat cautiously. | The tester can identify the existing request and does not create a duplicate because of an uncertain response. |
| BIZ-030 | An attendance submission succeeds but the response is lost. | Refresh shows one attendance record; retry cannot create a second record. |
| BIZ-031 | A roster publish succeeds but the response is lost. | Refresh/version state shows whether it published; retry does not duplicate or regress the roster. |
| BIZ-032 | All-department publish succeeds in Department A and fails in Department B. | A remains published, B edits remain recoverable, and the result list identifies both outcomes. |
| BIZ-033 | A network failure occurs while saving a department manager assignment. | Assignment state is confirmed by refresh before retry; no duplicate or phantom assignment is shown. |
| BIZ-034 | Two staff profiles share the same name but have different employee numbers. | Search, roster, leave, attendance, and review dialogs distinguish them by stable ID/employee context. |
| BIZ-035 | A staff profile has null contact/emergency fields and another has long values. | Privacy-safe empty states, truncation, and full authorized details are correct in both cases. |
| BIZ-036 | A shift begins exactly at Manila midnight or ends exactly at midnight. | Date assignment and overnight indicator are deterministic and consistent across roster, attendance, leave, and My HRIS. |
| BIZ-037 | Browser local timezone differs from Manila. | Date filters, duty dates, leave ranges, timestamps, Today, and current shift logic remain Manila-correct. |
| BIZ-038 | A user opens a staff/leave/attendance dialog, changes filters in another tab, then submits. | Mutation targets the selected stable record, while list refresh uses the latest filter; no wrong employee is mutated. |
| BIZ-039 | A user changes the selected week/department while a roster editor has unsaved values. | The guard prevents accidental loss and offers the four documented outcomes. |
| BIZ-040 | A roster has a duplicate duty introduced by backend data. | The UI does not silently merge it; duplicate visibility and safe edit behavior are preserved for investigation. |
| BIZ-041 | A published duty is released by approved leave while Attendance is open. | Refresh removes/updates the released duty correctly and does not allow ordinary attendance recording against it. |
| BIZ-042 | A leave request spans 93 days exactly, then approval preview must inspect overlapping duties. | Preview is split/loaded safely within read-window constraints and approval checks the full leave interval. |
| BIZ-043 | A correction request has an unknown actor and the actor lookup returns 403/404. | History remains readable with a safe fallback; failure to resolve a name does not hide or alter the record. |
| BIZ-044 | An inactive catalog item is reactivated while a roster form is open. | Refresh/reopen reflects the new active state; stale form submission is validated by the backend. |
| BIZ-045 | A server returns a validation error with a request ID after a mutation. | The UI preserves the form, displays the useful field/general message, and the tester records the request ID for triage. |

## Sign-off evidence

For each failed or blocked case, record:

- case ID, route/tab, exact account and permission set;
- browser, viewport, local timezone, and Manila date/time;
- prerequisite record IDs and versions, without real personal data;
- exact steps, expected result, observed result, and final server state;
- request ID, response status, or API operation when available;
- screenshot/video only when it adds useful visual or navigation evidence.

For subsystem sign-off, all normal workflow cases and all applicable business
scenario/edge-case cases must be `PASS` or have an explicitly accepted
`BLOCKED`/`NOT APPLICABLE` reason. Do not sign off from visible success notices
alone; verify server-side versions, status transitions, duty release, applied
attendance history, and published-versus-draft visibility.
