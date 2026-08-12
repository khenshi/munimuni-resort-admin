# Frontend Cleanup and Tailwind Migration Plan

## Purpose

This document records the technical debt inherited from the original Figma-generated React implementation and its later migration to Next.js.

The dashboard is currently a data-free product skeleton in progress. The goal is to preserve its approved module scope and existing visual direction while removing generated-code remnants, mock business data, unnecessary abstractions, and inconsistent conventions.

This document should be read alongside `AGENTS.md` and `implementation.md` before a broad frontend refactor.

## Styling decision

Tailwind CSS v4 is the project's primary styling system.

Use:

- Tailwind utilities for layout, spacing, sizing, typography, color, borders, responsive behavior, and interaction states
- CSS custom properties for stable design tokens
- Global CSS only for Tailwind setup, tokens, fonts, resets, and truly global browser behavior
- Inline styles only for genuinely runtime-calculated values or third-party library APIs that require style objects or direct values

Do not:

- Mix inline declarations and Tailwind classes for the same property
- Imperatively mutate styles for hover, focus, active, or disabled states
- Introduce CSS Modules, styled-components, Emotion, or another styling system without an explicit architecture decision
- Convert prototype-only components that will be deleted during skeleton cleanup
- Turn the styling migration into an unrequested redesign

## Current codebase indicators

At the time of this review:

- 64 of 105 TSX files declare `"use client"`; the remaining boundaries own interaction, hooks, routing, or chart rendering
- 19 direct inline `style` usages remain, all for runtime-selected values; chart-library style objects remain where required by its API
- No hardcoded hexadecimal colors remain in TSX or TypeScript source; components and charts reference semantic tokens
- No imperative mouse-style handlers remain
- 21 modal usages exist
- 117 button usages exist
- No semantic `<form>` elements exist
- 14 shared components use `React.FC`/`FC`
- Several rendered collections use array indexes as React keys

These numbers are diagnostic indicators, not independent cleanup targets. Removing obsolete prototype code should happen before mechanically converting every occurrence.

## Findings

### 1. Excessive client-component boundaries

<!-- COMPLETED: Removed unnecessary client directives from presentational components. Remaining client boundaries own hooks, direct interaction, routing, dialog behavior, or chart rendering. -->

Most TSX files currently declare `"use client"`, including components that only render markup.

Examples likely not to require their own client boundary include:

- Cards
- Page headers
- Static data text
- Static status presentation
- Non-interactive section headings

#### Why this is a problem

- Increases the amount of client-side JavaScript
- Makes server and client ownership difficult to understand
- Encourages state and data fetching to drift into presentation components
- Reduces the benefits of the Next.js App Router

#### Direction

- Use server components by default
- Add `"use client"` only for state, effects, event handlers, refs, context consumers that require the client, or browser APIs
- Keep the client boundary as low in the tree as practical

### 2. Inline styling dominates the application

<!-- COMPLETED: Migrated static component and route styling to Tailwind. Remaining direct style props select genuinely runtime-dependent values; Recharts style objects remain because its API requires values rather than utility classes. -->

Most layout and presentation is expressed through React `style` objects.

Imperative state styling also appears in handlers such as:

```tsx
onMouseEnter={(event) => {
  event.currentTarget.style.background = "#f5f5f5";
}}
```

#### Why this is a problem

- Responsive behavior is awkward
- Hover and focus behavior requires JavaScript
- Design tokens are inconsistently applied
- Style objects obscure component structure
- Repeated values drift between files
- Inline declarations override ordinary class declarations

#### Direction

Use Tailwind variants:

```tsx
className = "hover:bg-[var(--background)] focus-visible:ring-2";
```

Inline styles should remain only where a value is calculated at runtime or required by a third-party API.

### 3. Conflicting Tailwind and inline declarations

<!-- COMPLETED: Removed conflicting generated declarations. No shared UI element now defines the same property through both className and inline style. -->

Some generated components define the same property through both systems.

Example:

```tsx
<p style={{ fontSize: 12 }} className="text-[17px]">
```

The inline declaration wins, so the Tailwind class has no effect.

#### Direction

- Remove conflicting generated classes
- Express surviving component styles in Tailwind
- Do not retain both declarations for safety

### 4. Hardcoded colors bypass existing tokens

<!-- COMPLETED: Replaced hardcoded TSX/TypeScript colors with semantic Tailwind tokens and CSS-variable references, including third-party chart configuration. -->

The repository defines CSS variables, but many components repeat literal colors such as:

- `#0a0a0a`
- `#737373`
- `#e5e5e5`
- `#1470af`
- `#b91c1c`

