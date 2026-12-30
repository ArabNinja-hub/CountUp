// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useShop } from '../context/ShopContext';
import { translations } from '../i18n/translations';
import { AuthScreen } from './AuthScreen';
import { emailAuthCopy } from '../i18n/emailAuthText';
import {
  AUTH_TRUST_MESSAGES,
  REGISTER_ROTATING_MESSAGES,
  SIGN_IN_ROTATING_MESSAGES,
} from '../i18n/authMessages';
import { clearPendingEmailSignupLink } from '../auth/emailLinkLanding';

vi.mock('../context/ShopContext', () => ({ useShop: vi.fn() }));
vi.mock('./Toast', () => ({ useToast: () => ({ notify: vi.fn() }) }));

const sendPhoneVerificationCode = vi.fn();
const verifyPhoneVerificationCode = vi.fn();
const registerShopEmailAccount = vi.fn();
const completeEmailSignupPassword = vi.fn();
const resumeEmailLinkSession = vi.fn();
const resumeOAuthReturnSession = vi.fn();
const signInWithEmailCode = vi.fn();
const signInShopWithEmailPassword = vi.fn();
const sendEmailSignInCode = vi.fn();
const sendShopResetEmail = vi.fn();
const saveNewShopPassword = vi.fn();
const signInWithGoogle = vi.fn();
const completeShopRegistration = vi.fn();
const unlockCloudShopWithPin = vi.fn();
const recoverCloudShopPin = vi.fn();
const unlockLocalScreen = vi.fn();
const loginAsAdmin = vi.fn();
const resetEmailPassword = vi.fn();
const logout = vi.fn();

beforeEach(() => {
  vi.mocked(useShop).mockReturnValue({
    shop: null,
    isScreenLocked: false,
    isOnline: true,
    t: translations.en,
    language: 'en',
    setLanguage: vi.fn(),
    isLoading: false,
    sendPhoneVerificationCode,
    verifyPhoneVerificationCode,
    registerShopEmailAccount,
    completeEmailSignupPassword,
    resumeEmailLinkSession,
    resumeOAuthReturnSession,
    signInWithEmailCode,
    signInShopWithEmailPassword,
    sendEmailSignInCode,
    sendShopResetEmail,
    saveNewShopPassword,
    signInWithGoogle,
    completeShopRegistration,
    unlockCloudShopWithPin,
    recoverCloudShopPin,
    unlockLocalScreen,
    loginAsAdmin,
    resetEmailPassword,
    cancelEmailLogin: vi.fn(),
    logout,
  } as unknown as ReturnType<typeof useShop>);
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  clearPendingEmailSignupLink();
  window.history.replaceState({}, '', '/');
});

