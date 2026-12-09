# New / Missing Nicolabz Design System Elements

Verified gaps found while integrating the Nicolabz Design System
(github.com/Diuxx/nicolabz-design-system, commit `bd12491`) into Batch & Co.
Each entry is implemented locally with existing design tokens and
application-specific class names, never `nz-`. Entries that extend an
existing shared component (e.g. a button or badge variant) use an `app-`
prefix on that variant class; a standalone new component (e.g. the
calendar below) follows the project's existing convention for local
business components (e.g. `.slot`, `.track`) and is scoped by its own
distinct class names instead. None of these modify the shared repository.

## Ghost (borderless) button variant

- **Purpose:** a button with no visible border or background — used for the
  date-range caption, the mobile calendar's day/weekday trigger, and small
  inline icon actions (e.g. the "add meal" affordance over a planned slot).
- **Rationale:** `nz-button` only ships `nz-button-primary` and
  `nz-button-secondary`; neither is borderless.
- **Path:** `src/style.css` (`.app-ghost`), composed with `nz-button` in
  `src/ui/components.js` (`buttonClass`, style keyword `"plain"`/`"append"`).
- **Reused tokens:** none beyond inheriting `nz-button`'s layout (height,
  padding, radius, transition); only `background`/`border-color` are
  overridden to `transparent`.
- **Variants/states:** inherits all `nz-button` states (hover, focus-visible,
  disabled) unchanged; only the resting color treatment differs.
- **Both themes:** uses no hardcoded colors, so it follows the active theme
  automatically (text uses the inherited `color`, typically `--color-text`
  or `--color-text-secondary` from its container).
- **Accessibility:** no change to semantics; same `<button>` markup as a
  regular `nz-button`.
- **Responsive:** unaffected; same sizing as `nz-button`/`nz-icon-button`.
- **Proposed shared API:** `nz-button-ghost` (or `nz-button-tertiary`)
  modifier class alongside `nz-button-primary`/`nz-button-secondary`.

## Warning / near-expiry badge variant

- **Purpose:** flags stock near its best-before date and partial calorie
  totals ("Total partiel").
- **Rationale:** `nz-badge` only ships a `nz-badge-success` modifier; there is
  no warning/attention equivalent.
- **Path:** `src/style.css` (`.app-badge-warning`), used via
  `src/ui/components.js`'s `badge()` helper (style keyword `"gold"`).
- **Reused tokens:** `--color-surface-muted` (background), `--color-error`
  (text) — no new colors introduced.
- **Variants/states:** none; a single static style, like `nz-badge-success`.
- **Both themes:** verified in light and dark via the design system's own
  `--color-error`/`--color-surface-muted` tokens.
- **Accessibility:** text-only badge, same as `nz-badge`; not color-only
  (always paired with explicit text such as "Date proche").
- **Responsive:** none; inline, wraps like `nz-badge`.
- **Proposed shared API:** `nz-badge-warning` modifier class.

## Full-width list-row button variant

- **Purpose:** a clickable row occupying the full width of its container,
  left-aligned text, space-between content — used for shopping list items,
  reserve/stock entries, ingredient picker rows and saved daily targets.
- **Rationale:** `nz-nav-list` is for navigation; there is no equivalent for
  an arbitrary clickable data row built from `nz-button-secondary`.
- **Path:** `src/style.css` (`.app-row`), composed with
  `nz-button nz-button-secondary` in `src/ui/components.js` (style keyword
  `"item"`).
- **Reused tokens:** inherits all of `nz-button-secondary`'s tokens
  (`--color-surface`, `--color-border`, `--color-text`); adds only layout
  (`width: 100%`, `justify-content: space-between`, `text-align: left`).
- **Variants/states:** combines with the existing `.selected`/`.checked`
  local modifiers for toggled/struck-through rows.
- **Both themes:** no new colors.
- **Accessibility:** plain `<button>`, unchanged semantics; row content order
  preserved for screen readers.
- **Responsive:** stacks naturally since it is already `width: 100%`.
- **Proposed shared API:** `nz-list-row` (or a `nz-button-secondary` row
  modifier) for a full-width, space-between clickable row.

## Dual-segment progress bar (forecast vs. actual)

- **Purpose:** the daily calorie panel shows two overlaid bars (projected vs.
  logged so far) against a daily target.
