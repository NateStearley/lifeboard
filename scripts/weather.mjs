// Weather from Open-Meteo (https://open-meteo.com): free, no API key. Code
// fetches it so weather never costs model tokens. Only the configured
// coordinates are sent.

const FORECAST = "https://api.open-meteo.com/v1/forecast";
const GEOCODE = "https://geocoding-api.open-meteo.com/v1/search";

// WMO weather codes -> our condition codes and words.
const WMO = [
  [[0], "clear", "Clear"],
  [[1], "partly-cloudy", "Mostly clear"],
  [[2], "partly-cloudy", "Partly cloudy"],
  [[3], "cloudy", "Cloudy"],
  [[45, 48], "fog", "Fog"],
  [[51, 53, 55], "drizzle", "Drizzle"],
  [[56, 57], "sleet", "Freezing drizzle"],
  [[61, 63], "rain", "Rain"],
  [[65], "heavy-rain", "Heavy rain"],
  [[66, 67], "sleet", "Freezing rain"],
  [[71, 73, 77], "snow", "Snow"],
  [[75], "snow", "Heavy snow"],
  [[80, 81], "rain", "Showers"],
  [[82], "heavy-rain", "Heavy showers"],
  [[85, 86], "snow", "Snow showers"],
  [[95], "thunderstorm", "Thunderstorms"],
  [[96, 99], "thunderstorm", "Storms with hail"],
];
const BY_CODE = new Map(WMO.flatMap(([codes, icon, words]) => codes.map((code) => [code, { icon, words }])));

export function condition(code, isDay = 1) {
  const { icon, words } = BY_CODE.get(code) ?? { icon: "cloudy", words: "Cloudy" };
  if (!isDay && icon === "clear") return { icon: "clear-night", words };
  if (!isDay && icon === "partly-cloudy") return { icon: "partly-cloudy-night", words };
  return { icon, words };
}

const offsetText = (seconds) => {
  const sign = seconds < 0 ? "-" : "+";
  const abs = Math.abs(seconds);
  return `${sign}${String(Math.floor(abs / 3600)).padStart(2, "0")}:${String(Math.floor((abs % 3600) / 60)).padStart(2, "0")}`;
};

// Turns an Open-Meteo response into the board's /live/weather shape: current
// conditions, today's high and low, and the next 12 hours.
export function toBoardWeather(data, name) {
  const offset = offsetText(data.utc_offset_seconds ?? 0);
  const now = condition(data.current.weather_code, data.current.is_day);
  const currentHour = data.current.time.slice(0, 13);
  const h = data.hourly;
  const hourly = h.time
    .map((time, i) => ({ time, i }))
    .filter(({ time }) => time.slice(0, 13) >= currentHour)
    .slice(0, 12)
    .map(({ time, i }) => {
      const hour = {
        time: `${time}:00${offset}`,
        temperature: Math.round(h.temperature_2m[i]),
        icon: condition(h.weather_code[i], h.is_day?.[i] ?? 1).icon,
      };
      if (typeof h.precipitation_probability?.[i] === "number") hour.precipitation = h.precipitation_probability[i];
      return hour;
    });
  return {
    location: name,
    temperature: Math.round(data.current.temperature_2m),
    icon: now.icon,
    condition: now.words,
    high: Math.round(data.daily.temperature_2m_max[0]),
    low: Math.round(data.daily.temperature_2m_min[0]),
    hourly,
    updatedAt: new Date().toISOString(),
  };
}

export async function fetchWeather({ name, latitude, longitude }, unit = "F") {
  const params = new URLSearchParams({
    latitude, longitude,
    current: "temperature_2m,weather_code,is_day",
    hourly: "temperature_2m,weather_code,precipitation_probability,is_day",
    daily: "temperature_2m_max,temperature_2m_min",
    temperature_unit: unit === "C" ? "celsius" : "fahrenheit",
    timezone: "auto",
    forecast_days: "2",
  });
  const response = await fetch(`${FORECAST}?${params}`, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`weather: HTTP ${response.status}`);
  return toBoardWeather(await response.json(), name);
}

// "Minneapolis" or "Minneapolis, MN" -> { name, latitude, longitude }.
export async function geocode(place) {
  const [city, ...rest] = place.split(",").map((part) => part.trim());
  const params = new URLSearchParams({ name: city, count: "10", language: "en", format: "json" });
  const response = await fetch(`${GEOCODE}?${params}`, { signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`geocoding: HTTP ${response.status}`);
  const results = (await response.json()).results ?? [];
  const hint = rest.join(" ").toLowerCase();
  const match = (hint && results.find((r) => [r.admin1, r.country, r.country_code].some((v) => v?.toLowerCase().includes(hint)))) || results[0];
  if (!match) throw new Error(`No place called "${place}". Try "City, Country".`);
  return { name: match.name, latitude: match.latitude, longitude: match.longitude, region: [match.admin1, match.country].filter(Boolean).join(", ") };
}
