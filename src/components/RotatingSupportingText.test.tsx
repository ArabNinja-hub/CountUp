// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { RotatingSupportingText } from './RotatingSupportingText';

const MESSAGES = ['First line.', 'Second line.', 'Third line.'] as const;

function mockReducedMotion(matches: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    configurable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  mockReducedMotion(false);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => 'visible',
  });
});

describe('RotatingSupportingText', () => {
  it('shows the first message, then flips through each message every 3 seconds', () => {
    const { container } = render(<RotatingSupportingText messages={MESSAGES} />);

    expect(screen.getByText('First line.')).toBeTruthy();
    expect(container.querySelector('.auth-flip-in')).toBeNull();
    expect(container.querySelector('.auth-flip-stage')?.className).toContain('h-[2.75rem]');
    // Decorative: the screen's static supporting line is what assistive tech reads,
    // so a rotation loop never changes text under a screen reader.
    expect(container.querySelector('.auth-flip-stage')?.getAttribute('aria-hidden')).toBe('true');

    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByText('Second line.')).toBeTruthy();
    expect(screen.getByText('First line.')).toBeTruthy();
    expect(container.querySelector('.auth-flip-out')?.textContent).toBe('First line.');
    expect(container.querySelector('.auth-flip-in')?.textContent).toBe('Second line.');

    // The outgoing layer clears once the flip finishes.
    act(() => vi.advanceTimersByTime(700));
    expect(screen.queryByText('First line.')).toBeNull();

    act(() => vi.advanceTimersByTime(2300));
    expect(screen.getByText('Third line.')).toBeTruthy();

    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByText('First line.')).toBeTruthy();
  });

  it('holds the first line without animation when reduced motion is requested', () => {
    mockReducedMotion(true);
    const { container } = render(<RotatingSupportingText messages={MESSAGES} />);

    act(() => vi.advanceTimersByTime(9000));
    expect(screen.getByText('First line.')).toBeTruthy();
    expect(screen.queryByText('Second line.')).toBeNull();
    expect(container.querySelector('.auth-flip-in')).toBeNull();
  });

  it('pauses when the browser tab is hidden and resumes when it is visible', () => {
    render(<RotatingSupportingText messages={MESSAGES} />);

    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'hidden',
    });
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    act(() => vi.advanceTimersByTime(7000));
    expect(screen.getByText('First line.')).toBeTruthy();

    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'visible',
    });
    act(() => document.dispatchEvent(new Event('visibilitychange')));
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByText('Second line.')).toBeTruthy();
  });

  it('pauses when the element is scrolled out of view via IntersectionObserver', () => {
    let notify: ((entries: { isIntersecting: boolean }[]) => void) | null = null;
    class FakeObserver {
      constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
        notify = callback;
      }
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal('IntersectionObserver', FakeObserver);

    render(<RotatingSupportingText messages={MESSAGES} />);
    act(() => notify?.([{ isIntersecting: false }]));
    act(() => vi.advanceTimersByTime(9000));
    expect(screen.getByText('First line.')).toBeTruthy();

    act(() => notify?.([{ isIntersecting: true }]));
    act(() => vi.advanceTimersByTime(3000));
    expect(screen.getByText('Second line.')).toBeTruthy();
  });
});
