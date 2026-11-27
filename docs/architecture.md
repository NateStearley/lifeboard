# Proposed architecture

Status: **proposal**. Only the catalog, the checking scripts and the skill drafts
exist today.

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
| Curated (a few times a day) | Layout, alerts, what to highlight | Agent, writing components and `/curated/*` | per run |

If the agent never runs again, the clock and the sources keep working and the
last curated content stays up. The display should show how old that content is.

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
| `get_board` | Current components, data and content age |
| `list_components` | Catalog with schemas and examples |
| `apply_messages` | Validate a batch of A2UI messages; apply all or none; return errors the agent can fix |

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
| 3. MCP tools | `claude -p` updates the screen using only the board tools |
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
