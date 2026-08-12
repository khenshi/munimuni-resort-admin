# Muni-Muni Resort Management Dashboard

## Project purpose

This repository contains the frontend skeleton for a unified resort management system for Muni-Muni Beach Resort.

The project is intended to replace fragmented third-party, paper-based, and verbal workflows with one administrative dashboard. The current frontend establishes the planned information architecture, navigation, visual system, responsive layout, and interaction patterns. It is not yet a functioning production system and will be connected to a backend in a future implementation phase.

## Current project status

The dashboard is a **data-free product skeleton**.

It should demonstrate:

- The intended modules and their boundaries
- How staff will navigate the system
- The purpose of each module
- Empty, loading, unavailable, and error states
- Reusable layout and interaction patterns
- A structure that can accept real API contracts later

It must not pretend that business operations are already functional.

## Planned modules

The following modules are part of the approved project scope and should remain represented in the dashboard even before integration.

### Booking and reservations

Planned responsibilities:

- Online and administrative reservations
- Overnight and day-tour categorization
- Accommodation rates
- Add-ons and packages
- Reservation cancellation
- Walk-in reservation updates
- Payment initiation and reservation payment status

### Front desk and guest management

Planned responsibilities:

- Guest arrivals and check-ins
- Departures and check-outs
- Walk-in registration
- Digital registration and waivers
- Remaining-balance settlement
- Guest profiles and stay history
- Guest feedback

### Equipment rental and tracking

Planned responsibilities:

- Equipment catalog and availability
- Rental and return logs
- Hourly fee calculation
- Security deposits
- Damage reports
- Equipment maintenance state

### Administration and financial reporting

Planned responsibilities:

- Cash, GCash, and bank-transfer monitoring
- Payment verification and reconciliation
- Revenue and occupancy reporting
- Financial exports
- Staff system access and permissions
- Guest-feedback analysis

### Housekeeping

Planned responsibilities:

- Housekeeping task queues
- Staff assignments
- Room-readiness updates
- Maintenance reporting
- Responsibility and completion tracking

### Inventory

Planned responsibilities:

- Consumable stock
- Stockroom withdrawals
- Room asset movements
- Expiration dates
- Physical stock reconciliation
- Low-stock and expiration alerts

### HRIS

Planned responsibilities:

- Staff profiles
- Shift schedules
- Attendance and clock-in/clock-out
- Leave management
- Late-arrival deductions
- Bi-weekly payroll
- Employee account records

## Skeleton policy

Planned modules may have routes, navigation, headings, descriptions, and requirement-backed subsections before their integrations exist.

A skeleton page may include:

- A page title and concise purpose statement
- Module navigation or tabs when they clarify the future workflow
- A restrained empty or unavailable state
- A short explanation of what will appear after integration
- Disabled actions when showing the planned workflow is valuable
- Loading and error-state designs for future reuse

A skeleton page must not include:

- Invented guests, bookings, payments, employees, tasks, or inventory records
- Fabricated totals, percentages, balances, or notification counts
- Hardcoded chart series or activity histories
- Fake occupancy, revenue, attendance, or stock statistics
- Fictional dates attached to business activity
- Controls that appear to save, refund, check in, export, or update successfully
- Success messages for operations that were not persisted
- Production fallback data that hides integration failures

Static application copy is not mock data. Module names, field labels, enum display labels, navigation labels, help text, and empty-state explanations may be hardcoded when they describe the product rather than fictional business activity.

## Unavailable actions

Choose one honest behavior for actions that are not connected:

1. Hide the action when it provides no value yet.
2. Disable it with a concise explanation when it helps communicate the intended workflow.
3. Place unfinished interaction work behind an explicit development-only feature flag.

Never implement a button that only closes a modal and presents the operation as successful.

## Data and integration rules

- Production source must not contain route-level mock business datasets.
- Do not create detailed speculative domain types before the relevant contract is agreed upon.
- Do not couple visual components to assumed request or response shapes.
- Keep data access outside presentational components.
- When integration begins, use generated or contract-checked API types instead of maintaining duplicate handwritten models.
- Loading, empty, unauthorized, forbidden, validation-error, server-error, and retry states must be handled explicitly.
- Do not silently replace request failures with sample data.
- Preserve server-provided identifiers and diagnostic request IDs in error handling when available.
- Treat money as decimal-safe values; do not use floating-point arithmetic for business calculations.
- Keep authentication credentials out of browser-readable persistent storage.
- Client-side visibility rules are not authorization; protected operations must always be enforced by the future service.

## Recommended future integration approach

Prefer a contract-first workflow:

1. Publish a complete OpenAPI contract from the service.
2. Generate frontend types and request helpers from that contract.
3. Keep generated files in a clearly marked directory and never edit them manually.
4. Regenerate and verify the client in CI whenever the API contract changes.
5. Add each module incrementally instead of replacing every skeleton at once.

Suitable tools include:

- `openapi-typescript` with `openapi-fetch` for a small typed client
- Orval when generated TanStack Query hooks are useful
- TanStack Query for interactive caching, mutations, invalidation, and retries
- React Hook Form for complex forms
- Zod for frontend-only form refinement where needed
- MSW for tests and isolated component development only