#### Why this is a problem

- Theme changes require editing many files
- Equivalent colors acquire inconsistent meanings
- State and domain colors become difficult to govern

#### Direction

Reduce the token vocabulary and expose stable semantic values through Tailwind.

Suggested semantic direction:

```css
--background
--surface
--foreground
--muted-foreground
--border
--primary
--primary-foreground
--destructive
--destructive-foreground
```

Do not create multiple aliases for the same color unless they express genuinely independent design decisions.

### 5. Redundant design tokens

<!-- COMPLETED: Replaced the inherited alias set with a consolidated semantic Tailwind theme in globals.css. -->

The current global stylesheet contains several aliases that resolve to the same or nearly identical colors, including concepts such as accent, teal, aqua, and info.

#### Why this is a problem

These aliases appear to come from multiple design iterations rather than one coherent token system. Developers cannot tell which name is authoritative.

#### Direction

- Keep one small semantic token set
- Add domain-specific tokens only when a real repeated requirement emerges
- Avoid product-theme names that do not convey component intent

### 6. Form-like dialogs are not semantic forms

The dashboard contains many modal dialogs and buttons but no `<form>` elements.

#### Consequences

- Enter-key submission does not work naturally
- Native validation behavior is unavailable
- Submit state is not modeled
- Error ownership is unclear
- Buttons can appear to complete an operation without persistence

#### Direction

For the current skeleton:

- Remove speculative forms or clearly disable unavailable workflows
- Do not keep forms solely to demonstrate fictional functionality

When integration exists:

- Use semantic `<form>` elements
- Use explicit submit handlers
- Associate labels and fields
- Support pending, validation-error, server-error, and success states
- Do not present success until persistence is confirmed

### 7. Overly broad global status component

The existing status component accepts any string and contains one map covering unrelated domains such as:

- Booking status
- Payment status
- Attendance status
- Inventory status
- Equipment status
- Housekeeping status

#### Why this is a problem

- Unrelated domains become coupled
- Unsupported statuses appear authoritative
- Typos silently fall back to a generic style
- Backend contracts cannot provide useful type safety

#### Direction

- Remove the global speculative status dictionary during skeleton cleanup
- Introduce narrowly typed domain status presentation only when each domain contract exists
- Keep visual status primitives separate from domain-status mappings if meaningful reuse emerges

Example future pattern:

```tsx
<BookingStatus status={booking.status} />
<InventoryStatus status={item.status} />
```

### 8. Premature generic table abstraction

The current table accepts positional rows:

```tsx
rows: ReactNode[][];
```

#### Problems

- Column meaning is positional rather than named
- Record identity is lost
- Stable keys are awkward
- Cells can contain arbitrary unrelated content
- Sorting, selection, and accessibility cannot understand the data
- Domain types do not flow into the table

#### Direction

- Do not preserve the table merely because the prototype uses it extensively
- Use semantic route-specific markup for the data-free skeleton
- Introduce a typed table only after several real resources share sorting, pagination, selection, and responsive requirements
- If a generic table is later justified, use typed column definitions and stable row IDs

### 9. Array-index React keys

Several collections use an array index as `key`.

#### Why this is a problem

When rows are inserted, removed, filtered, or reordered, React may preserve the wrong local state or DOM identity.

#### Direction

- Use stable record IDs for API data
- Use stable configuration keys for static navigation and labels
- Use indexes only for truly static, identity-free sequences that never reorder

### 10. `React.FC` usage

Several shared components use:

```tsx
export const Card: FC<Props> = ...
```

This is not invalid, but plain named functions are clearer in this project.

#### Direction

Prefer:

```tsx
interface CardProps {
  // ...
}

export function Card(props: CardProps) {
  // ...
}
```

Benefits include clearer stack traces, easier editor navigation, explicit props, and consistency with Next.js route components.

### 11. Abbreviated and overlapping UI primitives

Examples include:

- `Btn`
- `ActionBtn`
- `DataText`
- `SectionDivider`

Some components represent visual fragments rather than stable reusable behavior.

#### Direction

- Rename `Btn` to `Button` if it survives cleanup
- Represent compact actions as a `Button` variant rather than a separate button implementation
- Use semantic HTML or local Tailwind classes instead of a shared styled-span component when no behavior is provided
- Keep a section-heading abstraction only if it becomes a repeated semantic pattern

### 12. Barrel exports may conceal obsolete abstractions

All UI primitives are re-exported through `src/components/ui/index.ts`.

A small barrel can improve import ergonomics, but a broad barrel can hide component ownership and make obsolete abstractions appear permanent.

#### Direction

