// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { FRAME_BLOCKED_MESSAGE, isFramed, showFrameBlockedNotice } from './frameGuard';

describe('frameGuard (clickjacking protection without server headers)', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('treats a top-level page as not framed', () => {
    const self = { name: 'window' };
    expect(isFramed({ self, top: self })).toBe(false);
  });

  it('treats a page inside an iframe as framed', () => {
    expect(isFramed({ self: {}, top: {} })).toBe(true);
  });

  it('treats an unreadable cross-origin parent as framed', () => {
    const win = {
      self: {},
      get top(): unknown {
        throw new Error('Blocked a frame with origin');
      },
    };
    expect(isFramed(win)).toBe(true);
  });

  it('replaces the app root with a notice so nothing is clickable', () => {
    document.body.innerHTML = '<div id="root"><button>Record a sale</button></div>';
    showFrameBlockedNotice(document);
    const root = document.getElementById('root')!;
    expect(root.textContent).toBe(FRAME_BLOCKED_MESSAGE);
    expect(root.querySelector('button')).toBeNull();
    expect(root.getAttribute('role')).toBe('alert');
  });

  it('does nothing when the app root is missing', () => {
    expect(() => showFrameBlockedNotice(document)).not.toThrow();
  });
});
