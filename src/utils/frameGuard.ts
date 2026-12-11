/**
 * GitHub Pages cannot send `X-Frame-Options` or a `frame-ancestors` CSP header,
 * so the app must refuse to render inside another site's iframe itself. Without
 * this, another page can overlay CountUp and trick a shopkeeper into tapping
 * the wrong button (clickjacking).
 */

type FrameWindow = {
  self: unknown;
  top: unknown;
};

export const FRAME_BLOCKED_MESSAGE =
  'CountUp cannot open inside another page. Open the CountUp link directly in your browser.';

/** True when the document is embedded in a frame (or the frame parent cannot be read). */
export function isFramed(win: FrameWindow = window as unknown as FrameWindow): boolean {
  try {
    return win.self !== win.top;
  } catch {
    // A cross-origin parent throws when touched, which means we are framed.
    return true;
  }
}

/** Replaces the app with a short notice so no part of CountUp is clickable in a frame. */
export function showFrameBlockedNotice(doc: Document = document): void {
  const root = doc.getElementById('root');
  if (!root) return;
  root.textContent = FRAME_BLOCKED_MESSAGE;
  root.setAttribute('role', 'alert');
  root.setAttribute(
    'style',
    'font-family: system-ui, sans-serif; font-size: 18px; line-height: 1.5; padding: 24px;'
  );
}
