# QA-10: Cross-Cutting Accessibility, Responsive Behavior, Security, and Resilience

Status: ready for manual execution

Scope source: repository state as of 2026-11-02.

This document is the cross-cutting release gate for the routes covered by
QA-01 through QA-09. It tests shared navigation, authentication/session
behavior, permission boundaries, accessibility, responsive layouts, dark mode,
loading/error/empty/forbidden states, network and concurrency behavior,
privacy, browser storage, API proxy boundaries, idempotent retries, and
business continuity after partial or uncertain failures.

It does not replace the domain-specific business scenarios in the earlier
documents. A domain case should be rerun here when the issue depends on a
shared primitive, route guard, browser viewport, session boundary, or network
failure.

## Test setup

### Required users and environments

| Fixture | Purpose |
| --- | --- |
| X-FULL | Authenticated account with broad permissions and representative staff data |
| X-READ | Read-only account with several pages visible but no mutation permission |
| X-PARTIAL | Account with one permission per domain and intentionally incomplete navigation |
| X-NONE | Authenticated account with no protected-domain permissions |
| X-EXPIRED | Session whose access token is expired while the refresh cookie remains valid, if the environment supports it |
| X-REVOKED | Session with invalid/expired access and invalid refresh behavior |
| X-MUST-CHANGE | Authenticated account flagged to change its temporary password |
| X-SCOPE | Manager or delegated account limited to one department/resource scope |
| PUBLIC | Unauthenticated browser for `/catalog` and public follow-up/checkout routes |
| SECOND | A second browser/session used for concurrent edits, review, logout, and stale-data cases |

Use a screen reader where available: NVDA/Firefox or Chrome on Windows,
VoiceOver/Safari on macOS/iOS, or TalkBack/Chrome on Android. Also use keyboard
only, 200% and 400% browser zoom, Windows high contrast/forced colors where
available, reduced-motion preference, slow 3G/offline simulation, and a
browser with storage/cookie restrictions.

### Required data

- At least one record-rich route for every sidebar group: dashboard, bookings,
  booking changes, front desk, guests, financial reports, payment review,
  accommodations, packages, booking extras, equipment, rentals, inventory,
  housekeeping, HRIS, staff access, settings, and audit logs.
- Empty datasets, long names/reasons/notes, null optional fields, inactive
  records, paginated lists, pending mutations, validation errors, forbidden
  responses, not-found records, conflict responses, rate limits, temporary
  service errors, malformed JSON, and a non-JSON upstream response.
- A public package, active checkout hold, pending payment request, confirmed
  reservation, guest list, remaining balance, OTP management session, preview,
  and at least one pending staff mutation for cross-workflow recovery.
- Synthetic payment proof images and safe text fixtures containing quotes,
  HTML-looking text, Unicode, right-to-left text, emoji, newlines, and very
  long values.

### Evidence rules

Record route, user/permission fixture, browser/viewport/zoom, local timezone,
Manila time, case ID, exact steps, observed result, request ID/status, and
server-side state for mutations. Do not record passwords, tokens, refresh
cookies, real payment proofs, or real guest/staff personal data.

## Route and shared-shell inventory

| Route | Shared behavior to verify |
| --- | --- |
| `/login`, `/forgot-password`, `/change-password` | Public/authentication forms, validation, loading, failure, redirect, and password/session boundaries |
| `/dashboard` | Authenticated AppShell, permission-aware widgets, loading/error/empty states |
| `/bookings`, `/booking-changes`, `/front-desk`, `/guests` | Operations navigation, tables, filters, dialogs, permissions, deep links |
| `/payments`, `/payment-management` | Finance navigation, read/review boundaries, proof/evidence privacy |
| `/accommodations`, `/packages`, `/booking-extras`, `/equipment/types`, `/equipment/rentals` | Property catalog, media, filters, tables, forms, and mutation recovery |
| `/inventory`, `/inventory/materials`, `/housekeeping`, `/housekeeping/configuration` | Inventory/housekeeping tables, grids, drawers/dialogs, task workflows, unsaved state |
| `/hris`, `/hris/configuration`, `/my-hris` | Permission-filtered tabs, roster guard, attendance/leave dialogs, self-service privacy |
| `/staff-access`, `/settings`, `/audit-logs` | Administration permission/role boundaries and sensitive data exposure |
| `/catalog`, `/catalog/packages/:slug` | Public catalog, quote, availability, extras, hold, payment proof, responsive public shell |
| `/catalog/reservation`, `/catalog/payment-request`, `/catalog/booking-management` | Public reference/privacy boundaries, payment status, OTP, preview, expiry, retries |

## Route, session, and navigation checks

| Case | Steps | Expected result |
| --- | --- | --- |
| ROUTE-001 | Open every protected route while signed out. | Each route redirects to `/login?next=...` with the intended encoded destination and does not render protected data first. |
| ROUTE-002 | Open a protected route while session bootstrap is running. | A labeled “Restoring your session” loading state appears; protected content is not briefly exposed. |
| ROUTE-003 | Restore a valid session. | The requested route opens after authentication and no bootstrap overlay remains stuck. |
| ROUTE-004 | Restore an invalid/absent session. | Session clears and the user is redirected to login without an infinite redirect loop. |
| ROUTE-005 | Open a protected route with X-MUST-CHANGE. | User is redirected to `/change-password`; protected dashboard content remains inaccessible until completion. |
| ROUTE-006 | Complete required password change. | Session behavior follows the auth contract and the user can continue to the intended signed-in flow only after successful change. |
| ROUTE-007 | Cancel/fail required password change. | User cannot bypass the required change by direct route or browser Back. |
| ROUTE-008 | Use sidebar links with X-FULL. | All permitted links reach the correct route and the matching item has `aria-current="page"`. |
| ROUTE-009 | Use X-PARTIAL and X-NONE. | Sidebar groups/items are permission-filtered; absent items are not merely visually hidden while remaining keyboard reachable. |
| ROUTE-010 | Directly enter a hidden protected URL with X-PARTIAL/NONE. | Route guard or page permission state denies access; no protected record payload is displayed. |
| ROUTE-011 | Open `/hris/configuration` and `/hris` directly. | Compatibility route opens Configuration and does not create a second inconsistent HRIS state. |
| ROUTE-012 | Open nested routes such as `/equipment/rentals`, `/housekeeping/configuration`, and `/catalog/packages/:slug`. | `pathToPage` and active navigation identify the correct parent item. |
| ROUTE-013 | Navigate using browser Back/Forward across protected and public route groups. | Auth, page data, filters, dialogs, and public token/reference state do not cross-contaminate. |
| ROUTE-014 | Navigate away from a form with unsaved changes. | Route-specific guard offers the documented keep/discard/save/publish choices; no unsaved mutation is silently lost. |
| ROUTE-015 | Close a modal with Escape, Close, backdrop click where supported, and Cancel. | Each close path follows the workflow's mutation safety; submit is never triggered accidentally. |
| ROUTE-016 | Refresh a route with an open modal or selected row. | Page reloads safely and does not claim a mutation occurred because a dialog was open. |
| ROUTE-017 | Open a notification deep link for reservation, payment, booking change, rental, housekeeping, duty roster, and leave. | Each supported notification routes to the correct page/query and handles missing/forbidden resources honestly. |
| ROUTE-018 | Click a notification while another route has unsaved changes. | Navigation guard wins; notification route is not loaded until the tester chooses a safe outcome. |
| ROUTE-019 | Open Notifications with no unread items, many unread items, and 99+ unread items. | Badge, accessible name, list, empty state, and capped count behave correctly. |
| ROUTE-020 | Mark one notification read and then Mark all read. | Read state, unread count, list styling, and deep-link navigation update without duplicate requests. |
| ROUTE-021 | Let notification polling run while the tab is hidden. | Polling does not continue unnecessarily while hidden; returning/focusing refreshes according to the current session. |
| ROUTE-022 | Logout from X-FULL while a list/dialog/upload is active. | Local session clears, protected data disappears, pending UI cannot complete as the old user, and login route opens. |
| ROUTE-023 | Logout request fails or network is unavailable. | Local authentication still clears and user is routed to login; server failure is not used to retain access. |
| ROUTE-024 | Sign in as a different user after logout. | Sidebar, cached counts, profile, notifications, permissions, and page data belong only to the new user. |
| ROUTE-025 | Open public routes after a protected logout. | Public pages remain usable but do not inherit protected token, profile, notification, or reservation data. |

