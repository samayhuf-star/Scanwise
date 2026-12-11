import type { ExpoConfig, ConfigContext } from 'expo/config';
import fs from 'fs';
import path from 'path';

const projectRoot = __dirname;
const googleServicesPlist = path.join(projectRoot, 'GoogleService-Info.plist');
const firebaseEnabled = fs.existsSync(googleServicesPlist);

const basePlugins: ExpoConfig['plugins'] = [
  'expo-router',
  [
    'expo-camera',
    {
      cameraPermission: 'Scanwise uses the camera only to read QR codes and barcodes. Nothing is uploaded.',
      microphonePermission: false,
      recordAudioAndroid: false,
    },
  ],
  [
    'expo-image-picker',
    {
      photosPermission: 'Scanwise reads QR codes and barcodes from photos you choose. Nothing is uploaded.',
    },
  ],
  [
    'expo-splash-screen',
    {
      backgroundColor: '#0B1220',
      image: './assets/splash-icon.png',
      imageWidth: 200,
    },
  ],
  [
    'onesignal-expo-plugin',
    {
      mode: 'production',
      disableLocation: true,
    },
  ],
  'expo-iap',
  'expo-secure-store',
];

if (firebaseEnabled) {
  basePlugins.push('@react-native-firebase/app', '@react-native-firebase/analytics');
}

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Scanwise',
  slug: 'scanwise',
  scheme: 'scanwise',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'dark',
  backgroundColor: '#0B1220',
  ios: {
    supportsTablet: false,
    bundleIdentifier: 'com.samayhuf.scanwise',
    buildNumber: '2',
  ...(firebaseEnabled ? { googleServicesFile: './GoogleService-Info.plist' } : {}),
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      NSCameraUsageDescription:
        'Scanwise uses the camera only to read QR codes and barcodes. Nothing is uploaded.',
      NSPhotoLibraryUsageDescription:
        'Scanwise reads QR codes and barcodes from photos you choose. Nothing is uploaded.',
    },
    privacyManifests: {
      NSPrivacyTracking: false,
      NSPrivacyTrackingDomains: [],
      NSPrivacyCollectedDataTypes: [],
      NSPrivacyAccessedAPITypes: [
        {
          NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults',
          NSPrivacyAccessedAPITypeReasons: ['CA92.1'],
        },
        {
          NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryFileTimestamp',
          NSPrivacyAccessedAPITypeReasons: ['C617.1'],
        },
      ],
    },
  },
  android: {
    package: 'com.samayhuf.scanwise',
    adaptiveIcon: {
      backgroundColor: '#0B1220',
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: {
    favicon: './assets/favicon.png',
  },
  plugins: basePlugins,
  owner: 'krosz',
  extra: {
    eas: {
      projectId: '5cf47efc-4f02-435e-8e8b-e0491277ff07',
    },
    privacyPolicyUrl: 'https://samayhuf-star.github.io/app-legal/scanwise/privacy.html',
    oneSignalAppId: 'b98430c4-b334-41e5-b559-f0b12178fcef',
    firebaseEnabled,
  },
  description:
    'Scanwise scans QR codes and barcodes safely, checks every link on your device before it opens, and lets you create your own codes.',
});