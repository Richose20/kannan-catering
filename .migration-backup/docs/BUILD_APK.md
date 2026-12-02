# Building the Android APK — Kannan-Catering-v1.0.0.apk

Package `com.richose.kannancatering` · version 1.0.0 (versionCode 1) · Expo SDK 54 · npm only.

The APK is **hard-wired to your deployed backend**. A release build refuses to start
(`mobile/app.config.js`) if `EXPO_PUBLIC_API_URL` is missing, is `localhost`, or is not `https://`.

## Step 1 — Deploy the backend first (see DEPLOYMENT.md)
You need a public HTTPS URL, e.g. `https://kannan-catering.onrender.com`. Check `https://<url>/health` returns `{"ok":true}`.

## Step 2 — Build the APK (pick one route)

### Route A: EAS Build (Expo account, free tier works)
```bash
cd mobile
npm install
npx eas-cli login
npx eas-cli init                      # links the project to your Expo account (once)
export EXPO_PUBLIC_API_URL=https://<your-backend-url>
npm run build:apk                     # = eas build -p android --profile apk
```
EAS prints a download link for the `.apk` when done (about 10–20 min). Rename it to `Kannan-Catering-v1.0.0.apk`.
Also set the same URL in `mobile/eas.json` (`env.EXPO_PUBLIC_API_URL`) so the profile is self-contained.

### Route B: GitHub Actions (no Expo account needed)
1. Push this repo to GitHub.
2. Settings → Secrets and variables → Actions → **Variables** → add `API_URL = https://<your-backend-url>`.
3. Actions → **Android APK** → Run workflow. Download `Kannan-Catering-v1.0.0.apk` from the run's artifacts.

## Step 3 — Publish the download link
Copy the APK into `downloads/` (or the `DOWNLOADS_DIR` volume) on the server. The landing page at `/` then shows a
**Download APK** button and the file is served at `https://<your-backend-url>/downloads/Kannan-Catering-v1.0.0.apk`.

## Step 4 — Install on your phone
Open the link on the phone → allow "Install unknown apps" for the browser → Install → open **Kannan A to Z Catering**.

## Smoke test after installing
Register a customer → log in → browse menu (Veg / Non-Veg) → select dishes → submit a request → in the admin portal
(`/portal/`) send a quotation → approve it in the app → confirm the booking appears.
No internet? The app shows "Cannot reach the server. Check your internet connection."

## Signing
Builds use the Expo-managed/debug keystore, which is fine for sideloading. For Google Play, run
`eas build -p android --profile production` (AAB) and let EAS manage a real upload keystore. Keep that keystore: apps
must be updated with the same key.

## Push notifications
Create a Firebase project, add the Android app `com.richose.kannancatering`, download `google-services.json`, run
`npx eas-cli credentials` to upload the FCM V1 service-account key, and rebuild. Without this the app works but no push arrives.