## Accessibility and keyboard behavior

| Case | Steps | Expected result |
| --- | --- | --- |
| A11Y-001 | Inspect the root document with browser accessibility tools. | `html[lang]` is `en`, page title/metadata are meaningful, and the public/admin document is not unintentionally indexable. |
| A11Y-002 | Navigate the login form without a mouse. | Focus reaches every input, submit, password visibility/recovery link, and error; order follows visual order. |
| A11Y-003 | Navigate a public catalog/package form without a mouse. | Filters, package links, quote fields, extras, hold form, upload, and status links are keyboard reachable. |
| A11Y-004 | Navigate a dense admin page without a mouse. | Sidebar, topbar, tabs, filters, table region, pagination, and row actions are all reachable. |
| A11Y-005 | Verify visible focus at every interactive control. | Focus indicator is visible in light/dark themes and is not clipped by overflow or sticky cells. |
| A11Y-006 | Tab through a collapsed desktop sidebar. | Each icon link has an accessible label and focus tooltip does not replace the accessible name. |
| A11Y-007 | Expand/collapse sidebar groups with keyboard. | Group button exposes expanded state and its items become/leave the tab order consistently. |
| A11Y-008 | Open mobile navigation with keyboard. | Open navigation has a label; overlay close is reachable; focus does not become inaccessible behind the drawer. |
| A11Y-009 | Close mobile navigation with Escape and Close navigation. | Drawer/overlay closes and focus returns to the menu trigger or a logical nearby control. |
| A11Y-010 | Operate the sidebar collapse button. | Accessible label changes between Expand sidebar and Collapse sidebar and state is visually understandable. |
| A11Y-011 | Navigate topbar menu, notifications, theme toggle, profile, and sign out. | Each icon-only control has a useful accessible name and visible focus state. |
| A11Y-012 | Open Notifications and use keyboard. | Panel has an accessible dialog/label, Mark all read is reachable, notification buttons are named by their content, and focus is not lost. |
| A11Y-013 | Activate a notification with Enter/Space. | It marks read once, routes correctly, and does not require pointer-only interaction. |
| A11Y-014 | Operate Theme toggle with keyboard. | Accessible label describes the target theme and visible icon/state changes. |
| A11Y-015 | Test Tabs with ArrowLeft/ArrowRight. | Active tab changes, focus moves to the new tab, and inactive tabs use the intended roving tab index. |
| A11Y-016 | Test Tabs with Home and End. | Focus moves to first/last tab and active state updates correctly. |
| A11Y-017 | Tab through a closed tab panel. | Inactive tab content is not keyboard reachable or announced as active content. |
| A11Y-018 | Inspect each field label and input association. | Inputs/selects/textareas have an understandable accessible name; required markers are not the only label. |
| A11Y-019 | Submit an invalid field. | Field error is adjacent, announced/available to assistive technology, and does not rely only on color. |
| A11Y-020 | Submit a form with a server field error. | Error identifies the field and the form-level failure; focus or reading order makes the failure discoverable. |
| A11Y-021 | Trigger a success notice. | Notice uses a status/live region where implemented and is readable without pointer hover. |
| A11Y-022 | Trigger a loading state. | Loading state is announced or otherwise understandable; button remains named and disabled against duplicates. |
| A11Y-023 | Trigger an error state. | Error uses alert/live semantics where implemented and includes a clear recovery action when one exists. |
| A11Y-024 | Inspect empty and forbidden states. | Heading/description explain the state and do not imply that an empty result is a loading/error failure. |
| A11Y-025 | Open every shared Dialog. | Dialog has `role=dialog`, `aria-modal=true`, labelled title, optional description association, and a labelled Close button. |
| A11Y-026 | Open a dialog and press Tab repeatedly. | Focus cycles within the dialog and does not escape to the page behind it. |
| A11Y-027 | Open a dialog and press Shift+Tab repeatedly. | Reverse focus cycle remains inside the dialog. |
| A11Y-028 | Open a dialog and press Escape. | Dialog closes once and focus returns to the opener where the component supports restoration. |
| A11Y-029 | Open a dialog containing only disabled controls/loading. | Focus handling remains safe and the dialog can still be closed. |
| A11Y-030 | Use a dialog with a long scrollable body and fixed footer. | Body scrolls independently, title/footer remain usable, and keyboard focus is not trapped behind clipped content. |
| A11Y-031 | Open nested/temporary review dialogs from a parent modal. | Parent state is restored correctly and focus does not land on a hidden control. |
| A11Y-032 | Inspect tables with a screen reader. | Table/region label, headers, row values, sticky action context, and pagination are understandable. |
| A11Y-033 | Use a table with horizontal overflow. | The table region is focusable and the tester can scroll it with keyboard/touch without losing page context. |
| A11Y-034 | Inspect table headers and scopes. | Column headers are exposed as headers and row headers are not announced as unrelated data. |
| A11Y-035 | Operate pagination with keyboard. | Previous/Next labels, disabled states, page count, result range, and rows-per-page select are understandable. |
| A11Y-036 | Change rows per page. | Focus remains near the pagination control and the new result count is announced/readable. |
| A11Y-037 | Inspect icon-only ActionButton/ActionLink controls. | Each has an accessible label independent of tooltip rendering. |
| A11Y-038 | Focus an icon-only action, then move away. | Tooltip appearance does not alter the button name, block activation, or remain stuck. |
| A11Y-039 | Press Escape while an action tooltip is visible. | Tooltip closes without navigating or submitting. |
| A11Y-040 | Inspect status badges and status-only cells with a screen reader. | Status meaning is available as text, not only color/icon shape. |
| A11Y-041 | Inspect linked images and fallback images. | Decorative images are hidden or meaningful images have useful alternative text; failed media does not create an unnamed control. |
| A11Y-042 | Inspect QR/payment/proof images. | Alternative text identifies purpose without exposing private financial content in unrelated labels. |
| A11Y-043 | Use date, time, number, file, and select controls with keyboard. | Native control behavior works and constraints are discoverable without pointer-only affordances. |
| A11Y-044 | Use native file upload with keyboard. | File control is labelled, accepted types/size guidance is readable, and validation is announced. |
| A11Y-045 | Enter text containing newline, quote, emoji, and RTL characters. | Text remains readable, direction/layout does not break, and assistive technology receives the entered value. |
| A11Y-046 | Inspect announcement of table loading/empty/error states. | A tester using a screen reader can distinguish loading, unavailable, no results, and permission denied. |
| A11Y-047 | Trigger delayed async results while focus is in a field. | Focus is not stolen unexpectedly; result/notice is available through status semantics. |
| A11Y-048 | Submit a form with a slow response. | Focus remains stable or moves to an actionable error/result; repeated submit is prevented. |
| A11Y-049 | Use browser zoom 200% on public forms. | Text, labels, buttons, and form errors remain readable without loss of action access. |
| A11Y-050 | Use browser zoom 200% on admin tables/dialogs. | Content can scroll/reflow; fixed action columns remain reachable and not overlaid by other content. |
| A11Y-051 | Use browser zoom 400% on a public page. | Critical content and actions remain available through reflow/scroll; no horizontal page lock hides required controls. |
| A11Y-052 | Use keyboard to open/close profile dialog and edit names. | Disabled email field and editable fields are distinguishable; error/success messages are reachable. |
| A11Y-053 | Use keyboard to open/close the mobile sidebar while focus is inside a page form. | The drawer does not leave focus behind an overlay or submit the underlying form. |
| A11Y-054 | Inspect hidden permission controls with a screen reader. | Unauthorized controls are not announced as available actions. |
| A11Y-055 | Test reduced-motion preference. | Spinners/animations do not prevent reading or interaction and CSS reduced-motion behavior takes effect. |
| A11Y-056 | Test high contrast/forced colors. | Focus, error, success, warning, borders, selected tabs, and status text remain distinguishable. |
| A11Y-057 | Test dark mode with a screen reader and keyboard. | Theme changes do not alter names, focus, order, or dialog semantics. |
| A11Y-058 | Inspect text contrast for primary/secondary/muted/destructive/success/warning states in both themes. | Text and essential controls meet the project's accessibility target; meaning is not color-only. |
| A11Y-059 | Inspect disabled controls. | Disabled state is visually and programmatically conveyed; disabled controls are not focusable unless intentionally required for context. |
| A11Y-060 | Inspect links that look like buttons and buttons that look like links. | Semantics match action: navigation uses links and mutations use buttons. |
| A11Y-061 | Use Enter/Space on every button-like card/action. | Activation occurs once and does not trigger ancestor handlers unexpectedly. |
| A11Y-062 | Use a screen reader to navigate headings on each major route. | One useful page heading and logical section headings expose route structure. |
| A11Y-063 | Inspect landmark structure. | Public pages expose main/header; admin shell exposes navigation/main/header without duplicate confusing labels. |
| A11Y-064 | Submit an invalid form and use screen-reader next-error navigation. | All relevant errors are discoverable and not hidden in a collapsed/scrolling region. |
| A11Y-065 | Open a long notification panel and navigate its scrollable list by keyboard. | Panel scrolls as focus moves and no notification becomes unreachable. |
| A11Y-066 | Focus a sticky table action while horizontally scrolled. | Focused action remains visible or the container scrolls it into view. |
| A11Y-067 | Inspect date/time displayed to a screen reader. | Machine-readable date/time or surrounding text conveys the actual business date/time and timezone context where needed. |
| A11Y-068 | Inspect copy containing punctuation, currency, em dash, and multiplication symbols. | Encoding renders correctly and assistive technology does not receive corrupted characters. |
| A11Y-069 | Use touch/keyboard alternative for drag-and-drop roster operations. | Every drag-only operation has an edit/dialog/keyboard path. |
| A11Y-070 | Use touch/keyboard alternative for image gallery/reordering. | Gallery actions are not pointer-only and order changes have understandable feedback. |
| A11Y-071 | Use a screen reader on public booking/OTP/payment errors. | Sensitive error messages do not reveal unauthorized booking existence while remaining actionable. |
| A11Y-072 | Use screen-reader virtual cursor on tables and dialogs after an async refresh. | Old content is removed from the accessibility tree and current content is not duplicated. |
| A11Y-073 | Test focus after a successful mutation closes a dialog. | Focus returns to a logical updated row/trigger and does not land on a removed element. |
| A11Y-074 | Test focus after a mutation fails and dialog remains open. | Focus remains within the form and the failure/retry control is discoverable. |
| A11Y-075 | Run a manual WCAG-oriented pass on all routes with keyboard, screen reader, zoom, contrast, and reduced motion. | No release-blocking accessibility defect remains unexplained or untriaged. |

