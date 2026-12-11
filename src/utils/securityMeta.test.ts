import { describe, expect, it } from 'vitest';
import {
  buildContentSecurityPolicy,
  buildMetaContentSecurityPolicy,
  securityMetaPlugin,
} from '../../scripts/security-headers';

function pluginTags(supabaseUrl?: string) {
  const plugin = securityMetaPlugin(supabaseUrl);
  const transform = plugin.transformIndexHtml;
  const run = typeof transform === 'function' ? transform : transform?.handler;
  return run!.call({} as never, '', {} as never);
}

describe('GitHub Pages security meta tags', () => {
  const supabaseUrl = 'https://abcdefghijklm.supabase.co';

  it('carries the CSP in a meta tag because GitHub Pages drops the _headers file', () => {
    const metaCsp = buildMetaContentSecurityPolicy(supabaseUrl);
    expect(metaCsp).toBe(
      buildContentSecurityPolicy(supabaseUrl)
        .split('; ')
        .filter((directive) => !directive.startsWith('frame-ancestors'))
        .join('; ')
    );
    // Browsers ignore frame-ancestors in a meta policy.
    expect(metaCsp).not.toContain('frame-ancestors');
    expect(metaCsp).toContain("script-src 'self' https://challenges.cloudflare.com");
    expect(metaCsp).not.toContain("'unsafe-eval'");
    expect(metaCsp).toContain(
      "connect-src 'self' https://abcdefghijklm.supabase.co wss://abcdefghijklm.supabase.co https://challenges.cloudflare.com"
    );
  });

  it('injects the policy and referrer meta first in the built head', () => {
    expect(pluginTags(supabaseUrl)).toEqual([
      {
        tag: 'meta',
        attrs: {
          'http-equiv': 'Content-Security-Policy',
          content: buildMetaContentSecurityPolicy(supabaseUrl),
        },
        injectTo: 'head-prepend',
      },
      {
        tag: 'meta',
        attrs: { name: 'referrer', content: 'strict-origin-when-cross-origin' },
        injectTo: 'head-prepend',
      },
    ]);
  });

  it('does not run on the dev server, which needs inline React refresh scripts', () => {
    expect(securityMetaPlugin(supabaseUrl).apply).toBe('build');
  });
});
