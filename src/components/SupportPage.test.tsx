// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SupportPage } from './SupportPage';

afterEach(cleanup);

describe('Support page', () => {
  it('gives a real person-facing channel for each contact method', () => {
    render(<SupportPage onClose={vi.fn()} />);

    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/how can we help/i);

    const whatsapp = screen.getByRole('link', { name: /chat on whatsapp/i });
    expect(whatsapp.getAttribute('href')).toBe(
      `https://wa.me/260962838581?text=${encodeURIComponent('Hello CountUp, I need help with my shop.')}`
    );
    expect(whatsapp.getAttribute('href')).not.toContain('+');

    const email = screen.getByRole('link', { name: /countupworks@gmail\.com/i });
    expect(email.getAttribute('href')).toMatch(/^mailto:countupworks@gmail\.com/);

    const call = screen.getByRole('link', { name: /call/i });
    expect(call.getAttribute('href')).toBe('tel:+260962838581');
  });

  it('opens the offline guide when the host can show it and hides it when it cannot', () => {
    const onOpenHelp = vi.fn();
    const { unmount } = render(<SupportPage onClose={vi.fn()} onOpenHelp={onOpenHelp} />);
    fireEvent.click(screen.getByRole('button', { name: /open guide/i }));
    expect(onOpenHelp).toHaveBeenCalledOnce();
    unmount();

    render(<SupportPage onClose={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /open guide/i })).toBeNull();
  });

  it('closes from the back button and keeps the answers behind their questions', () => {
    const onClose = vi.fn();
    render(<SupportPage onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(onClose).toHaveBeenCalledOnce();

    // Answers live in collapsed <details>, so the page stays short on a phone.
    const question = screen.getByText('I forgot my shop PIN');
    const details = question.closest('details');
    expect(details).not.toBeNull();
    expect(details?.open).toBe(false);
    expect(screen.getByText(/72-hour safety PIN reset/)).toBeTruthy();
  });
});
