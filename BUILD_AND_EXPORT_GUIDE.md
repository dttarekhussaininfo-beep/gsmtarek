# Build & Export Guide — TRUST MOBILE SERVICING & TRAINING CENTER

This project shares one unified offline React + TypeScript + SQLite 3 (`sql.js`) codebase for **Web/PWA**, **Android APK**, and **Windows 10/11 Desktop (.exe)**.

---

## 1. Prerequisites

- **Node.js 20+** and **npm**
- For **Android APK**: Java JDK 17 + Android Studio (Android SDK & Platform Tools)
- For **Windows Setup & Portable EXE**: Windows 10/11 (or Linux/macOS with Wine for cross-compilation)

First, install base dependencies:
```bash
npm install
```

---

## 2. Build Android APK (`TRUST_MOBILE_ANDROID.apk`)

1. Install Capacitor Android packages:
   ```bash
   npm install @capacitor/core @capacitor/cli @capacitor/android
   ```
2. Build the production web bundle (`dist/`):
   ```bash
   npm run build
   ```
3. Initialize and sync the Android native project:
   ```bash
   npx cap add android
   npx cap sync android
   ```
4. Copy the shared app icon (`public/pwa-512x512.png` / `build/icon.png`) into Android mipmap resources if customizing launcher icons, then compile the installable APK:
   - **macOS / Linux**:
     ```bash
     cd android && ./gradlew assembleDebug
     ```
   - **Windows PowerShell / CMD**:
     ```bat
     cd android
     gradlew.bat assembleDebug
     ```
5. The compiled APK will be generated at:
   ```
   android/app/build/outputs/apk/debug/app-debug.apk
   ```
   Copy or rename it to `TRUST_MOBILE_ANDROID.apk` and transfer to any Android phone to install.

---

## 3. Build Windows 10/11 Installer & Portable EXE

1. Install Electron and Electron Builder as dev dependencies:
   ```bash
   npm install -D electron electron-builder
   ```
2. Build both the NSIS Setup installer and Portable executable:
   ```bash
   npm run build:win
   ```
3. Output executables in `release-windows/`:
   - `release-windows/TRUST_MOBILE_WINDOWS_Setup.exe` (Windows 10/11 Setup Installer with Desktop & Start Menu shortcuts)
   - `release-windows/TRUST_MOBILE_WINDOWS_Portable.exe` (Zero-install standalone portable executable)

---

## 4. Immediate Offline Install (PWA Mode)

You can also install the app directly onto **Android (Chrome)** or **Windows (Edge/Chrome)** from the browser using the built-in **Install App** button. All scripts, styles, icons, and `sql-wasm.wasm` are precached by Workbox for 100% offline operation.
