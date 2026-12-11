import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { PaywallPlacement } from '@/lib/analytics';
import { logPaywallView } from '@/lib/analytics';
import { tap } from '@/lib/actions';
import { ctaLabel, planCopy, planCopyLifetime, selectionDisclosure, yearlySavingsPercent, type PlanId } from '@/lib/offerCopy';
import {
  APPLE_EULA_URL,
  FALLBACK_PRICES,
  PRIVACY_URL,
  TERMS_URL,
  buyPlan,
  emptyOffer,
  fallbackTrialForPlan,
  isIntroOfferEligible,
  isLifetimeAppTrialAvailable,
  loadOffer,
  productOf,
  productToLike,
  restore,
  startLifetimeAppTrial,
  useIsPro,
  type Offer,
} from '@/lib/purchases';
import { colors, radius } from '@/lib/theme';

const ORDER: PlanId[] = ['weekly', 'monthly', 'yearly', 'lifetime'];

const TITLES: Record<PlanId, string> = {
  weekly: 'Weekly',
  monthly: 'Monthly',
  yearly: 'Yearly',
  lifetime: 'Lifetime',
};

const BENEFITS = [
  'Every barcode format: EAN, UPC, Code 39, and ITF-14',
  'Unlimited scan history (free keeps the latest 25)',
  'Scanning, Safe-Link Shield, and QR codes stay free',
];

const LEGAL =
  'Payment is charged to your Apple ID when you confirm the purchase. A subscription renews automatically unless you cancel at least 24 hours before the end of the free trial or the current period. Your Apple ID is charged for renewal within 24 hours before the end of the period, at the price shown. Manage or cancel in your Apple ID account settings. Any unused part of a free trial is forfeited if you buy another plan. Lifetime is a one-time purchase and does not renew.';

function parsePlacement(raw: string | string[] | undefined): PaywallPlacement {
  if (raw === 'post_onboarding' || raw === 'daily' || raw === 'usage' || raw === 'settings') return raw;
  return 'post_onboarding';
}

function parsePreselect(raw: string | string[] | undefined): PlanId | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === 'weekly' || value === 'monthly' || value === 'yearly' || value === 'lifetime') return value;
  return undefined;
}

