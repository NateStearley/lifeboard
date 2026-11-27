# Lifeboard

A personal dashboard that a Claude agent curates: time, weather, today's agenda,
todos, reminders, upcoming events and alerts about changes to your schedule. The
agent describes the screen with [Google's A2UI](https://a2ui.org), and the display
renders only components from this repo's catalog.

**Status: early scaffold.** There is no display, server or MCP tool yet.

| Works now | Planned |
| --- | --- |
| A2UI 1.0 catalog with 8 components | Web display |
| Catalog builder and structural board check | Local board server |
| Draft Claude skills | MCP tools, live weather and calendar sources |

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
catalog/             generated catalog (npm run build)
examples/            a sample board as A2UI messages (fictional data)
skills/              lifeboard (curate) and add-component (extend)
scripts/             catalog builder and board check
docs/                research and architecture
.claude-plugin/      plugin and marketplace manifests
```

## Components

`Board`, `Clock`, `Weather`, `Agenda`, `TodoList`, `Reminders`,
`UpcomingEvents`, `Alert`

## Docs

- [Research](docs/research.md): A2UI, similar projects, risks
- [Architecture](docs/architecture.md): design, roadmap, open questions

## License

Not chosen yet. Until a license is added, all rights are reserved.