- Reduce `components/ui` first
- Keep a barrel only if the final primitive set is small and intentional
- Do not use the barrel as an export dump
- Consider direct imports for large or uncommon components

### 13. Navigation configuration is duplicated

The navigation currently uses separate structures for:

- Page keys
- URLs
- Labels
- Groups
- Icons

Adding or renaming a module requires coordinated edits across several structures.

#### Direction

Use one typed navigation configuration:

```ts
const navigation = [
  {
    label: "Operations",
    items: [
      {
        key: "bookings",
        label: "Bookings",
        href: "/bookings",
        icon: CalendarIcon,
      },
    ],
  },
] as const;
```

Derive types or lookup helpers from this source where practical.

### 14. Navigation icons are stored as a large JSX map

A large configuration file contains raw SVG elements for every navigation icon.

#### Why this is a problem

- Navigation metadata is visually noisy
- Icon reuse is awkward
- Consistent icon props are difficult to enforce
- The file is harder to review

#### Direction

Choose one approach:

- Small named icon components
- A consistent icon library
- Icon component references in navigation configuration

Do not mix several icon styles or stroke conventions.

### 15. Hardcoded account and system information

The shell currently presents prototype identity and notification information, including admin initials, account labels, and notification state.

#### Why this is a problem

This is fictional business/session data, not harmless static interface copy.

#### Direction

For the skeleton:

- Remove fake identity and notification state
- Replace it with an honest unavailable/session placeholder only if necessary for layout communication

After integration:

- Render authenticated identity from the service
- Derive initials defensively
- Populate notifications only from a real notification capability

### 16. Runtime date and timezone assumptions

The shell constructs a date in the browser with `new Date()` and formats it using a locale.

#### Risks

- Browser timezone may differ from the resort timezone
- Server and client output may disagree
- Business dates may be interpreted incorrectly

#### Direction

- A purely decorative current date may remain only if its timezone behavior is intentional
- Operational dates must use a configured resort timezone
- Keep date formatting in one shared utility once integration begins

### 17. Font loading is inconsistent

The global stylesheet imports Google Fonts through CSS, while `src/app/fonts.ts` is an unused code-generation template.

#### Problems

- CSS font imports can delay rendering
- The unused file creates false architectural guidance
- Font definitions are duplicated in CSS variables and inline declarations

#### Direction

- Use `next/font/google` or `next/font/local` in the root layout
- Apply font variables once
- Remove the unused generated font template
- Use Tailwind font utilities referencing the configured variables

### 18. Tailwind preflight workaround indicates competing systems

The global stylesheet contains a workaround intended to undo Tailwind preflight behavior for generated button styles.

#### Why this matters

Tailwind and generated inline/CSS styles are currently fighting for authority.

#### Direction

Once Tailwind is authoritative:

- Define button presentation explicitly through component classes
- Remove global compensating overrides that exist only for generated styles
- Keep resets minimal and intentional

### 19. Generated Figma/Onlook remnants

The repository still contains evidence of code-generation assumptions, including:

- Unused Onlook font scaffolding
- Contradictory class and inline declarations
- Highly literal pixel values
- JSX structured around visual fragments rather than semantics
- Imperative hover styling
- Broad use of client components
- Prototype controls without functional workflows

#### Direction

Do not preserve generated structure simply because it matches the original export. Preserve the visual result and approved information architecture, then rewrite implementation details using normal Next.js, React, semantic HTML, and Tailwind conventions.

### 20. Stale README

The README references:

- A different dashboard name
- An outdated source structure
- A `views/` directory that no longer represents the project
- The old mock-data framing

#### Direction

Rewrite the README after skeleton cleanup so it documents:

- Muni-Muni Resort Management Dashboard
- Current data-free skeleton status
- Approved modules
- Actual source structure
- Development and verification commands
- Tailwind as the styling standard
- Future contract-first integration direction

### 21. State is represented through unrestricted strings

Tabs and filters frequently use state such as:

```tsx
const [tab, setTab] = useState("Summary");
```

#### Why this is a problem

- Any string becomes assignable
- Labels and internal state become coupled
- Renaming visible copy can break behavior
- Invalid states are not prevented

#### Direction

For stable skeleton navigation, use typed keys separate from labels:

```ts
type TabKey = "summary" | "rentals" | "maintenance";
```

Do not define speculative business enums before the domain contract exists.

### 22. Presentation and interaction state are too centralized

Some route view components own every tab, dialog, filter, and selection state for the entire module.

#### Why this is a problem

- Parent components become coordination hubs
- Unrelated changes trigger broad rerenders
- Components require many setter props
- Interaction ownership is difficult to follow

#### Direction

