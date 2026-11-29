// Ranks up when something is due by tomorrow or overdue; shows due dates
// (medium) when that matters or the list is long.
export default function rank({ data, today }) {
  const open = (Array.isArray(data.items) ? data.items : []).filter((t) => !t.done);
  if (!open.length) return { score: 10, size: "small", why: "All done" };
  const tomorrow = new Date(Date.parse(`${today}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  const due = open.filter((t) => t.due && t.due <= tomorrow);
  const score = 35 + (due.length ? 30 : 0) + 2 * Math.min(open.length, 5);
  return { score, size: due.length || open.length > 3 ? "medium" : "small", why: due.length ? `${due.length} due soon` : undefined };
}
