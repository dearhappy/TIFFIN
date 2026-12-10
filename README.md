# Android WebView Application Wrapper

This folder contains a complete Android project (`Android WebView Project/`) with a pre-configured **GitHub Actions** workflow (`.github/workflows/build-apk.yml`) so you can build and download your `.apk` directly from GitHub without installing Android Studio.

## Features Included
- Branded splash screen (`SplashActivity.java`)
- Full-screen mobile WebView (`MainActivity.java`)
- Persistent session/cookie handling (`CookieManager` + DOM storage)
- Offline connectivity detection with instant Retry button
- Hardware Back button navigation within WebView history
- Pull-to-refresh (`SwipeRefreshLayout`)
- Native file picker support (for Admin logo & food photo uploads)
- Native `tel:`, `mailto:`, and `whatsapp:` external intent handoff

---

## Method 1: Build & Download APK Directly on GitHub (Recommended — No PC Setup)
1. Create a new GitHub repository (e.g., `TIFFIN-APK`).
2. Upload the entire contents of `android/Android WebView Project/` (including the hidden `.github/workflows/build-apk.yml` file and `app/` folder) to the root of that repository.
3. Open `app/src/main/res/values/strings.xml` in GitHub and update:
   - `app_name` → Your business name
   - `web_app_url` → Your live GitHub Pages or Vercel URL (e.g. `https://dearhappy.github.io/TIFFIN/#/order`, or `#/staff-login` for a staff-only APK)
4. Commit the change. GitHub Actions will automatically start building your APK.
5. Open the **Actions** tab → click the latest **Build Android APK** run → scroll down to **Artifacts** → click **Tiffin-App-APK** to download the ZIP containing `app-debug.apk`.
6. Extract `app-debug.apk` and install it on your Android phone (allow "Install from unknown sources" if prompted).

## Method 2: Build Locally in Android Studio
1. Open `android/Android WebView Project` in **Android Studio**.
2. Edit `app/src/main/res/values/strings.xml` (`app_name` and `web_app_url`).
3. Replace the launcher icon via **Right-click `res` → New → Image Asset** using your business logo PNG.
4. Click **Build → Generate Signed Bundle / APK → APK** to create a signed release `.apk`.
