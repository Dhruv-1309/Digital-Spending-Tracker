# MoneyTracker Design System (`DESIGN.md`)

This document locks the design tokens, surface architecture, spacing, border radii, typography, and dark-mode variables verified on the MoneyTracker login experience (`apps/web/src/components/auth/AuthModal.tsx`) and defined in `apps/web/src/styles/tokens.css`, `apps/web/src/index.css`, and `apps/web/tailwind.config.js`.

---

## 1. Token Architecture

MoneyTracker uses a three-layer CSS custom property system:

1. **Primitive / Core Palette**: Raw hex and OKLCH values on `:root` (`--bg`, `--surface`, `--ink`, `--space-*`, `--radius-*`, `--font-*`).
2. **Semantic Tokens**: Purpose-based aliases (`--accent`, `--income`, `--warning`, `--danger`, and `--auth-*` for the botanical pine & forest-charcoal login surface), overridden under `[data-theme="dark"], :root.dark`.
3. **Component Tokens & Scopes**: Component-level bindings such as `#authModal` (which scopes `--accent: var(--auth-accent)` and `--accent-tint: var(--auth-accent-tint)`), `.auth-btn-primary`, `--focus-ring`, and `--auth-card-max-width`.

Components never hardcode raw hex values; they reference CSS variables or Tailwind theme aliases mapped in `apps/web/tailwind.config.js`.

---

## 2. Colors & Surface Tokens

### 2.1 Core App Surfaces & Ink

| Token | Light Mode (`:root`) | Dark Mode (`[data-theme="dark"], :root.dark`) | Usage |
| --- | --- | --- | --- |
| `--bg` | `#FAF7F2` | `#141210` | Page & app canvas background (warm parchment / deep espresso) |
| `--surface` | `#FFFFFF` | `#1E1A17` | Primary cards, form panel, inputs, modals |
| `--surface-2` | `#F3EEE6` | `#2B2622` | Secondary containers (password strength box, reset panel, disabled inputs) |
| `--line` | `#E6DFD3` | `#3D3630` | Default borders, dividers, footer top border |
| `--line-strong` | `#D3C9B9` | `#70675D` | Input borders, secondary button borders (`Continue with Google`, >= 3.1:1 on `--surface`) |
| `--ink` | `#1F1B16` | `#F7F4EE` | Primary headings, labels, input text |
| `--ink-2` | `#5C554B` | `#C4BCB1` | Subtitles, secondary body copy, legal links |
| `--ink-3` | `#766E62` | `#948A7D` | Placeholders, captions, quiet footer text |
| `--accent` | `#2A4FD6` | `#5D7FF2` | Global interactive accent (overridden to `--auth-accent` inside `#authModal`) |
| `--accent-tint` | `#E6EBFB` | `#1F284D` | Selected tint background |
| `--income` | `#2E7D5B` | `#3E9E73` | Positive financial indicators |
| `--income-tint` | `#E4F2EA` | `#163626` | Success alert background |
| `--warning` | `#9A6700` | `#D99B26` | Medium password strength / warning icon |
| `--warning-tint` | `#F6E8C8` | `#3D2B09` | Warning banner background |
| `--danger` | `#B3261E` | `#E8564D` | Validation errors, invalid input border, weak password |
| `--danger-tint` | `#F8E1DE` | `#421815` | Error alert banner background |

### 2.2 Auth Surface Semantic Palette (OKLCH, WCAG AA >= 4.5:1)

The login split-card pairs a deep forest-charcoal brand panel on the left with a crisp form surface on the right, using botanical pine for primary actions and focus rings.

