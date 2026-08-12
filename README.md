# Muni-Muni Resort Management Dashboard

Frontend skeleton for the planned Muni-Muni Beach Resort management system. It defines the application shell, module navigation, visual language, and interaction patterns that will later be connected to contract-backed services.

The dashboard currently represents these planned areas:

- Booking and reservations
- Front desk and guest management
- Equipment rental and tracking
- Payments and financial reporting
- Housekeeping and maintenance
- Inventory
- HRIS

See `AGENTS.md` for project rules and `implementation.md` for the integration plan.

## Technology

- Next.js 15 App Router
- React 19
- TypeScript
- Tailwind CSS v4
- Recharts
- Lucide React

Tailwind is the primary styling system. Global CSS is limited to semantic design tokens and global browser behavior.

## Development

```bash
npm install
npm run dev
```

The development server runs at `http://localhost:3000`.

## Verification

```bash
npm run format:check
npm run typecheck
npm run lint
npm run build
```

## Source organization

```text
src/
  app/
    (dashboard)/       # Dashboard routes and route-local components
    globals.css        # Tailwind theme tokens and global behavior
    layout.tsx         # Root metadata and fonts
  components/
    layout/            # App shell, sidebar, and top bar
    ui/                # Small, reusable interaction primitives
  config/              # Application navigation
```

Route-specific presentation stays with its route. Shared components are introduced only when they provide repeated behavior, accessibility, or a stable design-system contract.

## Current status

This repository is a frontend skeleton, not a production-connected dashboard. Planned modules remain visible to communicate the complete approved scope, but unfinished functionality must not pretend that records were loaded or operations were persisted.

Future integration should use a generated or contract-checked API client. Production business data must not be hardcoded into the frontend.
