import { IconCircle, IconCircleCheck } from "@tabler/icons-react";
import { Empty, More, Widget, clockTime, countdown, daysUntil, shortDay, take, useNow } from "./common.jsx";

// How many items fit at each size, with text sized for across the room.
const LIMITS = {
  Agenda: { small: 1, medium: 3, large: 8 },
  TodoList: { small: 3, medium: 3, large: 8 },
  Reminders: { small: 1, medium: 3 },
  UpcomingEvents: { small: 1, medium: 3, large: 8 },
};

const CHANGE_LABEL = { moved: "moved", new: "new", cancelled: "cancelled" };

export function Agenda({ props }) {
  const size = props.size ?? "large";
  const { shown, more } = take(props.events, LIMITS.Agenda[size]);
  if (size === "small") {
    const next = shown[0];
    return (
      <Widget size="small" title="Next">
        {next ? (
          <>
            <div className={`big-line ${next.change ? "changed" : ""}`}>{clockTime(next.start)}</div>
            <div className="row">{next.title}</div>
            <More count={more} label="today" />
          </>
        ) : (
          <Empty>Nothing today</Empty>
        )}
      </Widget>
    );
  }
  return (
    <Widget size={size} title={props.title}>
      {shown.length ? (
        shown.map((event, index) => (
          <div key={index} className={`row event ${event.change ?? ""}`}>
            <span className="time">{clockTime(event.start)}</span>
            {event.title}
            {event.change ? <span className="tag">{CHANGE_LABEL[event.change]}</span> : null}
          </div>
        ))
      ) : (
        <Empty>Nothing today</Empty>
      )}
      <More count={more} />
    </Widget>
  );
}

export function TodoList({ props }) {
  const size = props.size ?? "medium";
  const open = (Array.isArray(props.items) ? props.items : []).filter((item) => !item.done);
  const { shown, more } = take(open, LIMITS.TodoList[size]);
  return (
    <Widget size={size} title={props.title}>
      {shown.length ? (
        shown.map((item, index) => (
          <div key={index} className="row todo">
            <IconCircle className="inline-icon faint" stroke={2} />
            {item.label}
            {item.due && size !== "small" ? <span className="muted"> · {shortDay(item.due)}</span> : null}
          </div>
        ))
      ) : (
        <Empty><IconCircleCheck className="inline-icon" stroke={2} /> All done</Empty>
      )}
      <More count={more} />
    </Widget>
  );
}

export function Reminders({ props }) {
  const size = props.size ?? "small";
  const { shown, more } = take(props.items, LIMITS.Reminders[size]);
  return (
    <Widget size={size} title={props.title}>
      {shown.length ? (
        shown.map((item, index) =>
          size === "small" ? (
            <div key={index}>
              <div className="row">{item.label}</div>
              {item.at ? <div className="row muted">{clockTime(item.at)}</div> : null}
            </div>
          ) : (
            <div key={index} className="row">
              {item.label}
              {item.at ? <span className="muted"> · {clockTime(item.at)}</span> : null}
            </div>
          ),
        )
      ) : (
        <Empty>None</Empty>
      )}
      <More count={more} />
    </Widget>
  );
}

export function UpcomingEvents({ props }) {
  const size = props.size ?? "small";
  const now = useNow(60_000);
  const { shown, more } = take(props.events, LIMITS.UpcomingEvents[size]);
  if (size === "small") {
    const next = shown[0];
    const days = next ? daysUntil(next.date, now) : 0;
    return (
      <Widget size="small" title={next ? next.title : props.title}>
        {next ? (
          days > 1 ? (
            <>
              <div className="hero">{days}</div>
              <div className="row muted">days</div>
            </>
          ) : (
            <div className="big-line">{countdown(days)}</div>
          )
        ) : (
          <Empty>Nothing coming up</Empty>
        )}
      </Widget>
    );
  }
  return (
    <Widget size={size} title={props.title}>
      {shown.length ? (
        shown.map((event, index) => (
          <div key={index} className="row">
            {event.title}
            <span className="muted"> · {countdown(daysUntil(event.date, now)).toLowerCase()}</span>
          </div>
        ))
      ) : (
        <Empty>Nothing coming up</Empty>
      )}
      <More count={more} />
    </Widget>
  );
}
