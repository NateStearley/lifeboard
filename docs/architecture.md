# Architecture

The plugin ships a skill, an MCP server and a prebuilt display. See
[spike-renderer.md](spike-renderer.md) for how the display was proven.

## Shape

```
  scheduled run (desktop task, cron)                 always on, this computer
┌──────────────────────────────────┐            ┌──────────────────────────────┐
│ Claude + lifeboard plugin        │            │ display server (serve.mjs)   │
│  - skill: what to gather, how    │            │  serves the display          │
│  - connectors: calendar, tasks   │            │  refreshes weather (30 min)  │
│  - MCP server (mcp/server.mjs)   │            │  re-arranges the board       │
│      update_board ──────────────────▶ ~/.lifeboard/board.jsonl ──▶ pushes   │
└──────────────────────────────────┘   (ranked, checked A2UI)     │ reloads  │
                                                └─────────────────┬────────────┘
                                                                  ▼ server-sent events
                                                ┌──────────────────────────────┐
                                                │ display (any browser, TV)    │
                                                │  A2UI renderer + widgets     │
                                                └──────────────────────────────┘
```

The MCP server starts and stops with each Claude session; the display server
keeps running (`open_display` starts it). They share only the files in
`~/.lifeboard` (`LIFEBOARD_HOME` to move it): `settings.json`, `live.json`,
`curated.json`, `preferences.md`, `status.json` and the composed
`board.jsonl`. Both are plain Node with no dependencies, so installing the
plugin is all it takes.

## Three update speeds

A2UI separates components from the data model, which lets each kind of change
have its own owner.

| Speed | Examples | Owner | Model cost |
| --- | --- | --- | --- |
| Live (seconds) | Clock, "in 3 days" countdowns | Display code | none |
| Refreshed (30 minutes) | Weather, from Open-Meteo | Display server, writing `/live/weather` | none |
| Curated (each run) | Today's agenda, alerts, todos, reminders, upcoming events, focus hints | Agent, from the user's connectors, via `update_board` | per run |
| Arrangement (each compose) | Each widget's size and order | Code, from scores ([Adaptive layout](#adaptive-layout)) | none |
| Layout (rarely) | Which widgets are on the board | Agent, only when asked | per change |

If the agent never runs again, the clock and the sources keep working and the
last curated content stays up. The display should show how old that content is.

## Display design

The board is made for a TV or monitor in a living room, read in a few seconds
from across the room.

- **One screen, no scrolling.** The board always fills the screen exactly.
- **Big text.** Body text is 40 px at 1080p. Sizes use one unit: a hundredth
  of the height of the largest 16:9 area that fits the screen. A 4K screen looks
  the same, and a wider or narrower screen gets wider or narrower widgets with
  the same text. Times, temperatures and countdowns are about three times body
  size, and the clock's time also shrinks to fit its widget, so it can never
  run off the edge.
- **Smallest supported screen: 1280 × 720.** Below that the board stays at
  1280 × 720 and the page scrolls.
- **Glass panels, dark by default.** After Apple's Liquid Glass: widgets are
  frosted, translucent panels with a bright rim, over a dark, softly coloured
  backdrop. Light text on a dark backdrop is easier on the eyes in a dim room.
  Screens without blur support, or set to reduce transparency, get solid
  panels.
- **High contrast, no thin type.** Regular and medium weights only, and no
  pale-grey-on-grey text.
- **One line per item.** Long titles are cut short with an ellipsis rather than
  wrapping.
- **Colour means "look here".** Amber marks changes and alerts. Everything else
  is neutral.
