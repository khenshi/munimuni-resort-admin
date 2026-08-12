# Remaining Frontend Cleanup

## Purpose

This file tracks unresolved cleanup work inherited from the original Figma-generated React prototype and its migration to Next.js. Completed findings are removed rather than kept as historical noise.

Read this file with `AGENTS.md` and `implementation.md` before broad frontend changes.

## Current conventions

- Tailwind CSS v4 is the primary styling system.
- CSS custom properties define the semantic design tokens.
- Global CSS is limited to Tailwind setup, tokens, resets, and global browser behavior.
- Inline styles are reserved for runtime-selected values and third-party chart APIs.
- Server components are preferred; client boundaries must own interaction, hooks, routing, dialogs, or chart rendering.
- Shared UI components must provide repeated behavior, accessibility, or a stable design-system contract.

## Current indicators

- 59 of 105 TSX files declare `"use client"`; the remaining boundaries own interactive prototype behavior or chart rendering.
- 19 direct inline `style` props remain for runtime-selected values.
- Recharts configuration still uses object props because its API requires them.
- No hardcoded hexadecimal colors remain in TypeScript or TSX source.
- No imperative hover/focus style mutation remains.
- No Figma-style arbitrary CSS property utilities remain.
- No shared component uses `React.FC`.
- No semantic `<form>` elements exist yet.
- Ten array-index keys remain.
- Nine production mock-data files remain.

These are diagnostic indicators, not isolated targets. The data-free skeleton cleanup should remove much of the remaining prototype code before deeper data architecture is introduced.

## Outstanding findings

### 1. Form-like dialogs are not semantic forms

The prototype contains dialogs and action buttons but no `<form>` elements.

Consequences:

- Enter-key submission does not work naturally.
- Native validation behavior is unavailable.
- Submit and error state are not modeled.
- Controls can imply successful persistence when nothing was saved.

For the data-free skeleton:

- Remove speculative forms or disable unavailable workflows honestly.
- Do not retain forms solely to demonstrate fictional functionality.

When integration exists:

- Use semantic `<form>` elements and submit handlers.
- Associate labels and fields.
- Handle pending, validation, server-error, and confirmed-success states.
- Never present success before persistence is confirmed.

### 2. The table API is positional and untyped

The current shared table accepts:

```tsx
rows: ReactNode[][];
```

This is intentionally small, but it loses record identity and domain meaning. It should not become the long-term data-grid API.

When real data arrives, choose one of these approaches:

1. Use route-specific semantic tables for simple resources.
2. Introduce a generic typed table only after multiple resources share sorting, pagination, selection, and responsive requirements.
3. Use TanStack Table if those behaviors become substantial.

A future generic table must use typed column definitions and stable row IDs.

### 3. Array-index React keys remain

Some prototype collections and the simple table use array indexes as keys.

When real records are introduced:

- Use stable record IDs.
- Use stable configuration keys for static lists.
- Use indexes only for truly static, identity-free sequences that never reorder.

Do not invent IDs for mock records merely to silence this finding; remove the mock records first.

### 4. Tab and filter state uses visible strings

Several views use labels directly as state:

```tsx
const [tab, setTab] = useState("Summary");
```

This couples behavior to presentation copy. Once the skeleton information architecture stabilizes, use typed keys separate from labels:

```ts
type TabKey = "summary" | "rentals" | "maintenance";
```

Do not define speculative business enums before the relevant data contract exists.

### 5. Route-level interaction state is too centralized

Some route views still own every tab, dialog, filter, and selected row for a complete module.

During skeleton cleanup:

- Remove state associated with fake operations.
- Keep remaining state close to the interaction that owns it.
- Lift state only when siblings genuinely coordinate.
- Do not add context merely to avoid a few props.

### 6. Prototype controls imply unsupported functionality

Edit, delete, refund, export, complete, check-in, save, and similar controls still appear functional even though the prototype does not persist changes.

Apply the skeleton policy:

1. Hide actions that add no current value.
2. Disable actions with a concise explanation when they help communicate planned workflow.
3. Use explicit development-only feature flags for unfinished interaction work.

Never simulate successful persistence.

### 7. Responsive behavior still needs a deliberate pass

The Tailwind migration preserved the desktop design, including several fixed multi-column grids. Those layouts need intentional narrow-screen rules rather than automatic code-generation values.

Verify and adjust:

- App shell and sidebar
- Top bar
- Module tabs
- Cards and metric grids
- Dialogs and form layouts
- Tables and overflow behavior
- Empty and unavailable states

Use mobile-first Tailwind breakpoints and preserve task clarity at increased text sizes.

### 8. Some comments narrate obvious JSX

Comments that merely say “Nav,” “Brand,” or describe the adjacent markup should be removed. Keep comments only for:

- Business constraints
- Accessibility decisions
- Browser or library workarounds
- Architectural reasoning that is not obvious from names and types

### 9. Production mock data still defines the UI

Nine route-level mock-data files remain, along with fabricated metrics, charts, records, account workflows, and dates.

The approved direction is a data-free skeleton:

- Preserve all approved modules and navigation.
- Remove fictional records and totals.
- Replace populated views with honest empty or unavailable states.
- Keep only requirement-backed headings and workflow structure.
- Do not create speculative API models while removing the fixtures.

## Recommended order

### Phase 1 — Data-free skeleton

1. Remove route-level mock datasets.
2. Replace populated dashboards, tables, charts, and histories with restrained skeleton states.
3. Remove fake operational dialogs and active controls.
4. Keep approved module routes and descriptions.
5. Remove state and components that lose all consumers.

### Phase 2 — Simplify surviving route code

1. Move state closer to the interactions that remain.
2. Replace label-based tab state with stable keys where tabs still add value.
3. Remove unused table and metric abstractions if the skeleton no longer needs them.
4. Remove index keys alongside the mock records that created them.
5. Remove obvious JSX narration comments.

### Phase 3 — Responsive and accessibility pass

1. Verify desktop and narrow layouts together.
2. Add deliberate mobile behavior to grids, tabs, dialogs, and navigation.
3. Verify keyboard navigation and visible focus.
4. Verify disabled-action explanations and empty-state copy.
5. Add tests for navigation, shell behavior, and unavailable states.

## Acceptance criteria

Cleanup is complete when:

- No production route contains fabricated business records, metrics, charts, or histories.
- Approved modules remain represented as honest skeletons.
- No visible action pretends to persist unavailable functionality.
- Surviving client boundaries are intentional.
- Surviving shared UI components have real repeated consumers.
- Responsive behavior is verified at narrow and wide viewport sizes.
- Index keys do not identify real or reorderable records.
- README, `AGENTS.md`, and `implementation.md` match the actual application.
- Formatting, type checking, linting, tests, and production build pass.

## Verification

```bash
npm run format:check
npm run typecheck
npm run lint
npm run build
```

When tests are introduced, include the project test command in the same verification pipeline.
