# Batch & Co design system inventory

Reviewed on 2026-12-26. The [vendored copy](src/nz/) uses
[Nicolabz 4eb539f](https://github.com/Diuxx/nicolabz-design-system/tree/4eb539f)
from the `feature/cortex-alignment` branch.

The components below do not exist in the design system. Batch & Co implements them
locally with its tokens, in [style.css](src/style.css) and [src/ui](src/ui/).
Business rules, storage and French labels stay in the application.

## Components to integrate

| Component | Local implementation | Shared scope to consider |
| --- | --- | --- |
| Period navigator | `dates()` in [components.js](src/ui/components.js), `.period-nav` | Previous and next buttons around a button that opens the calendar. Day and week labels. |
| Avatar | `avatar()` in [components.js](src/ui/components.js), `.avatar` | Picture with an initial as fallback, two sizes. |
| Media thumbnail | `.catalog-thumbnail`, `.dish-icon`, `[data-cover]` | Square image or cover with an icon as fallback. |
| Dialog with pinned header and footer | `modal()` in [app.js](src/ui/app.js), `.modal` | Scrolling body in `.nz-dialog-sheet`, with the title and actions always visible. |
| Weekly planner | [planner.js](src/ui/planner.js), `.planner`, `.week-row`, `.slot-add` | Day rows with two slots, stacked on mobile, and a dashed empty slot. |
| Item and quantity line | `foodLine()` in [components.js](src/ui/components.js), `.food-line`, `.food-field` | Combobox, number and unit in one field, with a remove button. |
| Unit tracker | [hydration.js](src/ui/hydration.js), `.water-glasses` | Row of toggle units, with a progress bar for large targets. |
| Sortable rows and destination tiles | [storage.js](src/ui/storage.js), `.storage-row`, `.place-tiles`, `.place-tile` | Drag handle, multiple selection and drop targets that also work by touch and keyboard. |
| Numbered steps | `.steps` | Ordered list with number markers. |
| Animated seasonal background | [src/ui/background](src/ui/background/), `#background` | Canvas scenes for the seasons and events, ported from Cortex. Both applications now hold a copy of the calendar and drawings. |
| Animated scene card | [landscape.js](src/ui/landscape.js), `.landscape`, `.day-scene` | `.nz-scene` with the Pécule landscape: swaying trees, flying birds and a sun that follows a progress value. The shared `landscape.svg` is static. Pécule and Batch & Co now hold a copy of the animations. |
| Illustrated profile card | [settings.js](src/ui/settings.js), `.profile-card` | Action card with a decorative image. |

## Gaps in existing components

| Component | Gap handled locally |
| --- | --- |
| Save bar | No offset above the mobile navigation. |
| Combobox | The list is clipped in a scrolling dialog. Web Awesome's popup positions it. |
| Navigation list | No danger variant for an item. |
| Brand mark | No variant without a tile for an illustrated or animated logo. |
| Check toggle | Only the control is clickable, not the full row. |

## Now covered by the design system

Stepper, calendar, combobox, button variants, warning badge, toast with an action,
photo drop zone, segmented control and input group. Their local styles were removed.

## Keeping this inventory current

When updating the vendored copy, compare each entry with the shared implementation.
Remove local styles only after checking affected screens and both themes, and retire
the entry in the same change. Keep local additions outside `src/nz/`.
