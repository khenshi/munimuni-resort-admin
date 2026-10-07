# Architecture

## System overview

The project is a Next.js App Router frontend. Browser requests use a same-origin Next.js proxy, which forwards them to the resort backend using the server-only `BACKEND_API_URL`. The backend owns persistence, authorization, availability, pricing, deadlines, and business-state transitions.

```text
Browser UI -> /api/backend/* -> Next.js proxy -> backend /api/v1
     |                                |
     +-- in-memory access token       +-- HTTP-only refresh cookie
```

## Major areas

- `src/app/(dashboard)`: authenticated admin routes and route-local components
- `src/app/(public)`: public catalog and booking-facing routes
- `src/app/api/backend/[...path]`: same-origin backend proxy
- `src/lib/auth`: session types, request helpers, and response validation
- `src/lib/<domain>`: domain API functions, contract types, and boundary parsers
- `src/components/layout`: dashboard shell, navigation, and account controls
- `src/components/ui`: shared accessible interaction primitives
- `src/app/(dashboard)/design-system`: development-only visual and component reference; resolves to the not-found UI in production
- `DESIGN.md`: durable dashboard design tokens, component conventions, and visual guardrails
- `tests`: focused Vitest regressions for integration and contract boundaries
- `ROUTE_INTEGRATION_STATUS.md`: detailed backend-to-frontend route coverage

The UI is organized by domain. Pages compose route-local features; presentational components do not call the backend directly. Client components are limited to interactive boundaries, while server components remain the default.

## Data flow

Domain request helpers call the proxy with `credentials: "include"` and validate unknown responses before UI code consumes them. Mutations invalidate or reload affected domain state using existing local patterns. API failures remain visible; integrations do not fall back to sample records.

Media workflows are generally two-phase: create or update the domain record, then upload images to its gallery endpoint. Per-file failures remain retryable without pretending the whole operation succeeded.

Money crosses the frontend as decimal-safe strings. Calculated totals and operational rules come from the backend.

## Authentication and authorization

The access token is held in memory. Session restoration and renewal use the backend refresh cookie through the proxy; failed authenticated requests may refresh once and retry once. The auth provider exposes the current user and permission set to the dashboard.

Route guards and `hasPermission` checks control navigation, visibility, and interaction states. They improve UX but do not replace backend authorization. Refresh credentials must remain HTTP-only and no credential may be stored in local or session storage.

## Constraints

`GalleryManager` supports an embedded mode and configurable heading for
form composition without duplicate section headings or extra separators.
Pending upload controls precede the gallery and receive focus after selection.

Shared `Button` supports an opt-in `loading` state that disables activation,
marks the control busy, and overlays a reduced-motion-aware spinner while
retaining the original label's layout footprint and accessible name. Table
detail and edit actions use this instead of replacing labels with loading text.

- Preserve established contracts and completed integrations during incremental work.
- Validate external data at API boundaries; do not couple views to unchecked response shapes.
- Do not invent business records, availability, totals, or successful operations.
- Keep unfinished modules as honest skeletons until a backend contract exists.
- Keep secrets and backend base URLs out of client bundles.
- Maintain keyboard access, visible focus, labeled inputs, and explicit loading/error/forbidden states.

Physical-unit deactivation uses validated domain API contracts and a route-local review dialog. Backend suggestions are selected individually and confirmation rechecks all availability. A payload-free BroadcastChannel notification plus a same-tab event reloads mounted reservation and held-unit views after success; normal route mounts also fetch fresh data. No payment details are broadcast.

HRIS keeps one top-level tab bar, status-label presentation, and the weekly roster
view beside `/hris`, reached through Team in the People sidebar. Configuration
is a top-level tab with a responsive settings-style section menu and the existing
catalog dialogs. `/hris/configuration` composes the same view with Configuration
initially selected as a compatibility entry. The weekly view consumes the same draft entries
as the list and passes their original indexes back for removal; neither view
changes the versioned backend save/publish contract. Shared `Select` supports
native option children for backend identifiers as well as its existing
string-options API, so HRIS can reuse the durable control styling.