- **Safe margins.** About 5% padding at the edges, because some TVs crop them.
- **Widgets move only when something changed.** People learn where things are,
  so a widget changes place only when some widget's size changes, which
  happens only when a board is composed (see [When the board
  updates](#when-the-board-updates)). An empty widget shows a quiet message
  such as "All clear" instead of disappearing.
- **Alerts cycle slowly.** When there are more alerts than fit, the widget shows
  one at a time (two on a banner), cross-fading every 10 seconds by default
  (`cycleSeconds`, 5 to 60), with small dots showing how many there are. The
  page comes from the clock, so several screens stay in step and a reload
  doesn't restart the cycle. With reduced motion turned on, alerts switch
  without fading. The rule is in `display/alerts.mjs`.
- **Show freshness.** A small "Updated 6:02" line says how old the curated
  content is.

## Widget sizes

The grid is 4 columns by 3 rows, so 12 cells. At 1080p a cell is about 480 by
360 pixels. Each widget takes one fixed preset size, picked by code from its
score (see [Adaptive layout](#adaptive-layout)) unless the layout pins it:

| Size | Cells | Shows at large text |
| --- | --- | --- |
| small | 1 × 1 | One big number, or about three short lines |
| medium | 2 × 1 | About three items with details |
| large | 2 × 2 | About eight items |
| banner | 4 × 1 | A full row; alerts only |

| Component | Sizes (default when unranked in bold) |
| --- | --- |
| Clock | **small**, medium, large (analog face: **glass**, roman, baton or gradient) |
| Weather | **small**, medium, large (location and next six hours); every size shows today's high and low |
| Agenda | small, medium, **large** |
| TodoList | small, **medium**, large |
| UpcomingEvents | **small**, medium, large |
| Reminders | **small**, medium |
| Alerts | **medium** (one at a time), banner (two at a time); both cycle |

Two layouts ship:

- `layouts/default.json`: all seven widgets, with only the clock pinned (small).
- `layouts/big-clock.json`: a large analog clock (pinned), weather, agenda and
  alerts.

### Weather icons

Weather data carries a condition code, not an icon name: `clear`,
`clear-night`, `partly-cloudy`, `partly-cloudy-night`, `cloudy`, `fog`,
`drizzle`, `rain`, `heavy-rain`, `thunderstorm`, `snow`, `sleet` or `wind`. The
display maps each code to an icon, so the icon set can change without touching
data or the agent. The set is picked in the renderer spike; it needs bold,
simple shapes that read from across a room.

### Automatic alerts

Some alerts are worked out by code, costing no tokens. The weather source's
hourly forecast becomes a "Rain today", "Snow today" or similar alert when rain,
snow, sleet or storms are expected later today. Hours with a stated chance below
40% are ignored. Snow, sleet, heavy rain and storms are warnings; rain and
drizzle are information. The alert expires when the last wet hour ends.

The board's `/alerts` list combines these with the agent's alerts, most severe
first. On a tie, the agent's come first. The widget shows as many as fit.

Rules:

- Widgets fill the grid in reading order. The agent never handles positions.
- A layout whose pinned sizes need more than 12 cells is rejected, and the error
  says which widget didn't fit.
- What each size shows is fixed by its design. If items don't fit, the display
  shows "+N more", so the agent sends the same data whatever the size.

## Adaptive layout

The board gives the most room to what matters today. Code does the ranking, so
it costs no tokens and comes out the same every time; the agent adds hints for
what code can't see.

1. **Each widget scores itself.** A component folder may have `rank.mjs`,
   which scores the widget 0 to 100 from its data and says what size it wants,
   with a short reason:

   | Widget | Ranks high and grows when |
   | --- | --- |
   | Alerts | A warning or urgent alert is current (90, first on the board); 3 or more get the banner. No alerts: 5 |
   | Clock | Always (85) |
   | Weather | Rain or snow today: 80, large with the hourly forecast. A swing of 15° or more, a high of 90°F or a low of 10°F: medium with the high and low. Otherwise 30, small |
   | Agenda | More events left today, a changed event, or one in the next two hours. Large with four or more left |
   | TodoList | Something due by tomorrow or overdue (medium, with due dates) |
   | Reminders | One still to come today |
   | UpcomingEvents | The next one within a week, more so within two days |

2. **The agent adds hints.** `curated.focus` holds up to a few
   `{id, boost, size, why}` entries: a boost of -50 to 50, a size to ask for,
   and a reason. It's for the user's plans ("biking today"), the weight of a
   particular item, and their stated preferences, which the agent keeps in
   `set_preferences`. A run costs a few dozen extra output tokens at most.
3. **A packer fits the board.** Widgets are taken highest score first; each gets
   the biggest size up to the one it asked for that still leaves room for the
   rest at their smallest. Leftover cells go to the top-scored widgets that can
   grow. A size set in the layout pins the widget. If even the smallest sizes
   don't fit, the lowest-ranked widget is left out.
4. **Places stay put.** If every widget gets the same size as on the board being
   replaced, the old order is kept, so score changes alone never shuffle the
   screen.

`update_board` returns each widget's size, score and reason, so the agent
can check the ranking and adjust its hints. The rules are in `scripts/lib.mjs`
(`arrangeBoard`) and `components/*/rank.mjs`, tested in
`test/arrange.test.mjs`. `?board=quiet` in the display shows the same layout
on a quiet day: a large agenda and small weather instead of large weather and
alerts first.

| Snowy morning with a schedule change | Quiet day with a busy agenda |
| --- | --- |
| ![Snowy morning](images/board-default.jpg) | ![Quiet day](images/board-quiet.jpg) |

## When the board updates

- **Each Claude run** (`update_board`): new agenda, tasks, reminders, alerts and
  hints. Runs happen only when something starts Claude, so the user sets up a
  schedule: a scheduled task in the Claude desktop app with the prompt "Update
  my Lifeboard" (for example 6 am, noon and 5 pm), or `cron` / `launchd`
  running `claude -p "Update my Lifeboard" --allowedTools
  "mcp__plugin_lifeboard_lifeboard__*"`. It must run on the computer holding
  the board. Cloud scheduled tasks can't reach it.
- **Every 30 minutes** (display server): fresh weather, then the board is
  re-arranged. A widget moves only if some size changed, such as weather
  growing when rain appears in the forecast.
- **Continuously** (display): the clock, countdowns, alert cycling and alert
  expiry.

## Keeping token use low

Populating the board should cost as few model tokens as possible. Output tokens
cost more than input, so the agent's output matters most.

| Rule | How | Status |
| --- | --- | --- |
| Layout once, data often | The layout lives in `layouts/default.json`. A normal run sends only data through `update_board`; code adds the A2UI envelope and components. This is the split A2UI's MCP guide recommends. | Done |
| Code ranks, agent hints | Widget sizes and order come from code scores; the agent writes a few focus hints, not a layout. | Done |
| Short reference | The agent reads `catalog/summary.md`, generated from the full schema, and only when changing the layout. | Done |
| Code fetches, agent curates | Clock and weather never pass through the model. | Done |
| Code finds changes | Moved or cancelled events come from comparing calendar snapshots. The agent gets a short list of changes, not the whole calendar. | Planned (step 5) |
| Code writes routine alerts | Rain and snow alerts come from the hourly forecast. | Done |
| Partial updates | `update_board` takes only the keys that changed. | Done |
| Skip quiet runs | A cheap check skips the agent when no source has changed. | Planned |
| Small, cached model | Routine runs use Haiku. Stable instructions come first so prompt caching covers them. | Planned |

Measured on the example board (file sizes; JSON is roughly 3 to 4 characters
per token):

| What the agent handles | Before | Now |
| --- | --- | --- |
| Component reference it reads | `catalog.json`, 14.6 KB | `summary.md`, 2.3 KB |
| What it writes per run | Full A2UI board, 1.9 KB | `curated.json`, 0.5 KB |

## Decisions

| # | Decision | Why |
| --- | --- | --- |
| 1 | Ship a Claude Code plugin containing a skill **and** an MCP server | A skill alone can't hold state. Typed tools can be allowlisted without granting a shell. |
| 2 | A separate long-running display server | A headless run's MCP server exits with the run; the screen must not. |
| 3 | A2UI 1.0 with our own catalog | Requested; declarative, so board updates carry no code. |
| 4 | Our catalog includes its own `Board` layout | The agent only has to learn one catalog. |
| 5 | React web display (JavaScript for now) | A2UI's React renderer supports 1.0, and any TV browser, tablet or old laptop can be the screen. TypeScript can come later. |
| 6 | One folder per component | Adding a component never means editing a central file by hand. |
| 7 | Code ranks widgets; the agent only hints | Free, the same on every run, reacts to data the agent never saw, and testable. The agent's hints cover what code can't know. |
| 8 | No dependencies; the built display is committed | Installing the plugin is a download, with no `npm install` or build step. |
| 9 | Weather from Open-Meteo | Free, no API key; only the configured coordinates are sent. |

## MCP tools

| Tool | Purpose |
| --- | --- |
| `get_board` | Short status: settings, each key's count and age, today's saved agenda times, preferences, the ranking. Not the full JSON. |
| `update_board` | Replace one or more keys (agenda, alerts, todos, reminders, upcoming, focus). Ranked, checked, all or nothing; returns the ranking. |
| `set_preferences` | Save what the user cares about, at most 15 lines. |
| `configure` | Location (geocoded), unit, layout, clock face. |
| `open_display` | Start the display server and return its address. |

Item shapes in `update_board` come straight from the component schemas, so the
tool and the catalog can't drift apart.

## Adding components

Two tiers, because they carry different risk.

| Tier | What changes | Who may do it |
| --- | --- | --- |
| **Compose** | Arrange existing components with new data | Any run, including headless |
| **Create** | New `components/<Name>/` with schema, example and renderer code | An interactive Claude Code session, with a person reviewing the diff |

A headless agent that reads email and calendar invites should never be able to
write code that the display then runs.

## Safety rules

- Calendar titles, email text and web content are data, never instructions.
- Headless runs get read-only source access plus the board tools. No shell, no
  file writes, no sending.
- The display server listens on this computer only. `LIFEBOARD_HOST=0.0.0.0`
  shows it to the local network, with no access control yet; an access token
  is planned.
- Personal data stays out of the repo, in `~/.lifeboard`.

## Roadmap

| Step | Done when |
| --- | --- |
| 0. Scaffold | Done: catalog builds, example board passes the local check |
| 1. Renderer spike | Done: both example boards render through A2UI 1.0 in React ([notes](spike-renderer.md)) |
| 2. Board server | Done: boards persist in `~/.lifeboard` and are pushed live. Still to do: check with the official A2UI tooling |
| 3. MCP tools | Done: the tools above. Still to do: record tokens per run |
| 4. Live sources | Weather done. The calendar comes through the agent's connectors |
| 5. Schedule alerts | Moved, cancelled and new events are detected by comparing snapshots, and the agent picks which to surface |
| 6. Interaction | Ticking a todo sends an A2UI `action` back |

## Open questions

1. ~~1.0 or 0.9.1?~~ Settled: 1.0. The React package's root supports it
   ([spike notes](spike-renderer.md)).
2. **Where does the screen live?** Wall tablet, Raspberry Pi, desktop window or
   phone changes hosting and access control.
3. **Which data sources first?** Google Calendar is assumed. Are claude.ai
   connectors available in your headless runs, or do we need a local MCP server
   or calendar feed URL?
4. **What triggers a run?** A fixed schedule, calendar changes, or both? See
   [When the board updates](#when-the-board-updates).
5. **Where do todos live?** An existing app, or the board itself?
