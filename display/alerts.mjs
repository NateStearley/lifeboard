// Display logic for the Alerts widget. Browser-safe: no Node imports.

export const ALERTS_PER_PAGE = { medium: 1, banner: 2 };
export const DEFAULT_CYCLE_SECONDS = 10;

// Which alerts to show at a moment in time. The page comes from the clock, not
// a timer's count, so every screen showing the board cycles in step, a reload
// doesn't restart the cycle, and the rule can be tested without waiting.
export function visibleAlerts(alerts, { size = "medium", cycleSeconds = DEFAULT_CYCLE_SECONDS, now = Date.now() } = {}) {
  const current = alerts.filter((alert) => !alert.expiresAt || Date.parse(alert.expiresAt) > now);
  const perPage = ALERTS_PER_PAGE[size] ?? 1;
  const pages = Math.max(1, Math.ceil(current.length / perPage));
  const page = Math.floor(now / (cycleSeconds * 1000)) % pages;
  return { alerts: current.slice(page * perPage, (page + 1) * perPage), page, pages };
}

// Milliseconds until the next page, so the display can schedule one timeout
// rather than polling.
export function msUntilNextPage(cycleSeconds = DEFAULT_CYCLE_SECONDS, now = Date.now()) {
  const period = cycleSeconds * 1000;
  return period - (now % period);
}
