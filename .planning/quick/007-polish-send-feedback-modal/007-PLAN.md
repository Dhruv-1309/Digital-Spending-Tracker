---
task: 007
name: Polish Send Feedback Modal Copy, Icons, Checkbox, and Tokens
description: Configure VITE_SUPPORT_EMAIL with fallback, add Lucide CopyIcon with 2s Copied confirmation, custom-style diagnostics checkbox with Forest Charcoal/mint accent, default sentiment pills to unselected, soften active Category tab border, and improve disabled/enabled Send Email contrast
---

# Quick Task 007: Polish Send Feedback Modal

## Objective
Polish `FeedbackModal.tsx` to configure the support address via `VITE_SUPPORT_EMAIL`, replace the Copy Text sparkle icon with a Lucide `CopyIcon` and 2-second `"Copied"` state, style the diagnostics checkbox with locked `--accent` / `--accent-ink` tokens, start sentiment pills unselected, soften active category tab borders, and ensure crisp `Send Email` button contrast in both disabled and enabled states across light and dark modes.

## Tasks

<task type="auto">
  <name>Add CopyIcon and update FeedbackModal with env support email, custom checkbox, defaults, and contrast polish</name>
  <files>
    apps/web/src/components/icons/CopyIcon.tsx,
    apps/web/src/components/icons/index.ts,
    apps/web/.env.example,
    apps/web/src/components/common/FeedbackModal.tsx
  </files>
  <action>
    Create CopyIcon.tsx and export from icons/index.ts. Configure CONTACT_EMAIL via import.meta.env.VITE_SUPPORT_EMAIL with support@pocketlog.app fallback and document in apps/web/.env.example. Update subtitle to "Direct line to PocketLog support at ...". Replace SparklesIcon with CopyIcon and 2s "Copied" feedback. Custom-style the diagnostics checkbox using appearance-none + --accent/--accent-ink check overlay. Start sentiment unselected (''), reset on close, soften active category tab with color-mix emerald hairline/tint, and give disabled Send Email crisp surface-2/ink-2 contrast.
  </action>
  <verify>npm --workspace=@moneytracker/web run test -- src/test/feedback_modal.test.tsx</verify>
  <done>FeedbackModal renders cleanly with all requested copy, icon, checkbox, and contrast improvements.</done>
</task>

<task type="auto">
  <name>Expand feedback_modal tests and verify live across dark mode, light mode, and 390px mobile</name>
  <files>
    apps/web/src/test/feedback_modal.test.tsx
  </files>
  <action>
    Update feedback_modal.test.tsx to verify unselected-by-default sentiment pills, PocketLog support subtitle, CopyIcon / 2s "Copied" confirmation, diagnostics toggle, and submission. Run vitest, lint, build, and headless Chromium live verification across dark mode, light mode, and 390px mobile with zero console errors.
  </action>
  <verify>npm --workspace=@moneytracker/web run test -- src/test/feedback_modal.test.tsx src/test/a11y_axe.test.tsx && npm --workspace=@moneytracker/web run lint && npm --workspace=@moneytracker/web run build</verify>
  <done>All tests, lint, build, and live browser checks pass with zero console errors.</done>
</task>

---
*Created: 2026-11-28*
