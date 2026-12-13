import React, { useEffect, useRef } from 'react';
import icon from '/brand/icon.png';
import { useShop } from '../context/ShopContext';
import { welcomeCopy } from '../i18n/welcomeText';

interface WelcomeTransitionProps {
  shopName: string;
  onDone: () => void;
}

/**
 * A short, calm welcome screen shown once after a shop is created.
 * It never blocks the shopkeeper: a button opens the shop at any time,
 * a timer opens it on its own, and nothing here can throw.
 */
export const WelcomeTransition: React.FC<WelcomeTransitionProps> = ({ shopName, onDone }) => {
  const { language } = useShop();
  const w = welcomeCopy[language] ?? welcomeCopy.en;
  const doneRef = useRef(false);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onDone();
  };

  const finishRef = useRef(finish);
  finishRef.current = finish;

  useEffect(() => {
    const timer = window.setTimeout(() => finishRef.current(), 2800);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-emerald-50 via-white to-white px-6 py-10 text-center"
    >
      <div className="animate-in fade-in zoom-in-95 flex flex-col items-center duration-500">
        <div className="flex h-24 w-24 items-center justify-center rounded-3xl border border-emerald-200 bg-white shadow-sm">
          <img
            src={icon}
            alt=""
            data-testid="welcome-logo"
            className="h-16 w-16 select-none object-contain"
          />
        </div>

        <h1 className="mt-6 text-2xl font-black tracking-tight text-slate-950">{w.title}</h1>

        <p className="mt-2 max-w-xs break-words text-sm font-semibold text-slate-700">
          {w.ready(shopName)}
        </p>
        <p className="mt-1 text-xs text-slate-500">{w.opening}</p>

        <div
          aria-hidden="true"
          className="mt-6 h-1.5 w-40 animate-pulse overflow-hidden rounded-full bg-emerald-200"
        />
      </div>

      <button
        type="button"
        onClick={finish}
        className="mt-10 min-h-[48px] w-full max-w-xs rounded-xl bg-emerald-900 px-5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-emerald-950"
      >
        {w.openNow}
      </button>
    </div>
  );
};
