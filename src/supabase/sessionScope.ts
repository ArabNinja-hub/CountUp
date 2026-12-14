/**
 * "Remember me" support for the email/password front door.
 *
 * Supabase normally writes the saved session to localStorage, so a shopkeeper
 * stays signed in after closing the browser. When the shopkeeper unticks
 * "Remember me on this phone", the session is written to sessionStorage
 * instead: it lives while the tab is open and disappears when the browser
 * closes. The sign-in call itself, the tokens and the Edge Functions are not
 * touched — only where the browser keeps the saved session.
 */

/** Same key the Supabase client uses for its saved session. */
export const AUTH_STORAGE_KEY = 'countup_supabase_auth';

const REMEMBER_KEY = 'countup_remember_session';

/** Remembers the choice itself, so the checkbox starts the way it was left. */
export function setRememberSession(remember: boolean): void {
  try {
    window.localStorage.setItem(REMEMBER_KEY, remember ? '1' : '0');
  } catch {
    // Private mode or blocked storage: the app still signs in normally.
  }
}

/** Defaults to true, which is the app's behaviour before this setting existed. */
export function getRememberSession(): boolean {
  try {
    return window.localStorage.getItem(REMEMBER_KEY) !== '0';
  } catch {
    return true;
  }
}

/** Moves a saved session to the storage the shopkeeper chose. */
export function applySessionScope(): void {
  if (typeof window === 'undefined') return;
  try {
    if (getRememberSession()) {
      const saved = window.sessionStorage.getItem(AUTH_STORAGE_KEY);
      if (saved !== null) {
        window.localStorage.setItem(AUTH_STORAGE_KEY, saved);
        window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
      }
    } else {
      const saved = window.localStorage.getItem(AUTH_STORAGE_KEY);
      if (saved !== null) {
        window.sessionStorage.setItem(AUTH_STORAGE_KEY, saved);
        window.localStorage.removeItem(AUTH_STORAGE_KEY);
      }
    }
  } catch {
    // Storage may be blocked; the session then simply lasts for this page.
  }
}

/** Storage adapter handed to Supabase so the choice is honoured on every write. */
export const sessionAwareStorage = {
  getItem(key: string): string | null {
    try {
      return window.localStorage.getItem(key) ?? window.sessionStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    try {
      if (getRememberSession()) {
        window.sessionStorage.removeItem(key);
        window.localStorage.setItem(key, value);
      } else {
        window.localStorage.removeItem(key);
        window.sessionStorage.setItem(key, value);
      }
    } catch {
      // Ignore: the app keeps working for this page.
    }
  },
  removeItem(key: string): void {
    try {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    } catch {
      // Ignore.
    }
  },
};
