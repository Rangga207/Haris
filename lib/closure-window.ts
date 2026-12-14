export const AUTO_CLOSE_WINDOW_HOURS = 72; // 3 days

/**
 * Checks if a ticket in RESOLVED status is within the 3-day reopen window.
 */
export function isWithinReopenWindow(
  resolvedAt: Date | string | null | undefined,
  now: Date = new Date()
): boolean {
  if (!resolvedAt) return false;
  const resolvedTime = new Date(resolvedAt).getTime();
  const diffHours = (now.getTime() - resolvedTime) / (1000 * 60 * 60);
  return diffHours <= AUTO_CLOSE_WINDOW_HOURS;
}
