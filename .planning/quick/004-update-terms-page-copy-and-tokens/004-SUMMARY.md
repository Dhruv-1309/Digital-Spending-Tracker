# Quick Task 004: Update Terms Page Copy, Taglines, and Callout Tokens — Summary

**Executed:** 2026-11-28
**Status:** Complete

## What Was Done
1. **Sync Tagline & Navigation Consistency (`LegalLayout.tsx`, `HelpPage.tsx`)**:
   - Updated the header and footer tagline in `apps/web/src/components/legal/LegalLayout.tsx` (shared by `/terms`, `/privacy`, `/about`, and `/accessibility`) from `"Track daily. Spend clearly."` to `"Every rupee, accounted for."`.
   - Aligned footer links across `LegalLayout.tsx` and `apps/web/src/components/help/HelpPage.tsx` (`About • Terms • Privacy • Accessibility • Help`) with `© {year} PocketLog · Every rupee, accounted for.`.

2. **Terms & Conditions Copy Accuracy (`TermsPage.tsx`)**:
   - **Summary in Plain English**: Removed phantom `"friend-sharing"` and `"spamming others"` references; replaced with concise copy covering INR (`₹`) tracking, recurring bills, `"as-is"` availability, data ownership, account/passphrase responsibility, and account deletion.
   - **Section 1 (Personal Project & "As-Is" Availability)**: Preserved `"as-is"` and `"Not Financial Advice"` disclosures and updated backup export copy to mention both CSV exports and passphrase-encrypted JSON backups.
   - **Section 2 (Your Account, Sessions & What You Log)**: Kept **No Banking Credentials** and **Accurate Entries & Math**, and added **Sessions & Security** (15-day session persistence, shared-device sign-out, password & 2FA authenticator responsibility) and **Encrypted Backups & CSV Imports** (client-side encryption with non-recoverable passphrases, user review of imported bank statement CSVs).
   - **Section 3 (Acceptable Use & Security)**: Replaced `"Friend-Sharing & Anti-Spam Rules"` with `"Acceptable Use & Security"`, prohibiting API abuse/scraping, bypassing rate limits or bot protection, impersonation, and uploading malicious/crafted files.
   - **Section 4 (Account Deletion & Data Control)**: Updated `Profile Settings` to `Settings`, and clarified 30-day **Trash** recovery for soft-deleted transactions vs. immediate permanent erasure via **Delete Account**.
   - **Section 5 (Updates to These Terms)**: Preserved existing copy and confirmed `Last updated: November 2026`.

3. **Subtle Callout Border & Mobile Badge Polish (`TermsPage.tsx`)**:
   - Replaced broken Tailwind v3 opacity-modifier classes (`border-accent/20`, `border-danger/20`, `bg-accent-tint/40`, `bg-danger-tint/50`) with `color-mix(in srgb, ...)` classes backed by locked `tokens.css` variables (`--accent-tint`, `--accent`, `--line`, `--danger-tint`, `--danger`, `--danger-ink`, `--surface`) so callout borders and tints render softly in both dark mode and warm parchment light mode without stark white fallback borders.
   - Added `shrink-0` to numbered section badges so Section 2's badge stays circular on `390px` viewports.

4. **Tests (`legal_routes.test.tsx`)**:
   - Updated `apps/web/src/test/legal_routes.test.tsx` to cover the updated `/terms` copy, absence of friend-sharing/spamming copy, `November 2026` date, `"Every rupee, accounted for."` tagline, and consistent legal footer links.

## Files Modified
| File | Action | Description |
|------|--------|-------------|
| `apps/web/src/components/legal/LegalLayout.tsx` | Modified | Synced header/footer tagline and legal footer links |
| `apps/web/src/components/help/HelpPage.tsx` | Modified | Synced footer tagline and links with `LegalLayout` |
| `apps/web/src/components/legal/TermsPage.tsx` | Modified | Updated Terms copy, removed friend-sharing, fixed callout border/tint tokens and mobile badge `shrink-0` |
| `apps/web/src/test/legal_routes.test.tsx` | Modified | Updated `/terms` and footer consistency assertions |

## Verification
- `npm --workspace=@moneytracker/web run test -- src/test/legal_routes.test.tsx src/test/help_page.test.tsx src/test/route_focus_and_title.test.tsx src/test/a11y_axe.test.tsx`: 4/4 files, 45/45 tests passed.
- `npm --workspace=@moneytracker/web run lint`: Passed with 0 errors (64 pre-existing warnings).
- `npm --workspace=@moneytracker/web run build`: `tsc -b && vite build` succeeded cleanly.
- Headless Chromium live verification on `http://localhost:5179/terms` across desktop light mode (`1280x800`), desktop dark mode (`1280x800`), and mobile (`390x844` dark & light): confirmed softened `color-mix` callout borders/tints, zero horizontal overflow, synced `/privacy` and `/about` footers, clean `Back to App` navigation back to `/`, and zero console/page errors.

---
*Completed: 2026-11-28*