- Keep state close to the interaction that owns it
- Lift state only when multiple siblings genuinely coordinate
- Do not create context merely to avoid a few props
- Skeleton pages should contain very little interaction state

### 23. Prototype controls imply unsupported functionality

Many edit, delete, refund, export, complete, check-in, and save controls are visually active even though they do not persist anything.

#### Direction

Apply the skeleton policy:

1. Hide actions that add no current value
2. Disable actions with a concise explanation when they communicate planned workflow
3. Use an explicit development-only feature flag for unfinished interactive work

Never simulate successful persistence.

### 24. Responsive behavior is difficult to maintain

Many grids use fixed inline declarations such as:

```tsx
gridTemplateColumns: "1fr 1fr";
```

or fixed widths without breakpoint behavior.

#### Direction

Use responsive Tailwind classes:

```tsx
className = "grid grid-cols-1 gap-3 md:grid-cols-2";
```

Verify the shell, navigation, dialogs, tabs, forms, and empty states at narrow and wide viewport sizes.

### 25. Comments narrate obvious JSX

Comments such as “Nav,” “Brand,” or “Footer user + collapse” often repeat what named components should already communicate.

#### Direction

- Extract meaningful components when a block has a real responsibility
- Keep comments for constraints, business rules, browser workarounds, and architectural decisions
- Remove comments that merely narrate nearby JSX

## Target styling pattern

A surviving shared component should use Tailwind and accept normal native props.

Example direction:

```tsx
import type { ButtonHTMLAttributes } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
}

export function Button({
  className,
  variant = "primary",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={/* composed Tailwind variant classes */ className}
    />
  );
}
```

The final implementation may introduce `clsx`, `tailwind-merge`, or `class-variance-authority` only when conditional class composition justifies the dependency.

## Recommended cleanup order

### Phase 1 — Remove prototype business behavior

1. Remove all mock business datasets.
2. Replace current populated routes with honest, data-free skeletons.
3. Remove fake metrics, charts, tables, activity histories, account identity, and notifications.
4. Hide or disable unsupported actions.
5. Preserve all approved module routes and navigation.

### Phase 2 — Reduce the component system

1. Identify which shared UI components remain used by the skeleton.
2. Delete prototype-only metrics, global status maps, data wrappers, tables, and action-button abstractions.
3. Keep only behaviorally justified shared primitives.
4. Remove redundant wrapper chains and unnecessary barrels.

### Phase 3 — Establish Tailwind foundations

1. Reduce and name design tokens.
2. Configure fonts through `next/font`.
3. Remove stale global workarounds.
4. Decide whether a small conditional-class helper is needed.
5. Document the final token and variant conventions.

### Phase 4 — Migrate surviving shared primitives

Suggested order:

1. `Button`
2. Form field, input, and select
3. Dialog
4. Page header
5. Empty state
6. Tabs, only if still justified
7. App shell, sidebar, and top bar

Use Tailwind state and responsive variants instead of JavaScript style mutation.

### Phase 5 — Migrate route skeletons

1. Convert route-local layout to Tailwind.
2. Keep skeleton components semantic and small.
3. Remove unnecessary client boundaries.
4. Verify responsive behavior.
5. Confirm visual parity with the retained design direction.

### Phase 6 — Simplify architecture and documentation

1. Consolidate navigation configuration.
2. Normalize icons.
3. Remove unused generated files.
4. Rewrite the README.
5. Add tests for navigation, accessibility, responsive shell behavior, and unavailable states.

## Migration acceptance criteria

The cleanup is complete when:

- No production route contains mock business records or fabricated metrics.
- Approved modules remain represented as honest skeletons.
- Tailwind is the clear primary styling system.
- No component defines the same property through inline style and Tailwind.
- Inline styles remain only for justified runtime or third-party values.
- No hover or focus state is implemented through imperative style mutation.
- Global CSS contains only tokens, Tailwind setup, font configuration, resets, and global browser behavior.
- Surviving shared UI components provide meaningful behavior or a stable design contract.
- Prototype-only UI abstractions are removed.
- Server components are the default and client boundaries are intentional.
- Forms are either absent/disabled skeletons or semantic working forms.
- Navigation has one authoritative typed configuration.
- Fake identity and notification information is absent.
- Fonts use the chosen Next.js font-loading strategy.
- README and agent guidance match the actual project.
- Visual direction is preserved unless a redesign is separately approved.
- Formatting, type checking, linting, tests, and production build pass.

## Required verification

```bash
npm run format:check
npm run typecheck
npm run lint
npm run build
```

When tests are introduced, add and run the project test command as part of the same verification pipeline.
