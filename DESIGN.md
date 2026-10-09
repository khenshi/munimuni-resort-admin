---
name: Muni-Muni Resort Admin
description: A calm, precise operational interface for managing the resort.
colors:
  background: "#f5f5f5"
  surface: "#ffffff"
  foreground: "#0a0a0a"
  foreground-soft: "#3d3d3d"
  foreground-muted: "#525252"
  muted-foreground: "#737373"
  border: "#e5e5e5"
  border-soft: "#f0f0f0"
  primary: "#1470af"
  primary-hover: "#0f5a8c"
  primary-soft: "#e8f2f9"
  success: "#166534"
  success-soft: "#f0fdf4"
  warning: "#92400e"
  warning-soft: "#fffbeb"
  destructive: "#b91c1c"
  destructive-soft: "#fef2f2"
  info: "#075985"
  info-soft: "#f0f9ff"
  expired: "#c2410c"
  expired-soft: "#fff7ed"
  expired-border: "#fed7aa"
  status-neutral: "#475569"
  status-neutral-soft: "#f1f5f9"
typography:
  headline:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  body:
    fontFamily: "Figtree, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Barlow Condensed, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.08em"
rounded:
  xs: "4px"
  control: "9px"
  group: "10px"
  surface: "12px"
  dialog: "16px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "#ffffff"
    rounded: "{rounded.control}"
    padding: "8px 16px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "#ffffff"
    rounded: "{rounded.control}"
    padding: "8px 16px"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.surface}"
    padding: "18px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.foreground}"
    rounded: "{rounded.control}"
    padding: "9px 12px"
---

# Design System: Muni-Muni Resort Admin

## Overview

**Creative North Star: "Calm Operations"**

The dashboard is a focused operational workspace: restrained, legible, and quick to scan during repetitive staff workflows. The visual system uses neutral working surfaces, the resort’s ocean blue for primary interaction, and semantic colors only where they communicate state or urgency.

The customer booking experience may be warmer and more expressive. This admin system should remain recognizably Muni-Muni without copying the booking site’s editorial typography or spacious marketing composition.

**Key Characteristics:**

- Compact, readable information density
- Neutral layered surfaces with restrained elevation
- Ocean-blue interaction cues
- Consistent semantic status colors
- Clear keyboard focus and explicit interface states

## Colors

The palette is neutral by default, with color reserved for brand actions, selection, feedback, and operational status.

### Primary

- **Resort Ocean:** The main action, active-navigation, focus, and informational brand color.
- **Ocean Wash:** A quiet tint for selected navigation, informative panels, and icon containers.

### Secondary

- **Operational Green:** Confirmed, approved, paid, available, and active states.
- **Attention Amber:** Pending, outstanding, awaiting review, partial, and action-needed states.
- **Action Red:** Rejected, failed, overdue, destructive, and validation-error states.
- **Information Blue:** Processing, assigned, and neutral informational states.

### Neutral

- **Workspace Gray:** The application background that separates content surfaces.
- **Working White:** Cards, dialogs, inputs, and primary working surfaces.
- **Ink:** Primary text and high-emphasis labels.
- **Expired Orange:** Lapsed deadlines that are closed but worth distinguishing from an intentional cancellation.
- **Slate:** Cancelled, inactive, and other intentionally closed statuses.
- **Divider Gray:** Borders and structural separation.

### Named Rules

**The Meaning Before Decoration Rule.** Use semantic color to communicate state, not to decorate otherwise neutral content.

**The Label Stays Rule.** Never rely on color alone; every status retains a readable text label.

## Typography

- **Display Font:** Figtree (with system-ui fallback)
- **Body Font:** Figtree (with system-ui fallback)
- **Label Font:** Barlow Condensed (with sans-serif fallback)

**Character:** Figtree keeps dense operational screens clear and contemporary. Barlow Condensed is a restrained accent for compact uppercase metadata and navigation labels, not for long-form content.

### Hierarchy

- **Headline:** Bold, compact page titles with slightly tightened tracking.
- **Title:** Semibold section and card headings, normally between 14px and 16px.
- **Body:** The default 14px interface text, with comfortable line height for instructions and descriptions.
- **Label:** Compact semibold metadata; uppercase is reserved for short supporting labels.

### Named Rules

**The Interface First Rule.** Hierarchy comes from size, weight, spacing, and contrast—not decorative display treatments.

## Layout

The authenticated application uses a fixed shell with a collapsible sidebar, top bar, and independently scrolling content region. Main content is centered within a wide maximum width and uses responsive horizontal padding. Forms and data views favor compact grids on larger screens and stack cleanly on narrow screens.

Use an 8px-oriented spacing rhythm, with 4px for fine adjustment, 16px inside controls and compact surfaces, and 24–32px between major groups. Keep related controls visually close and provide more separation between independent sections.

## Elevation & Depth

Depth is primarily tonal: the light gray workspace sits behind white working surfaces. Borders provide most structural separation. Shadows remain soft and low for cards, while dialogs receive stronger elevation because they interrupt the current task.

