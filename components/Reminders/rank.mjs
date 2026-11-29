// Ranks up when a reminder is still to come today.
export default function rank({ data, today, now }) {
  const items = Array.isArray(data.items) ? data.items : [];
  const later = items.filter((r) => r.at?.startsWith(today) && Date.parse(r.at) >= now);
  if (!items.length) return { score: 10, size: "small", why: "None" };
  return { score: later.length ? 55 : 35, size: later.length >= 2 ? "medium" : "small", why: later.length ? `${later.length} later today` : undefined };
}
