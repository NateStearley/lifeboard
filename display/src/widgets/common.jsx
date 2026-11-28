import { useEffect, useState } from "react";

// Re-renders on a fixed beat, lined up with the wall clock.
export function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let timer;
    const tick = () => {
      setNow(Date.now());
      timer = setTimeout(tick, intervalMs - (Date.now() % intervalMs));
    };
    timer = setTimeout(tick, intervalMs - (Date.now() % intervalMs));
    return () => clearTimeout(timer);
  }, [intervalMs]);
  return now;
}

export function Widget({ size, className = "", title, children }) {
  return (
    <section className={`widget size-${size} ${className}`}>
      {title ? <h2 className="title">{title}</h2> : null}
      {children}
    </section>
  );
}

export const take = (items, limit) => {
  const list = Array.isArray(items) ? items : [];
  return { shown: list.slice(0, limit), more: Math.max(0, list.length - limit) };
};

export const More = ({ count, label = "more" }) => (count > 0 ? <div className="row faint">+{count} {label}</div> : null);
export const Empty = ({ children }) => <div className="row faint">{children}</div>;

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
export const clockTime = (iso) => timeFormat.format(new Date(iso));

const dayFormat = new Intl.DateTimeFormat(undefined, { weekday: "short" });
export const shortDay = (date) => dayFormat.format(new Date(`${date}T12:00:00`));

// Whole days from today to a YYYY-MM-DD date, in the display's time zone.
export function daysUntil(date, now = Date.now()) {
  const today = new Date(now);
  const start = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const [y, m, d] = date.split("-").map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - start) / 86_400_000);
}

export const countdown = (days) => (days <= 0 ? "Today" : days === 1 ? "Tomorrow" : `In ${days} days`);
