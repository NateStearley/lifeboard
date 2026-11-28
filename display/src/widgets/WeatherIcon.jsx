import {
  IconCloud, IconCloudFog, IconCloudRain, IconCloudSnow, IconCloudStorm, IconDroplets,
  IconMoon, IconSnowflake, IconSun, IconUmbrella, IconWind,
} from "@tabler/icons-react";

// Condition codes from the catalog, mapped to Tabler icons (MIT). Tabler has no
// partly-cloudy icon, so those layer a cloud over the sun or moon.
const ICONS = {
  clear: IconSun,
  "clear-night": IconMoon,
  cloudy: IconCloud,
  fog: IconCloudFog,
  drizzle: IconDroplets,
  rain: IconCloudRain,
  "heavy-rain": IconUmbrella,
  thunderstorm: IconCloudStorm,
  snow: IconCloudSnow,
  sleet: IconSnowflake,
  wind: IconWind,
};

export function WeatherIcon({ code, className = "" }) {
  if (code === "partly-cloudy" || code === "partly-cloudy-night") {
    const Behind = code === "partly-cloudy" ? IconSun : IconMoon;
    return (
      <span className={`wicon layered ${className}`} role="img" aria-label={code.replaceAll("-", " ")}>
        <Behind className="behind" stroke={2} />
        <IconCloud className="front" stroke={2} />
      </span>
    );
  }
  const Icon = ICONS[code] ?? IconCloud;
  return (
    <span className={`wicon ${className}`} role="img" aria-label={(code ?? "weather").replaceAll("-", " ")}>
      <Icon stroke={2} />
    </span>
  );
}
