import { router } from 'expo-router';
import { useSyncExternalStore } from 'react';
import { Alert, Platform } from 'react-native';
import Purchases, {
  PACKAGE_TYPE,
  PRODUCT_CATEGORY,
  PURCHASES_ERROR_CODE,
  type CustomerInfo,
  type PurchasesError,
  type PurchasesOfferings,
  type PurchasesPackage,
  type PurchasesStoreProduct,
} from 'react-native-purchases';
import RevenueCatUI from 'react-native-purchases-ui';
import type { PlanId } from './offerCopy';

/** Entitlement id configured in the RevenueCat dashboard. Features are gated on this, never on product ids. */
export const ENTITLEMENT = 'premium';
const IOS_KEY = process.env.EXPO_PUBLIC_RC_IOS_KEY;

export const TERMS_URL = 'https://samayhuf-star.github.io/app-legal/scanwise/terms.html';
export const PRIVACY_URL = 'https://samayhuf-star.github.io/app-legal/scanwise/privacy.html';
export const APPLE_EULA_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';

/** App Store product ids. Weekly, monthly, and yearly include a 7-day free trial. Lifetime is one-time. */
export const PRODUCTS: Record<PlanId, string> = {
  weekly: 'com.samayhuf.scanwise.pro.weekly',
  monthly: 'com.samayhuf.scanwise.pro.monthly',
  yearly: 'com.samayhuf.scanwise.pro.yearly',
  lifetime: 'com.samayhuf.scanwise.pro.lifetime',
};

/** US display prices used only until RevenueCat or the store returns a localized price. */
export const FALLBACK_PRICES: Record<PlanId, string> = {
  weekly: '$2.99',
  monthly: '$5.99',
  yearly: '$29.99',
  lifetime: '$39.99',
};

/** Introductory offer used only until StoreKit reports the product's own intro. Lifetime has none. */
export const FALLBACK_TRIALS: Record<Exclude<PlanId, 'lifetime'>, string> = {
  weekly: '7 days',
  monthly: '7 days',
  yearly: '7 days',
};

const RC_PACKAGE_ID: Record<PlanId, string> = {
  weekly: '$rc_weekly',
  monthly: '$rc_monthly',
  yearly: '$rc_annual',
  lifetime: '$rc_lifetime',
};

const PACKAGE_TYPES: Record<PlanId, PACKAGE_TYPE> = {
  weekly: PACKAGE_TYPE.WEEKLY,
  monthly: PACKAGE_TYPE.MONTHLY,
  yearly: PACKAGE_TYPE.ANNUAL,
  lifetime: PACKAGE_TYPE.LIFETIME,
};

let pro = false;
let configured = false;
let paywallAfterOnboarding = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function apply(info: CustomerInfo) {
  const next = !!info.entitlements.active[ENTITLEMENT];
  if (next !== pro) {
    pro = next;
    emit();
  }
}

export function initPurchases() {
  if (configured || Platform.OS !== 'ios' || !IOS_KEY) return;
  try {
    Purchases.configure({ apiKey: IOS_KEY });
    configured = true;
    Purchases.addCustomerInfoUpdateListener(apply);
    Purchases.getCustomerInfo().then(apply).catch(() => {});
  } catch {
    configured = false;
  }
}

export const purchasesReady = () => configured;
export const isPro = () => pro;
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

/** Remember to present the paywall once onboarding lands on the main app. */
export function queuePaywallAfterOnboarding() {
  paywallAfterOnboarding = true;
}

/** Returns true once, when onboarding just finished and the paywall has not been shown yet. */
export function consumePaywallAfterOnboarding() {
  const pending = paywallAfterOnboarding;
  paywallAfterOnboarding = false;
  return pending;
}

const unavailable = () =>
  Alert.alert('Purchases unavailable', 'Subscriptions are not available in this build. Please update the app and try again.');

/** Opens the in-app paywall that lists all four plans. */
export function showPaywall() {
  router.push('/paywall');
}

function sameProduct(identifier: string, productId: string) {
  return identifier === productId || identifier.startsWith(`${productId}:`);
}

