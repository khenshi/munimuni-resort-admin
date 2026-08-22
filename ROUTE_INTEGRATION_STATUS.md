# Route Integration Status

This document tracks which backend API routes are connected to the frontend and which frontend modules remain unavailable.

## Connected API routes

### Authentication

| Method | API route               | Frontend usage                                                   |
| ------ | ----------------------- | ---------------------------------------------------------------- |
| `POST` | `/auth/login`           | Staff login and automatic login after a required password change |
| `POST` | `/auth/refresh`         | Startup session restoration and one-time `401` recovery          |
| `POST` | `/auth/logout`          | Current-session logout                                           |
| `POST` | `/auth/change-password` | Required temporary-password replacement                          |

### Staff administration

| Method  | API route                   | Frontend usage                            |
| ------- | --------------------------- | ----------------------------------------- |
| `GET`   | `/users`                    | Paginated staff list, search, and filters |
| `GET`   | `/users/:id`                | Staff account details                     |
| `POST`  | `/users`                    | Create a staff account                    |
| `PATCH` | `/users/:id`                | Update name, email, or role               |
| `PATCH` | `/users/:id/status`         | Suspend or reactivate an account          |
| `POST`  | `/users/:id/reset-password` | Assign a temporary password               |
| `GET`   | `/roles`                    | Load backend-authorized role options      |

### Audit logs

| Method | API route     | Frontend usage                                        |
| ------ | ------------- | ----------------------------------------------------- |
| `GET`  | `/audit-logs` | Audit history, filters, pagination, and event details |

### Public catalog

| Method | API route                     | Frontend usage                                |
| ------ | ----------------------------- | --------------------------------------------- |
| `GET`  | `/public/accommodation-types` | Public accommodation catalog                  |
| `GET`  | `/public/packages`            | Filtered and paginated active package catalog |
| `GET`  | `/public/packages/:slug`      | Public package details by slug                |

> Runtime verification on August 22, 2026: the frontend requests are connected,
> but the running backend returned `500 Internal server error` for both public
> list endpoints. Check the backend logs and confirm its database migrations are
> current, then restart it and repeat the catalog smoke test.

### Accommodation administration

| Method  | API route                  | Frontend usage                                                  |
| ------- | -------------------------- | --------------------------------------------------------------- |
| `GET`   | `/amenities`               | Searchable, filterable, and paginated staff amenity list        |
| `POST`  | `/amenities`               | Permission-aware amenity creation with field-level validation   |
| `PATCH` | `/amenities/:id`           | Permission-aware editing, activation, and deactivation          |
| `GET`   | `/accommodation-types`     | Searchable, filterable, and paginated type list                 |
| `GET`   | `/accommodation-types/:id` | Accommodation type details                                      |
| `POST`  | `/accommodation-types`     | Create an inactive type with active amenity assignments         |
| `PATCH` | `/accommodation-types/:id` | Edit details, replace amenity assignments, and manage lifecycle |
| `GET`   | `/accommodation-units`     | Searchable, filterable, and paginated physical-unit list        |
| `GET`   | `/accommodation-units/:id` | Physical accommodation unit details                             |
| `POST`  | `/accommodation-units`     | Create a unit under a backend accommodation type                |
| `PATCH` | `/accommodation-units/:id` | Edit unit details and manage operational status                 |

### Package administration

| Method  | API route       | Frontend usage                                           |
| ------- | --------------- | -------------------------------------------------------- |
| `GET`   | `/packages`     | Searchable, filterable, and paginated staff package list |
| `GET`   | `/packages/:id` | Package details and complete composition                 |
| `POST`  | `/packages`     | Create a draft day-tour or overnight package             |
| `PATCH` | `/packages/:id` | Edit complete package composition and manage lifecycle   |

### Equipment administration

| Method  | API route                    | Frontend usage                                        |
| ------- | ---------------------------- | ----------------------------------------------------- |
| `GET`   | `/equipment-categories`      | Searchable, filterable, and paginated category list   |
| `GET`   | `/equipment-categories/:id`  | Equipment category details                            |
| `POST`  | `/equipment-categories`      | Create an equipment category                          |
| `PATCH` | `/equipment-categories/:id`  | Edit and activate or deactivate an equipment category |
| `GET`   | `/equipment-types`           | Filterable equipment profiles with calculated stock   |
| `GET`   | `/equipment-types/:id`       | Equipment profile details                             |
| `POST`  | `/equipment-types`           | Create an inactive quantity or individual profile     |
| `PATCH` | `/equipment-types/:id`       | Edit profile policy and lifecycle status              |
| `PATCH` | `/equipment-types/:id/stock` | Set quantity-tracked total and unavailable stock      |
| `GET`   | `/equipment-assets`          | List individually tracked assets                      |
| `GET`   | `/equipment-assets/:id`      | Individual asset details                              |
| `POST`  | `/equipment-assets`          | Create an asset for an individual profile             |
| `PATCH` | `/equipment-assets/:id`      | Edit asset identity, condition, and lifecycle status  |

