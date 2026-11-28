# Quick Task 006: Polish Help & Knowledge Base Page Copy and Tokens — Summary

**Executed:** 2026-11-28
**Status:** Complete

## What Was Done
1. **Reconciled Trash Retention Window (`30 Days`)**:
   - Verified in `packages/shared/src/calculations/trash.ts` (`TRASH_RETENTION_DAYS = 30`), `apps/api/src/repositories/transactionRepository.ts` (`listTrash` filters `deletedAt >= thirtyDaysAgo`), and `apps/web/src/components/transactions/TrashModal.tsx` (`Transactions remain here for 30 days before permanent purging`) that user-visible Trash recovery is **30 days** (while `tombstoneRetentionDays = 90` in `apps/api/src/jobs/scheduler.ts` is solely for backend sync tombstone cleanup).
   - Updated `HelpPage.tsx` (`Privacy-First Architecture, Encrypted Backups & 30-Day Recovery` and `Recoverable Soft-Delete (30-Day Trash)`) so `/help`, `/terms`, and `/privacy` all consistently state **30 days**.

2. **Header Theme Toggle & Surface Token Fix (`HelpPage.tsx`)**:
   - Replaced invalid `bg-canvas` with `bg-bg` and `transition-colors duration-200`.
   - Added the dark/light theme toggle (`useTheme` + `SunIcon`/`MoonIcon`) next to **Back to App** to match `LegalLayout.tsx` (`/terms` and `/privacy`).

3. **Softened Callout Borders & Synced Security Accordion (`HelpPage.tsx`)**:
   - Replaced broken Tailwind opacity/hardcoded color classes on `1. Intra-Month Future Entries`, `2. Future-Month Entries`, `3. Scheduling vs. Manual Forward Entries`, `4. Retroactive (Past-Dated) Entries`, the 3-card budget status grid (`On Track`, `Near Limit`, `At Limit / Over Budget`), active topic pills (`bg-accent text-accent-ink`), and warning badges (`bg-warning-tint text-warning`) with locked `DESIGN.md` semantic and `color-mix` tokens.
   - Expanded the Security accordion to cover **Client-Side AES-256-GCM Encrypted Backups** (PBKDF2 100,000 iterations, non-recoverable passphrases), **15-Day Persistent Sessions & Optional 2FA (TOTP)**, offline-first IndexedDB persistence, **30-Day Trash**, and 6-second undo toast.

4. **User-Facing Bottom CTA (`HelpPage.tsx`)**:
   - Replaced `"Looking for User Guides or System Runbooks?"` / repository doc copy with `"Still have questions?"` and inline links to `/privacy` and `/terms` alongside **Return to Dashboard**.

5. **Tests (`help_page.test.tsx`)**:
   - Updated `apps/web/src/test/help_page.test.tsx` to verify the header theme toggle, 30-day Trash retention (and absence of 90-day / System Runbooks copy), 15-day sessions, optional 2FA (TOTP), unrecoverable passphrases, and `/privacy` + `/terms` bottom CTA links.

## Files Modified
| File | Action | Description |
|------|--------|-------------|
| `apps/web/src/components/help/HelpPage.tsx` | Modified | Added theme toggle, reconciled 30-day Trash, updated security accordion, replaced dev CTA copy, softened callout borders |
| `apps/web/src/test/help_page.test.tsx` | Modified | Added assertions for theme toggle, 30-day Trash, 15-day sessions, 2FA, and bottom CTA links |

## Verification
- `npm --workspace=@moneytracker/web run test -- src/test/help_page.test.tsx src/test/legal_routes.test.tsx src/test/route_focus_and_title.test.tsx src/test/a11y_axe.test.tsx`: 4/4 files, 46/46 tests passed.
- `npm --workspace=@moneytracker/web run lint`: Passed with 0 errors (64 pre-existing warnings).
- `npm --workspace=@moneytracker/web run build`: `tsc -b && vite build` succeeded cleanly.
- Headless Chromium live verification on `http://localhost:5183/help` across desktop light (`1280x800`), desktop dark (`1280x800`), and `390x844` mobile (dark & light): expanded all 8 accordions, confirmed soft `color-mix` callout borders/tints, tested topic pills (`Privacy & Security` -> 1 item, `All Topics` -> 8 items) and search (`2fa` -> 1 item, clear -> 8 items), confirmed zero horizontal overflow, clean `Back to App` routing to `/`, and zero console/page errors.

---
*Completed: 2026-11-28*
