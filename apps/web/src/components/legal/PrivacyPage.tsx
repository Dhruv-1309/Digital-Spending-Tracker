import type React from 'react';
import { LegalLayout } from './LegalLayout';
import { ShieldIcon } from '../icons';
import { navigateTo } from '../../lib/routes';

export interface PrivacyPageProps {
  onBack?: () => void;
}

export function PrivacyPage({ onBack }: PrivacyPageProps) {
  const handleNavHelp = (e: React.MouseEvent) => {
    e.preventDefault();
    navigateTo('/help');
  };

  return (
    <LegalLayout
      title="Privacy Policy"
      subtitle="How PocketLog safeguards your financial information, handles data storage, and respects your privacy."
      lastUpdated="November 2026"
      onBack={onBack}
    >
      {/* Overview Card */}
      <div className="p-4 rounded-btn bg-[color-mix(in_srgb,var(--accent-tint)_60%,var(--surface))] border border-[color-mix(in_srgb,var(--accent)_22%,var(--line))] flex items-start gap-3 text-ink">
        <ShieldIcon size={20} className="text-accent shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm">
          <strong className="block text-ink font-semibold mb-1">
            Privacy First — No Trackers, No Data Selling
          </strong>
          PocketLog does not sell, rent, monetize, or broker your
          personal financial records. We do not use third-party advertising cookies, marketing
          pixels, or cross-site tracking. Your data is used solely to calculate your balances,
          budgets, spending charts, and recurring commitments.
        </div>
      </div>

      {/* Section 1: Information We Collect */}
      <section className="space-y-2">
        <h2 className="text-base sm:text-lg font-semibold text-ink flex items-center gap-2">
          <span className="w-6 h-6 shrink-0 rounded-full bg-surface-2 text-ink-2 text-xs flex items-center justify-center font-bold">
            1
          </span>
          Information We Collect
        </h2>
        <p>
          PocketLog operates on a principle of data minimization. We only collect the
          information necessary to calculate and display your personal finances:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Account Details:</strong> Your email address, optional display name, and
            optional Two-Factor Authentication (TOTP) configuration if enabled, managed securely
            via Firebase Authentication (Email/Password or Google Sign-In) and your local browser
            security settings.
          </li>
          <li>
            <strong>Financial Records:</strong> The transactions you enter (dates, amounts in
            rupees/paise, categories, payment methods, and optional descriptions), recurring
            autopay schedules, and monthly budget limits.
          </li>
          <li>
            <strong>Device Storage:</strong> PocketLog stores: (a) a local offline cache
            (IndexedDB and <code className="text-xs">localStorage</code>) for offline-first
            resilience and instant optimistic updates, (b) 15-day persistent session state, and
            (c) a non-sensitive <strong>Last used</strong> sign-in method flag (
            <code className="text-xs">google</code> or <code className="text-xs">password</code>{' '}
            only&mdash;no email or credentials) so the login screen can highlight your previous
            method.
          </li>
          <li>
            <strong>Abuse Prevention Data:</strong> Standard IP addresses for rate limiting on
            registration and login endpoints to protect the service against automated spam.
          </li>
        </ul>
        <p>
          <strong>What We Never Collect:</strong> We never collect, request, or store your bank
          account numbers, internet banking passwords, credit card numbers, CVVs, or UPI PINs.
          PocketLog has no access to your banking accounts.
        </p>
      </section>

      {/* Section 2: How We Use Your Data */}
      <section className="space-y-2">
        <h2 className="text-base sm:text-lg font-semibold text-ink flex items-center gap-2">
          <span className="w-6 h-6 shrink-0 rounded-full bg-surface-2 text-ink-2 text-xs flex items-center justify-center font-bold">
            2
          </span>
          How We Use Your Data
        </h2>
        <p>Your data is used strictly to provide you with your personal spending dashboard:</p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            Calculating current balances, monthly income vs. expense totals, and daily burn rate.
          </li>
          <li>
            Tracking monthly budget targets and alerting you when spending approaches or exceeds
            your configured thresholds.
          </li>
          <li>
            Detecting statistical anomalies (such as an expense exceeding 2 standard deviations
            above your category average) to help you catch unexpected charges.
          </li>
          <li>
            Running scheduled recurring commitments (autopay) exactly once per month.
          </li>
          <li>
            Generating 7-day Simple Moving Average (SMA) trends and money runway projections.
          </li>
          <li>
            Synchronizing data between your offline browser cache and the cloud database.
          </li>
        </ul>
        <p>
          We do not use your financial data for commercial AI training, credit scoring, behavioral
          profiling, or targeted advertisements.
        </p>
      </section>

      {/* Section 3: Third-Party Services & Infrastructure */}
      <section className="space-y-2">
        <h2 className="text-base sm:text-lg font-semibold text-ink flex items-center gap-2">
          <span className="w-6 h-6 shrink-0 rounded-full bg-surface-2 text-ink-2 text-xs flex items-center justify-center font-bold">
            3
          </span>
          Third-Party Services &amp; Infrastructure
        </h2>
        <p>
          PocketLog relies only on trusted infrastructure providers essential to service
          delivery:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>Firebase Authentication (Google Cloud):</strong> Handles secure sign-in
            (Email/Password and Google Sign-In), password hashing, and JSON Web Token (JWT)
            verification.
          </li>
          <li>
            <strong>PostgreSQL Database &amp; Cloud Hosting (Render &amp; Vercel):</strong> Hosts
            the web client (Vercel) and API service with PostgreSQL cloud storage (Render) for
            your synchronized financial entries.
          </li>
          <li>
            <strong>Cloudflare Turnstile (when enabled):</strong> Privacy-preserving bot
            protection on authentication forms without invasive CAPTCHA challenges or tracking
            cookies.
          </li>
          <li>
            <strong>Transactional Email Delivery (Resend or SendGrid, when configured):</strong>{' '}
            Delivers optional weekly spending digest emails when an email provider API key is
            configured.
          </li>
        </ul>
        <p>
          We do not embed third-party advertising SDKs, tracking pixels, or third-party behavioral
          analytics scripts.
        </p>
      </section>

      {/* Section 4: Data Retention & Permanent Deletion */}
      <section className="space-y-2">
        <h2 className="text-base sm:text-lg font-semibold text-ink flex items-center gap-2">
          <span className="w-6 h-6 shrink-0 rounded-full bg-surface-2 text-ink-2 text-xs flex items-center justify-center font-bold">
            4
          </span>
          Data Retention &amp; Permanent Deletion
        </h2>
        <p>
          You retain complete ownership and portability over your financial records. You can
          export your transaction history as <strong>CSV exports</strong> or{' '}
          <strong>client-side AES-256-GCM passphrase-encrypted JSON backups</strong> anytime via
          the Transactions view. Encryption runs locally in your browser&mdash;PocketLog never
          stores and cannot recover your passphrase.
        </p>
        <p>
          Soft-deleted transactions remain recoverable in <strong>Trash</strong> for{' '}
          <strong>30 days</strong> before permanent removal. When you close your account via{' '}
          <strong>Settings &rarr; Delete Account</strong>, all your transactions, custom
          categories, autopay commitments, and profile records are immediately and permanently
          purged from our database and cleared from your browser&apos;s local storage.
        </p>
      </section>

      {/* Section 5: Contact */}
      <section className="space-y-2">
        <h2 className="text-base sm:text-lg font-semibold text-ink flex items-center gap-2">
          <span className="w-6 h-6 shrink-0 rounded-full bg-surface-2 text-ink-2 text-xs flex items-center justify-center font-bold">
            5
          </span>
          Contact
        </h2>
        <p>
          Questions about this policy, privacy inquiries, or account deletion requests can be
          sent directly to{' '}
          <a
            href="mailto:support@pocketlog.app"
            className="text-accent-link hover:underline font-medium"
          >
            support@pocketlog.app
          </a>
          , or you can browse our{' '}
          <a
            href="/help"
            onClick={handleNavHelp}
            className="text-accent-link hover:underline font-medium"
          >
            Help &amp; Knowledge Base
          </a>{' '}
          for product and security documentation.
        </p>
      </section>
    </LegalLayout>
  );
}

export default PrivacyPage;
