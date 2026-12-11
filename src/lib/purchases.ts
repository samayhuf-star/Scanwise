import { router } from 'expo-router';
import {
  finishTransaction,
  getAvailablePurchases,
  initConnection,
  isEligibleForIntroOfferIOS,
  isUserCancelledError,
  purchaseErrorListener,
  purchaseUpdatedListener,
  requestPurchase,
  restorePurchases,
  showManageSubscriptionsIOS,
  fetchProducts,
  type ProductOrSubscription,
  type ProductSubscriptionIOS,
  type Purchase,
} from 'expo-iap';
import { useSyncExternalStore } from 'react';
import { Alert, Platform } from 'react-native';
import {
  logPurchaseAttempt,
  logPurchaseFail,
  logPurchaseSuccess,
  logTrialStart,
  type PaywallPlacement,
} from './analytics';
import {
  isLifetimeTrialActive,
  isLifetimeTrialExpired,
  readLifetimeTrialStartMs,
  writeLifetimeTrialStartMs,
} from './lifetimeTrial';
import { recordPaywallKeyAction } from './paywallScheduler';
import type { IntroLike, PlanId, ProductLike } from './offerCopy';

export const TERMS_URL = 'https://samayhuf-star.github.io/app-legal/scanwise/terms.html';
export const PRIVACY_URL = 'https://samayhuf-star.github.io/app-legal/scanwise/privacy.html';
export const APPLE_EULA_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';

/** Live App Store Connect product ids (Scanwise Pro). */
export const PRODUCTS: Record<PlanId, string> = {
  weekly: 'com.samayhuf.scanwise.pro.weekly',
  monthly: 'com.samayhuf.scanwise.pro.monthly',
  yearly: 'com.samayhuf.scanwise.pro.yearly',
  lifetime: 'com.samayhuf.scanwise.pro.lifetime',
};

/** US fallback display until StoreKit returns localized prices. */
export const FALLBACK_PRICES: Record<PlanId, string> = {
  weekly: '$2.99',
  monthly: '$5.99',
  yearly: '$29.99',
  lifetime: '$39.99',
};

/** Only yearly uses a StoreKit introductory offer (7-day free trial). */
export function fallbackTrialForPlan(id: PlanId, introEligible = true): string | null {
  if (id !== 'yearly' || !introEligible) return null;
  return '7 days';
}

const PRO_SKUS = new Set<string>(Object.values(PRODUCTS));

let storePro = false;
let pro = false;
let connected = false;
let paywallAfterOnboarding = false;
let introOfferEligible = true;
let lifetimeTrialStartMs: number | null = null;

let purchaseWaiter: ((unlocked: boolean) => void) | null = null;
let pendingProductId: string | null = null;
let pendingHadTrial = false;

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function recomputePro() {
  const next = storePro || isLifetimeTrialActive(lifetimeTrialStartMs);
  if (next !== pro) {
    pro = next;
    emit();
  }
}

function refreshProAccess() {
  recomputePro();
}

function isSubscriptionProduct(p: ProductOrSubscription): p is ProductSubscriptionIOS {
  return p.type === 'subs';
}

function introFromSubscription(p: ProductSubscriptionIOS): IntroLike {
  if (p.introductoryPricePaymentModeIOS !== 'free-trial') return null;
  const n = Number.parseInt(p.introductoryPriceNumberOfPeriodsIOS ?? '0', 10);
  if (!Number.isFinite(n) || n <= 0) return null;
  const unitMap: Record<string, string> = {
    day: 'DAY',
    week: 'WEEK',
    month: 'MONTH',
    year: 'YEAR',
    empty: 'DAY',
  };
  const raw = p.introductoryPriceSubscriptionPeriodIOS ?? 'day';
  return { price: 0, periodNumberOfUnits: n, periodUnit: unitMap[raw] ?? 'DAY' };
}

export function productToLike(product: ProductOrSubscription | undefined): ProductLike {
  if (!product) return null;
  const intro = isSubscriptionProduct(product) ? introFromSubscription(product) : null;
  return {
    priceString: product.displayPrice,
    price: product.price ?? 0,
    introPrice: intro,
  };
}

