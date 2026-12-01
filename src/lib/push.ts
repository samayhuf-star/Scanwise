import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { resolveOneSignalAppId } from './oneSignalId';

let started = false;

function appIdFromConfig(): string | null {
  const extra = (Constants.expoConfig?.extra as { oneSignalAppId?: string } | undefined)?.oneSignalAppId;
  return resolveOneSignalAppId(process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID, extra);
}

/**
 * Starts OneSignal when a real App ID is configured.
 * Missing, blank, and `PENDING` ids return without loading the native SDK.
 */
export function initOneSignal(): void {
  if (started || Platform.OS === 'web') return;
  const appId = appIdFromConfig();
  if (!appId) return;
  try {
    // Loaded only after the id check so a placeholder never touches the native module.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { OneSignal } = require('react-native-onesignal') as typeof import('react-native-onesignal');
    OneSignal.initialize(appId);
    started = true;
  } catch {
    // Expo Go and web have no OneSignal native module. Push stays off.
  }
}
