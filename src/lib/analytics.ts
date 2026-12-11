import { getApp } from '@react-native-firebase/app';
import { getAnalytics, logEvent } from '@react-native-firebase/analytics';
import Constants from 'expo-constants';

type AnalyticsParams = Record<string, string | number | boolean>;

const enabled = Constants.expoConfig?.extra?.firebaseEnabled === true;

export type PaywallPlacement = 'onboarding' | 'post_onboarding';

/** No-op when `GoogleService-Info.plist` is absent (see `app.config.ts`). */
export async function logAnalyticsEvent(name: string, params?: AnalyticsParams) {
  if (!enabled) return;
  try {
    logEvent(getAnalytics(getApp()), name, params);
  } catch {
    // Firebase not linked in this build.
  }
}

export function logAppOpen() {
  void logAnalyticsEvent('app_open');
}

export function logOnboardingComplete() {
  void logAnalyticsEvent('onboarding_complete');
}

export function logPaywallView(placement: PaywallPlacement, screenIndex?: number | string) {
  void logAnalyticsEvent('paywall_view', {
    placement,
    ...(screenIndex !== undefined ? { screen_index: String(screenIndex) } : {}),
  });
}

export function logTrialStart(productId: string) {
  void logAnalyticsEvent('trial_start', { product_id: productId });
}

export function logPurchaseAttempt(productId: string) {
  void logAnalyticsEvent('purchase_attempt', { product_id: productId });
}

export function logPurchaseSuccess(productId: string) {
  void logAnalyticsEvent('purchase_success', { product_id: productId });
}

export function logPurchaseFail(productId: string, reason?: string) {
  void logAnalyticsEvent('purchase_fail', {
    product_id: productId,
    ...(reason ? { reason } : {}),
  });
}