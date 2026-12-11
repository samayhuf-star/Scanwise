import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { type ComponentProps, useCallback, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui';
import { tap } from '@/lib/actions';
import { logOnboardingComplete } from '@/lib/analytics';
import { isPro, queuePaywallAfterOnboarding, showPaywall } from '@/lib/purchases';
import { setSettings } from '@/lib/store';
import { colors } from '@/lib/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const PAGES: { icon: IconName; color: string; title: string; body: string }[] = [
  {
    icon: 'scan',
    color: colors.accent,
    title: 'Scan anything, instantly',
    body: 'QR codes and every common barcode from the camera or a photo. Point, torch on in low light, and results appear in a second.',
  },
  {
    icon: 'shield-checkmark',
    color: colors.safe,
    title: 'Safe-Link Shield',
    body: 'Before a link opens, Scanwise checks it on your phone for look-alike domains, shorteners, raw IPs, and risky downloads. Nothing is uploaded.',
  },
  {
    icon: 'qr-code',
    color: colors.info,
    title: 'Create codes that last',
    body: 'Make QR codes for links, text, Wi-Fi, contacts, email, phone, SMS, and UPI. Static codes with no watermark and no account.',
  },
  {
    icon: 'barcode',
    color: colors.caution,
    title: 'Barcodes for products',
    body: 'Generate EAN-13, EAN-8, UPC-A, Code 128, Code 39, and ITF-14. Export or share images straight from the Create tab.',
  },
  {
    icon: 'camera',
    color: colors.accent,
    title: 'Camera or photo library',
    body: 'Scan live with the camera or pick a screenshot. Copy results, open safe links in the in-app browser, or search the web when you choose.',
  },
  {
    icon: 'time',
    color: colors.info,
    title: 'History stays on device',
    body: 'Recent scans are saved locally with favorites and filters. Free accounts keep the latest 25 entries; Pro unlocks unlimited history.',
  },
  {
    icon: 'lock-closed',
    color: colors.safe,
    title: 'Private by design',
    body: 'No sign-in, no ads, and no server that receives your scans. Settings and history never leave this phone unless you export them.',
  },
  {
    icon: 'sparkles',
    color: colors.caution,
    title: 'Scanwise Pro',
    body: 'Pro unlocks every barcode format and unlimited history. Weekly and monthly bill right away. Yearly includes a 7-day free trial for new subscribers.',
  },
  {
    icon: 'rocket',
    color: colors.accent,
    title: 'You are all set',
    body: 'Scanwise is free to use every day. You can upgrade any time, close the Pro screen, and keep scanning. Tap below to start.',
  },
];

const LAST = PAGES.length - 1;

export default function Onboarding() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const leaving = useRef(false);
  const pendingAdvance = useRef(false);
  const pendingFinish = useRef(false);

  const completeOnboarding = useCallback(() => {
    if (leaving.current) return;
    leaving.current = true;
    logOnboardingComplete();
    if (!isPro()) queuePaywallAfterOnboarding();
    setSettings({ onboarded: true });
    router.replace('/(tabs)');
  }, [router]);

  const afterPaywall = useCallback(
    (mode: 'advance' | 'finish') => {
      if (isPro() && mode === 'finish') {
        completeOnboarding();
        return;
      }
      if (mode === 'finish') completeOnboarding();
      else setStep((s) => Math.min(s + 1, LAST));
    },
    [completeOnboarding],
  );

  useFocusEffect(
    useCallback(() => {
      if (pendingFinish.current) {
        pendingFinish.current = false;
        afterPaywall('finish');
        return;
      }
      if (pendingAdvance.current) {
        pendingAdvance.current = false;
        afterPaywall('advance');
      }
    }, [afterPaywall]),
  );

  const openPaywallForStep = (screenIndex: number, mode: 'advance' | 'finish') => {
    if (isPro()) {
      afterPaywall(mode);
      return;
    }
    if (mode === 'finish') pendingFinish.current = true;
    else pendingAdvance.current = true;
    showPaywall({ placement: 'onboarding', screen_index: screenIndex });
  };

  const onPrimary = () => {
    tap();
    if (step < LAST) openPaywallForStep(step, 'advance');
    else openPaywallForStep(step, 'finish');
  };

  const page = PAGES[step];

  return (
    <View style={[s.root, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 16 }]}>
      <View style={s.dots}>
        {PAGES.map((_, i) => (
          <View key={i} style={[s.dot, i === step && s.dotOn]} />
        ))}
      </View>

      <ScrollView contentContainerStyle={s.page} showsVerticalScrollIndicator={false}>
        <View style={[s.badge, { borderColor: page.color }]}>
          <Ionicons name={page.icon} size={64} color={page.color} />
        </View>
        <Text style={s.title}>{page.title}</Text>
        <Text style={s.body}>{page.body}</Text>
      </ScrollView>

      <View style={{ gap: 10 }}>
        <Button primary label={step < LAST ? 'Continue' : 'Get started'} onPress={onPrimary} />
        {step < LAST ? (
          <Pressable accessibilityRole="button" onPress={() => { tap(); setStep(LAST); }} style={s.skip}>
            <Text style={s.skipText}>Skip to end</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 20 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 12, flexWrap: 'wrap', maxWidth: '100%' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.border },
  dotOn: { width: 20, backgroundColor: colors.accent },
  page: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 18, paddingVertical: 12 },
  badge: {
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.card,
  },
  title: { color: colors.text, fontSize: 28, fontWeight: '800', textAlign: 'center' },
  body: { color: colors.muted, fontSize: 16, lineHeight: 23, textAlign: 'center', paddingHorizontal: 8 },
  skip: { alignItems: 'center', padding: 10 },
  skipText: { color: colors.muted, fontSize: 15 },
});