describe('Shop and admin sign in (Supabase SMS OTP + PIN + Recovery)', () => {
  it('creates an email account, confirms the code, and registers a new shop with a 4-digit PIN', async () => {
    const help = vi.fn();
    registerShopEmailAccount.mockResolvedValueOnce({ needsEmailCode: true });
    completeEmailSignupPassword.mockResolvedValueOnce(undefined);
    signInWithEmailCode.mockResolvedValueOnce({
      hasShop: false,
      sessionVerified: false,
      isLockedOut: false,
      lockedUntil: null,
    });
    completeShopRegistration.mockResolvedValueOnce({
      recoveryCode: 'CU-ABCD-EFGH-JKLM',
      trialGranted: true,
    });

    render(<AuthScreen onOpenHelp={help} onAdminSignedIn={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Take control of your business.' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Help' }));
    expect(help).toHaveBeenCalledOnce();

    fireEvent.change(screen.getByLabelText('Full name'), {
      target: { value: 'Chanda Bwalya' },
    });
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'bwino@shop.co.zm' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'bwino-kiosk-pass' },
    });
    fireEvent.change(screen.getByLabelText('Repeat password'), {
      target: { value: 'bwino-kiosk-pass' },
    });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() =>
      expect(registerShopEmailAccount).toHaveBeenCalledWith(
        'bwino@shop.co.zm',
        'bwino-kiosk-pass',
        undefined
      )
    );

    fireEvent.change(await screen.findByLabelText('6-digit code'), {
      target: { value: '123456' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Verify SMS code' }));

    await waitFor(() =>
      expect(signInWithEmailCode).toHaveBeenCalledWith('bwino@shop.co.zm', '123456')
    );
    await waitFor(() =>
      expect(completeEmailSignupPassword).toHaveBeenCalledWith('bwino-kiosk-pass', 'Chanda Bwalya')
    );
    expect(completeEmailSignupPassword.mock.invocationCallOrder[0]).toBeGreaterThan(
      signInWithEmailCode.mock.invocationCallOrder[0]
    );
    expect(registerShopEmailAccount).toHaveBeenCalledTimes(1);

    expect(screen.getByRole('heading', { name: 'Set up your shop & PIN' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Shop / Kiosk Name'), {
      target: { value: 'Bwino Kiosk' },
    });
    fireEvent.change(screen.getByLabelText('Contact number'), { target: { value: '0977123456' } });
    fireEvent.click(screen.getByRole('radio', { name: 'General Retail / Shop' }));
    fireEvent.change(screen.getByLabelText('Choose 4-Digit PIN'), { target: { value: '1234' } });
    fireEvent.change(screen.getByLabelText('Repeat 4-Digit PIN'), { target: { value: '1234' } });
    fireEvent.click(screen.getByRole('button', { name: translations.en.registerBtn }));

    await waitFor(() =>
      expect(completeShopRegistration).toHaveBeenCalledWith('Bwino Kiosk', '1234', '+260977123456')
    );
  });

  it('requires PIN after SMS OTP for an existing shop and supports one-time recovery code unlock', async () => {
    signInShopWithEmailPassword.mockResolvedValueOnce({
      hasShop: true,
      sessionVerified: false,
      isLockedOut: false,
      lockedUntil: null,
    });
    unlockCloudShopWithPin.mockRejectedValueOnce(
      new Error('Incorrect PIN. Check your 4-digit PIN.')
    );
    recoverCloudShopPin.mockResolvedValueOnce({ recoveryCode: 'CU-ZZZZ-YYYY-XXXX' });

    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: translations.en.logInBtn }));
    expect(screen.getByRole('heading', { name: 'Welcome back.' })).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'matero@shop.co.zm' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'matero-shop-pass' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() =>
      expect(signInShopWithEmailPassword).toHaveBeenCalledWith(
        'matero@shop.co.zm',
        'matero-shop-pass',
        undefined
      )
    );
    expect(completeEmailSignupPassword).not.toHaveBeenCalled();
    await screen.findByRole('heading', { name: 'Enter your shop PIN' });

    fireEvent.change(screen.getByLabelText('4-Digit PIN'), { target: { value: '0000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Open my shop' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/Incorrect PIN/));

    fireEvent.click(
      screen.getByRole('button', { name: /Forgot PIN or locked out\? Use recovery code/i })
    );
    expect(screen.getByRole('heading', { name: 'Recover shop PIN' })).toBeTruthy();

    fireEvent.change(screen.getByLabelText('One-time recovery code'), {
      target: { value: 'cu-abcd-efgh-jklm' },
    });
    fireEvent.change(screen.getByLabelText('New 4-Digit PIN'), { target: { value: '4321' } });
    fireEvent.change(screen.getByLabelText('Repeat New PIN'), { target: { value: '4321' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reset PIN & open shop' }));

    await waitFor(() =>
      expect(recoverCloudShopPin).toHaveBeenCalledWith('CU-ABCD-EFGH-JKLM', '4321')
    );
  });

  it('unlocks an already-open shop offline on the same device with escalating lockout feedback', async () => {
    unlockLocalScreen
      .mockResolvedValueOnce({ unlocked: false, lockedOut: true, remainingLockoutMs: 30_000 })
      .mockResolvedValueOnce({ unlocked: true, lockedOut: false, remainingLockoutMs: 0 });

    vi.mocked(useShop).mockReturnValue({
      shop: { id: 'shop-uuid-1', name: 'Matero Mart', ownerPhone: '+260977123456' },
      isScreenLocked: true,
      isOnline: false,
      t: translations.en,
      language: 'en',
      setLanguage: vi.fn(),
      unlockLocalScreen,
      logout,
    } as unknown as ReturnType<typeof useShop>);

    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);
    expect(screen.getByRole('heading', { name: 'Unlock Matero Mart' })).toBeTruthy();

    fireEvent.change(screen.getByLabelText('4-Digit PIN'), { target: { value: '9999' } });
    fireEvent.click(screen.getByRole('button', { name: 'Unlock shop' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/Wait 30 seconds/i));

    fireEvent.change(screen.getByLabelText('4-Digit PIN'), { target: { value: '1234' } });
    fireEvent.click(screen.getByRole('button', { name: 'Unlock shop' }));
    await waitFor(() => expect(unlockLocalScreen).toHaveBeenCalledWith('1234'));
  });

  it('does not open the admin console on a rejected account, and opens it after verification', async () => {
    const onSignedIn = vi.fn();
    loginAsAdmin.mockRejectedValueOnce(new Error('This account does not have admin access.'));
    loginAsAdmin.mockResolvedValueOnce(undefined);
    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={onSignedIn} />);
    fireEvent.click(screen.getByRole('button', { name: 'Admin sign in' }));
    expect(screen.getByRole('heading', { name: 'Admin sign in' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Account email'), {
      target: { value: 'admin@example.com' },
    });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Open admin console' }));
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toMatch(/does not have admin access/)
    );
    expect(onSignedIn).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Open admin console' }));
    await waitFor(() => expect(onSignedIn).toHaveBeenCalledOnce());
    expect(loginAsAdmin).toHaveBeenCalledWith('admin@example.com', 'password123');
  });

  it('supports password recovery and shows actionable connection errors', async () => {
    resetEmailPassword.mockResolvedValueOnce(undefined);
    loginAsAdmin.mockRejectedValueOnce(
      Object.assign(new Error('unavailable'), { code: 'unavailable' })
    );
    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Admin sign in' }));
    fireEvent.change(screen.getByLabelText('Account email'), {
      target: { value: 'admin@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Forgot password?' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/reset link/));
    expect(resetEmailPassword).toHaveBeenCalledWith('admin@example.com', undefined);
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'password123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Open admin console' }));
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toMatch(/internet connection/)
    );
    fireEvent.click(screen.getByRole('button', { name: 'Back to shop sign in' }));
    expect(screen.getByRole('heading', { name: 'Take control of your business.' })).toBeTruthy();
  });

  it('opens the requested legal page', () => {
    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Terms' }));
    expect(
      screen.getByRole('tab', { name: 'Terms of Service' }).getAttribute('aria-selected')
    ).toBe('true');
  });

  it('keeps one language control in the tab order and exposes it to screen readers', () => {
    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);
    // The desktop story panel and the phone header each render a switch, but the
    // desktop copy is a paint-only duplicate: aria-hidden plus tabIndex -1, so
    // assistive tech and the tab order see exactly one control.
    const accessible = screen.getAllByRole('button', { name: 'Ichibemba' });
    expect(accessible).toHaveLength(1);
    expect(accessible[0].tabIndex).not.toBe(-1);

    const allPills = document.querySelectorAll('[aria-label="Ichibemba"]');
    expect(allPills).toHaveLength(2);
    expect(Array.from(allPills).filter((b) => (b as HTMLElement).tabIndex === -1)).toHaveLength(1);
  });

  it('trims PINs and one-time codes to their exact length', async () => {
    registerShopEmailAccount.mockResolvedValueOnce({ needsEmailCode: true });
    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Full name'), {
      target: { value: 'Chanda Bwalya' },
    });
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'bwino@shop.co.zm' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'bwino-kiosk-pass' },
    });
    fireEvent.change(screen.getByLabelText('Repeat password'), {
      target: { value: 'bwino-kiosk-pass' },
    });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    const otp = (await screen.findByLabelText('6-digit code')) as HTMLInputElement;
    fireEvent.change(otp, { target: { value: '12ab3456789' } });
    expect(otp.value).toBe('123456');
  });

  it('opens the new-password step for a recovery link and stays there while the session settles', async () => {
    window.location.hash = '#access_token=abc&type=recovery';
    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);
    window.location.hash = '';

    expect(screen.getByLabelText('Repeat new password')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Create your shop' })).toBeNull();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.getByLabelText('Repeat new password')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Create your shop' })).toBeNull();
  });

  it('continues to shop registration from a signup link and after a reload', async () => {
    const noShop = {
      hasShop: false,
      sessionVerified: false,
      isLockedOut: false,
      lockedUntil: null,
    };
    resumeEmailLinkSession.mockResolvedValueOnce(noShop);
    window.location.hash = '#access_token=abc&type=signup';
    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);

    expect(await screen.findByRole('heading', { name: 'Set up your shop & PIN' })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Create your shop' })).toBeNull();
    expect(resumeEmailLinkSession).toHaveBeenCalledTimes(1);

    cleanup();
    window.history.replaceState({}, '', '/');
    resumeEmailLinkSession.mockResolvedValueOnce(noShop);
    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);

    expect(await screen.findByRole('heading', { name: 'Set up your shop & PIN' })).toBeTruthy();
    expect(resumeEmailLinkSession).toHaveBeenCalledTimes(2);
  });

  it('shows a Google loading step while the returned session settles', async () => {
    let finish: ((value: unknown) => void) | undefined;
    resumeOAuthReturnSession.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    window.location.hash = '#access_token=abc&provider_token=google&token_type=bearer';
    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'Signing you in with Google' })).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain(emailAuthCopy.en.oauthLoadingBody);
    expect(screen.queryByRole('heading', { name: 'Create your shop' })).toBeNull();

    finish?.({
      status: {
        hasShop: false,
        sessionVerified: false,
        isLockedOut: false,
        lockedUntil: null,
      },
      email: 'new@gmail.com',
    });
    expect(await screen.findByRole('heading', { name: 'Set up your shop & PIN' })).toBeTruthy();
  });

  it('continues a new Google account to shop details and prefills the email', async () => {
    resumeOAuthReturnSession.mockResolvedValueOnce({
      status: {
        hasShop: false,
        sessionVerified: false,
        isLockedOut: false,
        lockedUntil: null,
      },
      email: 'new@gmail.com',
    });
    window.location.hash =
      '#access_token=abc&refresh_token=refresh&provider_token=google&token_type=bearer';
    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);

    expect(await screen.findByRole('heading', { name: 'Set up your shop & PIN' })).toBeTruthy();
    expect(screen.getByText(emailAuthCopy.en.msgEmailVerifiedRegister)).toBeTruthy();
    expect(resumeOAuthReturnSession).toHaveBeenCalledTimes(1);
    expect(window.location.hash).toBe('');

    fireEvent.click(screen.getByRole('button', { name: /Back to email/i }));
    const emailInput = screen.getByLabelText('Email address') as HTMLInputElement;
    expect(emailInput.value).toBe('new@gmail.com');
  });

  it('continues a Google account with a shop to the PIN step', async () => {
    resumeOAuthReturnSession.mockResolvedValueOnce({
      status: {
        hasShop: true,
        sessionVerified: false,
        isLockedOut: false,
        lockedUntil: null,
      },
      email: 'owner@gmail.com',
    });
    window.history.replaceState({}, '', '/?code=google-code');
    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);

    expect(await screen.findByRole('heading', { name: 'Enter your shop PIN' })).toBeTruthy();
    expect(screen.getByText(emailAuthCopy.en.msgEmailVerified)).toBeTruthy();
    expect(window.location.search).toBe('');
    expect(screen.queryByRole('heading', { name: 'Set up your shop & PIN' })).toBeNull();
  });

  it('shows a Google error and lets the owner try Google again when no session arrives', async () => {
    resumeOAuthReturnSession.mockResolvedValueOnce(null);
    window.location.hash = '#access_token=abc&provider_token=google&token_type=bearer';
    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);

    expect((await screen.findByRole('alert')).textContent).toBe(emailAuthCopy.en.oauthErrorBody);
    expect(screen.getByRole('alert').textContent).not.toMatch(/expired or was already used/i);
    expect(screen.getByRole('heading', { name: 'Google sign-in did not finish' })).toBeTruthy();
    expect(window.location.hash).toBe('');

    fireEvent.click(screen.getByRole('button', { name: emailAuthCopy.en.googleBtn }));
    expect(signInWithGoogle).toHaveBeenCalledTimes(1);
  });

  it('shows the Google error for a Google OAuth error and clears the URL', () => {
    window.history.replaceState(
      {},
      '',
      '/?error=access_denied&error_description=User+denied+access'
    );
    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);

    expect(screen.getByRole('alert').textContent).toBe(emailAuthCopy.en.oauthErrorBody);
    expect(screen.getByRole('alert').textContent).not.toMatch(/expired or was already used/i);
    expect(window.location.search).toBe('');
    fireEvent.click(screen.getByRole('button', { name: emailAuthCopy.en.googleBtn }));
    expect(signInWithGoogle).toHaveBeenCalledTimes(1);
  });

  it('shows a friendly message and a new-link button for an expired or used link', () => {
    window.location.hash =
      '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid';
    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);

    expect(screen.getByRole('alert').textContent).toMatch(/expired or was already used/i);
    fireEvent.click(screen.getByRole('button', { name: 'Get a new link' }));
    expect(screen.getByRole('heading', { name: 'Reset your password' })).toBeTruthy();
  });

  it('shows a new-link button when the recovery token expired before the password was saved', async () => {
    window.history.replaceState({}, '', '/?token_hash=old-hash&type=recovery');
    saveNewShopPassword.mockRejectedValueOnce(
      Object.assign(new Error(emailAuthCopy.en.linkErrorBody), { code: 'email_link_expired' })
    );
    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);

    fireEvent.change(screen.getByLabelText('Set a new password', { selector: 'input' }), {
      target: { value: 'twelve-chars!!' },
    });
    fireEvent.change(screen.getByLabelText('Repeat new password'), {
      target: { value: 'twelve-chars!!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save new password' }));

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toMatch(/expired or was already used/i)
    );
    expect(screen.getByRole('button', { name: 'Get a new link' })).toBeTruthy();
  });

  it('labels the new-password screen as passwords, not PINs, and blocks a mismatch', async () => {
    window.location.hash = '#access_token=abc&type=recovery';
    const save = saveNewShopPassword;
    save.mockResolvedValueOnce({
      hasShop: true,
      sessionVerified: true,
      isLockedOut: false,
      lockedUntil: null,
    });
    const { container } = render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);
    window.location.hash = '';

    expect(screen.getByLabelText('Repeat new password')).toBeTruthy();
    expect(screen.queryByLabelText('Repeat 4-Digit PIN')).toBeNull();

    fireEvent.change(screen.getByLabelText('Set a new password', { selector: 'input' }), {
      target: { value: 'twelve-chars!!' },
    });
    fireEvent.change(screen.getByLabelText('Repeat new password'), {
      target: { value: 'sixteen-chars!!!' },
    });

    expect(screen.getByText(emailAuthCopy.en.newPasswordsDontMatch)).toBeTruthy();
    const cta = screen.getByRole('button', { name: 'Save new password' }) as HTMLButtonElement;
    expect(cta.disabled).toBe(true);

    fireEvent.submit(container.querySelector('form')!);
    expect(await screen.findByRole('alert')).toHaveProperty(
      'textContent',
      emailAuthCopy.en.newPasswordsDontMatch
    );
    expect(save).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Repeat new password'), {
      target: { value: 'twelve-chars!!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save new password' }));
    await waitFor(() => expect(save).toHaveBeenCalledWith('twelve-chars!!'));
  });

  it('keeps the sign-up password and retries saving it after a failure without verifying the code again', async () => {
    registerShopEmailAccount.mockResolvedValueOnce({ needsEmailCode: true });
    signInWithEmailCode.mockResolvedValueOnce({
      hasShop: false,
      sessionVerified: false,
      isLockedOut: false,
      lockedUntil: null,
    });
    completeEmailSignupPassword
      .mockRejectedValueOnce(
        new Error('We could not save your password right now. Try again in a minute.')
      )
      .mockResolvedValueOnce(undefined);

    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Full name'), {
      target: { value: 'Chanda Bwalya' },
    });
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'bwino@shop.co.zm' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'bwino-kiosk-pass' },
    });
    fireEvent.change(screen.getByLabelText('Repeat password'), {
      target: { value: 'bwino-kiosk-pass' },
    });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    fireEvent.change(await screen.findByLabelText('6-digit code'), {
      target: { value: '123456' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Verify SMS code' }));

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toMatch(/could not save your password/i)
    );
    expect(screen.getByLabelText('6-digit code')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Set up your shop & PIN' })).toBeNull();
    expect(completeEmailSignupPassword).toHaveBeenCalledWith('bwino-kiosk-pass', 'Chanda Bwalya');
    expect(signInWithEmailCode).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Verify SMS code' }));

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Set up your shop & PIN' })).toBeTruthy()
    );
    expect(signInWithEmailCode).toHaveBeenCalledTimes(1);
    expect(completeEmailSignupPassword).toHaveBeenCalledTimes(2);
    expect(completeEmailSignupPassword).toHaveBeenLastCalledWith(
      'bwino-kiosk-pass',
      'Chanda Bwalya'
    );
  });

  it('keeps the owner on the code step and shows the weak password message', async () => {
    registerShopEmailAccount.mockResolvedValueOnce({ needsEmailCode: true });
    signInWithEmailCode.mockResolvedValueOnce({
      hasShop: false,
      sessionVerified: false,
      isLockedOut: false,
      lockedUntil: null,
    });
    completeEmailSignupPassword.mockRejectedValueOnce(
      Object.assign(new Error('Raw Supabase weak password message'), { code: 'weak_password' })
    );

    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Full name'), {
      target: { value: 'Bwino Kiosk' },
    });
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'bwino@shop.co.zm' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'bwino-kiosk-pass' },
    });
    fireEvent.change(screen.getByLabelText('Repeat password'), {
      target: { value: 'bwino-kiosk-pass' },
    });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

    fireEvent.change(await screen.findByLabelText('6-digit code'), {
      target: { value: '123456' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Verify SMS code' }));

    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toBe(emailAuthCopy.en.signupPasswordWeak)
    );
    expect(screen.queryByText(/Raw Supabase/)).toBeNull();
    expect(screen.getByLabelText('6-digit code')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Set up your shop & PIN' })).toBeNull();
  });

  it('does not save a sign-up password on normal code sign-in', async () => {
    sendEmailSignInCode.mockResolvedValueOnce({ email: 'matero@shop.co.zm' });
    signInWithEmailCode.mockResolvedValueOnce({
      hasShop: true,
      sessionVerified: false,
      isLockedOut: false,
      lockedUntil: null,
    });

    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: translations.en.logInBtn }));
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'matero@shop.co.zm' },
    });
    fireEvent.click(screen.getByRole('button', { name: emailAuthCopy.en.sendCodeInstead }));

    fireEvent.change(await screen.findByLabelText('6-digit code'), {
      target: { value: '123456' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Verify SMS code' }));

    await waitFor(() =>
      expect(signInWithEmailCode).toHaveBeenCalledWith('matero@shop.co.zm', '123456')
    );
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Enter your shop PIN' })).toBeTruthy()
    );
    expect(completeEmailSignupPassword).not.toHaveBeenCalled();
  });

  it('still renders the admin panel when the host omits setLanguage', () => {
    // Deliberately no `setLanguage`: older hosts must not crash the panel.
    const base = {
      shop: null,
      isScreenLocked: false,
      isOnline: true,
      t: translations.en,
      language: 'en',
      isLoading: false,
      loginAsAdmin,
      resetEmailPassword,
      completeAdminMfa: vi.fn(),
      cancelEmailLogin: vi.fn(),
    };
    vi.mocked(useShop).mockReturnValue(base as unknown as ReturnType<typeof useShop>);
    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Admin sign in' }));
    expect(screen.getByRole('heading', { name: 'Admin sign in' })).toBeTruthy();
    const pills = screen.getAllByRole('button', { name: 'Chinyanja' });
    expect(pills.every((pill) => (pill as HTMLButtonElement).disabled)).toBe(true);
  });
});

