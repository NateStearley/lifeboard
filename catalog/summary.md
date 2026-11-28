# Lifeboard components

Generated from catalog.json. `*` = required. Text, number and list values may instead be a binding: `{"@path": "/curated/..."}`.

- **Agenda**(title: text, events*: [{title*: text, start*: date-time, end: date-time, location: text, change: new|moved|cancelled}], size: small|medium|large (default large)): Timed events for one day. The calendar source sets change by comparing with the previous schedule.
- **Alerts**(items*: [{severity*: info|warning|urgent, title*: text, message: text, expiresAt: date-time}], size: medium|banner (default medium), cycleSeconds: int (default 10)): Things that need attention, most important first, cycling slowly when there are more than fit. The agent adds schedule changes and big events; code adds rain or snow expected today.
- **Board**(children*: ids): Root grid filling one screen with no scrolling: 4 columns by 3 rows. Cells per size: small 1, medium 2 (wide), large 4 (2 by 2), banner 4 (full row). Widgets fill in reading order and keep their place.
- **Clock**(timeZone: text, hour12: bool, face: glass|roman|baton|gradient (default glass), size: small|medium|large (default small)): Current time and date, digital or (large size) analog. The display ticks it; no agent updates needed.
- **Reminders**(title: text, items*: [{label*: text, at: date-time}], size: small|medium (default small)): Time-sensitive nudges.
- **TodoList**(title: text, items*: [{label*: text, done*: bool, due: date}], size: small|medium|large (default medium)): Checklist of tasks, most important first.
- **UpcomingEvents**(title: text, events*: [{title*: text, date*: date, note: text}], size: small|medium|large (default small)): Notable events in the coming days. The display computes the countdowns.
- **Weather**(location*: text, temperature*: number, icon: clear|clear-night|partly-cloudy|partly-cloudy-night|cloudy|fog|drizzle|rain|heavy-rain|thunderstorm|snow|sleet|wind, condition: text, high: number, low: number, unit*: C|F, hourly: [{time*: date-time, temperature*: number, icon*: clear|clear-night|partly-cloudy|partly-cloudy-night|cloudy|fog|drizzle|rain|heavy-rain|thunderstorm|snow|sleet|wind, precipitation: int}], size: small|medium|large (default small)): Current conditions with an icon; the large size adds an hourly forecast. Filled by the weather source.
