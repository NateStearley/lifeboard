# Lifeboard components

Generated from catalog.json. `*` = required. Text, number and list values may instead be a binding: `{"@path": "/curated/..."}`.

- **Agenda**(title: text, events*: [{title*: text, start*: date-time, end: date-time, location: text, change: new|moved|cancelled}], size: small|medium|large (default large)): Timed events for one day. The calendar source sets change by comparing with the previous schedule.
- **Alerts**(items*: [{severity*: info|warning|urgent, title*: text, message: text, expiresAt: date-time}], size: banner (default banner)): Things that need attention, such as a schedule change or a big event. At most two. The display hides expired alerts, and the widget when it is empty.
- **Board**(children*: ids): Root grid: 4 equal columns of square cells. Sizes: small 1x1, medium 2x1, large 2x2, banner 4x1. Widgets fill in reading order and gaps close automatically; narrow screens use 2 columns.
- **Clock**(timeZone: text, hour12: bool, showSeconds: bool, size: small|medium (default small)): Current time and date. The display ticks it; no agent updates needed.
- **Reminders**(title: text, items*: [{label*: text, at: date-time}], size: small|medium (default medium)): Time-sensitive nudges.
- **TodoList**(title: text, items*: [{label*: text, done*: bool, due: date}], size: small|medium|large (default medium)): Checklist of tasks, most important first.
- **UpcomingEvents**(title: text, events*: [{title*: text, date*: date, note: text}], size: small|medium|large (default medium)): Notable events in the coming days. The display computes the countdowns.
- **Weather**(location*: text, temperature*: number, high: number, low: number, condition: text, unit*: C|F, size: small|medium (default small)): Current conditions and today's range.