## Responsive layout and visual resilience

| Case | Steps | Expected result |
| --- | --- | --- |
| RESP-001 | Test public catalog at 320, 390, 768, 1024, and 1440 px widths. | Header, filters, package cards, links, and pagination fit or scroll intentionally without clipping. |
| RESP-002 | Test package detail/quote at the same widths. | Images, requirements, extras, dates, guest count, quote breakdown, and checkout form remain usable. |
| RESP-003 | Test public reservation follow-up at 320/390 px. | Lookup, reservation summary, guest editor, proof form, and history stack without hidden actions. |
| RESP-004 | Test public OTP/booking management at 320/390 px. | Identity, OTP, fee policy, preview, acknowledgement, history, and withdrawal controls remain reachable. |
| RESP-005 | Test admin dashboard at 390 px with mobile sidebar closed/open. | Main content remains visible, drawer overlay covers correctly, and page does not scroll horizontally. |
| RESP-006 | Test admin desktop sidebar expanded/collapsed. | Content width recalculates, active links remain visible, and collapse tooltip does not overlap key content. |
| RESP-007 | Test topbar at 320/390 px. | Menu, notifications, theme, profile, and sign-out controls remain reachable without overlapping date text. |
| RESP-008 | Test every navigation group expanded on mobile. | Sidebar scrolls internally and the final links/actions remain reachable. |
| RESP-009 | Test long user name/role in topbar. | Text truncates safely and icon controls remain visible. |
| RESP-010 | Test notifications panel at narrow viewport. | Width is bounded to viewport, list scrolls internally, and panel is not clipped offscreen. |
| RESP-011 | Test notifications with long title/message. | Text wraps, timestamps remain visible, and row activation remains clear. |
| RESP-012 | Test a desktop table with 3, 10, and 20 columns. | Table region scrolls horizontally; sticky cells remain usable and do not cover row content incorrectly. |
| RESP-013 | Test table at 200% zoom. | Column budgets, sticky actions, headers, and pagination remain accessible. |
| RESP-014 | Test table with long IDs/names/notes. | Truncation/wrapping preserves row height and does not push action controls offscreen. |
| RESP-015 | Test empty table at mobile width. | Empty state is centered/readable and does not leave unusable blank horizontal space. |
| RESP-016 | Test filters with one, three, and many controls. | Grid wraps logically; labels remain above controls and Refresh/Clear actions remain visible. |
| RESP-017 | Test filters at 320 px with long select options. | Native select remains usable and does not cause page-level horizontal overflow. |
| RESP-018 | Test pagination with long totals and rows-per-page. | Range text wraps safely and Previous/Next remain visible. |
| RESP-019 | Test two-column cards at desktop and narrow widths. | Cards become one column at the intended breakpoint without content overlap. |
| RESP-020 | Test forms with optional and required fields at narrow width. | Required fields and primary submit remain visible without excessive side scrolling. |
| RESP-021 | Test a form with field errors that expand to multiple lines. | Error text does not overlap the next field or push submit offscreen without scroll. |
| RESP-022 | Test a long validation/server error. | Error container wraps and page remains horizontally stable. |
| RESP-023 | Test loading skeleton/status inside a narrow card. | Loading message is readable and does not create layout shift that hides controls. |
| RESP-024 | Test success/error notices with close buttons. | Notice text wraps; dismiss control remains reachable and does not overlap. |
| RESP-025 | Test default Dialog at mobile width. | Dialog fits viewport padding, body scrolls, Close is visible, and footer actions remain reachable. |
| RESP-026 | Test large/full Dialog with long content. | Dialog max-height is respected, body scrolls, footer stays usable, and backdrop remains fixed. |
| RESP-027 | Rotate a mobile device while a dialog is open. | Dialog recalculates size and retains form values/focus safely. |
| RESP-028 | Test keyboard at 200% zoom inside a dialog. | Focused controls are not hidden under fixed footer or clipped by dialog overflow. |
| RESP-029 | Test a table action menu at the right viewport edge. | Tooltip/menu does not render outside the viewport or become unreachable. |
| RESP-030 | Test an icon-only action tooltip near top/bottom/right/left edges. | Tooltip is positioned within viewport or remains nonessential to action access. |
| RESP-031 | Test roster Week view at desktop. | Seven-day grid, staff column, Today marker, empty-cell targets, and actions fit or use intentional horizontal scroll. |
| RESP-032 | Test roster Week view at mobile. | Grid remains navigable via scroll and Edit/Add dialog provides a usable non-drag alternative. |
| RESP-033 | Test roster List view at mobile. | Staff/date/duty/hours/actions remain distinguishable and controls are not hidden behind sticky columns. |
| RESP-034 | Test booking detail with long pricing breakdown. | Breakdown scrolls inside its intended region and does not widen the whole page. |
| RESP-035 | Test gallery/media view at narrow width. | Images preserve aspect ratio, controls remain visible, and broken media fallback is usable. |
| RESP-036 | Test image upload/select controls on touch. | Tap targets are usable and no hover-only control is required. |
| RESP-037 | Test drag/reorder feature on touch. | Touch alternative is available and no accidental page scroll/drag corruption occurs. |
| RESP-038 | Test sticky action columns while horizontally scrolling a table. | Action column stays readable, maintains correct row alignment, and does not cover required data unexpectedly. |
| RESP-039 | Test content with a 200-character name/reference. | CSS min-width/truncation/wrapping prevents page-level overflow. |
| RESP-040 | Test Unicode, emoji, CJK, and RTL values in tables/dialogs. | Glyphs render, text wraps, and action alignment remains usable. |
| RESP-041 | Test dark mode at all public widths. | Background, text, borders, primary/success/warning/destructive states, images, and controls remain legible. |
| RESP-042 | Test dark mode at all admin widths. | Tables, sticky cells, overlays, tooltips, dialogs, and disabled controls retain contrast. |
| RESP-043 | Toggle theme while a dialog/notification/sidebar is open. | Open surface remains correctly styled and does not reset interaction state. |
| RESP-044 | Reload after selecting dark mode. | Theme restores from the intended browser preference/storage behavior without a prolonged incorrect flash where avoidable. |
| RESP-045 | Block localStorage and reload theme. | App remains usable in default/system theme; no fatal client error occurs. |
| RESP-046 | Enable reduced motion and open loading/transition-heavy UI. | Animations reduce/stop and controls remain responsive. |
| RESP-047 | Test 125/150/175% OS display scaling. | Text and controls remain readable without clipping key actions. |
| RESP-048 | Test browser text-only zoom where available. | Critical forms and messages remain understandable and no essential icon loses its label. |
| RESP-049 | Test minimum supported viewport height such as 480 px. | Topbar/sidebar/dialog scroll behavior allows access to all primary actions. |
| RESP-050 | Test very tall viewport and ultrawide desktop. | Content does not become unreadably stretched; max-width containers and card grids remain coherent. |
| RESP-051 | Test browser font-loading failure/offline font load. | System fallback font keeps text readable and layout does not collapse. |
| RESP-052 | Test image-loading failure for logos, catalog images, QR, and proof links. | Meaningful fallback/error appears and surrounding actions remain usable. |
| RESP-053 | Test long translated-looking text in every visible label. | Components tolerate label growth without hiding buttons or required status. |
| RESP-054 | Test error, warning, and success colors in grayscale/low-saturation display. | Text/icon/border/position also convey meaning; color alone is not required. |
| RESP-055 | Test page at browser zoom 400% with a sticky table and open modal. | User can scroll to all critical content and close/submit controls remain reachable. |
| RESP-056 | Test mobile browser safe areas/notches where available. | Fixed drawer/backdrop/dialog content is not hidden under system UI. |
| RESP-057 | Test touch target activation near adjacent controls. | Taps activate only the intended row/action and do not hit neighboring actions. |
| RESP-058 | Test portrait/landscape with a file picker or native date/time picker. | Returning from native picker preserves entered values and page layout. |
| RESP-059 | Test scroll position after filter, page, dialog close, and route navigation. | User returns to a logical position and no stuck scroll lock remains. |
| RESP-060 | Run a manual visual pass at all required viewports for every major route. | No release-blocking overlap, clipping, horizontal page overflow, inaccessible action, or unreadable state remains. |

