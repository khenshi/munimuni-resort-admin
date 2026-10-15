# Muni-Muni Resort Admin

## Purpose and stack

Administrative dashboard for resort reservations, payments, accommodations, packages, equipment, guests, staff, roles, and settings. Built with Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, and Lucide icons. The backend contract is authoritative for integrated behavior.

## Before changing code

- Treat the repository, not prior AI conversations, as the source of truth.
- Inspect `git status` and preserve unrelated or pre-existing changes.
- Before significant work, read `docs/PROJECT_STATE.md` and the relevant sections of `docs/ARCHITECTURE.md`.
- Read `docs/DECISIONS.md` before cross-cutting changes and `ROUTE_INTEGRATION_STATUS.md` before API integration work.
- Verify API shapes against the current integration guide or live OpenAPI contract when available. Do not guess missing business rules.

## Architecture and conventions

- Keep route code under `src/app`; route-specific components stay beside their route.
- Keep backend access and response validation in the appropriate `src/lib/<domain>` module, outside presentational components.
- Use server components by default. Add `"use client"` only for browser APIs, state, effects, or event handlers.
- Shared layout and durable UI primitives belong in `src/components/layout` and `src/components/ui`.
- Follow existing Tailwind patterns and preserve the current design unless redesign is requested.
- Keep integrations incremental and permission-driven. Backend authorization remains authoritative.
- Represent unfinished modules honestly with loading, empty, unavailable, forbidden, validation, and error states. Never add production mock business data or fake success behavior.

## Data and security

- Never commit `.env` files, credentials, tokens, personal data, local databases, logs, caches, dependencies, or build output.
- Keep the access token in memory and rely on the existing HTTP-only refresh-cookie flow. Do not move credentials to browser-readable persistent storage.
- Use the same-origin `/api/backend/*` proxy; keep `BACKEND_API_URL` server-only.
- Validate unknown API responses at the boundary and preserve server identifiers and request IDs in errors.
- Treat money as decimal-safe strings and defer totals, availability, deadlines, permissions, and state transitions to the backend.
- Client-side permission checks control visibility and UX only; they are not a security boundary.

## Development workflow

1. Make the smallest coherent, commit-sized change.
2. Preserve completed integrations and established frontend patterns.
3. Update `docs/PROJECT_STATE.md` when implementation status changes, `docs/ARCHITECTURE.md` when stable structure changes, `docs/DECISIONS.md` for significant decisions, and `ROUTE_INTEGRATION_STATUS.md` when route coverage changes.
4. Run the relevant focused checks, then before handoff run:

```bash
npm run format:check
npm run typecheck
npm run lint
npm run build
```

Do not commit, push, rewrite Git history, alter remotes, or delete user files unless explicitly requested.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
