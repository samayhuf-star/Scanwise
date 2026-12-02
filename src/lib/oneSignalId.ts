/**
 * Resolves the OneSignal App ID from the public env var, then app config `extra`.
 * A missing value or the placeholder `PENDING` means push stays off.
 */
export function resolveOneSignalAppId(envValue?: string | null, extraValue?: string | null): string | null {
  const chosen = envValue != null && envValue.trim() !== '' ? envValue : (extraValue ?? '');
  const id = chosen.trim();
  if (!id || id.toUpperCase() === 'PENDING') return null;
  return id;
}
