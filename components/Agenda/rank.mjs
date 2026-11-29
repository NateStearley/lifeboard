// Grows with what is left of today. Changes and an event in the next two
// hours push it up.
export default function rank({ data, now }) {
  const events = (Array.isArray(data.events) ? data.events : []).filter((e) => e.change !== "cancelled");
  const left = events.filter((e) => Date.parse(e.start) >= now - 30 * 60_000);
  if (!left.length) return { score: 15, size: "small", why: "Nothing left today" };
  const changed = events.some((e) => e.change);
  const soon = left.some((e) => Date.parse(e.start) - now <= 2 * 3_600_000);
  const score = 45 + 5 * Math.min(left.length, 5) + (changed ? 15 : 0) + (soon ? 10 : 0);
  const size = left.length <= 1 ? "small" : left.length <= 3 ? "medium" : "large";
  return { score, size, why: changed ? "Schedule changed" : `${left.length} events left` };
}