All browser API paths are relative to the same-origin proxy:

```text
/api/backend
```

The Next.js server forwards those paths to the server-only
`BACKEND_API_URL`. Local development configures it as
`http://localhost:3001/api/v1`; deployment must configure a private backend
address reachable from the Next.js runtime. The backend address is not included
in browser bundles.

## Backend routes not currently used by the frontend

These routes exist in the backend contract but do not yet have a dedicated frontend workflow.

| Method | API route          | Current status                                                                  |
| ------ | ------------------ | ------------------------------------------------------------------------------- |
| `GET`  | `/health/live`     | Used for manual backend diagnostics only                                        |
| `GET`  | `/health/ready`    | Used for manual database-readiness diagnostics only                             |
| `GET`  | `/auth/me`         | Not needed by the current startup flow because refresh returns the current user |
| `POST` | `/auth/logout-all` | No “log out all devices” control yet                                            |

### Newly documented staff catalog routes

The updated contract also exposes the routes below. They are intentionally queued
for later increments rather than being represented as connected before their
staff workflows and permission states are implemented.

No newly documented staff catalog routes remain disconnected.

Swagger documentation routes are development references, not application workflows:

```text
GET /docs
GET /docs-json
```

## Frontend application routes

### Connected routes

| Frontend route            | Status                                                                  |
| ------------------------- | ----------------------------------------------------------------------- |
| `/login`                  | Connected to staff authentication                                       |
| `/change-password`        | Connected to required password changes and automatic reauthentication   |
| `/dashboard`              | Protected authenticated overview                                        |
| `/staff-access`           | Connected to staff and role APIs; permission guarded                    |
| `/audit-logs`             | Connected to audit API; restricted to authorized superadmins            |
| `/accommodations`         | Connected to amenity management; permission guarded                     |
| `/accommodations/types`   | Connected to accommodation-type administration; permission guarded      |
| `/accommodations/units`   | Connected to physical-unit administration; permission guarded           |
| `/packages`               | Connected to staff package administration; permission guarded           |
| `/equipment`              | Connected to category administration; later equipment increments queued |
| `/equipment/types`        | Connected to equipment profiles and quantity stock management           |
| `/equipment/assets`       | Connected to individually tracked asset management                      |
| `/catalog`                | Public accommodation and package browsing                               |
| `/catalog/packages/:slug` | Public package details                                                  |

### Skeleton routes without backend APIs

These pages intentionally remain visible but do not load or persist business records.

| Frontend route  | Missing backend capability                                     |
| --------------- | -------------------------------------------------------------- |
| `/bookings`     | Reservations, availability, assignment, and checkout pricing   |
| `/front-desk`   | Arrivals, departures, walk-ins, registration, and waivers      |
| `/guests`       | Guest profiles, stay history, feedback, and communication      |
| `/payments`     | Payments, verification, reconciliation, refunds, and reporting |
| `/inventory`    | Stock, movements, expiration, alerts, and reconciliation       |
| `/housekeeping` | Tasks, assignments, room readiness, and maintenance reports    |
| `/hris`         | Employee records, schedules, attendance, leave, and payroll    |

## Integration rule

Do not create API calls for skeleton routes until the backend publishes their contracts through Swagger or backend integration documentation. Keep unavailable actions disabled or hidden and do not substitute mock records or frontend-only persistence.

## Suggested backend enhancement

### Last active unit entering maintenance

The backend currently rejects changing the final active physical unit of an
active accommodation type to `MAINTENANCE` or `INACTIVE`. A proposed workflow
is to handle this as one atomic backend transaction:

1. Detect that the unit is the accommodation type's final active unit.
2. Check whether active packages depend on the accommodation type.
3. Change the accommodation type to `INACTIVE`.
4. Change the physical unit to the requested status.
5. Record audit events for both changes.
6. Commit both changes together or roll back both if either operation fails.

The frontend should not implement this as two separate API calls because the
second request could fail after the first succeeds, leaving partially updated
state.

Before implementing the backend change, decide how active dependent packages
should be handled:

- Reject the maintenance change until staff deactivate the dependent packages;
  or
- Automatically deactivate the dependent packages in the same transaction.

Automatic package deactivation has broader operational consequences and should
require an explicit backend product decision. Until this contract changes, the
frontend must display the current backend rejection rather than pretending the
unit status was updated.
