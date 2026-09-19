# Muni-Muni Resort Admin

Next.js administrative frontend for Muni-Muni Beach Resort. It integrates resort catalog, reservation, guest, payment, equipment, staff, role, and settings workflows with the backend while retaining honest skeletons for modules that do not yet have complete contracts.

## Local setup

Prerequisites: Node.js 20.9 or newer and npm.

```bash
git clone <repository-url>
cd munimuni-resort-admin
npm ci
cp .env.example .env
npm run dev
```

Set `BACKEND_API_URL` in `.env` to the backend API base URL. The development app runs at `http://localhost:3000`.

## Verification

```bash
npm run format:check
npm run typecheck
npm run lint
npm test
npm run build
```

## Project context

- Agent workflow: `AGENTS.md`
- Current implementation: `docs/PROJECT_STATE.md`
- Stable design: `docs/ARCHITECTURE.md`
- Significant decisions: `docs/DECISIONS.md`
- Detailed API coverage: `ROUTE_INTEGRATION_STATUS.md`

The repository is the source of truth. Keep secrets and local credentials out of Git, and update the relevant context document when implementation state or architecture changes.
