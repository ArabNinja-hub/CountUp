import React, { useEffect, useRef } from 'react';
import { ShieldCheck } from 'lucide-react';
import { getTurnstileSiteKey } from '../supabase/client';

interface TurnstileGlobal {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      callback: (token: string) => void;
      'expired-callback'?: () => void;
      'error-callback'?: () => void;
      theme?: 'light' | 'dark' | 'auto';
    }
  ) => string;
  remove?: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileGlobal;
  }
}

interface TurnstileFieldProps {
  onTokenChange: (token: string | undefined, ready: boolean) => void;
  resetSignal?: number;
  securityCheck?: string;
  protectedNote?: string;
  /** Widget colour scheme; the green-and-white auth front door uses 'light'. */
  theme?: 'light' | 'dark';
}

const TURNSTILE_SCRIPT_SRC =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

export const TurnstileField: React.FC<TurnstileFieldProps> = ({
  onTokenChange,
  resetSignal = 0,
  securityCheck = 'Security check',
  protectedNote = 'Protected by SMS one-time verification code',
  theme = 'light',
}) => {
  const siteKey = getTurnstileSiteKey();
  const containerRef = useRef<HTMLDivElement>(null);
  const callbackRef = useRef(onTokenChange);
  callbackRef.current = onTokenChange;

  useEffect(() => {
    if (!siteKey) {
      callbackRef.current(undefined, true);
      return;
    }

    let cancelled = false;
    let widgetId: string | null = null;
    callbackRef.current(undefined, false);

    const mountWidget = () => {
      if (cancelled || !containerRef.current || !window.turnstile) return;
      containerRef.current.innerHTML = '';
      widgetId = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme,
        callback: (token: string) => {
          if (!cancelled) callbackRef.current(token, true);
        },
        'expired-callback': () => {
          if (!cancelled) callbackRef.current(undefined, false);
        },
        'error-callback': () => {
          if (!cancelled) callbackRef.current(undefined, false);
        },
      });
    };

    if (window.turnstile) {
      mountWidget();
    } else {
      let script = document.querySelector<HTMLScriptElement>(
        `script[src="${TURNSTILE_SCRIPT_SRC}"]`
      );
      const onLoad = () => mountWidget();
      if (!script) {
        script = document.createElement('script');
        script.src = TURNSTILE_SCRIPT_SRC;
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
      script.addEventListener('load', onLoad);
      return () => {
        cancelled = true;
        script?.removeEventListener('load', onLoad);
        if (widgetId && window.turnstile?.remove) {
          window.turnstile.remove(widgetId);
        }
      };
    }

    return () => {
      cancelled = true;
      if (widgetId && window.turnstile?.remove) {
        window.turnstile.remove(widgetId);
      }
    };
  }, [siteKey, resetSignal, theme]);

  const dark = theme === 'dark';

  if (!siteKey) {
    return (
      <div
        className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-[11.5px] font-medium ${
          dark
            ? 'border-white/[0.09] bg-white/[0.03] text-[#9bb0cc]'
            : 'border-emerald-200/60 bg-emerald-50/50 text-emerald-900/80'
        }`}
      >
        <ShieldCheck
          className={`h-3.5 w-3.5 shrink-0 ${dark ? 'text-[#9cc2f5]' : 'text-emerald-700'}`}
          aria-hidden="true"
        />
        <span>{protectedNote}</span>
      </div>
    );
  }

  return (
    <div>
      <p
        className={`mb-2 text-[12.5px] font-semibold tracking-[0.01em] ${
          dark ? 'text-[#d5dfed]' : 'text-slate-700'
        }`}
      >
        {securityCheck}
      </p>
      <div
        ref={containerRef}
        data-testid="turnstile-widget"
        className={`min-h-[65px] overflow-hidden rounded-xl border p-1.5 ${
          dark ? 'border-white/[0.1] bg-white/[0.04]' : 'border-slate-200/80 bg-slate-50/70'
        }`}
      />
    </div>
  );
};
