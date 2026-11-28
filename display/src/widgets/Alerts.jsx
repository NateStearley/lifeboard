import { useEffect, useState } from "react";
import { IconAlertOctagon, IconAlertTriangle, IconCircleCheck, IconInfoCircle } from "@tabler/icons-react";
import { Widget } from "./common.jsx";
import { DEFAULT_CYCLE_SECONDS, msUntilNextPage, visibleAlerts } from "../../alerts.mjs";

const ICON = { info: IconInfoCircle, warning: IconAlertTriangle, urgent: IconAlertOctagon };

export function Alerts({ props }) {
  const size = props.size ?? "medium";
  const cycleSeconds = props.cycleSeconds ?? DEFAULT_CYCLE_SECONDS;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setTimeout(() => setNow(Date.now()), msUntilNextPage(cycleSeconds, now));
    return () => clearTimeout(timer);
  }, [now, cycleSeconds]);

  const items = Array.isArray(props.items) ? props.items : [];
  const { groups, page, pages } = visibleAlerts(items, { size, cycleSeconds, now });

  if (!groups.length) {
    return (
      <Widget size={size} className="alerts clear">
        <div className="big-line muted"><IconCircleCheck className="inline-icon" stroke={2} /> All clear</div>
      </Widget>
    );
  }
  const severity = groups[page][0].severity;
  return (
    <Widget size={size} className={`alerts sev-${severity}`}>
      {groups.map((group, index) => (
        <div key={index} className={`alert-page ${index === page ? "on" : ""}`} aria-hidden={index !== page}>
          {group.map((alert, i) => {
            const Icon = ICON[alert.severity] ?? IconInfoCircle;
            return (
              <div key={i} className="alert">
                <div className="alert-title row"><Icon className="inline-icon" stroke={2} /> {alert.title}</div>
                {alert.message ? <div className="alert-message">{alert.message}</div> : null}
              </div>
            );
          })}
        </div>
      ))}
      {pages > 1 ? (
        <div className="dots" aria-label={`Alert ${page + 1} of ${pages}`}>
          {groups.map((_, index) => <span key={index} className={index === page ? "dot on" : "dot"} />)}
        </div>
      ) : null}
    </Widget>
  );
}
