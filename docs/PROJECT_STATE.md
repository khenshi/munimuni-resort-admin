# Project State

Last updated: 2026-08-31

## Current status

The dashboard is an actively integrated admin frontend, not a data-free prototype. Core administration, catalog, reservation, guest, and payment workflows use the backend through the same-origin proxy. Route-level coverage is tracked in `ROUTE_INTEGRATION_STATUS.md`.

## Completed milestones

- Authentication, session restoration, password change, and signed-in profile editing
- Staff, roles, permission catalog and assignment, and audit-log administration
- Accommodation types, physical units, amenities, image galleries, and availability calendars
- Overnight/day-tour packages, accommodation requirements, amenities, add-ons, and create/edit image workflows
- Equipment categories, types, individual assets, stock, image galleries, rentals, returns, and damage handling
- Reservation creation and administration, including deposits, expiry, deadline extensions, notes, occupants, status changes, and unit assignments
- Guest profiles and stay history
- Payment ledger, proof review, refunds, voids, and reservation payment actions
- Permission-aware operations dashboard with today’s reservations, payment-review alerts, deposit deadlines, unit-assignment alerts, and recent reservation activity
- Resort settings and public catalog reads
- Synchronized accommodation/package gallery state, clarified cover-image selection, Amenities route aliases, custom 404 page, and physical-unit grouping by accommodation type
- Reordered edit galleries before primary actions, active-unit package requirement limits, and Lucide sidebar collapse toggle
- Documented the dashboard visual system and added a development-only component reference at `/design-system`

## Current milestone

Contract reconciliation and reliability: keep response validation aligned with the live backend and finish remaining public booking integrations without disturbing completed admin workflows.

## Known issues and blockers

- Public package availability and remaining public reservation/occupant/payment-proof workflows are not connected; confirm scope and contract before implementation.
- Front desk, housekeeping, inventory, and HRIS still contain planned or partial skeleton functionality.
- There is no automated test suite for critical authentication and operational workflows.
- `eslint-config-next` remains on major version 15 while Next.js is on major version 16; current checks pass, but dependency alignment should be reviewed separately.

## Next planned tasks

1. Integrate public package availability with simultaneous capacity and physical-unit constraints.
2. Integrate the remaining public booking flow if it is in the approved frontend scope.
3. Add focused tests for session restoration, permission gates, contract parsing, and reservation/payment state transitions.
4. Integrate remaining skeleton modules only after their backend contracts are complete.