Prefer a same-origin production deployment where browser requests to `/api/*` are proxied to the service. This simplifies secure cookie authentication and avoids unnecessary production CORS complexity.

## Frontend architecture

### Route organization

Keep route-specific files co-located under `src/app`:

```text
src/app/(dashboard)/<module>/
  page.tsx
  components/
```

Guidelines:

- Keep `page.tsx` small and easy to scan.
- Use server components by default.
- Add `"use client"` only when state, effects, event handlers, or browser APIs require it.
- Extract meaningful sections, forms, and dialogs—not wrappers that only rename another component.
- Avoid `Page -> Screen -> Workspace` chains with no added behavior.
- A route-specific component should remain inside its route unless multiple unrelated routes genuinely share it.

### Shared components

Shared components belong under:

```text
src/components/
  layout/
  ui/
```

A shared UI abstraction is justified when it provides at least one of:

- Repeated behavior
- Accessibility logic
- Consistent interaction states
- A stable design-system contract
- Meaningful reduction of repeated code

Do not create shared wrappers solely because an element has several style properties. Prefer ordinary semantic HTML or a route-local component until repetition and a stable API are demonstrated.

Likely durable shared primitives include buttons, fields, inputs, selects, dialogs, page headers, and empty states. Generic metrics, status maps, charts, and data tables should be introduced only when real repeated requirements justify them.

### Styling standard

Tailwind CSS v4 is the project's primary styling system.

- Use Tailwind utility classes for layout, spacing, sizing, typography, borders, colors, responsive behavior, and interaction states.
- Keep global CSS limited to Tailwind setup, design tokens, font definitions, resets, and truly global browser behavior.
- Use CSS custom properties for stable design tokens and reference them through Tailwind utilities when appropriate.
- Use inline `style` only for values that are genuinely runtime-calculated or required by a third-party library such as chart geometry.
- Do not mix an inline declaration and a Tailwind utility for the same property.
- Do not imperatively mutate styles in `onMouseEnter`, `onMouseLeave`, focus, or blur handlers. Use Tailwind `hover:`, `focus:`, `focus-visible:`, `disabled:`, and `group-*` variants.
- Do not introduce CSS Modules, styled-components, Emotion, or another styling system without an explicit architecture decision.
- Prefer reusable class composition over copying long class lists when a real variant-based primitive exists. Use a small class utility such as `clsx` and `tailwind-merge` only when conditional classes become difficult to manage.
- If component variants become substantial, consider `class-variance-authority`; do not add it for a single button.
- Preserve the existing visual direction during migration. Styling-system cleanup must not become an unrequested redesign.
- Migrate only components that survive the data-free skeleton cleanup; do not spend time converting prototype-only metric, chart, table, or status components that will be removed.

### Layout components

Shared shell components should have distinct responsibilities:

- The app shell owns the overall dashboard frame.
- The sidebar owns branding and module navigation.
- The top bar owns global account and system controls.

Do not place module-specific business logic in layout components.

## UX and accessibility expectations

- Preserve the existing visual direction unless a redesign is explicitly requested.
- Use semantic HTML before adding ARIA roles.
- All interactive controls must be keyboard accessible.
- Dialogs must manage focus, support Escape, and restore prior focus.
- Inputs must have associated labels and useful validation feedback.
- Empty states should explain what belongs in the area without inventing records.
- Disabled actions must communicate why they are unavailable.
- Do not rely on color alone to convey status.
- Keep focus indicators visible.
- Maintain usable layouts across desktop and narrow viewports.
- Avoid decorative motion that interferes with task completion.

## Naming and code quality

- Use descriptive product terminology rather than generic names such as `Workspace`.
- Prefer `Button` over abbreviations such as `Btn` when shared primitives are next revised.
- Name route sections by responsibility, such as `ReservationList` or `HousekeepingQueue`.
- Avoid `any`; validate unknown external data at boundaries.
- Use stable identifiers for rendered collections when real records become available.
- Keep state close to the component that owns the interaction.
- Remove unused components and abstractions after skeleton pages are simplified.
- Do not preserve an abstraction merely because the old prototype referenced it.
- Keep comments focused on decisions and constraints, not obvious JSX narration.

## Testing expectations

While the project remains a skeleton, prioritize tests for:

- Navigation between planned modules
- Accessibility behavior of shared interactive primitives
- Empty and unavailable states
- Responsive shell behavior
- Feature-flag behavior where used

When integration begins, add tests for:

- Request success and failure handling
- Authentication/session restoration
- Validation errors
- Unauthorized and forbidden states
- Contract serialization, especially money and identifiers
- Critical end-to-end operational workflows

Mocks used by tests must stay in test-only locations and must not leak into production behavior.

## Required checks

Run before completing frontend changes:

```bash
npm run format:check
npm run typecheck
npm run lint
npm run build
```

If tests are added, include the relevant test command in `package.json` and run it as part of verification.

## Decision principle

Preserve the complete approved product scope, but represent unfinished functionality honestly.

The dashboard should communicate where the system is going without claiming that fictional data or unavailable operations are real. Build the smallest clear skeleton now, then replace each skeleton with contract-backed functionality as integrations become available.