describe('Redesigned authentication front door', () => {
  it('shows the sign-in heading, supporting copy, rotating line and honest pricing', () => {
    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: translations.en.logInBtn }));

    expect(screen.getByRole('heading', { name: 'Welcome back.' })).toBeTruthy();
    expect(screen.getByText(emailAuthCopy.en.subSignInEmail)).toBeTruthy();
    expect(screen.getByText(SIGN_IN_ROTATING_MESSAGES[0])).toBeTruthy();
    expect(screen.getAllByText(AUTH_TRUST_MESSAGES.trial).length).toBeGreaterThan(0);
    expect(screen.getAllByText(AUTH_TRUST_MESSAGES.manualPayments).length).toBeGreaterThan(0);
    expect(screen.getAllByText(AUTH_TRUST_MESSAGES.recordsRetained).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: emailAuthCopy.en.googleBtn })).toBeTruthy();
  });

  it('shows the registration heading, full name, supporting copy and rotating line', () => {
    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'Take control of your business.' })).toBeTruthy();
    expect(screen.getByText(emailAuthCopy.en.subCreateEmail)).toBeTruthy();
    expect(screen.getByText(REGISTER_ROTATING_MESSAGES[0])).toBeTruthy();
    expect(screen.getByLabelText('Full name')).toBeTruthy();
    expect(screen.getByLabelText('Email address')).toBeTruthy();
    expect(screen.getByLabelText('Password')).toBeTruthy();
    expect(screen.getByLabelText('Repeat password')).toBeTruthy();
    expect(screen.getByRole('button', { name: emailAuthCopy.en.googleBtn })).toBeTruthy();
  });

  it('requires a full name before creating an account', () => {
    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);
    const submit = screen.getByRole('button', { name: 'Create account' }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'bwino@shop.co.zm' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'bwino-kiosk-pass' },
    });
    fireEvent.change(screen.getByLabelText('Repeat password'), {
      target: { value: 'bwino-kiosk-pass' },
    });
    fireEvent.click(screen.getByRole('checkbox'));
    expect(submit.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText('Full name'), {
      target: { value: 'Chanda Bwalya' },
    });
    expect(submit.disabled).toBe(false);
    fireEvent.click(submit);
    expect(registerShopEmailAccount).toHaveBeenCalledWith(
      'bwino@shop.co.zm',
      'bwino-kiosk-pass',
      undefined
    );
  });

  it('toggles password visibility without losing the typed value', () => {
    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);
    const password = screen.getByLabelText('Password') as HTMLInputElement;
    expect(password.type).toBe('password');
    fireEvent.click(screen.getAllByRole('button', { name: 'Show password' })[0]);
    expect(password.type).toBe('text');
    fireEvent.click(screen.getAllByRole('button', { name: 'Hide password' })[0]);
    expect(password.type).toBe('password');
  });

  it('switches between registration and sign-in with the footer links', () => {
    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(screen.getByRole('heading', { name: 'Welcome back.' })).toBeTruthy();
    expect(screen.queryByLabelText('Full name')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: emailAuthCopy.en.createAccountLink }));
    expect(screen.getByRole('heading', { name: 'Take control of your business.' })).toBeTruthy();
    expect(screen.getByLabelText('Full name')).toBeTruthy();
  });

  it('uses Google OAuth on both the registration and sign-in screens', () => {
    signInWithGoogle.mockResolvedValue(undefined);
    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: emailAuthCopy.en.googleBtn }));
    expect(signInWithGoogle).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: translations.en.logInBtn }));
    fireEvent.click(screen.getByRole('button', { name: emailAuthCopy.en.googleBtn }));
    expect(signInWithGoogle).toHaveBeenCalledTimes(2);
  });

  it('sends a password recovery email from the sign-in screen', async () => {
    sendShopResetEmail.mockResolvedValueOnce(undefined);
    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: translations.en.logInBtn }));
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'matero@shop.co.zm' },
    });
    fireEvent.click(screen.getByRole('button', { name: emailAuthCopy.en.forgotPassword }));

    expect(screen.getByRole('heading', { name: emailAuthCopy.en.titleForgot })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: emailAuthCopy.en.sendResetLink }));
    await waitFor(() =>
      expect(sendShopResetEmail).toHaveBeenCalledWith('matero@shop.co.zm', undefined)
    );
    expect(await screen.findByRole('status').then((n) => n.textContent)).toMatch(
      /Check your email/
    );
  });

  it('signs out of the locked shop from the offline unlock screen', async () => {
    logout.mockResolvedValueOnce(undefined);
    vi.mocked(useShop).mockReturnValue({
      shop: { id: 'shop-uuid-1', name: 'Matero Mart', ownerPhone: '+260977123456' },
      isScreenLocked: true,
      isOnline: false,
      t: translations.en,
      language: 'en',
      setLanguage: vi.fn(),
      unlockLocalScreen,
      logout,
    } as unknown as ReturnType<typeof useShop>);

    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Sign out of this shop' }));
    await waitFor(() => expect(logout).toHaveBeenCalledOnce());
  });

  it('never ticks the consent box when the shopkeeper reads the terms or privacy page', () => {
    render(<AuthScreen onOpenHelp={vi.fn()} onAdminSignedIn={vi.fn()} />);

    // The box names the whole agreement, so a screen-reader user knows exactly
    // what they are accepting.
    const consent = screen.getByRole('checkbox', { name: /i agree to/i }) as HTMLInputElement;
    expect(consent.checked).toBe(false);

    // Opening the legal text must not silently accept on the shopkeeper's behalf.
    fireEvent.click(screen.getByRole('button', { name: 'Read the terms of service' }));
    expect(consent.checked).toBe(false);
    expect(
      screen.getByRole('tab', { name: 'Terms of Service' }).getAttribute('aria-selected')
    ).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(consent.checked).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Read the privacy policy' }));
    expect(consent.checked).toBe(false);
    expect(screen.getByRole('tab', { name: 'Privacy Policy' }).getAttribute('aria-selected')).toBe(
      'true'
    );
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    // Tapping the sentence still behaves like a label.
    const sentence = consent.parentElement?.parentElement?.querySelector('p') as HTMLElement;
    fireEvent.click(sentence);
    expect(consent.checked).toBe(true);
    fireEvent.click(sentence);
    expect(consent.checked).toBe(false);
  });
});
