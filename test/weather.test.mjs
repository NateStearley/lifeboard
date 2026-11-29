import test from "node:test";
import assert from "node:assert/strict";
import { condition, toBoardWeather } from "../scripts/weather.mjs";

test("WMO codes map to board icons, with night versions", () => {
  assert.equal(condition(0).icon, "clear");
  assert.equal(condition(0, 0).icon, "clear-night");
  assert.equal(condition(2, 0).icon, "partly-cloudy-night");
  assert.equal(condition(75).icon, "snow");
  assert.equal(condition(95).icon, "thunderstorm");
  assert.equal(condition(1234).icon, "cloudy");
});

test("an Open-Meteo response becomes the board's weather", () => {
  const hours = ["2026-11-30T07:00", "2026-11-30T08:00", "2026-11-30T09:00", "2026-11-30T10:00"];
  const weather = toBoardWeather({
    utc_offset_seconds: -21600,
    current: { time: "2026-11-30T08:45", temperature_2m: 27.6, weather_code: 71, is_day: 1 },
    hourly: { time: hours, temperature_2m: [26, 27, 28, 29], weather_code: [3, 71, 73, 3], precipitation_probability: [0, 60, 70, 20], is_day: [0, 1, 1, 1] },
    daily: { temperature_2m_max: [31.4], temperature_2m_min: [18.6] },
  }, "Minneapolis");
  assert.equal(weather.temperature, 28);
  assert.equal(weather.icon, "snow");
  assert.equal(weather.high, 31);
  assert.equal(weather.low, 19);
  assert.deepEqual(weather.hourly.map((h) => h.time), ["2026-11-30T08:00:00-06:00", "2026-11-30T09:00:00-06:00", "2026-11-30T10:00:00-06:00"]);
  assert.equal(weather.hourly[1].precipitation, 70);
});
