# Turning CountUp into an Android app

Capacitor is set up in this repo. It wraps the same web build the Cloudflare
Worker serves into an Android app, so no second code base is needed.

## What is already in place

- `@capacitor/core`, `@capacitor/android` and `@capacitor/cli` (v9).
- `capacitor.config.ts`:
  - app id `zm.countup.shop`
  - app name `CountUp`
  - web folder `dist` (the normal Vite build output)
- npm scripts for build, add and sync.
- `android/` and `ios/` are ignored by git, because they are generated.

Checked on the build machine: `npm run build:mobile`, `npx cap add android` and
`npx cap sync android` all work. The generated project uses app id
`zm.countup.shop`, name `CountUp`, Android 8.0 (API 26) or newer, and target
API 37. The built site was copied to
`android/app/src/main/assets/public`.

## What you need on your computer

1. **Android Studio** (it brings the Android SDK and a JDK).
2. **Node.js 20 or newer**.
3. The repo on the machine.

## Steps to get the app on a phone

```bash
npm install
npm run cap:add:android     # once: creates the android/ folder
npm run cap:android         # build the site, copy it in, open Android Studio
```

Then in Android Studio press the green run button with a phone connected (USB
debugging on) or an emulator selected.

After any code change, run `npm run cap:sync` and run the app again from
Android Studio.

## Making a file to install or publish

In Android Studio: **Build → Generate Signed App Bundle / APK**.

- **APK**: for sending to a phone by WhatsApp or a memory card.
- **AAB**: the format Google Play wants.

You need a keystore file for this. Android Studio can create one. **Keep the
keystore and its passwords safe.** Without them you cannot send an update of
the same app to the Play Store.

The app talks to the same Supabase project, so live data, PIN and sign-in work
as they do on the web.

## Things to change when the app is built

- **The Print / PDF button on Reports does nothing in the WebView.** Android
  has no browser print dialog. The plans are to save the report to a file and
  share it (for example with the `@capacitor/filesystem` and `@capacitor/share`
  plugins). The web version keeps working as it does now.
- **The app icon and the splash screen** are still the Capacitor defaults. Put
  the CountUp icon in `android/app/src/main/res/`.
- **The service worker** (`sw.js`) is copied into the app but is not needed
  there. If caching ever shows an old screen, remove `sw.js` from the copied
  assets.
- **Internet is needed** for sign-in, Turnstile and saving to Supabase.
