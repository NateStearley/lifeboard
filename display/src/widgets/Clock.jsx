import { Widget, useNow } from "./common.jsx";
import { FACES } from "./ClockFaces.jsx";

const fmt = (options) => new Intl.DateTimeFormat(undefined, options);

export function Clock({ props }) {
  const size = props.size ?? "small";
  const now = useNow(size === "large" ? 1000 : 10_000);
  const zone = props.timeZone ? { timeZone: props.timeZone } : {};
  const time = fmt({ hour: "numeric", minute: "2-digit", hour12: props.hour12, ...zone })
    .format(now)
    .replace(/\s?[AP]M$/i, "");
  const date = fmt({ weekday: size === "small" ? "short" : "long", month: size === "small" ? "short" : "long", day: "numeric", ...zone }).format(now);

  if (size === "large") {
    return (
      <Widget size="large" className="clock-analog">
        <AnalogFace now={now} zone={props.timeZone} face={props.face} />
        <div className="row clock-date">{date}</div>
      </Widget>
    );
  }
  return (
    <Widget size={size} className="clock-digital">
      <div className="hero clock-time" style={{ "--chars": time.length }}>{time}</div>
      <div className="row muted">{date}</div>
    </Widget>
  );
}

function AnalogFace({ now, zone, face }) {
  const parts = Object.fromEntries(
    fmt({ hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23", ...(zone && { timeZone: zone }) })
      .formatToParts(now)
      .map(({ type, value }) => [type, Number(value)]),
  );
  const minute = parts.minute + parts.second / 60;
  const Face = FACES[face] ?? FACES.glass;
  return (
    <Face
      hour={((parts.hour % 12) + minute / 60) * 30}
      minute={minute * 6}
      label={`${parts.hour % 12 || 12}:${String(parts.minute).padStart(2, "0")}`}
    />
  );
}
