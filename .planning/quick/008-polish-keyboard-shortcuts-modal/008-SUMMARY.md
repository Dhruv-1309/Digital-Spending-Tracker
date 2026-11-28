# Quick Task 008: Polish Keyboard Shortcuts Modal — Summary

**Executed:** 2026-11-28
**Status:** Complete

## What Was Done
1. **Eliminated Harsh White Scrollbar (`ShortcutsModal.tsx`)**:
   - Tightened modal vertical padding and row spacing (`p-5 space-y-4`, `pb-3`, `space-y-3.5 max-h-[68vh]`, `space-y-1.5`, `py-1.5`) so all 3 shortcut groups (11 rows) fit cleanly without triggering a scrollbar on standard desktop viewports (`1280×800`).
   - Added `.modal-scroll` from `apps/web/src/index.css` to the scrollable container so shorter screens get thin, themed scrollbars (`color-scheme: dark` and `--line-strong` thumb in dark mode) instead of a stark white native Windows scrollbar.
   - Replaced broken `bg-ink/40` / `bg-surface-2/40` Tailwind v3 opacity utilities on hex CSS variables with `bg-black/60 backdrop-blur-sm` and `bg-[color-mix(in_srgb,var(--surface-2)_50%,var(--surface))]`.

2. **Header Icon, Split Keycaps & Got it Hairline (`KeyboardIcon.tsx`, `icons/index.ts`, `ShortcutsModal.tsx`)**:
   - Created `apps/web/src/components/icons/KeyboardIcon.tsx` (Lucide `Keyboard` SVG paths) and exported it from `apps/web/src/components/icons/index.ts`.
   - Replaced `HelpCircleIcon` in the `ShortcutsModal` header with `KeyboardIcon` inside the muted emerald badge (`bg-accent-tint text-accent`).
   - Refactored `ShortcutItem` to render `keys: string[]` with optional `'or'` / `'+'` separators so `N or +` renders `<kbd>N</kbd> or <kbd>+</kbd>` and `Shift + Tab` renders `<kbd>Shift</kbd> + <kbd>Tab</kbd>`, using `rounded-chip` and `shadow-1`.
   - Softened the **Got it** button border with `!border-line` (`#E6DFD3` light / `#3D3630` dark).

3. **Tests (`shortcuts_and_persistence.test.tsx`)**:
   - Expanded `apps/web/src/test/shortcuts_and_persistence.test.tsx` to assert split `<kbd>` badges (`N`, `+`, `Shift`, `Tab`), absence of compound `'N or +'` / `'Shift + Tab'` `<kbd>` strings, `.modal-scroll` presence, and dismissal via **Got it** and `Escape`.

## Files Modified
| File | Action | Description |
|------|--------|-------------|
| `apps/web/src/components/icons/KeyboardIcon.tsx` | Created | Lucide `Keyboard` SVG icon component |
| `apps/web/src/components/icons/index.ts` | Modified | Exported `KeyboardIcon` |
| `apps/web/src/components/layout/ShortcutsModal.tsx` | Modified | Tightened spacing, applied `.modal-scroll`, swapped to `KeyboardIcon`, split compound keycaps, softened `Got it` border |
| `apps/web/src/test/shortcuts_and_persistence.test.tsx` | Modified | Added assertions for split keycaps, `.modal-scroll`, and `Got it` dismissal |

## Verification
- `npm --workspace=@moneytracker/web run test -- src/test/shortcuts_and_persistence.test.tsx src/test/a11y_axe.test.tsx src/test/app_shell.test.tsx`: 3/3 files, 49/49 tests passed.
- `npm --workspace=@moneytracker/web run lint`: Passed with 0 errors (64 pre-existing warnings).
- `npm --workspace=@moneytracker/web run build`: `tsc -b && vite build` succeeded cleanly.
- Headless Chromium live verification inside demo session opening via `?` and `#shortcutsBtn` across desktop light (`1280×800`), desktop dark (`1280×800`), and `390×844` mobile (dark & light): confirmed zero scrollbar on desktop (`scrollHeight === clientHeight === 484`) and mobile (`494`), `.modal-scroll` `colorScheme: dark` + `scrollbarWidth: thin`, split `<kbd>` badges, softened `--line` border on `Got it`, clean dismissal via `Got it` and `Escape`, zero horizontal overflow, and zero console/page errors.

---
*Completed: 2026-11-28*
