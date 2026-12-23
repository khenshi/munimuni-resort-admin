# Muni-Muni Resort Admin

Staff and administrative dashboard for **Muni-Muni Beach Resort**, built with Next.js (App Router), React 19, TypeScript, and Tailwind CSS v4. It serves as the operational workspace for resort staff, supervisors, and administrators, connecting directly to the backend API through a same-origin proxy.

## Table of Contents

- [Key Features](#key-features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [Installation & Setup](#installation--setup)
  - [Environment Variables](#environment-variables)
- [Available Scripts](#available-scripts)
- [Documentation](#documentation)
- [Related Repositories](#related-repositories)

## Key Features

- **Bookings & Front Desk** — Manage reservations in list and calendar views, handle check-in/check-out, room-material linen issuance, early checkout, and walk-in or advance staff bookings.
- **Booking Changes & Date Blocks** — Review guest amendment and cancellation requests, record amendment payments, and manage global booking date blocks.
- **Payments & Financial Reports** — Review customer payment proofs, manage payment accounts, record settlements and refunds, and inspect revenue reports and transaction history.
- **Catalog & Pricing** — Configure accommodation types, physical units, amenities, packages (day tour and overnight), seasonal pricing, booking extras, and vouchers with configurable redemption limits.
- **Housekeeping & Materials Inventory** — Track room housekeeping tasks, room linen standards, physical stock locations, stock balances, and inventory movements.
- **Equipment & Rentals** — Manage rental equipment inventory, rates, and active guest rentals.
- **Guests Directory** — View guest profiles, reservation histories, and occupant records.
- **HRIS & Staff Access** — Manage staff accounts, role-based permissions, shift rosters, attendance summaries, leave requests, and personal HRIS views (`/my-hris`).
- **Audit Logs & Notifications** — Inspect append-only administrative and security audit logs and receive permission-scoped operational notifications.

## Architecture

Browser requests communicate with a same-origin Next.js API proxy (`/api/backend/*`), which forwards traffic to the backend using the server-only `BACKEND_API_URL`. The backend remains the authority for persistence, authorization, pricing, availability, and state transitions.

```text
Browser UI -> /api/backend/* -> Next.js Proxy -> Backend (/api/v1)
     |                                 |
     +-- in-memory access token        +-- HttpOnly refresh cookie
```

## Tech Stack

- **Framework**: [Next.js 16](https://nextjs.org/) (App Router) & [React 19](https://react.dev/)
- **Language**: [TypeScript 5](https://www.typescriptlang.org/)
- **Styling**: [Tailwind CSS v4](https://tailwindcss.com/) & [Lucide Icons](https://lucide.dev/)
- **Testing**: [Vitest](https://vitest.dev/) & [Testing Library](https://testing-library.com/)
- **Code Quality**: [ESLint](https://eslint.org/) & [Prettier](https://prettier.io/)

## Project Structure

```text
munimuni-resort-admin/
├── docs/                           # Architecture, decisions, project state, and integration guides
├── public/                         # Static assets
├── src/
│   ├── app/
│   │   ├── (dashboard)/            # Authenticated operational routes (bookings, front-desk, payments, hris, etc.)
│   │   ├── api/                    # Same-origin backend API proxy routes
│   │   ├── catalog/                # Public catalog preview route
│   │   ├── login/                  # Staff authentication routes
│   │   ├── forgot-password/        # Password recovery flow
│   │   └── change-password/        # Forced and voluntary password update flow
│   ├── components/                 # Layout shell, auth guards, booking views, and shared UI primitives
│   ├── config/                     # Navigation and permission route configuration
│   └── lib/                        # Domain API clients, contract types, and boundary parsers
├── tests/                          # Vitest unit and contract regression suites
├── .env.example                    # Environment variable template
├── DESIGN.md                       # Dashboard design tokens and UI conventions
├── PRODUCT.md                      # Product principles and accessibility guidelines
├── ROUTE_INTEGRATION_STATUS.md     # Backend-to-frontend route coverage matrix
└── package.json
```

## Getting Started

### Prerequisites

- **Node.js** 20.9 or newer
- **npm** 10 or newer
- A running instance of the [Muni-Muni Resort Backend API](https://github.com/khenshi/munimuni_resort_backend)

### Installation & Setup

```bash
git clone https://github.com/khenshi/munimuni-resort-admin.git
cd munimuni-resort-admin
npm ci
cp .env.example .env
npm run dev
```

The development server runs at `http://localhost:3200`.

### Environment Variables

| Variable | Description | Example |
| --- | --- | --- |
| `BACKEND_API_URL` | Server-only upstream URL used by the Next.js API proxy (do not expose with `NEXT_PUBLIC_`). | `http://localhost:3100/api/v1` |
| `PORT` | Local Next.js development and production server port. | `3200` |

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server on port `3200` |
| `npm run build` | Create a production build |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint with zero warnings allowed |
| `npm run typecheck` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm run format` | Format source files with Prettier |
| `npm run format:check` | Check formatting without modifying files |
| `npm test` | Run the Vitest test suite |

## Documentation

- [Architecture](./docs/ARCHITECTURE.md)
- [Current Implementation State](./docs/PROJECT_STATE.md)
- [Key Decisions](./docs/DECISIONS.md)
- [Design System & Guidelines](./DESIGN.md)
- [Route Integration Status](./ROUTE_INTEGRATION_STATUS.md)

## Related Repositories

- **Backend API**: [khenshi/munimuni_resort_backend](https://github.com/khenshi/munimuni_resort_backend)
- **Guest Booking Frontend**: [khenshi/munimuni_resort_booking](https://github.com/khenshi/munimuni_resort_booking)