### Shadow Vocabulary

- **Surface lift:** A minimal downward shadow for cards and controls that need separation from the workspace.
- **Dialog lift:** A broad, soft shadow reserved for overlays and dialogs.

**The Tonal First Rule.** Prefer background contrast and borders before adding stronger shadows.

## Shapes

Controls use gently rounded 9px corners. Grouped controls use 10px corners, cards use 12px, and dialogs use 16px. Fully rounded pills are reserved for compact statuses and circular controls. Borders are thin and quiet; shape should support grouping rather than become decoration.

## Components

### Buttons

- **Shape:** Compact gently rounded controls.
- **Primary:** Resort Ocean background with white text; use for the single leading action in a group.
- **Hover / Focus:** Strengthen the border or background on hover and show a visible blue focus ring for keyboard users.
- **Secondary / Ghost:** White bordered secondary actions and transparent low-emphasis actions.
- **Table actions:** One white bordered pill; neutral hover surfaces and 36px icon hit areas. Single primary actions use matching circles.
- **View / Details:** Blue eye icon, with a tooltip and accessible name.
- **Edit:** Neutral dark pencil icon.
- **Review:** Blue eye icon for a distinct review workflow.
- **Action count:** Show all permitted actions inline when there are three or fewer. For four or more, keep View/Review and Edit visible and move secondary actions into an ellipsis menu with icons and explicit text on every screen size. Activate icons are green; Deactivate/Delete icons are red; Change status stays gray. Menu text and backgrounds stay neutral.
- **Inline labels:** Every inline pill action is icon-only, with a tooltip and accessible name. Explicit text appears in the More menu.

### Chips

- **Style:** Status badges use a pale semantic background, matching border and dark semantic text.
- **State:** Green means positive completion, amber means attention, red means failure, blue means active information, and slate means closed or inactive.

### Cards / Containers

- **Corner Style:** Gently rounded surfaces.
- **Background:** White on the workspace background.
- **Shadow Strategy:** Minimal surface lift; tonal separation does most of the work.
- **Border:** One-pixel neutral border.
- **Internal Padding:** Usually 16–18px.

### Inputs / Fields

- **Style:** White background, one-pixel border, compact 9px radius, and clear labels above controls.
- **Focus:** Primary border with a visible translucent focus ring.
- **Error / Disabled:** Errors use destructive text and explicit copy; disabled controls remain legible while visibly subdued.

### Tables And Search

Use shared `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead` and
`TableCell` for all dashboard tables. Tables fill the card width. Declare minimum content budgets in pixels and mark
control columns fixed. Share extra width equally between data columns rather than
stretching one identity column or scaling compact actions. Weekly roster days
intentionally share available space. On narrow screens, scroll at the readable
minimum instead of clipping references or controls. Headers, data and actions
align left consistently, including counts and amounts; numeric cells keep tabular
digits. Use `TruncatedText` for names, emails and descriptions, with full text
available by hover, focus or tap. Reservation, payment and rental references stay
visible in full and wrap if unusually long. Do not truncate money or action labels.
Pin action cells during horizontal scrolling without vertical dividers or shadows.
Give buttons enough width for complete labels; multiple actions wrap only when their
mobile budget requires it. Weekly rosters may pin staff on the left.
Use `TablePagination` with 10/20/50 rows, defaulting to 10, for paginated lists.

Dashboard table headers remain on plain white surfaces with
`text-muted-foreground` labels and a subtle bottom border, without colored
header bands or corner clipping. Table bodies remain on white surfaces.
Search, Apply filters, and Load payments submit buttons use the primary-blue
Button variant. Clear and Reset actions retain their secondary or ghost treatment.

### Navigation

The sidebar is structurally neutral. Active items use Ocean Wash and primary-colored text; inactive items remain muted and gain a subtle workspace tint on hover. Navigation labels remain concise and icons use a consistent Lucide stroke style.

Page section navigation and view switches use a compact, rounded neutral
container with a one-pixel border and 4px inset. Selected items use
`bg-surface text-foreground shadow-sm` for a white active tab with subtle lift,
rather than blue action-button styling. Inactive items use muted text. Keep visible
keyboard focus and allow the group to wrap on narrow screens.

## Do's and Don'ts

### Do:

- **Do** use semantic status badges consistently across bookings, payments, inventory, equipment, and staff workflows.
- **Do** use yellow-amber for outstanding or action-needed states, orange for expired deadlines, and slate for intentionally cancelled records.
- **Do** keep white working surfaces distinct from the tinted application background.
- **Do** preserve explicit loading, empty, error, forbidden, and disabled states.
- **Do** maintain readable labels and visible keyboard focus in both light and dark themes.

### Don't:

- **Don't** make every status the same neutral pill.
- **Don't** fill large areas with semantic color; use tinted backgrounds and strong text instead.
- **Don't** copy the booking site’s decorative presentation into dense operational screens.
- **Don't** introduce one-off colors when an established semantic role already communicates the meaning.
