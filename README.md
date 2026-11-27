# Lifeboard

A personal dashboard that a Claude agent curates: time, weather, today's agenda,
todos, reminders, upcoming events and alerts about changes to your schedule. The
agent describes the screen with [Google's A2UI](https://a2ui.org), and the display
renders only components from this repo's catalog.

**Status: early scaffold.** There is no display, server or MCP tool yet.

| Works now | Planned |
| --- | --- |
| A2UI 1.0 catalog with 8 components | Web display |
| Fixed layout plus data, composed into A2UI by code | Local board server |
| Catalog builder, compact summary and board check | MCP tools, live weather and calendar sources |
| Draft Claude skills | |

To keep token use low, a normal agent run writes only a small data file. See
[Keeping token use low](docs/architecture.md#keeping-token-use-low).

## Try it

Needs Node 22 or later. No dependencies to install.

```bash
npm test
```

```bash
npm run check
```

To load the draft skills in Claude Code from a checkout:

```bash
claude --plugin-dir .
```

## Layout

```
components/<Name>/   schema.json and example.json, one folder per component
catalog/             generated catalog and summary (npm run build)
layouts/             board layouts (default and big-clock)
examples/            sample data and the board composed from it (fictional)
skills/              lifeboard (curate) and add-component (extend)
scripts/             catalog builder, board composer and board check
display/             display logic, starting with alert cycling
docs/                research and architecture
.claude-plugin/      plugin and marketplace manifests
```

## Components

`Board`, `Clock`, `Weather`, `Agenda`, `TodoList`, `Reminders`,
`UpcomingEvents`, `Alerts`

## Docs

- [Research](docs/research.md): A2UI, similar projects, risks
- [Architecture](docs/architecture.md): design, roadmap, open questions

## License

Not chosen yet. Until a license is added, all rights are reserved.