export function isLifetimeAppTrialAvailable() {
  return !storePro && lifetimeTrialStartMs == null;
}

export function shouldPreselectLifetimePaywall() {
  return !storePro && isLifetimeTrialExpired(lifetimeTrialStartMs);
}

async function refreshEntitlements() {
  if (!connected || Platform.OS !== 'ios') return;
  try {
    const purchases = await getAvailablePurchases({ onlyIncludeActiveItemsIOS: true });
    storePro = purchases.some((p) => PRO_SKUS.has(p.productId));
  } catch {
    // Keep last known store entitlement.
  }
  refreshProAccess();
}

async function handlePurchase(purchase: Purchase) {
  if (!PRO_SKUS.has(purchase.productId)) return;
  try {
    await finishTransaction({ purchase, isConsumable: false });
  } catch {
    Alert.alert('Purchase pending', 'If Scanwise Pro does not unlock, tap Restore Purchases.');
    purchaseWaiter?.(false);
    purchaseWaiter = null;
    pendingProductId = null;
    return;
  }
  await refreshEntitlements();
  if (pro) {
    if (pendingProductId === purchase.productId) {
      logPurchaseSuccess(purchase.productId);
      if (pendingHadTrial) logTrialStart(purchase.productId);
    }
    purchaseWaiter?.(true);
  } else {
    Alert.alert('Purchase pending', 'If Scanwise Pro does not unlock, tap Restore Purchases.');
    if (pendingProductId === purchase.productId) {
      logPurchaseFail(purchase.productId, 'pending');
    }
    purchaseWaiter?.(false);
  }
  purchaseWaiter = null;
  pendingProductId = null;
  pendingHadTrial = false;
}

export function initPurchases() {
  if (connected || Platform.OS !== 'ios') return;
  void (async () => {
    try {
      lifetimeTrialStartMs = await readLifetimeTrialStartMs();
      refreshProAccess();
      const ok = await initConnection();
      if (!ok) return;
      connected = true;
      purchaseUpdatedListener((purchase) => {
        void handlePurchase(purchase);
      });
      purchaseErrorListener((error) => {
        if (pendingProductId) {
          if (!isUserCancelledError(error)) {
            logPurchaseFail(pendingProductId, String(error.code ?? 'error'));
            Alert.alert('Purchase failed', 'The App Store could not complete the purchase. Please try again.');
          }
          purchaseWaiter?.(false);
          purchaseWaiter = null;
          pendingProductId = null;
          pendingHadTrial = false;
        }
      });
      await refreshEntitlements();
    } catch {
      connected = false;
    }
  })();
}

export const purchasesReady = () => connected;
export const isPro = () => pro;
export const isIntroOfferEligible = () => introOfferEligible;

export const useIsPro = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => pro,
    () => pro,
  );

export function queuePaywallAfterOnboarding() {
  paywallAfterOnboarding = true;
}

export function consumePaywallAfterOnboarding() {
  const pending = paywallAfterOnboarding;
  paywallAfterOnboarding = false;
  return pending;
}

export function syncProBeforePaywallCheck() {
  refreshProAccess();
}

const unavailable = () =>
  Alert.alert(
    'Purchases unavailable',
    'Subscriptions are not available in this build. Please update the app and try again.',
  );

export function showPaywall(options?: {
  placement?: PaywallPlacement;
  preselect_plan?: PlanId;
}) {
  const placement = options?.placement ?? 'post_onboarding';
  const params: Record<string, string> = { placement };
  if (options?.preselect_plan) params.preselect_plan = options.preselect_plan;
  router.push({ pathname: '/paywall', params });
}

export function showAutoPaywall(placement: PaywallPlacement) {
  syncProBeforePaywallCheck();
  showPaywall({
    placement,
    ...(shouldPreselectLifetimePaywall() ? { preselect_plan: 'lifetime' } : {}),
  });
}

/** App-side lifetime trial (not billed through StoreKit). */
export async function startLifetimeAppTrial(): Promise<boolean> {
  if (!isLifetimeAppTrialAvailable()) return false;
  const saved = await writeLifetimeTrialStartMs();
  if (!saved) return false;
  lifetimeTrialStartMs = await readLifetimeTrialStartMs();
  logTrialStart(PRODUCTS.lifetime);
  refreshProAccess();
  return true;
}

