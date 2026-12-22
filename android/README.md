# Batch & Co Companion — P0

A standalone Android application with a read-only hydration demo widget.
The web application is unchanged. P0 contains no authentication, network access,
real personal data, storage, or synchronization.

## Windows development

1. Install Android Studio with its bundled JDK 17 (or select JDK 17 as the Gradle JDK),
   Android SDK Platform 35, SDK Build Tools 35.0.0 and Platform Tools via SDK Manager.
2. Open the `android/` directory in Android Studio and sync Gradle.
3. Build and install using Android Studio's Run action, or from PowerShell in
   `android/` with the Android SDK and Java configured:

   ```powershell
   .\gradlew.bat :app:assembleDebug :app:lintDebug
   ```

   The debug APK is written to `app/build/outputs/apk/debug/app-debug.apk`.

4. Enable USB debugging on an Android device, connect it via USB and authorize the
   computer. Run `adb devices`, then `adb install -r app/build/outputs/apk/debug/app-debug.apk`.
   Use the Android Studio SDK Platform Tools directory if adb is not on PATH.

Open Batch & Co Widgets and request widget placement. If the launcher does not
support pinning from an app, long-press an empty home-screen area, select Widgets,
then add the Hydratation widget. Tapping the widget opens the companion screen.
The widget is explicitly marked Demo and displays fictitious data.

## Validation

The Android debug workflow compiles and lints the project and uploads a debug APK
for device testing. It does not publish or sign a release.

Manual checks on Nothing OS:
- Add the widget from the application and from the launcher widget picker.
- Confirm the demo label, value, progress and glass count are visible.
- Tap the widget to reopen the app.
- Check dark and light system themes, widget resizing and app restart.
- Confirm it remains usable offline and requests no Google authorization.

## Design

The Compose screen and Glance widget adapt the bundled Nicolabz design tokens
from `src/nz/styles/theme.css` (vendored revision 0770b8f). The native color
resources mirror a subset of those tokens in light and dark. Native Compose and
Glance controls replace browser CSS components, which cannot run in an Android
launcher. When the web design tokens are updated, review these native resources
against them; do not introduce a second web design system.

The Android application ID is `dev.nicolabz.batchco.companion`.
Minimum Android version is 8.0 (API 26). Google's mobile authentication,
document cache and interactive widgets are subsequent milestones.