## Security, privacy, and authorization

| Case | Steps | Expected result |
| --- | --- | --- |
| SEC-001 | Inspect browser storage after login. | Access token is not in localStorage/sessionStorage/cookies; only the intended refresh-cookie mechanism exists server-side. |
| SEC-002 | Inspect cookies after login/refresh. | Refresh credential is HTTP-only and scoped to the proxy path; token value is not readable by page JavaScript. |
| SEC-003 | Inspect request URLs from browser API calls. | Browser calls same-origin `/api/backend/*`; upstream `BACKEND_API_URL` is never exposed. |
| SEC-004 | Inspect request headers for authenticated calls. | Access token is sent only as intended in memory; credentials include refresh-cookie behavior without leaking to third-party origins. |
| SEC-005 | Inspect proxy response headers. | Upstream `set-cookie` is rewritten safely, sensitive hop-by-hop headers are removed, and responses use `cache-control: no-store`. |
| SEC-006 | Manipulate `BACKEND_API_URL` to an invalid protocol in a safe environment. | Proxy fails safely with a generic unavailable response; it does not proxy to arbitrary schemes. |
| SEC-007 | Pass path segments containing `../`, encoded slashes, control characters, or query delimiters. | Proxy encodes path segments and does not allow path traversal or arbitrary upstream path injection. |
| SEC-008 | Pass unexpected query parameters through the proxy. | Query forwarding follows the requested route; no server-only configuration or cookie data is appended. |
| SEC-009 | Submit `<script>`, event-handler HTML, URL schemes, and CSS-looking text in names/notes/reasons. | Values render as text; no script/navigation/style injection executes. |
| SEC-010 | Reload after storing malicious-looking text in a server record. | Text remains escaped in tables, cards, dialogs, notifications, and history. |
| SEC-011 | Use a filename containing HTML/path traversal text in upload fields. | Filename is displayed safely and cannot change DOM path or download behavior. |
| SEC-012 | Open a private proof/evidence link in a new tab. | Access is temporary/authorized, referrer/privacy behavior follows product policy, and URL is not persisted by app state. |
| SEC-013 | Copy a private proof URL from one user to another. | Unauthorized user cannot view the evidence. |
| SEC-014 | Use a public booking reference for another user's reservation. | Only the documented public information is exposed; protected staff/contact/payment details are not. |
| SEC-015 | Use wrong contact email with a valid booking reference for OTP/guest mutation. | Protected action is denied and no sensitive management state is revealed. |
| SEC-016 | Use a valid OTP token after logout/restart/expiry. | Token is cleared or expires and cannot resume management access. |
| SEC-017 | Put management token in browser history, URL, or copied link through inspection. | Token is absent from URL/history and exists only in memory. |
| SEC-018 | Attempt direct `fetch` to the configured upstream URL from browser console. | Browser app has no exposed server-only URL; direct upstream access is not part of frontend integration. |
| SEC-019 | Remove a visible permission from the UI and call the mutation route directly with X-NONE. | Backend rejects unauthorized mutation; frontend hiding is not the security boundary. |
| SEC-020 | Change role/permission in another session while a form is open. | Submit is reauthorized server-side and fails safely if permission was removed. |
| SEC-021 | Change department scope while a manager has a roster/leave page open. | Backend scope is enforced on reads and writes; no cross-department data is returned. |
| SEC-022 | Use an ID from another tenant/environment/domain in a route/query/body. | Backend returns safe not-found/forbidden result; UI does not display another record. |
| SEC-023 | Tamper with a hidden permission-dependent form field. | Backend validates authoritative role/permission and business state. |
| SEC-024 | Tamper with read-only money, amount, balance, total, status, version, or expiry fields. | Backend ignores/rejects client tampering; UI displays server response. |
| SEC-025 | Tamper with reservation/hold/payment/roster idempotency key. | Duplicate/conflicting operations are not silently accepted; server idempotency rules win. |
| SEC-026 | Replay an identical mutation request after a timeout. | Server/client produces one logical mutation, not duplicate payment, booking, movement, leave, or attendance. |
| SEC-027 | Change any idempotency-bound field and retry. | A new intent uses a new key; previous operation is not incorrectly reused for changed data. |
| SEC-028 | Replay a stale versioned update. | Backend returns conflict and the UI does not overwrite newer data. |
| SEC-029 | Reuse a stale preview/hold/management token. | Expiry/version/authentication boundary rejects the operation. |
| SEC-030 | Inspect HTML/source/network for passwords or access tokens. | No credential or access token is rendered in page HTML, public logs, error text, or URLs. |
| SEC-031 | Inspect public page metadata/robots. | Admin/PMS application is marked not to index; public sensitive lookup routes do not expose unnecessary indexing signals. |
| SEC-032 | Check cache behavior for authenticated data and private proof responses. | Browser/proxy does not cache sensitive response bodies for another user. |
| SEC-033 | Open a protected route in a new tab after session expiry. | Auth guard and API responses converge to signed-out state without stale data. |
| SEC-034 | Back-button after logout from a data-rich page. | Cached page does not remain usable for protected operations; sensitive view is cleared or revalidated. |
| SEC-035 | Use a suspended account with a previously loaded dashboard. | Backend rejects further protected operations and notification/data state clears appropriately. |
| SEC-036 | Inspect user-facing errors for upstream URL, SQL, ORM, schema, stack, UUID, or internal API details. | Safe concise messages are shown; diagnostic detail is not exposed to ordinary users. |
| SEC-037 | Trigger an error with a request ID. | User sees safe message; request ID is available only in the intended diagnostic context, not as sensitive backend detail. |
| SEC-038 | Return a malicious string in server validation message. | Error rendering escapes it and does not execute markup/script. |
| SEC-039 | Submit CSRF-like cross-origin requests to the same-origin proxy in a safe test environment. | Cookie/auth and backend protections prevent unauthorized state changes; no frontend shortcut bypasses them. |
| SEC-040 | Inspect CORS/referrer behavior for public/private evidence and proxy calls. | Credentials/private resources are not made broadly cross-origin by frontend code. |
| SEC-041 | Upload a large/malformed multipart body. | Client/server limits reject it safely; process remains responsive and no partial sensitive record is shown. |
| SEC-042 | Upload an image containing embedded HTML/metadata. | It is treated as an image/private file; metadata/content cannot execute in the app. |
| SEC-043 | Use a proof/evidence response after signed URL expiry. | UI offers refresh/retry where supported and does not keep a dead private URL as permanent state. |
| SEC-044 | Inspect notification content with guest/payment/staff data. | Notification exposes only the intended operational summary and deep-link resource ID, not unnecessary private data. |
| SEC-045 | Open notifications as two accounts. | Counts, list content, read state, and deep-link destinations remain account-specific. |
| SEC-046 | Test profile update with another user's field names/body values. | Backend only updates the authenticated user's profile and ignores unauthorized identity changes. |
| SEC-047 | Attempt to alter protected role, status, permissions, or email through own-profile form. | Controls do not expose it and backend rejects any crafted mutation. |
| SEC-048 | Inspect audit/history actor display with limited permissions. | Unknown/private actor data is not resolved without the required user/staff read permission. |
| SEC-049 | Inspect staff details/history with S-A versus S-B. | Privacy-scoped summary is available as allowed; personnel history/private fields respect permission. |
| SEC-050 | Inspect guest/contact/payment data across public and staff pages. | Only each route's documented fields are shown; private proof/payment data is not copied into public summaries. |
| SEC-051 | Use browser translation/autofill/password manager on login/payment fields. | Credentials/payment references are not accidentally rendered into unrelated fields or logs. |
| SEC-052 | Inspect `autocomplete` on login/profile/contact fields. | Browser hints are appropriate and do not store payment proofs/tokens as credentials. |
| SEC-053 | Test logout while a refresh request is in flight. | A late refresh response cannot re-authenticate the user after explicit logout. |
| SEC-054 | Trigger multiple simultaneous 401 responses. | Refresh/retry is bounded and does not create a refresh storm or race that restores a cleared session. |
| SEC-055 | Return a failed refresh response after a protected request. | User is redirected/signed out once; no protected response is rendered after failure. |
| SEC-056 | Inspect server-only environment variables in client bundle/source map in a safe build. | `BACKEND_API_URL` and server credentials are absent from browser-exposed assets. |
| SEC-057 | Inspect logs/console during proxy failure and public proof failure. | Diagnostic logging does not include access tokens, passwords, proof bytes, or unnecessary personal data. |
| SEC-058 | Use Unicode normalization/lookalike names in search and identifiers. | Search/rendering is safe and stable; authorization uses server IDs, not display-name matching. |
| SEC-059 | Attempt open redirect using `next` query and external URL. | Login/redirect flow accepts only intended internal destinations or safely rejects external targets. |
| SEC-060 | Submit external links/reference text containing `javascript:`/data URLs. | Text remains text; user navigation is not redirected to an attacker-controlled scheme. |
| SEC-061 | Inspect `target="_blank"` links for proof/evidence/media. | External/new-tab links use appropriate opener/referrer protections where applicable. |
| SEC-062 | View authenticated pages in print preview or save as PDF. | Sensitive data is not unexpectedly printed to an uncontrolled shared surface; product policy is followed. |
| SEC-063 | Test browser cache after navigating away from payment/proof/guest pages. | Back/forward cache does not provide an unauthorized user usable mutation/data access. |
| SEC-064 | Change account while a notification deep-link request is loading. | Late response cannot route or reveal the previous account's resource. |
| SEC-065 | Manipulate status labels, action visibility, and disabled attributes in DevTools. | Visual changes do not grant server authorization or bypass state transition rules. |
| SEC-066 | Attempt direct access to retired POST reservation routes. | Current frontend does not call them and server returns the retired/410 behavior without fallback creation. |
| SEC-067 | Test rate limits on login, OTP, public lookup, proof, and notification APIs. | User receives safe rate-limit feedback and no sensitive existence signal beyond policy. |
| SEC-068 | Use malformed JSON/non-JSON API responses for a validated domain client. | Client reports unavailable/unexpected response and does not render partially parsed business data. |
| SEC-069 | Inspect response parsing for money/date/status fields with wrong types. | Boundary validation rejects malformed response rather than coercing unsafe values. |
| SEC-070 | Test private files/URLs after user session changes. | Old signed URLs/tokens are not reused across accounts or workflows. |
| SEC-071 | Test sensitive text copied from one route into another form. | No automatic cross-route persistence occurs beyond documented browser/session behavior. |
| SEC-072 | Run a manual permission matrix on all sidebar routes and direct URLs. | Visibility, read behavior, mutation behavior, and backend enforcement agree without overgranting. |
| SEC-073 | Run a manual privacy review of screenshots, notifications, errors, page source, storage, and network. | No release-blocking credential, token, private-proof, or cross-user data leak remains. |
| SEC-074 | Run a safe external-security scan/DAST against a test deployment with approval. | Findings are triaged; no destructive exploit or production scan is performed. |
| SEC-075 | Re-run critical security cases after any auth/proxy/permission change. | Regression evidence is attached to the release and stale assumptions are not reused. |

