import { describe, it, expect, vi, beforeEach } from 'vitest';

const { authMock, functionsMock } = vi.hoisted(() => ({
  functionsMock: { invoke: vi.fn() },
  authMock: {
    signInWithOtp: vi.fn(),
    verifyOtp: vi.fn(),
    signUp: vi.fn(),
    signInWithPassword: vi.fn(),
    resetPasswordForEmail: vi.fn(),
    updateUser: vi.fn(),
    refreshSession: vi.fn(),
    signInWithOAuth: vi.fn(),
    signOut: vi.fn(),
  },
}));

vi.mock('../../supabase/client', () => ({
  supabase: { auth: authMock, functions: functionsMock },
  isSupabaseConfigured: () => true,
  openedPasswordRecoveryLink: false,
}));

import {
  AuthServiceError,
  requestEmailCode,
  verifyEmailCode,
  signUpWithShopEmail,
  signInWithShopEmailPassword,
  sendShopPasswordResetEmail,
  updatePasswordAfterReset,
  startGoogleSignIn,
  signOutEverywhere,
} from '../authService';

const session = {
  access_token: 'test-token',
  user: {
    id: 'user-1',
    email: 'keeper@shop.co.zm',
    phone: null,
    app_metadata: {},
  },
} as never;

beforeEach(() => {
  vi.clearAllMocks();
  authMock.refreshSession.mockResolvedValue({ data: { session }, error: null });
  functionsMock.invoke.mockResolvedValue({ data: { ok: true, sent: true }, error: null });
});