export default function Paywall() {
  const insets = useSafeAreaInsets();
  const pro = useIsPro();
  const { placement: placementRaw, preselect_plan: preselectRaw } = useLocalSearchParams<{
    placement?: string;
    preselect_plan?: string;
  }>();
  const placement = parsePlacement(placementRaw);
  const preselect = parsePreselect(preselectRaw);
  const viewed = useRef(false);

  const [offer, setOffer] = useState<Offer>(emptyOffer);
  const [plan, setPlan] = useState<PlanId>(() => preselect ?? 'yearly');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const reload = useCallback(() => {
    setLoading(true);
    setLoadError(null);
    return loadOffer().then(({ offer: next, error }) => {
      setOffer(next);
      setLoadError(error);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    let alive = true;
    loadOffer().then(({ offer: next, error }) => {
      if (!alive) return;
      setOffer(next);
      setLoadError(error);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (viewed.current) return;
    viewed.current = true;
    logPaywallView(placement);
  }, [placement]);

  const dismiss = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  };

  useEffect(() => {
    if (!pro) return;
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  }, [pro]);

  const copyFor = (id: PlanId) => {
    const product = productOf(offer[id]);
    const raw = productToLike(product);
    const eligible = isIntroOfferEligible();
    const fallbackPrice = raw?.priceString ?? FALLBACK_PRICES[id];
    if (id === 'lifetime') {
      return planCopyLifetime(fallbackPrice, isLifetimeAppTrialAvailable());
    }
    let productLike = raw;
    if (raw && (id === 'weekly' || id === 'monthly' || (id === 'yearly' && !eligible))) {
      productLike = { ...raw, introPrice: null };
    }
    const fallbackTrial = productLike ? null : fallbackTrialForPlan(id, eligible);
    return planCopy(id, productLike, fallbackPrice, fallbackTrial);
  };

  const selected = copyFor(plan);
  const savings = yearlySavingsPercent(productOf(offer.monthly)?.price ?? undefined, productOf(offer.yearly)?.price ?? undefined);
  const productsReady = !loading && !loadError;

  const canPurchaseSelected =
    productsReady &&
    (plan === 'lifetime' && isLifetimeAppTrialAvailable() ? true : Boolean(productOf(offer[plan])));

  const onBuy = async () => {
    if (busy || !canPurchaseSelected) return;
    tap();
    setBusy(true);
    try {
      if (plan === 'lifetime' && isLifetimeAppTrialAvailable()) {
        const ok = await startLifetimeAppTrial();
        if (ok) tap('success');
        return;
      }
      const ok = await buyPlan(offer[plan]);
      if (ok) tap('success');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[s.root, { paddingTop: insets.top + 8 }]}>
      <View style={s.top}>
        <Text style={s.kicker}>Scanwise Pro</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={12} onPress={dismiss} style={s.close}>
          <Ionicons name="close" size={26} color={colors.text} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>
        <Text style={s.title}>Choose a plan</Text>
        <Text style={s.sub}>
          All barcode formats and unlimited history. Lifetime&apos;s 7-day trial is managed on this device (not billed by Apple until you buy). Close to keep scanning free.
        </Text>

        <View style={{ gap: 10, marginTop: 8 }}>
          {BENEFITS.map((text) => (
            <View key={text} style={s.benefit}>
              <Ionicons name="checkmark-circle" size={18} color={colors.accent} />
              <Text style={s.benefitText}>{text}</Text>
            </View>
          ))}
        </View>

        {loading ? (
          <View style={s.centerBox}>
            <ActivityIndicator color={colors.accent} size="large" />
            <Text style={s.mutedCenter}>Loading prices from the App Store…</Text>
          </View>
        ) : loadError ? (
          <View style={s.centerBox}>
            <Ionicons name="cloud-offline-outline" size={40} color={colors.caution} />
            <Text style={s.errorTitle}>Could not load plans</Text>
            <Text style={s.mutedCenter}>{loadError}</Text>
            <Text style={s.mutedCenter}>Check your connection or try again in a moment.</Text>
            <Pressable accessibilityRole="button" onPress={() => { tap(); void reload(); }} style={s.retry}>
              <Text style={s.retryText}>Retry</Text>
            </Pressable>
          </View>
        ) : (
          <View style={{ gap: 10, marginTop: 18 }}>
            {ORDER.map((id) => {
              const copy = copyFor(id);
              const active = plan === id;
              const note = id === 'yearly' && savings != null ? `About ${savings}% less than paying monthly` : copy.note;
              return (
                <Pressable
                  key={id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`${TITLES[id]}. ${copy.headline}. ${note}`}
                  onPress={() => {
                    tap();
                    setPlan(id);
                  }}
                  style={[s.plan, active && s.planOn]}>
                  {id === 'yearly' ? (
                    <View style={s.badge}>
                      <Text style={s.badgeText}>Best value</Text>
                    </View>
                  ) : null}
                  <View style={s.planRow}>
                    <View style={[s.radio, active && s.radioOn]}>{active ? <View style={s.dot} /> : null}</View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.planTitle}>{TITLES[id]}</Text>
                      <Text style={s.planPrice}>{copy.headline}</Text>
                      <Text style={s.planNote}>{note}</Text>
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
        <Text style={s.legal}>{LEGAL}</Text>
      </ScrollView>

      <View style={[s.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={ctaLabel(plan, selected)}
          disabled={busy || !canPurchaseSelected}
          onPress={onBuy}
          style={({ pressed }) => [s.cta, { opacity: busy || !productsReady ? 0.7 : pressed ? 0.85 : 1 }]}>
          {busy ? (
            <ActivityIndicator color="#04251D" />
          ) : (
            <Text style={s.ctaText}>{productsReady ? ctaLabel(plan, selected) : 'Loading prices…'}</Text>
          )}
        </Pressable>
        {productsReady ? <Text style={s.disclosure}>{selectionDisclosure(plan, selected)}</Text> : null}
        <View style={s.links}>
          <Link label="Restore Purchases" onPress={() => { tap(); void restore(); }} />
          <Link label="Terms of Use" onPress={() => Linking.openURL(TERMS_URL)} role="link" />
          <Link label="Privacy Policy" onPress={() => Linking.openURL(PRIVACY_URL)} role="link" />
          <Link label="Apple EULA" onPress={() => Linking.openURL(APPLE_EULA_URL)} role="link" />
          <Link label="Not now" onPress={dismiss} />
        </View>
      </View>
    </View>
  );
}

function Link({ label, onPress, role = 'button' }: { label: string; onPress: () => void; role?: 'button' | 'link' }) {
  return (
    <Pressable accessibilityRole={role} hitSlop={8} onPress={onPress}>
      <Text style={s.link}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 4 },
  kicker: { color: colors.accent, fontSize: 13, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase' },
  close: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingHorizontal: 20, paddingBottom: 16 },
  title: { color: colors.text, fontSize: 30, fontWeight: '800', marginTop: 8 },
  sub: { color: colors.muted, fontSize: 15, lineHeight: 21, marginTop: 8 },
  benefit: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  benefitText: { color: colors.text, fontSize: 15, flex: 1, lineHeight: 20 },
  centerBox: { marginTop: 24, alignItems: 'center', gap: 10, paddingVertical: 12 },
  errorTitle: { color: colors.text, fontSize: 18, fontWeight: '700' },
  mutedCenter: { color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  retry: {
    marginTop: 8,
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  retryText: { color: '#04251D', fontWeight: '800', fontSize: 15 },
  plan: {
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.card,
    padding: 14,
  },
  planOn: { borderColor: colors.accent, backgroundColor: colors.accentDark },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.caution,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginBottom: 8,
  },
  badgeText: { color: '#1C1303', fontSize: 11, fontWeight: '800' },
  planRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.muted,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  radioOn: { borderColor: colors.accent },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.accent },
  planTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  planPrice: { color: colors.text, fontSize: 15, fontWeight: '700', marginTop: 4 },
  planNote: { color: colors.muted, fontSize: 13, marginTop: 3, lineHeight: 18 },
  legal: { color: colors.muted, fontSize: 12, lineHeight: 17, marginTop: 16 },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
    gap: 10,
  },
  cta: {
    backgroundColor: colors.accent,
    borderRadius: radius.md,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  ctaText: { color: '#04251D', fontSize: 16, fontWeight: '800', textAlign: 'center' },
  disclosure: { color: colors.text, fontSize: 12, lineHeight: 17, textAlign: 'center' },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 14 },
  link: { color: colors.muted, fontSize: 13, fontWeight: '700' },
});