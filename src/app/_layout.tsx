import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { logAppOpen } from '@/lib/analytics';
import {
  consumePaywallAfterOnboarding,
  initPurchases,
  isPro,
  showPaywall,
} from '@/lib/purchases';
import { initOneSignal } from '@/lib/push';
import { getSettings, setSettings, settingsLoaded, settingsReady, useSettings } from '@/lib/store';
import { colors } from '@/lib/theme';

export default function RootLayout() {
  const settings = useSettings();
  const router = useRouter();
  const segments = useSegments();
  const appOpenLogged = useRef(false);

  useEffect(() => {
    initPurchases();
    initOneSignal();
  }, []);

  useEffect(() => {
    if (appOpenLogged.current) return;
    appOpenLogged.current = true;
    logAppOpen();
  }, []);

  useEffect(() => {
    if (!settingsLoaded()) return;
    if (isPro() || settings.firstLaunchPaywallSeen) return;
    if (segments[0] === 'paywall') return;
    setSettings({ firstLaunchPaywallSeen: true });
    showPaywall('first_launch');
  }, [settings.firstLaunchPaywallSeen, segments]);

  useEffect(() => {
    if (!settings.onboarded || segments[0] !== '(tabs)') return;
    if (consumePaywallAfterOnboarding() && !isPro()) showPaywall('post_onboarding');
  }, [settings.onboarded, segments]);

  useEffect(() => {
    let alive = true;
    settingsReady().then(() => {
      if (!alive) return;
      if (!getSettings().onboarded && segments[0] !== 'onboarding' && segments[0] !== 'paywall') {
        router.replace('/onboarding');
      }
    });
    return () => {
      alive = false;
    };
  }, [settings.onboarded, segments, router]);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
          <Stack.Screen name="paywall" options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom', gestureEnabled: true }} />
          <Stack.Screen name="result" options={{ presentation: 'modal' }} />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}