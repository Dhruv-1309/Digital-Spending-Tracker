# Quick Task 007: Polish Send Feedback Modal — Summary

**Executed:** 2026-11-28
**Status:** Complete

## What Was Done
1. **Configurable Support Email & Subtitle (`FeedbackModal.tsx`, `.env.example`)**:
   - Configured `CONTACT_EMAIL` via `import.meta.env.VITE_SUPPORT_EMAIL` with fallback `'support@pocketlog.app'` and documented `VITE_SUPPORT_EMAIL` in `apps/web/.env.example`.
   - Updated the modal subtitle from `"Direct line to our engineering team at ..."` to `"Direct line to PocketLog support at ..."`.

2. **Copy Icon, 2-Second Copied State & Custom Checkbox (`CopyIcon.tsx`, `icons/index.ts`, `FeedbackModal.tsx`)**:
   - Created `apps/web/src/components/icons/CopyIcon.tsx` (Lucide `Copy` paths) and exported it from `apps/web/src/components/icons/index.ts`.
   - Replaced `SparklesIcon` next to `Copy Text` with `CopyIcon`, showing `CheckIcon` (`text-income`) + `"Copied"` for `2000ms` with timer cleanup on close/unmount.
   - Styled the `Include anonymous system diagnostics` `<input type="checkbox">` using `appearance-none` with `border-line-strong`, `checked:bg-accent checked:border-accent`, and a `CheckIcon` (`--accent-ink`) overlay so it uses the Forest Pine / Mint accent instead of browser-default blue.

3. **Defaults, Active Category Tab & Button Contrast (`FeedbackModal.tsx`)**:
   - Changed initial sentiment state from `'positive'` to `''` (unselected by default), allowed toggling sentiment pills off, added `aria-pressed`, and reset category/sentiment on close.
   - Styled the active Category tab with `bg-[color-mix(in_srgb,var(--accent-tint)_65%,var(--surface))]` and `border-[color-mix(in_srgb,var(--accent)_24%,var(--line))]` to remove any stark white outline.
   - Added crisp disabled surface/text contrast (`!opacity-100 !bg-surface-2 !text-ink-2 !border-line !shadow-none`) on `Send Email` when empty, while keeping `bg-accent text-[var(--accent-ink)]` when enabled.

4. **Tests (`feedback_modal.test.tsx`)**:
   - Updated `apps/web/src/test/feedback_modal.test.tsx` to cover `"Direct line to PocketLog support at"`, unselected-by-default sentiment pills + toggle behavior, `"Copied"` confirmation text, diagnostics checkbox toggle, and `mailto:` submission.

## Files Modified
| File | Action | Description |
|------|--------|-------------|
| `apps/web/src/components/icons/CopyIcon.tsx` | Created | Lucide `Copy` SVG icon component |
| `apps/web/src/components/icons/index.ts` | Modified | Exported `CopyIcon` |
| `apps/web/.env.example` | Modified | Documented optional `VITE_SUPPORT_EMAIL` |
| `apps/web/src/components/common/FeedbackModal.tsx` | Modified | Configured support email, `CopyIcon` + 2s `Copied`, custom checkbox, unselected sentiment default, category/button token polish |
| `apps/web/src/test/feedback_modal.test.tsx` | Modified | Expanded assertions for new defaults, copy state, and subtitle |

## Verification
- `npm --workspace=@moneytracker/web run test -- src/test/feedback_modal.test.tsx src/test/a11y_axe.test.tsx src/test/app_shell.test.tsx`: 3/3 files, 52/52 tests passed.
- `npm --workspace=@moneytracker/web run lint`: Passed with 0 errors (64 pre-existing warnings).
- `npm --workspace=@moneytracker/web run build`: `tsc -b && vite build` succeeded cleanly.
- Headless Chromium live verification inside demo session across desktop light (`1280x800`), desktop dark (`1280x800`), and `390x844` mobile (dark & light): verified unselected sentiment pills, softened active `Feedback` tab border/tint, custom Forest Pine / Mint diagnostics checkbox, diagnostics uncheck/recheck, `Copy Text` → `Copied` → `Copy Text` 2-second cycle, `mailto:support@pocketlog.app` submission closing modal cleanly, zero horizontal overflow, and zero console/page errors.

---
*Completed: 2026-11-28*
