import * as SecureStore from 'expo-secure-store';

const STORAGE_KEY = 'scanwise.lifetimeAppTrialStartMs';
const TRIAL_MS = 7 * 24 * 60 * 60 * 1000;

let cachedStartMs: number | null | undefined;

export function isLifetimeTrialActive(startMs: number | null, now = Date.now()) {
  if (startMs == null) return false;
  return now - startMs < TRIAL_MS;
}

export function isLifetimeTrialExpired(startMs: number | null, now = Date.now()) {
  if (startMs == null) return false;
  return now - startMs >= TRIAL_MS;
}

export async function readLifetimeTrialStartMs(): Promise<number | null> {
  if (cachedStartMs !== undefined) return cachedStartMs;
  try {
    const raw = await SecureStore.getItemAsync(STORAGE_KEY);
    if (!raw) {
      cachedStartMs = null;
      return null;
    }
    const parsed = Number(raw);
    cachedStartMs = Number.isFinite(parsed) ? parsed : null;
    return cachedStartMs;
  } catch {
    cachedStartMs = null;
    return null;
  }
}

/** Persists trial start in Keychain so reinstall on the same device still honors the trial window. */
export async function writeLifetimeTrialStartMs(now = Date.now()): Promise<boolean> {
  const existing = await readLifetimeTrialStartMs();
  if (existing != null) return false;
  try {
    await SecureStore.setItemAsync(STORAGE_KEY, String(now));
    cachedStartMs = now;
    return true;
  } catch {
    return false;
  }
}