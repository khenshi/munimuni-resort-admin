# Munimuni Dashboard Agent Context

## Project purpose

This repository is the Next.js administrative frontend for the Express/PostgreSQL backend at:

```text
/home/ken/munimuni_resort_server
```

The backend is the source of truth. Read `implementation.md` before changing product scope or connecting a dashboard area.

## Source-of-truth order

1. Backend routes, controllers, services, and Zod validation
2. Backend `prisma/schema.prisma`
3. Backend `src/docs/openapi.ts`
4. Backend documentation and `ARCHITECTURE_ROADMAP.md`
5. Frontend implementation

A Prisma model does not imply that an API capability exists. Never add a functional UI action unless a tested backend endpoint supports it.

## Current backend capabilities

Base API: `/api/v1`

- Health: `GET /health/live`, `GET /health/ready`
- Auth: `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`
- Staff creation: `GET /auth/roles`, `POST /auth/staff` with `staff.create`
- Packages: `GET /packages`, `GET /packages/:id`

The backend currently has no usable APIs for bookings, guests, availability, front desk, payments, equipment rentals, inventory, housekeeping, maintenance, HR profiles, attendance, scheduling, or reports.

## Hard rules

- Do not add hardcoded business records, totals, charts, statuses, dates, users, or reports.
- Do not use route-level `data.ts` fixture files in production source.
- Do not show controls that pretend to save, refund, check in, export, or mutate without an endpoint.
- Do not read the database or Prisma directly from the frontend.
- Do not hand-copy backend models when generated API contract types are available.
- Treat decimal money and BigInt IDs as strings at API boundaries.
- Never store the JWT in local storage or expose it to client JavaScript. Authentication uses the backend HTTP-only `jwt` cookie.
- Send credentials on browser API requests when using a cross-origin local setup.
- Keep authorization on the server. UI visibility is convenience, not enforcement.
- Preserve backend request IDs in normalized errors where possible.
- MSW and fixtures are allowed only in tests or isolated component development, never as production fallback data.

## Current domain caveats

- `Accommodation.status` means `AVAILABLE`, `MAINTENANCE`, or `RETIRED`; it is not date-based occupancy.
- Current package endpoints return only active packages and do not expose catalog write operations.
- Accommodation types, physical accommodations, amenities, package inclusions, and package composition exist in Prisma but do not yet have routes.
- `/auth/me` currently returns role names, not effective permission keys. Do not reproduce the backend role-permission map in the frontend.
- Authentication users are staff accounts, not complete HR employee profiles.

## Intended integration

Prefer a contract-generated client from backend OpenAPI:

- `openapi-typescript` + `openapi-fetch` for a small typed client, or
- Orval if generated TanStack Query hooks are desired.

The backend OpenAPI schemas must be completed before relying on generation. Prefer a same-origin production reverse proxy where `/api/*` reaches Express. For local development, reconcile ports and CORS; both repositories currently default to port 3000, while the backend example CORS origin is 5173.

## Frontend organization

- Route-specific components stay co-located under `src/app`.
- Shared domain-neutral primitives stay under `src/components/ui`.
- Shared shell pieces stay under `src/components/layout`.
- API transport and generated contracts belong under `src/lib/api`.
- Keep `page.tsx` files small and use server components by default.
- Use client components only where interaction or browser APIs require them.

## Frontend checks

Run before completing frontend changes:

```bash
npm run format:check
npm run typecheck
npm run lint
npm run build
```

## Backend checks

When a task also changes `/home/ken/munimuni_resort_server`, run there:

```bash
npm run check
npm run format:check
npx prisma validate
```

Do not edit backend generated Prisma files manually.