## Network, loading, concurrency, and resilience

| Case | Steps | Expected result |
| --- | --- | --- |
| RESIL-001 | Load a page on a slow connection. | Loading state is visible, controls do not falsely imply loaded data, and layout remains stable. |
| RESIL-002 | Disconnect before an initial list request completes. | Connection-lost/unavailable error appears and no fake/mock records fill the page. |
| RESIL-003 | Reconnect and use Retry. | Current route/filter/request reloads and successful data replaces the error. |
| RESIL-004 | Disconnect while a mutation is submitting. | Form locks safely, failure preserves retryable input, and no false success is shown. |
| RESIL-005 | Reconnect after an uncertain mutation response. | Tester can refresh/reconcile the server record before retrying; idempotency prevents duplicate state. |
| RESIL-006 | Return HTTP 400 with field errors. | Field errors map to the correct controls and general message remains safe. |
| RESIL-007 | Return HTTP 400 with no field errors. | General validation message is shown and form values remain. |
| RESIL-008 | Return HTTP 401 for an authenticated read. | One refresh/retry occurs at most; valid session continues without duplicate mutation. |
| RESIL-009 | Return HTTP 401 twice. | User is signed out/redirected and request does not loop indefinitely. |
| RESIL-010 | Return HTTP 401 for a public request. | Public flow does not invoke authenticated refresh logic or expose session state. |
| RESIL-011 | Return HTTP 403 for a page/read. | Access denied/unavailable state is shown; existing unrelated pages remain usable. |
| RESIL-012 | Return HTTP 403 for a mutation. | Form remains safe, no success notice appears, and user-facing message explains permission boundary. |
| RESIL-013 | Return HTTP 404 for selected record. | Detail/dialog closes or shows record-unavailable state; list can refresh without stale mutation. |
| RESIL-014 | Return HTTP 409 for a stale mutation. | Conflict message appears, authoritative data refreshes where implemented, and local edits are not silently discarded. |
| RESIL-015 | Return HTTP 410 for retired action. | Safe unavailable message appears; frontend does not retry a retired endpoint or create a fallback record. |
| RESIL-016 | Return HTTP 429. | Rate-limit message appears and retry is not hammered automatically. |
| RESIL-017 | Return HTTP 502/503. | Temporary-service message appears with Retry where appropriate; no partial success is claimed. |
| RESIL-018 | Return non-JSON error body. | Client uses safe status fallback and does not crash on parse. |
| RESIL-019 | Return malformed JSON success body. | Domain parser rejects it as unexpected response and UI remains usable. |
| RESIL-020 | Return delayed responses out of order for two searches/filters. | Latest request wins; stale response cannot replace current results. |
| RESIL-021 | Change page/filter repeatedly while requests are pending. | Query state and visible results settle on the final selection only. |
| RESIL-022 | Close a dialog while its read request is pending. | Late response does not reopen/overwrite the closed dialog or current row. |
| RESIL-023 | Switch user/route while a read request is pending. | Late response is ignored and cannot leak old account/page data. |
| RESIL-024 | Refresh a list while a mutation is pending. | Duplicate loads do not overwrite active mutation state; final server state is reconciled. |
| RESIL-025 | Submit two different mutations from separate tabs. | Backend version/idempotency rules prevent unsafe overwrite and UI reports conflicts clearly. |
| RESIL-026 | Open same record in two dialogs/tabs and edit both. | First successful version change is preserved; second receives conflict/current-state handling. |
| RESIL-027 | Retry an identical failed mutation. | Same idempotency key/retry identity is reused where contract requires it. |
| RESIL-028 | Change one field/file and retry. | New key/attempt is generated for changed intent. |
| RESIL-029 | Trigger an idempotent request three times by double-click/keyboard/touch. | Only one logical record/payment/booking/task/movement/leave/attendance result exists. |
| RESIL-030 | Refresh after an idempotent mutation response is lost. | Final state shows whether operation applied; retry does not duplicate. |
| RESIL-031 | Load a page with one independent request failing and another succeeding. | Partial sections show independent success/error states where designed; failed section is not filled with fake data. |
| RESIL-032 | Load a page where required foundational lookup fails. | Dependent controls disable or explain unavailable choices; invalid empty selectors are not submitted. |
| RESIL-033 | Load a page with optional enrichment failing. | Core list remains usable and enrichment shows unavailable/unknown state without blocking the workflow. |
| RESIL-034 | Trigger notification count failure while panel is closed. | Existing page remains usable; count error does not block navigation. |
| RESIL-035 | Trigger notification list failure while panel is open. | Panel shows error and retry/focus behavior; old account items are cleared when authorization fails. |
| RESIL-036 | Mark notification read while logout/account switch occurs. | Late result is ignored and old notification state is not applied to new account. |
| RESIL-037 | Return a response after component unmount. | No console/runtime state-update error and no visible state appears on a different route. |
| RESIL-038 | Open/close a route repeatedly during polling. | Timers/listeners clean up; no duplicate polls or memory-growth symptoms appear. |
| RESIL-039 | Hide/show browser tab during long load. | Visibility/focus refresh behavior does not multiply requests or corrupt results. |
| RESIL-040 | Sleep/wake device while countdown/hold/session timer is active. | Timers reconcile against server timestamps on return; expired state is not extended locally. |
| RESIL-041 | Change system clock forward/back during a client countdown. | Server expiry/auth timestamps remain authoritative; UI refreshes rather than trusting manipulated time. |
| RESIL-042 | Lose connection during public checkout hold refresh. | Hold state becomes unknown/error or expired according to server response; proof is not submitted blindly. |
| RESIL-043 | Lose connection during OTP verification. | No token is assumed; user can retry/request code safely. |
| RESIL-044 | Lose connection during booking-management preview. | Preview is not shown as current unless response succeeded; draft remains available. |
| RESIL-045 | Lose connection during booking-management withdrawal. | History refresh/reconciliation identifies final state before another action. |
| RESIL-046 | Lose connection during guest-list replacement. | Draft remains and old server list is not represented as updated. |
| RESIL-047 | Lose connection during payment proof upload. | Same proof/file/reference retry identity remains safe and private. |
| RESIL-048 | Lose connection during image gallery upload. | Completed files remain, failed file is retryable, and record state is not falsely marked fully uploaded. |
| RESIL-049 | Lose connection during inventory/task movement. | Idempotent movement state is reconciled; quantity is not doubled or lost. |
| RESIL-050 | Lose connection during roster save/publish. | Draft edits remain or server state is refreshed; staff-visible publication is not claimed without confirmation. |
| RESIL-051 | Lose connection during leave/attendance approval. | Decision is reconciled from server; no duplicate approval/release or false final status appears. |
| RESIL-052 | Lose connection during check-in/check-out. | Stay status/readiness is refreshed before retry; duplicate check-in/out is prevented. |
| RESIL-053 | Return a stale list after a successful mutation. | Mutation callback/reload prevents stale list from hiding the new state. |
| RESIL-054 | Return a fresh list before a mutation response. | UI does not lose mutation result or enable duplicate action incorrectly. |
| RESIL-055 | Trigger refresh during a loading/error/empty transition. | State settles predictably without simultaneous contradictory messages. |
| RESIL-056 | Use browser Back during a POST/upload. | Navigation does not duplicate/replay the mutation automatically. |
| RESIL-057 | Reload during a POST/upload. | Browser does not resubmit unexpectedly; user can reconcile via reference/status. |
| RESIL-058 | Block third-party font request. | System fallback font loads and the app remains readable. |
| RESIL-059 | Block image request. | Fallbacks/alt text appear and layout remains functional. |
| RESIL-060 | Block analytics/unknown third-party requests if present. | Core app workflows continue and no protected data is sent to an unnecessary third party. |
| RESIL-061 | Use browser offline mode before opening public route. | Offline/unavailable state is clear and no cached sensitive data is presented as current. |
| RESIL-062 | Use browser offline mode after a data-rich admin page loaded. | Read-only cached DOM may remain only under browser policy; mutations are blocked and protected route revalidation occurs. |
| RESIL-063 | Simulate high latency with 10 concurrent visible components. | UI stays responsive, duplicate requests are bounded, and final results match current criteria. |
| RESIL-064 | Simulate server response with empty arrays/null optional fields. | Empty states and nullable fields render safely without `undefined`, NaN, or broken layout. |
| RESIL-065 | Simulate invalid numeric/money/date/status response. | Parser/error state prevents malformed business data from entering controls or totals. |
| RESIL-066 | Simulate response with extra unknown fields. | Client ignores harmless additions while preserving known data. |
| RESIL-067 | Simulate API response with missing required field. | Client reports unexpected response rather than inventing a default that changes business meaning. |
| RESIL-068 | Simulate a partial batch failure in roster/department publication. | Successful units remain complete, failed edits remain retryable, and result details identify each unit. |
| RESIL-069 | Simulate partial gallery upload failure. | Per-file failure remains visible and retryable without deleting successful files. |
| RESIL-070 | Simulate partial notification/deep-link lookup failure. | Navigation still reaches target page and unavailable enrichment is explicit. |
| RESIL-071 | Simulate a user losing permission during a long-running mutation. | Backend rejection is handled safely and local success state is rolled back/cleared. |
| RESIL-072 | Simulate account suspension while notification polling runs. | Polling stops/clears sensitive data and does not repeatedly retry forbidden requests. |
| RESIL-073 | Simulate refresh-cookie failure during a page with unsaved changes. | User is signed out; unsaved warning does not claim server save and no protected form submission continues. |
| RESIL-074 | Simulate refresh-cookie success but original 401 retry failure. | User receives a single safe session-expired result, not an infinite loop. |
| RESIL-075 | Simulate upstream timeout in proxy. | Proxy returns safe no-store 502/unavailable response and does not expose internal error details. |
| RESIL-076 | Simulate upstream response containing set-cookie/path/domain variations. | Proxy rewrites only intended cookie attributes/path and does not leak upstream domain/cookie scope. |
| RESIL-077 | Simulate upstream response with hop-by-hop headers. | Proxy strips unsafe hop-by-hop headers and preserves usable status/content. |
| RESIL-078 | Simulate request body stream failure/multipart interruption. | Operation fails safely; no malformed partial mutation is presented as complete. |
| RESIL-079 | Reopen the same page after all errors clear. | Clean reload removes stale error/notice state and displays current server data. |
| RESIL-080 | Confirm Retry buttons preserve the active route/filter/query. | Retry does not reset to a different date, department, page, package, or reference unexpectedly. |
| RESIL-081 | Confirm Clear actions reset only documented filters. | Clear does not delete server data or reset unrelated page state. |
| RESIL-082 | Confirm notices expire/dismiss without mutation. | Dismissing/timeout clears presentation only; records/status remain unchanged. |
| RESIL-083 | Confirm loading controls lock only the affected mutation. | Unrelated navigation/read-only controls remain usable unless workflow safety requires broader locking. |
| RESIL-084 | Confirm a failed mutation preserves input across every major form family. | User can correct/retry without retyping unsafe-to-recreate data. |
| RESIL-085 | Confirm successful mutation clears only stale form/retry state. | New mutation begins with clean identity while updated server state remains visible. |
| RESIL-086 | Run browser refresh/back after an auth refresh and after logout. | Session state is deterministic and no stale protected page can mutate. |
| RESIL-087 | Run a full degraded-service drill with reads, mutation, retry, recovery, and logout. | App remains honest and recoverable; no fake success/mock business data appears. |
| RESIL-088 | Inspect console/network after a complete resilience run. | No unhandled runtime exception, duplicate listener, infinite retry, or sensitive diagnostic output remains. |
| RESIL-089 | Repeat the highest-risk resilience cases after deployment/configuration changes. | Evidence is attached to the release; prior local-only verification is not treated as deployed proof. |
| RESIL-090 | Run the complete cross-cutting network/concurrency gate on a clean browser. | All critical reads/mutations either complete correctly or fail with a safe, recoverable, evidence-backed state. |

