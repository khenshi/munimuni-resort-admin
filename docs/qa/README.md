# Manual QA Runbook

This folder contains manual QA checklists for real testers. Each subsystem is
documented separately so that a tester can finish one focused area without
assuming behavior from another area.

## How to use this runbook

1. Start with [01 - Access, authentication, and navigation](./01-access-auth-navigation.md).
2. Prepare the test accounts and test records listed in that subsystem.
3. Run each test case in a clean browser profile unless the case explicitly
   tests refresh, persistence, or multi-account behavior.
4. Record `PASS`, `FAIL`, `BLOCKED`, or `NOT APPLICABLE` beside each case. Add
   the browser, viewport, account, date/time, and evidence for every failure.
5. Do not mark a workflow as verified only because a page loads. Verify the
   visible result, the URL/navigation result, and any saved server-side result
   when the case changes data.
6. For every subsystem, run both the normal workflow cases and the subsystem's
   business-scenario/edge-case cases. Business scenarios cover lifecycle
   changes, expiry/deadline behavior, invalid or conflicting business state,
   duplicate or uncertain submissions, and recovery after failure. A UI-only
   happy path is not sufficient for subsystem sign-off.

## Status meanings

- `PASS`: the observed result matches the expected result.
- `FAIL`: the observed result differs from the expected result.
- `BLOCKED`: the tester could not run the case because a required account,
  backend capability, record, or environment was unavailable.
- `NOT APPLICABLE`: the case does not apply to the current release; record why.

## Test evidence

For a failure, capture the smallest useful evidence set:

- test-case ID and exact route;
- account role and relevant permissions, without recording credentials;
- browser and viewport;
- exact steps and observed result;
- screenshot or screen recording when the issue is visual or navigational;
- request ID shown by the application, if one is available;
- server-side record/reference after a mutation, if applicable.

Never put passwords, access tokens, private payment proofs, or real guest
personal data in this documentation or in screenshots.

## Planned subsystem documents

The documents marked `Ready for execution` are complete in this pass. QA-01
contains 73 focused manual cases, QA-02 contains 64, QA-03 contains 225,
QA-04 contains 233, QA-05 contains 287, QA-06 contains 203, QA-07 contains
277, QA-08 contains 405, QA-09 contains 340, and QA-10 contains 400. The remaining entries are scope placeholders,
not claims that the workflows have already been tested.

| Document | Subsystem | Status |
| --- | --- | --- |
| [01](./01-access-auth-navigation.md) | Access, authentication, password flows, permissions, and navigation | Ready for execution |
| [02](./02-dashboard-operational-entry-points.md) | Dashboard and Front Desk operational entry points; notification behavior is covered in QA-01 | Ready for execution |
| [03](./03-bookings-reservations-guests.md) | Bookings, reservation details, stay operations, and guests | Ready for execution |
| [04](./04-payments-review-refunds-reports.md) | Payments, payment review, refunds, and financial reports | Ready for execution |
| [05](./05-accommodations-packages-extras-catalog.md) | Accommodations, packages, booking extras, and public catalog | Ready for execution |
| [06](./06-equipment-assets-rentals.md) | Equipment, assets, rentals, and rental payments | Ready for execution |
| [07](./07-inventory-housekeeping-room-readiness.md) | Inventory, housekeeping, materials, and room readiness | Ready for execution |
| [08](./08-hris-schedules-attendance-leave.md) | HRIS, staff profiles, schedules, attendance, leave, and My HRIS | Ready for execution |
| [09](./09-public-follow-up-booking-management-checkout.md) | Public reservation follow-up, booking management, and checkout | Ready for execution |
| [10](./10-cross-cutting-accessibility-responsive-security-resilience.md) | Cross-cutting accessibility, responsive behavior, security, and resilience | Ready for execution |

## Repository-derived scope

The documents are derived from the current repository and its current route
integration notes. They are not a replacement for the backend contract,
business policy, or live OpenAPI documentation. If the product owner or backend
contract defines a different result, update the expected result and record the
source of that decision.
