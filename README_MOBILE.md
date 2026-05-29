Mobile build & run instructions
================================

This project is prepared for mobile (Android/iOS) builds using Expo Application Services (EAS).

Prerequisites
- Node.js >= 20.19.4 (recommended) — upgrade on Windows via nvm-windows or the Node installer
- Java + Android Studio (for Android emulator / native build)
- Xcode (required for iOS builds, macOS only)

Quick steps (Android on Windows)

1. Upgrade Node (if needed). Example using nvm-windows:

```powershell
nvm install 20.19.4
nvm use 20.19.4
```

2. Install the EAS CLI (recommended global, or use `npx eas`):

```powershell
npm install -g eas-cli
# or use npx: npx eas login
```

3. Login to Expo/EAS:

```powershell
npx eas login
```

4. Prepare native projects (prebuild) and run on an Android emulator/device:

```powershell
npm run prebuild
npm run android
```

Or use EAS build (cloud build):

```powershell
npx eas build --platform android --profile development
# For production distribution
npx eas build --platform android --profile production
```

Notes & next steps
- On Windows you cannot produce iOS builds locally. Use EAS cloud builds for iOS or build on macOS.
- If any native dependency requires configuration (e.g., `react-native-reanimated`), follow its install notes before `expo prebuild`.
- After `expo prebuild` you can open the generated Android project in Android Studio to build and run locally.

If you want, I can:
- Add autoprebuild scripts and a CI workflow for EAS builds
- Wire `useRoutineStore` to persistent storage (Firestore or AsyncStorage) before building