export type LoadedPlan = { id: PlanId; product?: ProductOrSubscription };
export type Offer = Record<PlanId, LoadedPlan>;

export function emptyOffer(): Offer {
  return {
    weekly: { id: 'weekly' },
    monthly: { id: 'monthly' },
    yearly: { id: 'yearly' },
    lifetime: { id: 'lifetime' },
  };
}

export function productOf(plan: LoadedPlan | undefined): ProductOrSubscription | undefined {
  return plan?.product;
}

function countLoadedProducts(offer: Offer) {
  return (Object.keys(offer) as PlanId[]).filter((id) => offer[id].product).length;
}

export async function loadOffer(): Promise<{
  offer: Offer;
  error: string | null;
  loadedCount: number;
}> {
  const offer = emptyOffer();
  if (!connected) {
    return { offer, error: 'Store not connected', loadedCount: 0 };
  }
  try {
    const subs = await fetchProducts({
      skus: [PRODUCTS.weekly, PRODUCTS.monthly, PRODUCTS.yearly],
      type: 'subs',
    });
    const inApp = await fetchProducts({
      skus: [PRODUCTS.lifetime],
      type: 'in-app',
    });
    const all = [...(subs ?? []), ...(inApp ?? [])];
    for (const item of all) {
      const id = (Object.keys(PRODUCTS) as PlanId[]).find((key) => PRODUCTS[key] === item.id);
      if (id) offer[id].product = item;
    }
    const firstSub = [offer.weekly, offer.monthly, offer.yearly]
      .map((p) => p.product)
      .find((p): p is ProductSubscriptionIOS => !!p && isSubscriptionProduct(p));
    if (firstSub?.subscriptionGroupIdIOS) {
      try {
        introOfferEligible = await isEligibleForIntroOfferIOS(firstSub.subscriptionGroupIdIOS);
      } catch {
        introOfferEligible = false;
      }
    }
    const loadedCount = countLoadedProducts(offer);
    const error = loadedCount === 0 ? 'No products returned from the App Store' : null;
    return { offer, error, loadedCount };
  } catch {
    return { offer, error: 'Could not load subscription prices', loadedCount: countLoadedProducts(offer) };
  }
}

/** StoreKit purchase. For lifetime app trial, call `startLifetimeAppTrial` instead. */
export async function buyPlan(plan: LoadedPlan): Promise<boolean> {
  const product = plan.product;
  if (!connected || !product) {
    unavailable();
    return false;
  }
  const copy = productToLike(product);
  const hadTrial =
    plan.id === 'yearly' &&
    introOfferEligible &&
    (copy?.introPrice ? copy.introPrice.price === 0 : false);

  logPurchaseAttempt(product.id);
  pendingProductId = product.id;
  pendingHadTrial = hadTrial;

  return new Promise((resolve) => {
    purchaseWaiter = resolve;
    void requestPurchase({
      type: plan.id === 'lifetime' ? 'in-app' : 'subs',
      request: {
        apple: { sku: product.id },
      },
    }).catch(() => {
      if (pendingProductId === product.id) {
        logPurchaseFail(product.id, 'request_failed');
        purchaseWaiter = null;
        pendingProductId = null;
        pendingHadTrial = false;
        unavailable();
        resolve(false);
      }
    });
  });
}

export async function restore() {
  if (!connected) return unavailable();
  try {
    await restorePurchases();
    await refreshEntitlements();
    Alert.alert(
      pro ? 'Purchases restored' : 'Nothing to restore',
      pro ? 'Scanwise Pro is active.' : 'No active subscription was found for this Apple ID.',
    );
  } catch {
    Alert.alert('Restore failed', 'Please check your connection and try again.');
  }
}

export function trackPaywallKeyAction() {
  syncProBeforePaywallCheck();
  void recordPaywallKeyAction(isPro, showAutoPaywall);
}

export async function manageSubscription() {
  if (!connected || Platform.OS !== 'ios') return unavailable();
  try {
    await showManageSubscriptionsIOS();
    await refreshEntitlements();
  } catch {
    Alert.alert('Something went wrong', 'Subscription management could not be opened.');
  }
}