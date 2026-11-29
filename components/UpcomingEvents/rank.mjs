// The closer the next event, the higher it ranks.
export default function rank({ data, today }) {
  const days = (date) => Math.round((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${today}T12:00:00Z`)) / 86_400_000);
  const ahead = (Array.isArray(data.events) ? data.events : []).map((e) => days(e.date)).filter((d) => d >= 0).sort((a, b) => a - b);
  if (!ahead.length) return { score: 10, size: "small", why: "Nothing coming up" };
  const score = ahead[0] <= 2 ? 60 : ahead[0] <= 7 ? 45 : 30;
  return { score, size: ahead.filter((d) => d <= 14).length >= 2 ? "medium" : "small", why: `Next in ${ahead[0]} days` };
}
