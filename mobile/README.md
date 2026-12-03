# MusicManager Mobile (React Native + Expo SDK 54)

Cross-platform iOS & Android (including Android 15 & 16) mobile companion built with **Expo SDK 54**, **React Native 0.81**, **Expo Router**, **TanStack Query**, **Zustand + `@music-manager/shared/player-core`**, **`expo-audio`** (background playback & lock-screen controls), **`expo-secure-store`**, and **`expo-document-picker`**.

## Quick Start (Expo Go SDK 54 over Wi-Fi)

```bash
# Replace <YOUR_LAN_IP> with your computer's Wi-Fi IP (e.g. 192.168.1.23)
EXPO_PUBLIC_API_URL="http://<YOUR_LAN_IP>:5000" \
REACT_NATIVE_PACKAGER_HOSTNAME="<YOUR_LAN_IP>" \
npm run mobile:start:go
```

Scan the `exp://` QR code from inside the **Expo Go** app on Android or iOS.

## EAS Preview APK / Production Builds

```bash
cd mobile
eas build --platform android --profile preview
```

## Verification

```bash
npm run mobile:typecheck
npm run mobile:test
```
