import AsyncStorage from '@react-native-async-storage/async-storage';
import type { PaywallPlacement } from './analytics';

/** Key actions (scans, code creates, etc.) before a usage-triggered paywall. */
export const PAYWALL_KEY_ACTIONS_THRESHOLD = 5;

const STORAGE_KEY = 'scanwise.paywall.scheduler.v1';

type SchedulerState = {
  lastAutoPaywallDay: string | null;
  keyActionsSinceAutoPaywall: number;
};

let loaded = false;
let sessionAutoPaywallShown = false;
let state: SchedulerState = { lastAutoPaywallDay: null, keyActionsSinceAutoPaywall: 0 };

function localDayId(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function ensureLoaded() {
  if (loaded) return;
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) state = { ...state, ...JSON.parse(raw) };
  } catch {
    // Defaults are fine.
  }
  loaded = true;
}

async function save() {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => {});
}

function markSessionShown(placement: PaywallPlacement) {
  sessionAutoPaywallShown = true;
  if (placement === 'daily') {
    state.lastAutoPaywallDay = localDayId();
    state.keyActionsSinceAutoPaywall = 0;
  } else if (placement === 'usage') {
    state.keyActionsSinceAutoPaywall = 0;
  }
  void save();
}

export async function evaluateAutoPaywall(
  isPaid: () => boolean,
  open: (placement: PaywallPlacement) => void,
) {
  if (isPaid() || sessionAutoPaywallShown) return;
  await ensureLoaded();
  const today = localDayId();
  if (state.lastAutoPaywallDay !== today) {
    markSessionShown('daily');
    open('daily');
    return;
  }
  if (state.keyActionsSinceAutoPaywall >= PAYWALL_KEY_ACTIONS_THRESHOLD) {
    markSessionShown('usage');
    open('usage');
  }
}

export async function recordPaywallKeyAction(isPaid: () => boolean, open: (placement: PaywallPlacement) => void) {
  if (isPaid() || sessionAutoPaywallShown) return;
  await ensureLoaded();
  state.keyActionsSinceAutoPaywall += 1;
  await save();
  if (state.keyActionsSinceAutoPaywall >= PAYWALL_KEY_ACTIONS_THRESHOLD) {
    markSessionShown('usage');
    open('usage');
  }
}