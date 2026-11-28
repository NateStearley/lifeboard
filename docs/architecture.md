# Proposed architecture

Status: **proposal**. The catalog, layouts, compose and check scripts, skill
drafts and a display that renders example boards exist today. See
[spike-renderer.md](spike-renderer.md) for the display.

## Shape

```
  scheduled or event-triggered                     always on
┌───────────────────────────┐            ┌────────────────────────────┐
│ headless Claude agent     │            │ board server (local)       │
│  + lifeboard plugin       │  MCP tools │  validates against catalog │
│    - skill: what to show  │ ─────────▶ │  stores surface + data     │
│    - MCP server: tools    │  A2UI 1.0  │  runs data sources         │
│  + read-only calendar etc │            └─────────────┬──────────────┘
└───────────────────────────┘                          │ server-sent events
                                                       ▼
                                         ┌────────────────────────────┐
                                         │ display (any browser)      │
                                         │  A2UI renderer             │
                                         │  + lifeboard components    │
                                         └────────────────────────────┘
```

## Three update speeds

A2UI separates components from the data model, which lets each kind of change
have its own owner.

| Speed | Examples | Owner | Model cost |
| --- | --- | --- | --- |
| Live (seconds) | Clock, "in 3 days" countdowns | Display code | none |
| Refreshed (minutes) | Weather, calendar feed | Server data source, writing `/live/*` | none |
| Curated (a few times a day) | Alerts, todos, reminders, upcoming events | Agent, writing `/curated/*` | per run |
| Layout (rarely) | Which widgets, in what order | Agent, only when asked | per change |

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
- **Widgets never move.** People learn where things are. An empty widget shows a
  quiet message such as "All clear" instead of disappearing.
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
360 pixels. Each widget takes one fixed preset size, set by `size` in the layout:

| Size | Cells | Shows at large text |
| --- | --- | --- |
| small | 1 × 1 | One big number, or about three short lines |
| medium | 2 × 1 | About three items with details |
| large | 2 × 2 | About eight items |
| banner | 4 × 1 | A full row; alerts only |

| Component | Sizes (default in bold) |
| --- | --- |
| Clock | **small**, medium, large (analog face: **glass**, roman, baton or gradient) |
| Weather | **small**, medium, large (location and next six hours); every size shows today's high and low |
| Agenda | small, medium, **large** |
| TodoList | small, **medium**, large |
| UpcomingEvents | **small**, medium, large |
| Reminders | **small**, medium |
| Alerts | **medium** (one at a time), banner (two at a time); both cycle |

Two layouts ship, and each uses all 12 cells:

- `layouts/default.json`: a large agenda, small clock and weather, medium alerts
  and todos, and small upcoming events and reminders.
- `layouts/big-clock.json`: a large analog clock, large hourly weather, and a
  medium agenda and alerts.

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
- A layout that needs more than 12 cells is rejected, and the error says which
  widget didn't fit. To fit more, make widgets smaller.
- What each size shows is fixed by its design. If items don't fit, the display
  shows "+N more", so the agent sends the same data whatever the size.
- Size is a layout setting. Changing it is a rare layout edit, not part of a
  normal run.

## Keeping token use low

Populating the board should cost as few model tokens as possible. Output tokens
cost more than input, so the agent's output matters most.

| Rule | How | Status |
| --- | --- | --- |
| Layout once, data often | The layout lives in `layouts/default.json`. A normal run writes only `board/curated.json`; code adds the A2UI envelope and components. This is the split A2UI's MCP guide recommends. | Done |
| Short reference | The agent reads `catalog/summary.md`, generated from the full schema, and only when changing the layout. | Done |
| Code fetches, agent curates | Clock, weather and today's agenda never pass through the model. | Planned (step 4) |
| Code finds changes | Moved or cancelled events come from comparing calendar snapshots. The agent gets a short list of changes, not the whole calendar. | Planned (step 5) |
| Code writes routine alerts | Rain and snow alerts come from the hourly forecast. | Done |
| Partial updates | A tool that replaces one key, such as `/curated/todos`, instead of the whole file. | Planned (step 3) |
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
| 2 | The server is a separate long-running process | A headless run's MCP server exits with the run; the screen must not. |
| 3 | A2UI 1.0 with our own catalog | Requested; declarative, so board updates carry no code. |
| 4 | Our catalog includes its own `Board` layout | The agent only has to learn one catalog. |
| 5 | React web display (JavaScript for now) | A2UI's React renderer supports 1.0, and any TV browser, tablet or old laptop can be the screen. TypeScript can come later. |
| 6 | One folder per component | Adding a component never means editing a central file by hand. |

## Planned MCP tools

| Tool | Purpose |
| --- | --- |
| `get_board` | Short status: each curated key, its item count and age. Not the full JSON. |
| `set_data` | Replace one or more `/curated/*` keys with plain data. The server wraps it as `updateDataModel`, checks it and applies all or none. |
| `set_layout` | Rare. Replace the components; checked against the catalog. |
| `list_components` | The compact summary, not the full schema |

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
- The server listens on localhost by default. Showing the board on another
  device needs an access token.
- Personal data stays out of this repo: `board/` is ignored by git.

## Roadmap

| Step | Done when |
| --- | --- |
| 0. Scaffold | Done: catalog builds, example board passes the local check |
| 1. Renderer spike | Done: both example boards render through A2UI 1.0 in React ([notes](spike-renderer.md)) |
| 2. Board server | Messages are checked with the official A2UI tooling, persisted, and pushed live |
| 3. MCP tools | `claude -p` updates the screen using only the board tools, and we record tokens per run |
| 4. Live sources | Weather and calendar refresh with no model call |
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
4. **What triggers a run?** A fixed schedule, calendar changes, or both?
5. **Where do todos live?** An existing app, or the board itself?
