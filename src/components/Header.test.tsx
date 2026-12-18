// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Header } from './Header';
import { readFileSync } from 'node:fs';

vi.mock('../context/ShopContext', () => ({
  useShop: () => ({
    shop: { name: 'My Shop', ownerPhone: '0977123456' },
    t: { close: 'Close', logout: 'Log out', onlineSynced: 'Online' },
    language: 'en',
    setLanguage: vi.fn(),
    isOnline: true,
    pendingSyncCount: 0,
    isSyncing: false,
    syncNow: vi.fn(),
    logout: vi.fn(),
    lockScreen: vi.fn(),
    items: [],
    customers: [],
    isAdmin: false,
    subscription: { status: 'active' },
    setActiveTab: vi.fn(),
  }),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('settings drawer', () => {
  it('excludes the full-height drawer from the mobile dialog height limit', () => {
    expect(readFileSync('src/index.css', 'utf8')).toContain(
      '.fixed.inset-0 > .bg-white:not(.settings-drawer)'
    );
  });

  it('opens as a dialog, traps keyboard focus, and closes with Escape', () => {
    render(<Header onOpenHelp={vi.fn()} />);
    const trigger = screen.getByRole('button', { name: 'Settings' });
    fireEvent.click(trigger);
    const dialog = screen.getByRole('dialog', { name: 'Settings' });
    expect(dialog.className).toContain('w-[min(62vw,390px)]');
    expect(dialog.className).toContain('sm:w-[390px]');
    const close = within(dialog).getByRole('button', { name: 'Close' });
    expect(document.activeElement).toBe(close);
    expect(document.body.style.overflow).toBe('hidden');
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Log out' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(document.body.style.overflow).toBe('');
  });

  it('keeps subscription navigation available and closes the drawer', () => {
    const listener = vi.fn();
    window.addEventListener('open-plan', listener);
    render(<Header onOpenHelp={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Settings' })).getByRole('button', {
        name: /subscription/i,
      })
    );
    expect(listener).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull();
    window.removeEventListener('open-plan', listener);
  });
});
