import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Capacitor settings for the Android app.
 *
 * The web app is plain static files in `dist`, so the Android shell loads the
 * same build that the Cloudflare Worker serves. Nothing here talks to a dev
 * server: `npm run cap:sync` builds `dist` for the root path, then copies it
 * into the Android project.
 *
 * The Android project itself is not committed. Create it once with
 * `npm run cap:add:android` (see docs/CAPACITOR_ANDROID.md).
 */
const config: CapacitorConfig = {
  appId: 'zm.countup.shop',
  appName: 'CountUp',
  webDir: 'dist',
};

export default config;
