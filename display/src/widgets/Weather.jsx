import { IconArrowDown, IconArrowUp, IconMapPin } from "@tabler/icons-react";
import { Widget, useNow } from "./common.jsx";
import { WeatherIcon } from "./WeatherIcon.jsx";

const deg = (value) => (typeof value === "number" ? `${Math.round(value)}°` : "–");
const hourFormat = new Intl.DateTimeFormat(undefined, { hour: "numeric" });

// Today's high and low, e.g. "↑31° ↓19°". Hidden when the source has neither.
function HighLow({ high, low, className = "" }) {
  if (typeof high !== "number" && typeof low !== "number") return null;
  return (
    <div className={`row high-low ${className}`} aria-label={`High ${deg(high)}, low ${deg(low)}`}>
      <span className="hi"><IconArrowUp className="inline-icon" stroke={2.5} />{deg(high)}</span>
      <span className="lo"><IconArrowDown className="inline-icon" stroke={2.5} />{deg(low)}</span>
    </div>
  );
}

export function Weather({ props }) {
  const size = props.size ?? "small";
  const now = useNow(60_000);
  const location = props.location ? (
    <h2 className="title row"><IconMapPin className="inline-icon" stroke={2} /> {props.location}</h2>
  ) : null;

  if (size === "small") {
    return (
      <Widget size="small" className="weather">
        <div className="weather-now">
          <WeatherIcon code={props.icon} className="w-md" />
          <div className="hero">{deg(props.temperature)}</div>
        </div>
        <div className="row muted">{props.condition}</div>
        <HighLow high={props.high} low={props.low} />
      </Widget>
    );
  }

  const upcoming = (Array.isArray(props.hourly) ? props.hourly : []).filter((hour) => Date.parse(hour.time) > now - 3_600_000);
  return (
    <Widget size={size} className="weather">
      {location}
      <div className="weather-now">
        <WeatherIcon code={props.icon} className={size === "large" ? "w-lg" : "w-md"} />
        <div>
          <div className="hero">{deg(props.temperature)}</div>
          <div className="row muted">{props.condition}</div>
          <HighLow high={props.high} low={props.low} className={size === "large" ? "big-line" : ""} />
        </div>
      </div>
      {size === "large" && upcoming.length ? (
        <div className="hourly">
          {upcoming.slice(0, 6).map((hour) => (
            <div key={hour.time} className="hour">
              <div className="muted">{hourFormat.format(new Date(hour.time)).replace(" ", " ")}</div>
              <WeatherIcon code={hour.icon} className="w-sm" />
              <div>{deg(hour.temperature)}</div>
              <div className="chance">{hour.precipitation >= 30 ? `${hour.precipitation}%` : " "}</div>
            </div>
          ))}
        </div>
      ) : null}
    </Widget>
  );
}
