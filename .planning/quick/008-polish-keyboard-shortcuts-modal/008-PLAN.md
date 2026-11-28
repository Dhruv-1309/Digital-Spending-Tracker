---
task: 008
name: Polish Keyboard Shortcuts Modal Scrollbar, Icon, and Keycaps
description: Tighten spacing and apply modal-scroll to eliminate harsh white scrollbar, replace ? icon with Lucide KeyboardIcon, split compound keycaps (N or +, Shift + Tab), and soften Got it button border
---

# Quick Task 008: Polish Keyboard Shortcuts Modal

## Objective
Polish `ShortcutsModal.tsx` without altering any shortcut bindings or locked `DESIGN.md` tokens: tighten vertical spacing and apply `.modal-scroll` so standard desktop viewports show zero scrollbar and smaller screens use the themed thin scrollbar, swap the header `?` icon for a Lucide `KeyboardIcon`, split compound keycaps (`N or +`, `Shift + Tab`) into individual `<kbd>` badges, and soften the `Got it` button border.

## Tasks

<task type="auto">
  <name>Add KeyboardIcon and update ShortcutsModal spacing, modal-scroll, keycaps, and Got it hairline</name>
  <files>
    apps/web/src/components/icons/KeyboardIcon.tsx,
    apps/web/src/components/icons/index.ts,
    apps/web/src/components/layout/ShortcutsModal.tsx
  </files>
  <action>
    Create KeyboardIcon.tsx and export it from icons/index.ts. Replace HelpCircleIcon with KeyboardIcon in ShortcutsModal header. Tighten modal padding/row spacing and apply modal-scroll + color-mix surface-2 row container + bg-black/60 backdrop-blur-sm scrim. Split N or + and Shift + Tab into individual <kbd> chips with muted "or" / "+" separators. Soften Got it button border to !border-line.
  </action>
  <verify>npm --workspace=@moneytracker/web run test -- src/test/shortcuts_and_persistence.test.tsx</verify>
  <done>ShortcutsModal renders with KeyboardIcon, split <kbd> badges, themed thin scrollbar, and softened Got it border.</done>
</task>

<task type="auto">
  <name>Expand shortcuts tests and verify live via ? across dark mode, light mode, and 390px mobile</name>
  <files>
    apps/web/src/test/shortcuts_and_persistence.test.tsx
  </files>
  <action>
    Add unit test assertions for split <kbd> badges (N, +, Shift, Tab), modal-scroll container, and Got it button dismissal. Run vitest, lint, build, and headless Chromium live verification opening ShortcutsModal with ? across dark mode, light mode, and 390px mobile—confirming zero desktop scrollbar, themed mobile scrollbar, crisp keycaps, Esc/Got it dismissal, and zero console errors.
  </action>
  <verify>npm --workspace=@moneytracker/web run test -- src/test/shortcuts_and_persistence.test.tsx src/test/a11y_axe.test.tsx src/test/app_shell.test.tsx && npm --workspace=@moneytracker/web run lint && npm --workspace=@moneytracker/web run build</verify>
  <done>All tests, lint, build, and live browser checks pass with zero console errors.</done>
</task>

---
*Created: 2026-11-28*