## Data integrity and state-boundary checks

| Case | Steps | Expected result |
| --- | --- | --- |
| DATA-001 | Compare list/detail/modal values for the same record. | Identifiers, names, statuses, amounts, dates, and versions agree or differences are explained by server refresh. |
| DATA-002 | Compare displayed totals against server decimal strings. | No floating-point rounding, negative zero, NaN, or currency-format corruption appears. |
| DATA-003 | Compare Manila date-only values across local timezones. | Date-only fields do not shift by one day. |
| DATA-004 | Compare Manila timestamps around midnight. | Timestamp display and date grouping remain consistent with Asia/Manila. |
| DATA-005 | Compare loading/empty/error/forbidden/no-data states. | Each state is distinct and no stale previous data is shown as current. |
| DATA-006 | Apply a filter, mutate a record, and reload. | Filtered list reflects server state without silently broadening/narrowing the query. |
| DATA-007 | Change page size/page after a mutation removes a row. | Pagination clamps safely and result range remains mathematically correct. |
| DATA-008 | Mutate the last item on the last page. | Page remains valid or moves to the correct previous page without blank broken state. |
| DATA-009 | Search for a record, open details, then clear search. | Details remain tied to selected stable ID and list returns to the full dataset. |
| DATA-010 | Open a record that becomes inactive while dialog is open. | Existing data remains readable; next mutation follows backend lifecycle rules. |
| DATA-011 | Open a record deleted/removed by another user. | Detail shows unavailable safely and list can refresh. |
| DATA-012 | Compare inactive/history records with active selectors. | Historical records remain readable but are not offered where active-only choices apply. |
| DATA-013 | Compare draft versus published schedule. | Staff-visible data changes only after Publish. |
| DATA-014 | Compare pending versus applied correction/leave status. | Requests are not presented as applied state before server approval. |
| DATA-015 | Compare payment proof pending/rejected/approved with reservation status. | Public/staff status transitions follow backend outcome and do not jump early. |
| DATA-016 | Compare booking-management preview with final approved outcome. | Preview is advisory/time-limited; final decision can differ only through explicit server state. |
| DATA-017 | Compare read-only advisory availability with held/confirmed inventory. | Availability result does not imply a hold or booking. |
| DATA-018 | Compare saved historical extras with live extras catalog. | Historical snapshots remain stable and are not rewritten by catalog edits. |
| DATA-019 | Compare before/after failed mutation server state. | Failed operation is atomic where contract says so; no partial quantity/payment/status change remains. |
| DATA-020 | Compare before/after successful idempotent retry. | One logical operation and one audit/ledger/state effect exist. |
| DATA-021 | Compare error request ID with backend log/test fixture. | Recorded request ID maps to the failed operation without exposing internal body details to ordinary users. |
| DATA-022 | Compare user/session data before and after account switch. | No old user count, notification, profile, permission, or selected record remains. |
| DATA-023 | Compare public and protected response fields. | Public response omits staff-only/private proof/internal fields. |
| DATA-024 | Compare notification deep link with resource permission. | Notification does not grant access; target page still enforces permission. |
| DATA-025 | Compare browser storage before/after route change. | Only documented theme/short-lived reference state persists; business records are server-owned. |
| DATA-026 | Compare form values after field validation failure. | Valid values remain; invalid field is indicated without resetting unrelated entries. |
| DATA-027 | Compare form values after successful save/reopen. | Server normalization/trimming is reflected and stale draft is cleared. |
| DATA-028 | Compare fields after a 409 refresh. | Latest server version is visible and unsaved changes are not silently represented as saved. |
| DATA-029 | Compare table counts after permission filtering. | Counts reflect accessible records/actions and do not reveal unauthorized totals. |
| DATA-030 | Compare mobile and desktop values for the same record. | Responsive layout changes presentation only, not data or available authorized actions. |
| DATA-031 | Compare dark/light values and statuses. | Theme changes presentation only and does not alter business state. |
| DATA-032 | Compare screen-reader text and visual text. | Accessible names/statuses match visible meaning and do not expose hidden private data. |
| DATA-033 | Compare time remaining before/after focus/visibility refresh. | Countdown reflects server expiry and does not jump upward unexpectedly. |
| DATA-034 | Compare payment amount before/after balance refresh. | Upload/read-only amount updates from server and stale proof is blocked. |
| DATA-035 | Compare leave/attendance/roster after a transactional release. | Related states update together or show an explicit retry/error, never a contradictory fake success. |
| DATA-036 | Compare room readiness/task/material quantities after failed mutation. | Atomic/partial rules from the domain checklist are preserved and no phantom quantity appears. |
| DATA-037 | Compare gallery record after partial upload. | Successful files persist, failed file is identified, and retry does not duplicate. |
| DATA-038 | Compare reports after payment/refund/void. | Ledger/report totals follow backend inclusion/void rules and refresh after mutation. |
| DATA-039 | Compare notification count/list after mark-read. | Count and list converge even if one request is delayed. |
| DATA-040 | Compare page after full reload versus client navigation. | Same authorization/data contract applies; client navigation does not skip server validation. |
| DATA-041 | Compare old browser cache after deployment/version change. | New code/data contract does not render incompatible stale shapes as valid business data. |
| DATA-042 | Compare empty result after filter with actual zero records. | Empty state says no matches, not system failure or unauthorized access. |
| DATA-043 | Compare forbidden result with empty result under a different permission. | User cannot infer protected record existence from inconsistent messages. |
| DATA-044 | Compare malformed response handling across every domain parser. | All use safe unexpected-response behavior rather than domain-specific unsafe coercion. |
| DATA-045 | Run a final cross-route state reconciliation after all QA documents. | Linked booking, payment, guest, stay, inventory, housekeeping, HRIS, and audit states agree with the backend records. |

