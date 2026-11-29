// Big when the weather changes plans: rain or snow today shows the hourly
// forecast; a big swing or extreme temperature shows the high and low.
export default function rank({ data, weatherAlerts }) {
  if (weatherAlerts.length) return { score: 80, size: "large", why: weatherAlerts[0].title };
  const toF = (t) => (data.unit === "C" ? (t * 9) / 5 + 32 : t);
  const { high, low } = data;
  if (typeof high === "number" && typeof low === "number") {
    if (toF(high) >= 90) return { score: 60, size: "medium", why: "Hot day" };
    if (toF(low) <= 10) return { score: 60, size: "medium", why: "Very cold" };
    if (toF(high) - toF(low) >= 15) return { score: 55, size: "medium", why: "Big temperature swing" };
  }
  return { score: 30, size: "small" };
}