- **Rationale:** the design system has no progress-bar component; native
  `<progress>` (used elsewhere, e.g. the shopping checklist) only supports a
  single value/max pair, not two independently colored segments.
- **Path:** `src/style.css` (`.track`), used in `src/ui/planner.js`
  (`today()`).
- **Reused tokens:** `--color-border` (track), `--color-surface-muted` and
  `--color-accent` (segments), `--radius-md`.
- **Variants/states:** none currently; always two segments.
- **Both themes:** verified via tokens only.
- **Accessibility:** `role="progressbar"` with `aria-valuemin`/`aria-valuemax`/
  `aria-valuenow` (the "actual" segment) and an `aria-label`, in addition to
  the adjacent visible text (target/projection/actual values in `kcal`).
- **Responsive:** full width, no breakpoint-specific behavior.
- **Proposed shared API:** `nz-track` with `nz-track-segment` children (or
  `style="--value: n%"` custom-property driven segments), including proper
  `role="progressbar"`/`aria-valuenow` wiring.

## Week/month calendar (date picker)

- **Purpose:** choosing an arbitrary date from the date-range navigator
  (`dates()`, shown on the Jour/Semaine/Tendances/Courses pages) by browsing
  a visual calendar, instead of typing into a native `<input type="date">`.
  Supports two density modes via a segmented toggle: a compact single-week
  strip (default) and a full month grid, matching a provided reference
  design.
- **Rationale:** `tokens/components.json` and the design system's CSS sources
  have no date-picker/calendar component at all (confirmed against
  `components.json`, `components.css` and `layout.css`); only generic
  building blocks (`nz-button`, `nz-icon-button`, `nz-dialog`) exist to
  compose one from.
- **Path:** `src/core/model.js` (`monthGrid`, `weekOf`, `addMonths` — pure,
  generic Monday-first date math, unit-tested in `tests/workflows.test.js`)
  and `src/ui/calendar.js` (`calendar()` — pure rendering, no business
  dependencies beyond the date utilities above); wired into the existing
  modal in `src/ui/app.js` (`date`/`calendarNav`/`calendarDay`/`now`
  actions). The chosen mode (`"week"`/`"month"`) is kept in the app's `ui`
  state (`ui.calendarMode`), the same pattern already used for `ui.span`.
- **Reused components/tokens:** composed entirely from `nz-button`
  (`"square"` + `nz-control-sm` for day cells, `"square"` for the
  navigation chevrons via the existing `small()` helper), the existing
  `.selected` highlight class, and `--space-*`/`--color-*`/`--radius-*`
  tokens for the grid layout, the card chrome, the mode toggle and the
  "outside month"/"today" treatments. Opens through the existing
  `modal()`/`nz-dialog` infrastructure — no new dialog mechanism.
- **Variants/states:** day cells have `outside` (adjacent month, month mode
  only, muted), `today` (accent border), and `selected` (the date currently
  shown on the page, reusing `.selected`) modifiers, combinable; a single
  "Aujourd’hui" action (`now`) is always available to jump back to the
  current date regardless of which week/month is being browsed or which mode
  is active.
- **Both themes:** no hardcoded colors; verified in light and dark.
- **Accessibility:** each day button's accessible name is the full localized
  date (e.g. "mercredi 9 décembre 2026"), not just the day number; navigation
  buttons have explicit `aria-label`s ("Précédent"/"Suivant"); the mode
  toggle is an `role="group"` with an `aria-label`; reuses the existing
  dialog's focus handling.
- **Responsive:** the grid uses `repeat(7, 1fr)` and the same `nz-control-sm`
  touch-target rules as other `nz-icon-button`s, so it already respects the
  coarse-pointer 44px minimum; verified inside the existing dialog's
  scroll/width behavior at mobile widths.
- **Proposed shared API:** a generic `nz-calendar` component (week/month grid
  + navigation + "today" shortcut + density toggle), independent of any
  date-range/picker wrapper, so consuming apps don't each reimplement the
  Monday-first date grid.

Business-only layouts (the weekly meal-planner grid, the shopping checklist,
the calorie/weight trend charts) were intentionally not proposed as shared
components, per the integration guidance that business-specific
compositions do not require a shared component proposal.