## Cross-cutting business scenarios

| Case | Scenario and steps | Expected result |
| --- | --- | --- |
| BIZ-001 | A staff member loses network during a payment approval, roster publish, leave approval, or housekeeping mutation. | The tester can reconcile the server before retry; no duplicate financial/operational state is created. |
| BIZ-002 | Two staff members edit the same reservation, package, unit, guest, or profile. | Version/conflict handling protects the first committed state and makes the second result explicit. |
| BIZ-003 | A public guest submits payment proof while staff deactivates the receiving account. | Public request and staff review enforce current backend rules; UI never claims a confirmed payment from upload alone. |
| BIZ-004 | A guest's public booking change preview expires while fees/settings change. | Submission requires a fresh preview and current fee/refund/balance values. |
| BIZ-005 | A leave approval releases a duty while attendance page is open. | Refresh converges to released/no-attendance state and does not permit an invalid record. |
| BIZ-006 | A roster draft is unpublished while a linked employee checks My HRIS. | Employee sees last published schedule until publication; draft remains private. |
| BIZ-007 | A staff account is suspended during a pending public/staff workflow. | Protected mutation stops; public state remains server-owned and no old session continues authorized work. |
| BIZ-008 | A payment/refund/review response is lost after server commit. | Reference/status/ledger lookup reconciles one effect and gives the operator a safe retry path. |
| BIZ-009 | A room/unit becomes unavailable during booking, assignment, check-in, or checkout. | Readiness/availability conflict is shown and no partial assignment/stay transition is claimed. |
| BIZ-010 | A housekeeping material is depleted while a task start/complete request is in flight. | Server atomic/shortage rule wins and inventory quantities remain accurate. |
| BIZ-011 | A manager's department scope changes while notifications/deep links are open. | Notification does not bypass new scope; target route shows current authorization. |
| BIZ-012 | A user switches from light to dark mode during an error/recovery flow. | Recovery action remains visible and state is unchanged. |
| BIZ-013 | A user rotates mobile device while uploading proof or editing a long form. | File/input state and privacy boundary remain safe; user can continue or retry. |
| BIZ-014 | A screen-reader user receives a backend conflict after pressing submit. | Conflict is announced/readable and the path to refresh/retry is accessible. |
| BIZ-015 | A user at 400% zoom opens a critical approval dialog. | Amounts/reasons/confirm/cancel remain visible and actionable. |
| BIZ-016 | Browser storage is unavailable during public checkout and payment status lookup. | Current workflow completes/reconciles without relying on stored token or proof data. |
| BIZ-017 | Browser refresh occurs after logout but before redirect completes. | User remains signed out and cannot see/mutate protected data from history. |
| BIZ-018 | A notification for a deleted/forbidden resource is clicked. | Target page shows safe unavailable/forbidden state; notification itself does not reveal more data. |
| BIZ-019 | A backend returns a valid-looking but wrong-type amount/date/status. | Boundary parser blocks the data; no incorrect business decision is presented. |
| BIZ-020 | A service outage affects only one optional enrichment such as actor names, proof URL, staff names, or payment instructions. | Core workflow remains usable and optional failure is explicit without unsafe fallback data. |
| BIZ-021 | A user submits a form twice by mouse and keyboard nearly simultaneously. | One logical transition occurs and the final status is stable after reload. |
| BIZ-022 | A user opens a stale page from browser history after another user changes the record. | Any mutation requires current version/preview and conflicts safely. |
| BIZ-023 | A public reference is pasted into the wrong workflow. | Validation/no-match behavior is safe and does not reveal unrelated workflow data. |
| BIZ-024 | A user opens a protected route directly after a permission was removed. | Route access and API data both deny; stale sidebar visibility does not grant access. |
| BIZ-025 | A user changes page/filter while a mutation success response returns. | Success updates the correct underlying record and does not reorder/replace the wrong filtered list. |
| BIZ-026 | A partial batch operation succeeds for some departments/files/records and fails for others. | Success/failure granularity is visible, completed work is not repeated, and failed work remains recoverable. |
| BIZ-027 | A user submits long Unicode/RTL text in a reason/guest/note field and then opens audit/history. | Data remains intact/readable, safely escaped, and does not break audit/history layout. |
| BIZ-028 | A user sees a “success” notice, then server reload shows a different final state due to asynchronous review. | UI uses the server state and communicates Pending/Awaiting/Approved/Rejected distinctly. |
| BIZ-029 | A request is accepted while the browser is offline immediately afterward. | Reference/status lookup remains the source of truth; user is not told that an unverified state is final. |
| BIZ-030 | Run a full release smoke test with public guest, read-only staff, full staff, scoped manager, expired session, mobile, keyboard, dark mode, and degraded network. | Critical cross-cutting acceptance criteria pass and all failures have owners/evidence before release sign-off. |

## Sign-off evidence

For each failed or blocked case, record:

- case ID, route, account/permission fixture, browser, viewport, zoom, theme,
  assistive technology, network profile, and Manila date/time;
- exact steps and observed result; do not summarize a security or accessibility
  failure so broadly that it cannot be reproduced;
- request status/request ID, final server state, and screenshot or recording
  only when it adds useful evidence;
- whether the issue is domain-specific (route QA document), shared UI, auth,
  proxy/security, accessibility, responsive layout, or resilience.

For release sign-off, all applicable cases must be `PASS` or have an explicitly
accepted `BLOCKED`/`NOT APPLICABLE` reason. Do not treat a green page load as
proof of accessibility, authorization, privacy, persistence, or recovery.
