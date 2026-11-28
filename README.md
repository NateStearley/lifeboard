# Lifeboard

A personal dashboard that a Claude agent curates, made for a TV or monitor in the
living room: time, weather, today's agenda, todos, reminders, upcoming events and
alerts about changes to your schedule. The agent describes the screen with
[Google's A2UI](https://a2ui.org), and the display renders only components from
this repo's catalog.

![Lifeboard on a 1080p screen](docs/images/board-default.jpg)

**Status: early.** The display renders example boards; there is no board server
or MCP tool yet.

| Works now | Planned |
| --- | --- |
| A2UI 1.0 catalog with 8 components and two layouts | Local board server with live updates |
| React display for TVs, rendering through A2UI 1.0 | MCP tools for the agent |
| Fixed layout plus data, composed into A2UI by code | Live weather and calendar sources |
| Automatic rain and snow alerts, cycling alerts | |
| Draft Claude skills | |

To keep token use low, a normal agent run writes only a small data file. See
[Keeping token use low](docs/architecture.md#keeping-token-use-low).

## See the display

```bash
npm --prefix display install
```

```bash
npm --prefix display run dev
```

Open http://localhost:5173 full screen. Add `?board=big-clock` for the layout
with the analog clock and hourly weather. See
[the renderer spike notes](docs/spike-renderer.md).

## Check the catalog and boards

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
display/             React display app (src/) and alert cycling logic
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
