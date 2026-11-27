# Research: agent-driven personal dashboards

Researched 2026-11-27 from web pages and search results. Items marked
**unverified** came from secondary coverage or could not be confirmed. The
morning-briefing plugin, claude-panel, the landscape overview and the OpenClaw
Canvas note rest on search summaries only; we didn't open those pages.

## 1. A2UI

[A2UI](https://a2ui.org) is Google's declarative agent-to-UI format. The agent
sends JSON describing components and data. The client renders them with its own
code, limited to the components listed in a catalog.
Repo: [a2ui-project/a2ui](https://github.com/a2ui-project/a2ui) (Apache-2.0).

| Topic | Finding |
| --- | --- |
| Current version | v1.0 is marked "current"; v0.9.x is "previous". A release date of 2026-11-11 appears only in secondary coverage (**unverified**). |
| Messages | Each has `"version": "1.0"` plus one payload key: `createSurface`, `updateComponents`, `updateDataModel`, `deleteSurface`, and two function-call messages. |
| Tree | A flat component list with IDs. Exactly one has the ID `root`. |
| Data binding | `{"@path": "/json/pointer"}`. List templates use `{"componentId": …, "path": …}`. |
| Catalogs | A JSON file with `catalogId`, `protocolVersion`, `components` and `$defs`. External `$ref`s are limited to an allowlist from `common_types.json`. |
| Transports | AG-UI is the standard binding. A2A, MCP, SSE, WebSockets and REST are also described. |
| Over MCP | A server can publish a static layout as an `a2ui://` resource, then return only data updates per tool call ([guide](https://a2ui.org/guides/a2ui-over-mcp/)). |

Sources: [v1.0 spec](https://a2ui.org/specification/v1.0-a2ui/),
[defining a catalog](https://a2ui.org/guides/defining-a-catalog/),
[SDKs](https://a2ui.org/concepts/sdks/).

### Package readiness (main risk)

npm registry, checked 2026-11-27:

| Package | Version | `./v1_0` export |
| --- | --- | --- |
| `@a2ui/web_core` | 0.16.1 | yes |
| `@a2ui/lit` | 0.16.0 | **no** (`./v0_8`, `./v0_9`) |
| `@a2ui/react` | 0.16.1 | **no** (`./v0_8`, `./v0_9`) |

The docs list v1.0 support for the Lit and React renderers. The published export
maps don't show a v1.0 entry point. The package root might cover it; we haven't
tested that. This is the first thing to prove (see the roadmap in
[architecture.md](architecture.md)).

## 2. How A2UI relates to the alternatives

| Approach | What the agent sends | Who renders | Fit here |
| --- | --- | --- | --- |
| **A2UI** | JSON components + data | Our client, our components | Good: safe, declarative, layout and data are separate |
| **AG-UI** | Runtime event stream | n/a (transport) | Optional later; can carry A2UI |
| **MCP Apps** | Developer-written HTML in a sandboxed iframe | An MCP host such as a chat app | Good for showing the board inside a chat, not for an always-on screen |
| **json-render** (Vercel) | JSON spec against a zod catalog | Our app (React, Vue and others) | Strongest alternative to A2UI |
| **Agent-written HTML** | Code | Browser | Most flexible, largest security surface |

Sources: [MCP Apps vs A2UI](https://sunpeak.ai/blogs/mcp-apps-vs-a2ui/) (vendor
article), [json-render](https://github.com/vercel-labs/json-render),
[landscape overview](https://pieper.io/blog/a2ui-ag-ui-mcp-landscape/).

## 3. Similar projects

| Project | What it does | Borrow | Avoid |
| --- | --- | --- | --- |
| [a2ui-claude-starter](https://github.com/Nurhak/a2ui-claude-starter) | Claude chat that streams A2UI 1.0 into React | Validate before render | Nothing persists or refreshes |
| [a2ui-render](https://github.com/stan-dani/a2ui-render) | Claude Code plugin drawing A2UI inside a session | A file feed any script can append to | The view lives only inside a session |
| [OpenClaw dashboards](https://docs.openclaw.ai/web/dashboards) | Agent-managed widget grids | Named widgets, per-widget permissions | See the note below |
| [Glance](https://github.com/glanceapp/glance) (AGPL-3.0) | Self-hosted feed dashboard, no AI | Config-only widgets with cache TTLs | No background refresh; copyleft code |
| [MagicMirror²](https://github.com/MagicMirrorOrg/MagicMirror) | Modular smart-mirror platform | Display client plus server-side helpers | Hand-edited config per module |
| [TRMNL](https://help.trmnl.com/en/articles/17432548-mcp-server) | E-ink dashboard with an MCP server | Device pulls screens; read and write permissions split | Tied to its hardware and service |
| [ChatGPT Pulse](https://openai.com/index/introducing-chatgpt-pulse/) | Overnight personalised cards (closed) | Scheduled curation with "more or less of this" feedback | A feed, not a glanceable board |
| [morning-briefing plugin](https://github.com/roeibh/morning-briefing-claude-plugin) | One-off HTML briefing | Combine sources, then render once | Static output |
| [claude-panel](https://github.com/alex-radaev/claude-panel) | Ambient status screen for Claude Code | Background agent updates the screen | About coding sessions, not daily life |

**OpenClaw note.** Its dashboard docs say "A2UI widgets and the plugin API for
registering widget content kinds have been removed," in favour of HTML widgets.
The page we read doesn't say why. Its Canvas feature documented A2UI v0.8. Treat
this as a reason to keep our widget definitions independent enough that another
renderer could be swapped in.

In these searches we found no project that combines a personal-life board, a
headless Claude agent, A2UI, and a simple way to add components. That is not
proof none exists.

## 4. Claude integration options

| Option | Gives us | Limit |
| --- | --- | --- |
| Skill | Instructions on what to show and how | Holds no state and serves no screen |
| MCP server | Typed tools that can be allowlisted | Needs code |
| Plugin | Ships skills and an MCP server together | Claude-specific packaging |

Plugins and skills load under `claude -p` by default. `--bare` skips that
discovery and needs `--plugin-dir`, plus API-key authentication. The docs say
`--bare` will become the default for `-p` in a future release, so scheduled runs
should pass flags explicitly.

Sources: [headless](https://code.claude.com/docs/en/headless),
[skills](https://code.claude.com/docs/en/skills),
[plugins](https://code.claude.com/docs/en/plugins-reference),
[marketplaces](https://code.claude.com/docs/en/plugin-marketplaces).

## 5. Lessons applied

1. The screen must work when the agent isn't running.
2. The agent sends data and layout; reviewed code renders it.
3. Keep refresh cheap: no model call to move a clock or update the weather.
4. A new widget should be one folder, not edits across the app.
5. Calendar and email text is untrusted input. Give the headless agent the
   fewest tools possible.
