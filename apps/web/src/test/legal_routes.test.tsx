import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { TermsPage } from '../components/legal/TermsPage';
import { PrivacyPage } from '../components/legal/PrivacyPage';
import { AboutPage } from '../components/legal/AboutPage';
import { AccessibilityPage } from '../components/legal/AccessibilityPage';
import { LandingPage } from '../components/landing/LandingPage';
import { AuthModal } from '../components/auth/AuthModal';
import { AuthContext } from '../context/authContextDef';
import { ToastContext } from '../context/toastContextDef';
import { App } from '../App';

describe('Legal & Signup Protection Specifications', () => {
  describe('TermsPage (/terms)', () => {
    it('renders the plain-language terms title, summary badge, and last updated date', () => {
      render(<TermsPage />);
      expect(screen.getByRole('heading', { level: 1, name: /Terms and Conditions/i })).toBeInTheDocument();
      expect(screen.getByText(/Plain-Language Policy/i)).toBeInTheDocument();
      expect(screen.getByText(/Last updated: November 2026/i)).toBeInTheDocument();
      expect(screen.getAllByText(/Every rupee, accounted for\./i).length).toBeGreaterThanOrEqual(2);
    });

    it('covers all required clauses without phantom friend-sharing copy', () => {
      render(<TermsPage />);
      // Summary in Plain English
      expect(
        screen.getByText(/PocketLog is a free, privacy-first personal project for tracking INR/i),
      ).toBeInTheDocument();
      expect(screen.queryByText(/friend-sharing/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/spamming others/i)).not.toBeInTheDocument();

      // 1. Personal project & as-is with no uptime guarantee + encrypted JSON & CSV
      expect(screen.getByText(/Personal Project & “As-Is” Availability/i)).toBeInTheDocument();
      expect(screen.getByText(/there is no uptime guarantee/i)).toBeInTheDocument();
      expect(screen.getByText(/passphrase-encrypted JSON backup/i)).toBeInTheDocument();

      // 2. User responsibility, sessions, 2FA, encrypted backups & CSV imports
      expect(screen.getByText(/Your Account, Sessions & What You Log/i)).toBeInTheDocument();
      expect(screen.getByText(/You are solely responsible for keeping your login credentials/i)).toBeInTheDocument();
      expect(screen.getByText(/Sessions persist for up to 15 days/i)).toBeInTheDocument();
      expect(screen.getByText(/2FA authenticator/i)).toBeInTheDocument();
      expect(screen.getByText(/lost passphrases cannot be recovered/i)).toBeInTheDocument();
      expect(screen.getByText(/reviewing transactions imported from bank statement CSVs/i)).toBeInTheDocument();

      // 3. Acceptable Use & Security
      expect(screen.getByText(/Acceptable Use & Security/i)).toBeInTheDocument();
      expect(screen.getByText(/Bypass or tamper with rate limits/i)).toBeInTheDocument();
      expect(screen.getByText(/automated scrapers/i)).toBeInTheDocument();

      // 4. Account Deletion & Data Control
      expect(screen.getByText(/Account Deletion & Data Control/i)).toBeInTheDocument();
      expect(screen.getByText(/30 days/i)).toBeInTheDocument();
      expect(screen.getByText(/open/i)).toBeInTheDocument();
      expect(screen.getByText(/^Settings$/)).toBeInTheDocument();
      expect(screen.getByText(/permanently erases your account/i)).toBeInTheDocument();
    });

    it('keeps footer links consistent across legal pages', () => {
      render(<PrivacyPage />);
      expect(screen.getAllByText(/Every rupee, accounted for\./i).length).toBeGreaterThanOrEqual(2);
      const footer = screen.getByRole('contentinfo');
      expect(footer).toHaveTextContent(/About/i);
      expect(footer).toHaveTextContent(/Terms/i);
      expect(footer).toHaveTextContent(/Privacy/i);
      expect(footer).toHaveTextContent(/Accessibility/i);
      expect(footer).toHaveTextContent(/Help/i);
    });

    it('triggers onBack callback when clicking Back to App button', () => {
      const onBackMock = vi.fn();
      render(<TermsPage onBack={onBackMock} />);
      const backBtn = screen.getByRole('button', { name: /Back to App/i });
      fireEvent.click(backBtn);
      expect(onBackMock).toHaveBeenCalledTimes(1);
    });
  });

  describe('PrivacyPage (/privacy)', () => {
    it('renders privacy policy with aligned copy, device storage details, third-party services, and contact links', () => {
      render(<PrivacyPage />);
      expect(screen.getByRole('heading', { level: 1, name: /Privacy Policy/i })).toBeInTheDocument();
      expect(screen.getByText(/Privacy First — No Trackers, No Data Selling/i)).toBeInTheDocument();
      expect(screen.getByText(/Information We Collect/i)).toBeInTheDocument();
      expect(screen.getByText(/Two-Factor Authentication \(TOTP\)/i)).toBeInTheDocument();
      expect(screen.getByText(/15-day persistent session state/i)).toBeInTheDocument();
      expect(screen.getByText(/Last used/i)).toBeInTheDocument();
      expect(screen.getByText(/Resend or SendGrid/i)).toBeInTheDocument();
      expect(screen.getByText(/Data Retention & Permanent Deletion/i)).toBeInTheDocument();
      expect(screen.getByText(/AES-256-GCM passphrase-encrypted JSON backups/i)).toBeInTheDocument();
      expect(screen.getByText(/30 days/i)).toBeInTheDocument();
      expect(screen.getByText(/Settings → Delete Account/i)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /support@pocketlog\.app/i })).toHaveAttribute(
        'href',
        'mailto:support@pocketlog.app',
      );
      expect(screen.getByRole('link', { name: /Help & Knowledge Base/i })).toHaveAttribute(
        'href',
        '/help',
      );
    });
  });

  describe('AboutPage (/about, WEB-16)', () => {
    it('renders project mission, privacy architecture, open tech stack, and licensing', () => {
      render(<AboutPage />);
      expect(screen.getByRole('heading', { level: 1, name: /About PocketLog/i })).toBeInTheDocument();
      expect(screen.getByText(/Zero Credential Access/i)).toBeInTheDocument();
      expect(screen.getByText(/Integer-Paise Precision/i)).toBeInTheDocument();
      expect(screen.getByText(/Open Technology Stack/i)).toBeInTheDocument();
      expect(screen.getByText(/MIT License/i)).toBeInTheDocument();
    });
  });

  describe('AccessibilityPage (/accessibility, WEB-20)', () => {
    it('renders formal WCAG 2.1 Level AA accessibility commitment and feedback contacts', () => {
      render(<AccessibilityPage />);
      expect(screen.getByRole('heading', { level: 1, name: /Accessibility Statement/i })).toBeInTheDocument();
      expect(screen.getByText(/Web Content Accessibility Guidelines \(WCAG\) 2.1 Level AA/i)).toBeInTheDocument();
      expect(screen.getByText(/Full Keyboard Navigability/i)).toBeInTheDocument();
      expect(screen.getByText(/accessibility@pocketlog.app/i)).toBeInTheDocument();
    });
  });

  describe('Signup Form Agreement Links (AuthModal)', () => {
    const mockAuthContext = {
      user: null,
      loading: false,
      signInWithEmail: vi.fn(),
      signUpWithEmail: vi.fn(),
      signInWithGoogle: vi.fn(),
      sendPasswordReset: vi.fn(),
      signOut: vi.fn(),
      updateDisplayName: vi.fn(),
      updatePassword: vi.fn(),
      deleteAccount: vi.fn(),
      resendVerificationEmail: vi.fn(),
      reloadUser: vi.fn(),
      reauthenticate: vi.fn(),
    };

    const mockToastContext = {
      toasts: [],
      showToast: vi.fn(),
      dismissToast: vi.fn(),
    };

    it('displays Terms and Conditions and Privacy Policy links in unified auth footer', () => {
      render(
        <AuthContext.Provider value={mockAuthContext}>
          <ToastContext.Provider value={mockToastContext}>
            <AuthModal />
          </ToastContext.Provider>
        </AuthContext.Provider>,
      );

      // Verify unified legal agreement text
      expect(
        screen.getByText(/By continuing, you agree to our/i),
      ).toBeInTheDocument();

      const termsLinks = screen.getAllByRole('link', { name: /Terms and Conditions/i });
      expect(termsLinks.length).toBeGreaterThan(0);

      const privacyLinks = screen.getAllByRole('link', { name: /Privacy Policy/i });
      expect(privacyLinks.length).toBeGreaterThan(0);
    });

    it('renders website footer with Terms and Privacy at the bottom of AuthModal', () => {
      render(
        <AuthContext.Provider value={mockAuthContext}>
          <ToastContext.Provider value={mockToastContext}>
            <AuthModal />
          </ToastContext.Provider>
        </AuthContext.Provider>,
      );

      const footer = screen.getByRole('contentinfo', { name: /Website Footer/i });
      expect(footer).toBeInTheDocument();
      expect(footer).toHaveTextContent(/PocketLog · Track daily\. Spend clearly\./i);
      expect(footer).toHaveTextContent(/About & Features/i);
      expect(footer).toHaveTextContent(/Terms and Conditions/i);
      expect(footer).toHaveTextContent(/Privacy Policy/i);
    });
  });

  describe('LandingPage (/landing, WEB-3)', () => {
    it('renders hero headline, integer-paise badge, and privacy manifesto', () => {
      const onGetStarted = vi.fn();
      const onNavigateLegal = vi.fn();
      render(<LandingPage onGetStarted={onGetStarted} onNavigateLegal={onNavigateLegal} />);

      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Master your cashflow/i);
      expect(screen.getByText(/Zero Account Aggregators/i)).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 3, name: /Integer Paise Exactness/i })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 3, name: /Offline-First IndexedDB/i })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 3, name: /Clamped Autopay Engine/i })).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 2, name: /Our Privacy Stance/i })).toBeInTheDocument();

      const getStartedBtn = screen.getByRole('button', { name: /Get Started Free/i });
      fireEvent.click(getStartedBtn);
      expect(onGetStarted).toHaveBeenCalledTimes(1);
    });
  });

  describe('Route Handling in App', () => {
    it('renders LandingPage when location hash is #landing', () => {
      window.location.hash = '#landing';
      render(<App />);
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Master your cashflow/i);
      window.location.hash = '';
    });
    it('renders TermsPage when location hash is #terms', () => {
      window.location.hash = '#terms';
      render(<App />);
      expect(screen.getByRole('heading', { level: 1, name: /Terms and Conditions/i })).toBeInTheDocument();
      window.location.hash = '';
    });

    it('renders PrivacyPage when location hash is #privacy', () => {
      window.location.hash = '#privacy';
      render(<App />);
      expect(screen.getByRole('heading', { level: 1, name: /Privacy Policy/i })).toBeInTheDocument();
      window.location.hash = '';
    });

    it('renders AboutPage when location hash is #about', () => {
      window.location.hash = '#about';
      render(<App />);
      expect(screen.getByRole('heading', { level: 1, name: /About PocketLog/i })).toBeInTheDocument();
      window.location.hash = '';
    });

    it('renders AccessibilityPage when location hash is #accessibility', () => {
      window.location.hash = '#accessibility';
      render(<App />);
      expect(screen.getByRole('heading', { level: 1, name: /Accessibility Statement/i })).toBeInTheDocument();
      window.location.hash = '';
    });
  });
});
