# Frontend–Backend Integration

## Overview

The Muni-Muni Next.js dashboard is connected to the backend features currently available: staff authentication, session refresh, forced password changes, permissions, staff-account administration, roles, and audit logs.

Resort-operation modules such as bookings, guests, payments, equipment, housekeeping, inventory, and HRIS remain data-free skeletons because their backend APIs do not exist yet. Do not invent endpoints or frontend-only persistence for them.

## Local configuration

```text
Frontend:     http://localhost:3000
Backend:      http://localhost:3001/api/v1
Swagger UI:   http://localhost:3001/api/v1/docs
Swagger JSON: http://localhost:3001/api/v1/docs-json
```

Frontend `.env.local`:

```dotenv
BACKEND_API_URL=http://localhost:3001/api/v1
```

`BACKEND_API_URL` is required in every environment. It is server-only and must
not use the `NEXT_PUBLIC_` prefix.
Browser requests use the same-origin `/api/backend/*` route, which the Next.js
server forwards to the configured backend:

```text
Browser:  http://localhost:3000/api/backend/auth/refresh
Backend:  http://localhost:3001/api/v1/auth/refresh
```

The browser no longer connects to the backend origin directly, so it does not
depend on cross-origin CORS response headers. The proxy deliberately preserves
the browser's `Origin` header, however, so the backend's CSRF/origin validation
must still allow the exact public frontend origin (`http://localhost:3000` in
local development). Restart the relevant application after changing environment
variables. Never commit credentials, tokens, database URLs, or authentication
secrets.

## Deployment configuration

In production, set `BACKEND_API_URL` to an address reachable only from the
deployed Next.js server, for example:

```dotenv
BACKEND_API_URL=http://munimuni-api.internal:3001/api/v1
```

The deployment platform must place the Next.js server and backend on the same
private network, VPC, service mesh, or equivalent network. If the frontend runs
on serverless infrastructure, confirm that its runtime can resolve and connect
to the private backend address. The public browser-facing origin should use
HTTPS, while backend ingress should be restricted to the frontend service or
private network where practical.

The proxy preserves request methods, query strings, bodies, bearer headers,
cookies, response status codes, and diagnostic request IDs. Backend cookie
domains are removed and cookie paths are rewritten for `/api/backend`, allowing
the backend-managed `HttpOnly` refresh cookie to remain same-origin from the
browser's perspective. Proxy failures return a sanitized `502` without exposing
the private backend address. Configure the backend's production origin allowlist
with the public HTTPS frontend origin even though the backend itself remains
private.

## Integration architecture

The API foundation is under `src/lib/api`:

- Centralized environment-based base URL
- Same-origin browser requests through the server-side backend proxy
- Cookie requests using `credentials: "include"`
- In-memory access-token storage
- Automatic bearer headers
- Common API error parsing and validation paths
- One refresh attempt followed by one request retry
- Preservation of backend `x-request-id` values

Domain integrations are separated into:

```text
src/lib/auth/     Authentication, session types, and permissions
src/lib/staff/    Staff and role contracts
src/lib/audit/    Audit-log contracts
```

External responses are validated at the API boundary before presentation components use them.

## Authentication and sessions

Connected endpoints:

```text
POST /auth/login
POST /auth/refresh
POST /auth/logout
POST /auth/change-password
```

The access token is held only in application memory. It is never written to local storage, session storage, IndexedDB, persisted state, or a readable cookie. The refresh token remains in a backend-managed `HttpOnly` cookie.

On startup, the frontend calls `/auth/refresh`. Success restores the user and access token, while `401` is treated as a normal signed-out state.

Refresh tokens rotate, so simultaneous refresh attempts share one promise. A protected request that returns `401` waits for that refresh and retries once. Failed refresh clears the session and returns the user to login.

The dashboard shell is protected, displays the authenticated staff member, and provides backend logout. Safe relative redirects preserve the originally requested page.

### Forced password changes

Users with `mustChangePassword: true` are redirected to `/change-password` and cannot access the dashboard.

The form sends the current password and a new password of 12–128 characters. After a successful `204`, the revoked session is cleared and the frontend immediately creates a fresh session through the normal login endpoint using the new password. The user then enters the dashboard without re-entering credentials. If automatic login fails, the user falls back to the login page with confirmation that the password was changed.

## Permissions and navigation

Recognized backend permissions:

```text
users:read
users:create
users:update
users:suspend
users:reset-password
roles:read
audit:read
```

- Staff access requires `users:read`.
- Audit logs require `audit:read` and the `SUPERADMIN` role.
- Administrative navigation is hidden when unavailable.
- Direct route access is also guarded.

Frontend checks improve user experience only. Backend authorization remains authoritative.

## Staff account administration

Connected endpoints:

```text
GET   /users
GET   /users/:id
POST  /users
PATCH /users/:id
PATCH /users/:id/status
POST  /users/:id/reset-password
GET   /roles
```

The `/staff-access` page supports:

- Paginated staff records
- Name/email search
- Status and backend-provided role filters
- Account details and creation
- Name, email, and role editing
- Suspension and reactivation
- Temporary-password reset
- Permission-controlled actions
- Loading, empty, validation, conflict, error, and retry states

Temporary passwords require 12–128 characters. Backend validation paths are mapped to form fields, and duplicate emails display `409` conflict feedback.

Edit requests include only changed fields. A backend `404` does not prove a privileged account does not exist because management boundaries may intentionally hide it.

## Audit logs

Connected endpoint:

```text
GET /audit-logs
```

The `/audit-logs` page is available only to authorized superadmins and supports:

- Action and target-type filters
- Actor and target UUID filters
- Date-range filters and pagination
- Actor, target, timestamp, IP, and client metadata
- Structured event-detail inspection
- Loading, empty, error, and retry states

Failed staff mutations should not create committed audit events when their backend transaction rolls back.

## Error handling

| Status | Frontend behavior                          |
| ------ | ------------------------------------------ |
| `400`  | Validation or business-rule feedback       |
| `401`  | One refresh attempt, then sign out         |
| `403`  | Access denied                              |
| `404`  | Not found or intentionally hidden resource |
| `409`  | Duplicate or protected lifecycle conflict  |
| `429`  | Retry-later feedback                       |
| `503`  | Temporary backend/database unavailability  |

Raw internal errors are not intentionally displayed. Diagnostic request IDs remain available in API error objects.

## Verification and handoff

Passing checks:

```text
npm run typecheck
npm run lint
npm run build
```

Changed integration files pass Prettier. Repository-wide `format:check` still reports pre-existing formatting issues in unrelated skeleton files.

Manually verified:

- Login and session restoration after reload
- Forced password change and automatic fresh-session login
- Permission-aware administration navigation
- Staff listing and account editing
- Staff role changes
- Staff suspension and reactivation

### Regression checklist

1. Confirm login, reload restoration, logout, and signed-out reload.
2. Test forced password change with a temporary account.
3. Verify navigation visibility with different permissions.
4. Test staff list, filters, details, create, name/email edit, and password reset with a disposable account.
5. Confirm duplicate email produces `409` feedback.
6. Verify role changes, suspension, and reactivation respect backend role boundaries and final-superadmin protection.
7. Verify audit records, filters, details, and pagination as a superadmin.

The implemented backend scope is represented through Phase 6. Add future resort modules only after contract-backed endpoints are published.
