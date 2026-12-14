# Batch & Co design system inventory

Reviewed on 2026-12-12 against Batch & Co `ea4a2be`. The [local copy](src/nz/) uses
[Nicolabz bd12491](https://github.com/Diuxx/nicolabz-design-system/tree/bd12491).
The [upstream snapshot](https://github.com/Diuxx/nicolabz-design-system/tree/295631498e8ce6f4ebaac58d522baabbdc44e75f)
already covers some local additions. The actions below are proposals.

| Component | Next step |
| --- | --- |
| [Stepper](#stepper) | Propose a shared numeric control |
| [Calendar picker](#calendar-picker) | Integrate the upstream calendar |
| [Combobox](#combobox) | Propose a shared searchable selector |
| [Ingredient row](#ingredient-row) | Keep the recipe-specific composition local |
| [Button variants and warning badge](#button-variants-and-warning-badge) | Adopt shared variants and review row buttons |
| [Toast](#toast) | Review action support in the existing shared toast |
| [Photo picker](#photo-picker) | Keep local storage separate from the picker |
| [Glass tracker](#glass-tracker) | Keep the hydration rules local |
| [Stock controls](#stock-controls) | Evaluate segmented choices and quantity-unit input |

## Stepper

[stepper()](src/ui/components.js) renders a decimal input between two compact
icon buttons. [The step action](src/ui/app.js) clamps to the configured minimum
and emits input and change events. Recipes, meals, hydration and preferences use this control.

Share the labelled input, increment and decrement controls, configurable bounds
and step. Verify keyboard entry, fractional values and disabled states. Keep
portion limits, gram conversion and linked personal shares in [meals.js](src/ui/meals.js).
Buttons adjust servings by half a portion or one gram. Manual entry allows finer quantities.

## Calendar picker

[calendar()](src/ui/calendar.js) renders Monday-first week and month views,
previous and next controls, the selected day and a shortcut to today.
[app.js](src/ui/app.js) manages the dialog and selection.

Upstream [initializeCalendar()](https://github.com/Diuxx/nicolabz-design-system/blob/295631498e8ce6f4ebaac58d522baabbdc44e75f/src/calendar.js)
includes month and year selectors and date bounds. The [sync script](scripts/sync-design-system.mjs)
currently omits that module. Include it when updating the pinned copy, wire
the selected ISO date to the dialog and verify French labels, year changes
and the 1900–2199 range. Keep the [weekly meal planner](src/ui/planner.js) local.

## Combobox

[combo()](src/ui/components.js) separates the visible search field from the
submitted ID. [combobox.js](src/ui/combobox.js) handles accent-insensitive
multiword search, prefix ranking, up to 50 displayed options, keyboard navigation
and dynamically added options.

Share the selector with configurable labels, IDs and result limit. Associate the
input and listbox with unique IDs, expose the active option and distinguish
unresolved input from a cleared selection. Verify selection by keyboard and touch,
including repeated instances inside a dialog.

## Ingredient row

[foodLine()](src/ui/components.js) combines a combobox, quantity, unit and remove
button. [lineEditor() and readLines()](src/ui/dishes.js) create and collect rows
for both recipe editing and cooking. [app.js](src/ui/app.js) updates the unit.

Keep food IDs, units, inline creation and quantity validation in Batch & Co.
Consider sharing the compact input layout only if another application needs it.
Check long names, identical names with different units and partially filled rows
on a narrow screen.

## Button variants and warning badge

[buttonStyles and badgeStyles](src/ui/components.js) map local names to shared
controls and [application styles](src/style.css). Compare with the
[upstream styles](https://github.com/Diuxx/nicolabz-design-system/blob/295631498e8ce6f4ebaac58d522baabbdc44e75f/src/styles/components.css)
during the next update.

| Local treatment | Recommended handling |
| --- | --- |
| `plain` and `append` use `.app-ghost` | Adopt `.nz-button-ghost`. Preserve the compact icon sizing of `append`. |
| `item` uses `.app-row` | Evaluate a shared full-width action row with leading content and a trailing action indicator. |
| `.selected` and `.dashed` | Keep favorite and empty-slot behavior local. Expose toggle state to assistive technology. |
| `gold` uses `.app-badge-warning` | Adopt `.nz-badge-warning` after checking contrast in both themes. |

## Toast

[toast()](src/ui/app.js) replaces the current [status message](src/index.njk)
and hides it after 5.5 seconds. [Shopping actions](src/ui/shopping.js) can supply
an undo callback. The application checks the record revision before undoing.

The [vendored showToast()](src/nz/components.js) already supports dismissal,
variants and pausing on hover or focus. Evaluate an optional action button and
single-message replacement before migrating. Keep revision checks in Batch & Co.
Verify that a replaced message cannot undo a later purchase.

## Keeping this inventory current

When updating the pinned copy, compare each entry with the shared implementation.
Remove local styles only after checking affected screens and both themes. Update
or retire the entry in the same change. Keep local additions outside `src/nz/`.

## Photo picker

[Recipe photos](src/ui/photos.js) combine shared buttons and a control row
with native file and camera inputs, a preview, removal and status feedback.
A shared picker could expose file selection and clearing while leaving
compression, local persistence and save semantics to the application.

## Glass tracker

[Hydration](src/ui/hydration.js) composes a compact panel, buttons, a badge
and the shared local stepper with an integer increment. The interactive
SVG glasses show filled units and collapse to a progress bar for large
targets. Consider a reusable unit tracker with accessible labels, keyboard
controls, reduced motion and a compact layout. Keep volumes and dates local.

## Stock controls

The reserve dialog in [dishes.js](src/ui/dishes.js) composes native radio
buttons as segmented location choices and combines a number input with its
unit selector. The vendored system has radio and form controls but no matching
segmented selector or combined quantity-and-unit control.

Consider shared variants that retain native keyboard and form behavior,
visible focus, disabled states and responsive wrapping. Keep location names
and unit conversions in the application.
