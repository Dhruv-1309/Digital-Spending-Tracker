---
task: 002
name: PocketLog Logo Integration and Global Rebrand
description: Import PocketLog brand assets, build BrandLogo component, and rebrand MoneyTracker to PocketLog across web, API, and shared packages
---

# Quick Task 002: PocketLog Logo Integration and Global Rebrand

## Objective
Integrate the PocketLog brand assets from `pocketlog/` into `apps/web/src/assets/brand/` and `apps/web/public/`, build a reusable `<BrandLogo />` component, and complete the user-facing rebrand from MoneyTracker to PocketLog across web, API, and shared without breaking 15-day session persistence, auth flows, security headers, or locked `DESIGN.md` tokens.

## Tasks

<task type="auto">
  <name>Import PocketLog assets and create BrandLogo component</name>
  <files>
    apps/web/src/assets/brand/*,
    apps/web/public/favicon.svg,
    apps/web/public/favicon.ico,
    apps/web/public/favicon-32x32.png,
    apps/web/public/apple-touch-icon.png,
    apps/web/public/pwa-192x192.png,
    apps/web/public/pwa-512x512.png,
    apps/web/public/pwa-maskable-192x192.png,
    apps/web/public/pwa-maskable-512x512.png,
    apps/web/public/og-image.png,
    apps/web/src/components/common/BrandLogo.tsx
  </files>
  <action>
    Copy crisp SVG and PNG PocketLog assets into apps/web/src/assets/brand/ and apps/web/public/, generate resized PWA/favicon/OG images from the official PocketLog masters, and build the reusable BrandLogo component supporting variant="icon" | "full" and light/dark surfaces.
  </action>
  <verify>npx --workspace=@moneytracker/web tsc --noEmit</verify>
  <done>All PocketLog brand assets exist in public/ and src/assets/brand/ and BrandLogo compiles cleanly.</done>
</task>

<task type="auto">
  <name>Wire BrandLogo and rebrand user-facing copy to PocketLog</name>
  <files>
    apps/web/index.html,
    apps/web/public/manifest.json,
    apps/web/public/offline.html,
    apps/web/public/sw.js,
    apps/web/public/robots.txt,
    apps/web/public/sitemap.xml,
    apps/web/public/security.txt,
    apps/web/public/.well-known/security.txt,
    apps/web/src/App.tsx,
    apps/web/src/components/layout/AppLayout.tsx,
    apps/web/src/components/layout/AppShell.tsx,
    apps/web/src/components/auth/AuthModal.tsx,
    apps/web/src/components/landing/LandingPage.tsx,
    apps/web/src/components/legal/*,
    apps/web/src/components/help/HelpPage.tsx,
    apps/web/src/components/onboarding/OnboardingModal.tsx,
    apps/web/src/components/common/ErrorBoundary.tsx,
    apps/web/src/components/common/FeedbackModal.tsx,
    apps/web/src/components/profile/ProfileModal.tsx,
    apps/web/src/components/profile/TwoFactorModal.tsx,
    apps/web/src/components/transactions/TransactionsTab.tsx,
    apps/web/src/components/transactions/EncryptedBackupModal.tsx,
    apps/web/src/context/AuthContext.tsx,
    apps/web/src/lib/logger.ts,
    apps/api/src/config/index.ts,
    apps/api/src/jobs/weeklyDigestJob.ts,
    apps/api/src/routes/docsRoutes.ts,
    apps/api/src/routes/transactionRoutes.ts,
    apps/api/src/server.ts,
    apps/api/src/services/weeklyDigestService.ts,
    docs/openapi.yaml,
    packages/shared/src/crypto/totp.ts,
    packages/shared/src/calculations/validation.ts
  </files>
  <action>
    Wire BrandLogo in sidebar (collapsed + expanded), mobile drawer, auth split-card & form header, landing, legal, help, onboarding, and loading views; update titles, metadata, footers ("PocketLog · Every rupee, accounted for."), backup export filenames, and email templates to PocketLog while preserving all existing localStorage/IndexedDB keys, 15-day session persistence, security headers, and DESIGN.md tokens.
  </action>
  <verify>npm run build</verify>
  <done>All user-facing MoneyTracker copy and icons are updated to PocketLog and monorepo build succeeds with zero errors.</done>
</task>

<task type="auto">
  <name>Update unit/E2E tests and verify light, dark, and 390px mobile UI</name>
  <files>
    apps/web/src/test/*,
    apps/api/test/*,
    packages/shared/test/*,
    e2e/auth.spec.ts
  </files>
  <action>
    Update brand assertion tests to PocketLog, run full unit test suites and npm run build, and verify rendered pages in headless Chromium across light mode, dark mode, and 390px mobile (Login, Dashboard, Transactions, Autopay, Analytics, Settings, and browser tab favicon) with zero console errors and zero 404 asset requests.
  </action>
  <verify>npm test && npm run build</verify>
  <done>Tests pass, production build passes, and live browser verification confirms zero console errors, zero 404s, and crisp PocketLog branding across all target views.</done>
</task>

---
*Created: 2026-11-27*