| Token | Light Mode (`:root`) | Dark Mode (`[data-theme="dark"], :root.dark`) | Contrast / Usage |
| --- | --- | --- | --- |
| `--auth-brand-bg` | `oklch(0.245 0.026 160)` (`#15241C`) | `oklch(0.225 0.024 160)` (`#121F18`) | Left brand panel base fill |
| `--auth-brand-wave-1` | `oklch(0.285 0.03 158)` (`#1D2F24`) | `oklch(0.265 0.028 158)` (`#192920`) | Contour wave layer 1 |
| `--auth-brand-wave-2` | `oklch(0.215 0.024 162)` (`#0F1D16`) | `oklch(0.195 0.02 162)` (`#0C1812`) | Contour wave layer 2 |
| `--auth-brand-border` | `oklch(0.35 0.025 160)` (`#2F3F36`) | `oklch(0.33 0.024 160)` (`#2B3931`) | Panel divider, ledger preview & pillar borders |
| `--auth-brand-ink` | `oklch(0.965 0.008 88)` (`#F6F3ED`) | `oklch(0.96 0.008 88)` (`#F4F2EC`) | Primary text on brand panel (14.5:1 light / 15.1:1 dark) |
| `--auth-brand-ink-muted` | `oklch(0.81 0.018 152)` (`#B9C4BB`) | `oklch(0.79 0.018 152)` (`#B2BEB5`) | Secondary copy on brand panel (9.0:1 light / 8.9:1 dark) |
| `--auth-brand-icon` | `oklch(0.75 0.095 156)` (`#7AC095`) | `oklch(0.75 0.095 156)` (`#7AC095`) | Checkmarks & positive INR amount (7.5:1 light / 8.0:1 dark) |
| `--auth-brand-mark-bg` | `oklch(0.35 0.062 160)` (`#18442F`) | `oklch(0.33 0.058 160)` (`#153E2B`) | Brand wallet icon badge background (9.9:1 / 10.6:1 with brand-ink) |
| `--auth-brand-card-bg` | `oklch(0.285 0.030 160)` (`#1D2F25`) | `oklch(0.265 0.028 160)` (`#192A21`) | Sample INR ledger preview card background |
| `--auth-accent` | `oklch(0.41 0.088 160)` (`#0B5939`) | `oklch(0.73 0.095 158)` (`#72BA91`) | Primary CTA fill (`.auth-btn-primary`), `#authModal` `--accent` |
| `--auth-accent-hover` | `oklch(0.355 0.072 160)` (`#0E472E`) | `oklch(0.78 0.095 158)` (`#81CAA0`) | Primary CTA hover fill |
| `--auth-accent-ink` | `oklch(0.985 0.004 90)` (`#FBFAF7`) | `oklch(0.18 0.024 160)` (`#08150E`) | Primary CTA label & spinner (8.1:1 light / 8.2:1 dark) |
| `--auth-accent-tint` | `oklch(0.945 0.022 158)` (`#E1F2E7`) | `oklch(0.27 0.036 160)` (`#162C20`) | Redirect notice banner background (14.7:1 / 13.5:1 with `--ink`) |
| `--auth-link` | `oklch(0.40 0.088 160)` (`#055637`) | `oklch(0.76 0.09 158)` (`#7FC39B`) | High-contrast pine text on `--surface` / `--surface-2` (8.8:1 / 8.4:1) |
| `--auth-focus-ring` | `oklch(0.41 0.088 160)` | `oklch(0.73 0.095 158)` | Focus-visible outline & ring color inside `#authModal` |

---

## 3. Spacing & Layout Tokens

All spacing follows a `4px` base grid:

| Token | Value | Usage |
| --- | --- | --- |
| `--space-1` | `4px` | Micro gaps (`gap-1`) |
| `--space-2` | `8px` | Tight gaps (`gap-2`, `py-2`) |
| `--space-3` | `12px` | Compact spacing (`gap-3`, `p-3`, `pb-3`) |
| `--space-4` | `16px` | Standard padding & mobile gutter (`p-4`, `mt-4`) |
| `--space-6` | `24px` | Section spacing & desktop gutter (`p-6`, `mt-6`) |
| `--space-8` | `32px` | Large section spacing |
| `--space-12` | `48px` | Major vertical rhythm |
| `--space-16` | `64px` | Page-level spacing |
| `--gutter-mobile` | `16px` | Outer horizontal padding on viewports `< 640px` (`px-4`) |
| `--gutter-desktop` | `24px` | Outer horizontal padding on viewports `>= 640px` (`sm:px-6`) |
| `--content-max-width` | `1200px` | Main application shell max-width |
| `--auth-card-max-width` | `960px` | Split-layout auth card, theme bar, and website footer max-width |
| `--auth-form-max-width` | `360px` | Auth form column max-width inside the right panel |

**Login Page Responsive Breakpoints & Touch Targets**:
- Mobile (`390px`): Brand panel collapses to compact header + 2 assurance pills (`Zero trackers`, `On-device privacy`), keeping the form heading, Google button, email input, and primary CTA visible above the fold.
- Desktop (`>= 768px` / `md:`): 50/50 split card (`md:w-1/2`) with 2-row INR ledger preview and 3 privacy/paise/offline pillars.
- Interactive controls (`Button` `lg`, `TextInput`, theme toggle, `Forgot password?`, footer links) enforce `min-h-[44px]` (`44px` height).

---

## 4. Border Radii & Elevation

