# Proposed architecture

Status: **proposal**. Only the catalog, the default layout, the compose and check
scripts and the skill drafts exist today.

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

## Widget sizes

The board is a grid of 4 equal columns with square cells; narrow screens use 2.
Each widget takes one fixed preset size, set by `size` in the layout:

| Size | Cells | Shows |
| --- | --- | --- |
| small | 1 × 1 | One number or the next item |
| medium | 2 × 1 | About three items |
| large | 2 × 2 | A full list |
| banner | 4 × 1 | Alerts only |

| Component | Sizes (default in bold) |
| --- | --- |
| Clock, Weather | **small**, medium |
| Agenda | small, medium, **large** |
| TodoList, UpcomingEvents | small, **medium**, large |
| Reminders | small, **medium** |
| Alerts | **banner** |

Rules:

- Widgets fill the grid in reading order, and the display closes gaps. The agent
  never handles positions.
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
| Partial updates | A tool that replaces one key, such as `/curated/todos`, instead of the whole file. | Planned (step 3) |
| Skip quiet runs | A cheap check skips the agent when no source has changed. | Planned |
| Small, cached model | Routine runs use Haiku. Stable instructions come first so prompt caching covers them. | Planned |

Measured on the example board (file sizes; JSON is roughly 3 to 4 characters
per token):

| What the agent handles | Before | Now |
| --- | --- | --- |
| Component reference it reads | `catalog.json`, 11.5 KB | `summary.md`, 1.8 KB |
| What it writes per run | Full A2UI board, 1.9 KB | `curated.json`, 0.5 KB |

## Decisions

| # | Decision | Why |
| --- | --- | --- |
| 1 | Ship a Claude Code plugin containing a skill **and** an MCP server | A skill alone can't hold state. Typed tools can be allowlisted without granting a shell. |
| 2 | The server is a separate long-running process | A headless run's MCP server exits with the run; the screen must not. |
| 3 | A2UI 1.0 with our own catalog | Requested; declarative, so board updates carry no code. |
| 4 | Our catalog includes its own `Board` layout | The agent only has to learn one catalog. |
| 5 | TypeScript, web display | The A2UI web packages are TypeScript, and any tablet or old laptop can be the screen. |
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
| 0. Scaffold (this commit) | Catalog builds, example board passes the local check |
| 1. Renderer spike | The example board renders in a browser with one custom component, and we've settled 1.0 or 0.9.1 |
| 2. Board server | Messages are checked with the official A2UI tooling, persisted, and pushed live |
| 3. MCP tools | `claude -p` updates the screen using only the board tools, and we record tokens per run |
| 4. Live sources | Weather and calendar refresh with no model call |
| 5. Schedule alerts | Moved, cancelled and new events are detected by comparing snapshots, and the agent picks which to surface |
| 6. Interaction | Ticking a todo sends an A2UI `action` back |

## Open questions

1. **1.0 or 0.9.1?** The published Lit and React packages show no `./v1_0`
   export (see [research.md](research.md)). Fallbacks: write a small renderer on
   `@a2ui/web_core/v1_0`, or start on 0.9.x and migrate.
2. **Where does the screen live?** Wall tablet, Raspberry Pi, desktop window or
   phone changes hosting and access control.
3. **Which data sources first?** Google Calendar is assumed. Are claude.ai
   connectors available in your headless runs, or do we need a local MCP server
   or calendar feed URL?
4. **What triggers a run?** A fixed schedule, calendar changes, or both?
5. **Where do todos live?** An existing app, or the board itself?
