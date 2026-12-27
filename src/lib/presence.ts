export const ONLINE_WINDOW_MS = 90 * 1000;

export function isUserOnline(lastActiveAt?: Date | string | null): boolean {
  if (!lastActiveAt) return false;
  const ts =
    lastActiveAt instanceof Date
      ? lastActiveAt.getTime()
      : new Date(lastActiveAt).getTime();
  return !Number.isNaN(ts) && Date.now() - ts <= ONLINE_WINDOW_MS;
}