describe('email sign-in', () => {
  it('sends a code to a tidied email address and never creates a new account by accident', async () => {
    authMock.signInWithOtp.mockResolvedValue({ error: null });
    const result = await requestEmailCode('  Keeper@Shop.CO.ZM ');
    expect(result.email).toBe('keeper@shop.co.zm');
    expect(authMock.signInWithOtp).toHaveBeenCalledWith({
      email: 'keeper@shop.co.zm',
      options: { shouldCreateUser: false },
    });
  });

  it('rejects a malformed email before any network call', async () => {
    await expect(requestEmailCode('not-an-email')).rejects.toBeInstanceOf(AuthServiceError);
    expect(authMock.signInWithOtp).not.toHaveBeenCalled();
  });

  it('still sends the sign-in code with our own sender when the Supabase mailer fails', async () => {
    authMock.signInWithOtp.mockResolvedValue({
      error: { message: 'Error sending magic link email', code: 'unexpected_failure' },
    });
    const result = await requestEmailCode('keeper@shop.co.zm');
    expect(result.email).toBe('keeper@shop.co.zm');
    expect(functionsMock.invoke).toHaveBeenCalledWith('send-auth-email', {
      body: { email: 'keeper@shop.co.zm', purpose: 'signin' },
    });
  });

  it('keeps the security check error and does not send a code', async () => {
    authMock.signInWithOtp.mockResolvedValue({
      error: { message: 'Captcha protection: request denied', code: 'captcha_failed' },
    });
    await expect(requestEmailCode('keeper@shop.co.zm')).rejects.toThrow(/security check/i);
    expect(functionsMock.invoke).not.toHaveBeenCalled();
  });

  it('says plainly when no account uses the email', async () => {
    authMock.signInWithOtp.mockResolvedValue({
      error: { message: 'Signups not allowed for otp', code: 'otp_disabled' },
    });
    functionsMock.invoke.mockResolvedValue({
      data: null,
      error: {
        message: 'Edge Function returned a non-2xx status code',
        context: new Response(
          JSON.stringify({
            error: 'No CountUp account uses this email. Create an account first.',
            code: 'user_not_found',
          })
        ),
      },
    });
    await expect(requestEmailCode('keeper@shop.co.zm')).rejects.toThrow(/No CountUp account/i);
  });

  it('opens a session for a correct 6-digit code', async () => {
    authMock.verifyOtp.mockResolvedValue({ data: { session }, error: null });
    const identity = await verifyEmailCode('keeper@shop.co.zm', '123 456');
    expect(authMock.verifyOtp).toHaveBeenCalledWith({
      email: 'keeper@shop.co.zm',
      token: '123456',
      type: 'email',
    });
    expect(identity.email).toBe('keeper@shop.co.zm');
  });

  it('refuses a short code in plain words', async () => {
    await expect(verifyEmailCode('keeper@shop.co.zm', '1234')).rejects.toThrow(/6-digit code/);
    expect(authMock.verifyOtp).not.toHaveBeenCalled();
  });

  it('tells the user when the password does not match', async () => {
    authMock.signInWithPassword.mockResolvedValue({
      data: { session: null },
      error: { message: 'Invalid login credentials', code: 'invalid_credentials' },
    });
    await expect(
      signInWithShopEmailPassword('keeper@shop.co.zm', 'wrong-password')
    ).rejects.toThrow(/do not match/);
  });

  it('asks for the email code and sends it through Resend when sign-up needs confirmation', async () => {
    authMock.signUp.mockResolvedValue({ data: { session: null, user: null }, error: null });
    const result = await signUpWithShopEmail('keeper@shop.co.zm', 'long-enough-pass');
    expect(result.needsEmailCode).toBe(true);
    expect(result.identity).toBeNull();
    expect(functionsMock.invoke).toHaveBeenCalledWith('send-auth-email', {
      body: { email: 'keeper@shop.co.zm', purpose: 'signup' },
    });
  });

  it('creates the account with our own sender when Supabase sign-up fails to send its email', async () => {
    authMock.signUp.mockResolvedValue({
      data: { session: null, user: null },
      error: { message: 'Error sending confirmation email', code: 'unexpected_failure' },
    });
    const result = await signUpWithShopEmail('keeper@shop.co.zm', 'long-enough-pass');
    expect(result.needsEmailCode).toBe(true);
    expect(functionsMock.invoke).toHaveBeenCalledWith('send-auth-email', {
      body: { email: 'keeper@shop.co.zm', purpose: 'signup', password: 'long-enough-pass' },
    });
  });

  it('tells the user when the sign-up code email could not be sent', async () => {
    authMock.signUp.mockResolvedValue({ data: { session: null, user: null }, error: null });
    functionsMock.invoke.mockResolvedValue({
      data: null,
      error: new Error('Edge Function returned a non-2xx status code'),
    });
    await expect(signUpWithShopEmail('keeper@shop.co.zm', 'long-enough-pass')).rejects.toThrow(
      /could not send the email/i
    );
  });

  it('refuses a password shorter than 12 characters on sign-up', async () => {
    await expect(signUpWithShopEmail('keeper@shop.co.zm', 'short')).rejects.toThrow(
      /12 characters/
    );
    expect(authMock.signUp).not.toHaveBeenCalled();
  });

  it('sends the reset link with our own sender and shows plain words when it fails', async () => {
    authMock.resetPasswordForEmail.mockResolvedValue({ error: null });
    await sendShopPasswordResetEmail('keeper@shop.co.zm');
    expect(authMock.resetPasswordForEmail).toHaveBeenCalledTimes(1);
    expect(functionsMock.invoke).toHaveBeenCalledWith('send-auth-email', {
      body: { email: 'keeper@shop.co.zm', purpose: 'recovery' },
    });

    functionsMock.invoke.mockResolvedValue({
      data: null,
      error: new Error('Edge Function returned a non-2xx status code'),
    });
    await expect(sendShopPasswordResetEmail('keeper@shop.co.zm')).rejects.toThrow(
      /could not send the email/i
    );
  });

  it('saves a new password after the reset link and keeps the session fresh', async () => {
    authMock.updateUser.mockResolvedValue({ error: null });
    await updatePasswordAfterReset('another-long-pass');
    expect(authMock.updateUser).toHaveBeenCalledWith({ password: 'another-long-pass' });
    expect(authMock.refreshSession).toHaveBeenCalled();
  });

  it('starts Google sign-in and says so when it is not set up yet', async () => {
    authMock.signInWithOAuth.mockResolvedValue({ error: null });
    await startGoogleSignIn();
    expect(authMock.signInWithOAuth).toHaveBeenCalledWith(
      expect.objectContaining({ provider: 'google' })
    );

    authMock.signInWithOAuth.mockResolvedValue({
      error: { message: 'Unsupported provider', code: 'provider_not_enabled' },
    });
    await expect(startGoogleSignIn()).rejects.toThrow(/not ready yet/i);
  });

  it('signs out of every device', async () => {
    authMock.signOut.mockResolvedValue({ error: null });
    await signOutEverywhere();
    expect(authMock.signOut).toHaveBeenCalledWith({ scope: 'global' });
  });
});
