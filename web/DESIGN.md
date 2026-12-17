# Material 3 Expressive UI

The web UI is a Svelte + Tailwind + daisyUI app dressed as a Material 3
Expressive product. daisyUI still provides layout classes and themes, while
the interactive controls come from Google's own Material Web components.

## Real Material components

- **`@material/web` 2.5.0** is a dependency. Its `labs/gb` tree is the M3
  Expressive implementation: buttons, icon buttons, switches, checkboxes,
  cards, menus, badges, the FAB and more. The app uses the gb button/icon-button
  styles plus `<md-gb-switch>`, `<md-gb-checkbox>`, `<md-gb-card>`,
  `<md-gb-badge>` and `<md-gb-fab>` (the dashboard edit action).
- **`<md-slider>`** comes from the base `@material/web` slider,
  **`<md-assist-chip>`** is the header metadata chip and the "What's new"
  action, and **`<md-dialog>`** from the base package is the shell for the
  Settings, Logs and announcement dialogs.
- **Segmented controls** (fan mode, power profile) are
  `<md-outlined-segmented-button-set>` with
  `<md-outlined-segmented-button>` children; `<md-linear-progress>` and
  `<md-divider>` replace the calibration progress bar and section dividers.
  The inline profile-rename input stays a native input: it is a borderless
  edit affordance inside a menu row, not a standalone field.
- **Version status** in Settings is an M3 badge dot plus a label, not a
  daisyUI badge: `md-gb-badge` is Material's dot/count badge (it has no label
  variant), so the coloured dot carries the warning/success/neutral meaning
  and the text stays plain. The actionable "What's new" item is a real
  `<md-assist-chip>`.
- **`<md-outlined-select>`** with `<md-select-option>` is used for every select
  field (dashboard control, framework_tool version, fan auto-switch). Options
  must provide their label as slotted `<div slot="headline">` content; the
  headline attribute alone does not render. Options that load asynchronously
  also set `selected` on the matching option, because the select's `value`
  setter runs before the options exist.
- **Menus**: the MultiSelect, FanProfileMenu and fan-scope popups are real
  `<md-gb-menu>` popovers (CSS anchor positioning,
  `showPopover()`/`hidePopover()`). MultiSelect and fan-scope rows are
  `<md-gb-menu-item>`; FanProfileMenu keeps its custom drag/rename rows slotted
  inside the menu surface.
- The MultiSelect trigger keeps a small daisyUI pill for each selected sensor:
  it lives inside a `<button>`, so it cannot itself be a Material chip.
- **`labs/gb/styles/m3.css`** supplies the official M3 system tokens
  (typescale, shape, elevation, motion). The app only overrides the colour
  roles, bridging them to the active daisyUI theme in `app.css`.
- daisyUI's component CSS is unlayered, so `scripts/gen-vendor.cjs` vendors the
  gb button and icon-button stylesheets (Apache-2.0) into
  `src/lib/m3-vendor.css` with their cascade layers removed. Regenerate with
  `npm run gen:vendor` after upgrading `@material/web`.

## Where things live

| File                                  | Role                                                                                  |
| ------------------------------------- | ------------------------------------------------------------------------------------- |
| `src/app.css`                         | M3 token layer, colour-role mapping, Material component overrides, small helpers      |
| `src/lib/m3-vendor.css`               | Generated gb button/icon-button styles (do not edit)                                  |
| `scripts/gen-vendor.cjs`              | Regenerates `m3-vendor.css` from `@material/web`                                      |
| `theme.config.js`                     | daisyUI themes (Light/Dark are M3 tonal palettes; the rest are expressive alternates) |
| `src/lib/themes.ts`                   | Theme preference (`system`/`light`/`dark`/…) and system-theme listener                |
| `index.html`                          | Roboto Flex / Inter font loading                                                      |
| `src/components/SettingsModal.svelte` | Live theme-preview picker                                                             |

## Colour

Every daisyUI theme exposes OKLCH channels (`--p`, `--b1`, `--bc`, …). The
`[data-theme]` block in `app.css` turns those into M3 roles:

- `--md-primary`, `--md-on-primary`, `--md-primary-container`, …
- `--md-secondary`, `--md-tertiary`, `--md-error`, `--md-success`, …
- `--md-surface`, `--md-surface-container[-low|-high|-highest]`,
  `--md-on-surface`, `--md-on-surface-variant`, `--md-outline[-variant]`

Because the roles are derived rather than hard-coded, adding a theme to
`THEME_COLORS` in `theme.config.js` automatically gives it the M3 treatment.
Prefer the semantic classes (`md-surface-high`, `md-selected`, `btn-tonal`,
`md-chip`) over one-off colours.

## Shape, elevation, motion

Tokens in `:root`:

- Shape: `--md-corner-xs` (4px) … `--md-corner-xl` (28px), `--md-corner-full`
- Elevation: `--md-elev-0` … `--md-elev-5`
- Motion: `--md-ease-standard|decelerate|accelerate|emphasized|expressive|spring`
  and `--md-dur-short|medium|long|expressive`

Use the expressive/spring easings for interactive feedback and the standard
easings for layout changes. Everything is disabled under
`prefers-reduced-motion: reduce`.

## Component conventions

- **Buttons**: `.btn` is a pill. Variants: `.btn-primary` (filled),
  `.btn-tonal`, `.btn-elevated`, `.btn-outlined`, `.btn-ghost` (text).
- **Cards**: 28px corners, 1px outline through `surface-border`. Small nested
  cards use `bg-base-200` inside a `bg-base-100` panel.
- **Dialogs**: Material `<md-dialog>` shells for Settings, Logs, the
  announcement, calibration and the blocking version-mismatch gate. Both
  blocking flows prevent `cancel`, so Escape and scrim clicks do nothing.
  Calibration's component event is named `cancelled` so it cannot collide with
  the dialog's own `cancel` DOM event.
- **Fields**: `<md-outlined-text-field>` for real fields; `<md-gb-switch>` for
  on/off settings and `<md-gb-checkbox>` for list selection.
- **Slider**: `<md-slider>` with primary for the filled track and handle.
- **Charts**: SVG series use `stroke-linecap="round"` so lines stay soft.

Component overrides live _outside_ `@layer components` on purpose: they must
win over daisyUI's component layer, while Tailwind utilities can still be used
for deliberate one-offs.

## Known trade-offs

- The theme list is still daisyUI-driven; "Light" and "Dark" are the M3
  reference schemes and the other themes keep their own colour identity while
  inheriting M3 shape and motion.
- The header RAM readout snaps to 8 GB module increments because firmware
  reserves part of the installed memory.