function uniquePackages(offerings: PurchasesOfferings): PurchasesPackage[] {
  const lists = Object.values(offerings.all).map((o) => o.availablePackages);
  if (offerings.current) lists.unshift(offerings.current.availablePackages);
  const seen = new Set<string>();
  const out: PurchasesPackage[] = [];
  for (const list of lists) {
    for (const item of list) {
      const key = `${item.product.identifier}:${item.packageType}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
  }
  return out;
}

function pick(pkgs: PurchasesPackage[], id: PlanId) {
  const productId = PRODUCTS[id];
  return (
    pkgs.find((item) => sameProduct(item.product.identifier, productId)) ??
    pkgs.find((item) => item.identifier === RC_PACKAGE_ID[id]) ??
    pkgs.find((item) => item.packageType === PACKAGE_TYPES[id])
  );
}

export type LoadedPlan = { id: PlanId; pkg?: PurchasesPackage; product?: PurchasesStoreProduct };
export type Offer = Record<PlanId, LoadedPlan>;

export function emptyOffer(): Offer {
  return {
    weekly: { id: 'weekly' },
    monthly: { id: 'monthly' },
    yearly: { id: 'yearly' },
    lifetime: { id: 'lifetime' },
  };
}

export function productOf(plan: LoadedPlan | undefined): PurchasesStoreProduct | undefined {
  return plan?.pkg?.product ?? plan?.product;
}

async function attachStoreProducts(offer: Offer) {
  const missingSubs = (['weekly', 'monthly', 'yearly'] as const).filter((id) => !offer[id].pkg);
  if (missingSubs.length) {
    try {
      const products = await Purchases.getProducts(
        missingSubs.map((id) => PRODUCTS[id]),
        PRODUCT_CATEGORY.SUBSCRIPTION,
      );
      for (const id of missingSubs) {
        offer[id].product = products.find((item) => sameProduct(item.identifier, PRODUCTS[id]));
      }
    } catch {
      // Packages already found on an offering can still be purchased.
    }
  }
  if (!offer.lifetime.pkg) {
    try {
      const products = await Purchases.getProducts([PRODUCTS.lifetime], PRODUCT_CATEGORY.NON_SUBSCRIPTION);
      offer.lifetime.product = products.find((item) => sameProduct(item.identifier, PRODUCTS.lifetime));
    } catch {
      // Lifetime keeps its fallback price until the store responds.
    }
  }
}

/** All four plans, with live localized prices wherever the store returned a product. */
export async function loadOffer(): Promise<Offer> {
  const offer = emptyOffer();
  if (!configured) return offer;
  try {
    const offerings = await Purchases.getOfferings();
    const pkgs = uniquePackages(offerings);
    (Object.keys(offer) as PlanId[]).forEach((id) => {
      offer[id].pkg = pick(pkgs, id);
    });
  } catch {
    return offer;
  }
  await attachStoreProducts(offer);
  return offer;
}

function isCancelled(error: unknown) {
  const err = error as Partial<PurchasesError>;
  return err.userCancelled === true || err.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR;
}

/** Returns true when the purchase unlocked Pro. Cancellation returns false. */
export async function buyPlan(plan: LoadedPlan): Promise<boolean> {
  const storeProduct = plan.product;
  if (!configured || (!plan.pkg && !storeProduct)) {
    unavailable();
    return false;
  }
  try {
    const result = plan.pkg
      ? await Purchases.purchasePackage(plan.pkg)
      : storeProduct
        ? await Purchases.purchaseStoreProduct(storeProduct)
        : null;
    if (!result) {
      unavailable();
      return false;
    }
    apply(result.customerInfo);
    if (pro) return true;
    Alert.alert('Purchase pending', 'If Scanwise Pro does not unlock, tap Restore Purchases.');
    return false;
  } catch (error) {
    if (isCancelled(error)) return false;
    Alert.alert('Purchase failed', 'The App Store could not complete the purchase. Please try again.');
    return false;
  }
}

export async function restore() {
  if (!configured) return unavailable();
  try {
    const info = await Purchases.restorePurchases();
    apply(info);
    Alert.alert(pro ? 'Purchases restored' : 'Nothing to restore', pro ? 'Scanwise Pro is active.' : 'No active subscription was found for this Apple ID.');
  } catch {
    Alert.alert('Restore failed', 'Please check your connection and try again.');
  }
}

export async function manageSubscription() {
  if (!configured) return unavailable();
  try {
    await RevenueCatUI.presentCustomerCenter();
  } catch {
    Alert.alert('Something went wrong', 'Subscription management could not be opened.');
  }
}
