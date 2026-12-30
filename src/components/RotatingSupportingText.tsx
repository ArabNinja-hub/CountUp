import React, { useEffect, useRef, useState } from 'react';

interface RotatingSupportingTextProps {
  /** Stable array of short lines; pass a module-level constant so the cycle does not reset. */
  messages: readonly string[];
  /** Time each message stays on screen, in milliseconds. */
  intervalMs?: number;
  className?: string;
}

const FLIP_DURATION_MS = 680;

/**
 * A quiet vertical 3D text flip used for the supporting line on the sign-in
 * and registration screens.
 *
 * - Fixed height: the surrounding form never shifts as copy changes.
 * - Pauses when the tab is hidden or the element is scrolled out of view.
 * - Under `prefers-reduced-motion: reduce`, holds the first line with no motion.
 */
export const RotatingSupportingText: React.FC<RotatingSupportingTextProps> = ({
  messages,
  intervalMs = 3000,
  className = '',
}) => {
  const [flip, setFlip] = useState<{ current: number; previous: number | null }>({
    current: 0,
    previous: null,
  });
  const [inView, setInView] = useState(true);
  const [pageVisible, setPageVisible] = useState(
    () => typeof document === 'undefined' || document.visibilityState === 'visible'
  );
  const [reducedMotion, setReducedMotion] = useState(
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const rootRef = useRef<HTMLDivElement>(null);

  // Switching between sign-in and registration starts at that screen's first line.
  useEffect(() => {
    setFlip({ current: 0, previous: null });
  }, [messages]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);
    query.addEventListener?.('change', onChange);
    return () => query.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    const onVisibilityChange = () => setPageVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  useEffect(() => {
    const node = rootRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => setInView(entries[0]?.isIntersecting ?? true),
      { threshold: 0.1 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (reducedMotion || !pageVisible || !inView || messages.length < 2) return;
    const timer = window.setInterval(() => {
      setFlip(({ current }) => ({
        current: (current + 1) % messages.length,
        previous: current,
      }));
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [reducedMotion, pageVisible, inView, messages.length, intervalMs]);

  useEffect(() => {
    if (flip.previous === null) return;
    const timer = window.setTimeout(
      () => setFlip((state) => ({ ...state, previous: null })),
      FLIP_DURATION_MS
    );
    return () => window.clearTimeout(timer);
  }, [flip.previous]);

  const animate = !reducedMotion && flip.previous !== null;
  const activeMessage = messages[flip.current] ?? '';
  const outgoingMessage = flip.previous === null ? '' : (messages[flip.previous] ?? '');

  // Decorative only: every screen keeps its own static supporting line above
  // this one, so assistive tech never has copy change under it every three
  // seconds (and never announces the same rotation loop forever).
  return (
    <div
      ref={rootRef}
      className={`auth-flip-stage relative h-[2.75rem] overflow-hidden ${className}`}
      aria-hidden="true"
    >
      {animate && (
        <div
          key={`out-${flip.previous}`}
          aria-hidden="true"
          className="auth-flip-out absolute inset-0 flex items-center"
        >
          {outgoingMessage}
        </div>
      )}
      <div
        key={`in-${flip.current}`}
        className={`absolute inset-0 flex items-center ${animate ? 'auth-flip-in' : ''}`}
      >
        {activeMessage}
      </div>
    </div>
  );
};
