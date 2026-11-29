// Warnings rank first. Three or more serious alerts get the banner, which
// shows two at a time; otherwise they cycle in the medium size.
export default function rank({ data, now }) {
  const items = (Array.isArray(data.items) ? data.items : []).filter((a) => !a.expiresAt || Date.parse(a.expiresAt) > now);
  const serious = items.filter((a) => a.severity === "warning" || a.severity === "urgent");
  if (serious.length >= 3) return { score: 90, size: "banner", why: `${serious.length} warnings` };
  if (serious.length) return { score: 90, size: "medium", why: serious[0].title };
  if (items.length) return { score: 55, size: "medium", why: items[0].title };
  return { score: 5, size: "medium", why: "No alerts" };
}
