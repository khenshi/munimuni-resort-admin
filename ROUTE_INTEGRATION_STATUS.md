# Route Integration Status

This document tracks which backend API routes are connected to the frontend and which frontend modules remain unavailable.

## Connected API routes

### Authentication

| Method | API route | Frontend usage |
| --- | --- | --- |
| `POST` | `/auth/login` | Staff login and automatic login after a required password change |
| `POST` | `/auth/refresh` | Startup session restoration and one-time `401` recovery |
| `POST` | `/auth/logout` | Current-session logout |
| `POST` | `/auth/change-password` | Required temporary-password replacement |

### Staff administration

| Method | API route | Frontend usage |
| --- | --- | --- |
| `GET` | `/users` | Paginated staff list, search, and filters |
| `GET` | `/users/:id` | Staff account details |
| `POST` | `/users` | Create a staff account |
| `PATCH` | `/users/:id` | Update name, email, or role |
| `PATCH` | `/users/:id/status` | Suspend or reactivate an account |
| `POST` | `/users/:id/reset-password` | Assign a temporary password |
| `GET` | `/roles` | Load backend-authorized role options |

### Audit logs

| Method | API route | Frontend usage |
| --- | --- | --- |
| `GET` | `/audit-logs` | Audit history, filters, pagination, and event details |

All API paths are relative to the configured base URL, normally:

```text
http://localhost:3001/api/v1
```

## Backend routes not currently used by the frontend

These routes exist in the backend contract but do not yet have a dedicated frontend workflow.

| Method | API route | Current status |
| --- | --- | --- |
| `GET` | `/health/live` | Used for manual backend diagnostics only |
| `GET` | `/health/ready` | Used for manual database-readiness diagnostics only |
| `GET` | `/auth/me` | Not needed by the current startup flow because refresh returns the current user |
| `POST` | `/auth/logout-all` | No “log out all devices” control yet |

Swagger documentation routes are development references, not application workflows:

```text
GET /docs
GET /docs-json
```

## Frontend application routes

### Connected routes

| Frontend route | Status |
| --- | --- |
| `/login` | Connected to staff authentication |
| `/change-password` | Connected to required password changes and automatic reauthentication |
| `/dashboard` | Protected authenticated overview |
| `/staff-access` | Connected to staff and role APIs; permission guarded |
| `/audit-logs` | Connected to audit API; restricted to authorized superadmins |

### Skeleton routes without backend APIs

These pages intentionally remain visible but do not load or persist business records.

| Frontend route | Missing backend capability |
| --- | --- |
| `/bookings` | Reservations, accommodations, packages, availability, and pricing |
| `/front-desk` | Arrivals, departures, walk-ins, registration, and waivers |
| `/guests` | Guest profiles, stay history, feedback, and communication |
| `/payments` | Payments, verification, reconciliation, refunds, and reporting |
| `/equipment` | Equipment catalog, rentals, returns, deposits, and damage reports |
| `/inventory` | Stock, movements, expiration, alerts, and reconciliation |
| `/housekeeping` | Tasks, assignments, room readiness, and maintenance reports |
| `/hris` | Employee records, schedules, attendance, leave, and payroll |

## Integration rule

Do not create API calls for skeleton routes until the backend publishes their contracts through Swagger or backend integration documentation. Keep unavailable actions disabled or hidden and do not substitute mock records or frontend-only persistence.