### 4.1 Border Radii

| Token | Value | Tailwind Alias | Usage |
| --- | --- | --- | --- |
| `--radius-chip` | `6px` | `rounded-chip` | Inline focus-ring wrappers (`Forgot password?`, `togglePassword`) |
| `--radius-input` | `10px` | `rounded-input` | Form text inputs (`#authEmail`, `#authPassword`, `#resetEmailInput`) |
| `--radius-btn` | `10px` | `rounded-btn` | Buttons, theme toggle, brand mark badge, ledger preview card, alert boxes |
| `--radius-card` | `16px` | `rounded-card` | Split-layout auth card (`<main>`) |
| `--radius-modal` | `16px` | `rounded-modal` | Dialogs & modals |
| `--radius-pill` | `999px` | `rounded-pill` | Strength indicator segments & pill badges |

### 4.2 Shadows & Focus Ring

| Token | Light Mode | Dark Mode | Usage |
| --- | --- | --- | --- |
| `--shadow-1` | `0 1px 2px rgba(60, 40, 20, 0.06), 0 1px 1px rgba(60, 40, 20, 0.04)` | `0 1px 2px rgba(0, 0, 0, 0.4), 0 1px 1px rgba(0, 0, 0, 0.2)` | Theme toggle, buttons, brand badge |
| `--shadow-2` | `0 4px 12px rgba(60, 40, 20, 0.08), 0 1px 2px rgba(60, 40, 20, 0.06)` | `0 4px 12px rgba(0, 0, 0, 0.5), 0 1px 2px rgba(0, 0, 0, 0.3)` | Split auth card elevation, button hover |
| `--shadow-3` | `0 16px 40px rgba(60, 40, 20, 0.14), 0 2px 6px rgba(60, 40, 20, 0.08)` | `0 16px 40px rgba(0, 0, 0, 0.7), 0 2px 6px rgba(0, 0, 0, 0.4)` | Overlay modals |
| `--focus-ring` | `0 0 0 2px var(--surface), 0 0 0 4px var(--accent)` | `0 0 0 2px var(--surface), 0 0 0 4px var(--accent)` | Keyboard `:focus-visible` indicator |

---

## 5. Typography

All fonts are self-hosted WOFF2 (`font-display: swap`) with zero external font CDN requests:

- **`--font-display`**: `'Bricolage Grotesque', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif` (Weight `600`)
- **`--font-body`**: `'Instrument Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif` (Weights `400`, `500`, `600`)
- **Tabular figures**: `.tabular-nums` (`font-variant-numeric: tabular-nums`) on currency amounts (`+₹85,000.00`, `-₹1,450.00`).

### Type Scale

| Token | Size | Line Height | Usage |
| --- | --- | --- | --- |
| `--text-caption` / `--leading-caption` | `0.75rem` (`12px`) | `1rem` (`16px`) | Legal footer, website footer, password hints, assurances |
| `--text-body-sm` / `--leading-body-sm` | `0.875rem` (`14px`) | `1.25rem` (`20px`) | Form labels, inputs, buttons, subtitles |
| `--text-body` / `--leading-body` | `1rem` (`16px`) | `1.5rem` (`24px`) | Default body copy |
| `--text-section-title` / `--leading-section-title` | `1.25rem` (`20px`) | `1.75rem` (`28px`) | Brand wordmark (`MoneyTracker`), mobile headings |
| `--text-page-title` / `--leading-page-title` | `1.75rem` (`28px`) | `2.25rem` (`36px`) | Page titles (auth desktop `h1` uses `26px` / `1.2` tracking `-0.025em`) |
| `--text-hero` / `--leading-hero` | `3rem` (`48px`) | `3.25rem` (`52px`) | Desktop hero figures |
| `--text-hero-mobile` / `--leading-hero-mobile` | `2.25rem` (`36px`) | `2.5rem` (`40px`) | Mobile hero figures |

---

## 6. Motion & Reduced Motion

- **Durations**: `--dur-fast: 120ms`, `--dur-base: 200ms`, `--dur-slow: 320ms`, `--dur-chart: 600ms`.
- **Easings**: `--ease-standard: cubic-bezier(0.2, 0, 0, 1)`, `--ease-out: cubic-bezier(0.16, 1, 0.3, 1)`, `--ease-in: cubic-bezier(0.4, 0, 1, 1)`.
- **Reduced Motion**: `@media (prefers-reduced-motion: reduce)` disables transforms, staggers, and keyframe loops while keeping `120ms` opacity/color transitions.
