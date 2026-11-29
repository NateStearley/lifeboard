# Lifeboard

A living-room dashboard that Claude keeps up to date, built with
[A2UI](https://a2ui.org).

## The board adapts to the day

The same layout gives the most room to what matters today. Code ranks the
widgets, and the agent adds a few hints.

| Snowy morning with a schedule change | Quiet day with a busy agenda |
| --- | --- |
| ![Snowy morning](docs/images/board-default.jpg) | ![Quiet day](docs/images/board-quiet.jpg) |

- **Each widget scores itself** from its data (`components/<Name>/rank.mjs`).
  For example, a current warning puts Alerts first, rain or snow today gives
  Weather the large size with the hourly forecast, and a busy day gives Agenda
  the large size.
- **Code fits the widgets into the screen,** highest score first. If no
  widget's size changes, every widget keeps its place, so the screen doesn't
  shuffle.
- **The agent adds hints** in `curated.json` for things code can't see, such as
  "biking today, boost weather". It also keeps what you tell it you care about
  in `board/preferences.md`.
- **A size set in the layout pins the widget,** for example the clock.

## Made for across the room

![Big-clock layout](docs/images/board-big-clock.jpg)

- **One screen, no scrolling.** The grid is 4 × 3 cells, and widgets come in
  fixed sizes: small, medium, large and banner.
- **Large text.** Body text is 40 px at 1080p and scales with the screen. The
  smallest supported screen is 1280 × 720.
- **Glass panels** inspired by Apple's Liquid Glass, with solid panels as a
  fallback.
- **Weather icons and today's high and low** at every size. Rain and snow alerts
  come from the forecast automatically.
- **Several alerts take turns,** fading from one to the next every 10 seconds.

### Clock faces

The large clock has four faces, picked with `face` in the layout.

| `glass` (default) | `roman` | `baton` | `gradient` |
| --- | --- | --- | --- |
| ![Glass face](docs/images/clock-glass.png) | ![Roman face](docs/images/clock-roman.png) | ![Baton face](docs/images/clock-baton.png) | ![Gradient face](docs/images/clock-gradient.png) |

## Install

Needs Node 22 or later. In Claude Code:

```text
/plugin marketplace add NateStearley/lifeboard
```

```text
/plugin install lifeboard@lifeboard
```

The plugin brings the skill, the Lifeboard MCP server and a prebuilt display.
There is nothing else to install. While the repo is private, you need access to
it on GitHub.

Then ask Claude to **"set up my Lifeboard"**. It asks where you live (for
weather), starts the display at http://localhost:4317 (open it full screen on
the TV or monitor) and fills the board from your connected calendar and task
apps.

## Keep it up to date

The board changes only when Claude runs, so set up a schedule. Create a
scheduled task in the Claude desktop app with the prompt **"Update my
Lifeboard"**, for example at 6 am, noon and 5 pm. It must run on the computer
that shows the board, with your calendar and task connectors turned on. Weather
refreshes on its own every 30 minutes.

From a terminal or `cron`, the same run is:

```bash
claude -p "Update my Lifeboard" --allowedTools "mcp__plugin_lifeboard_lifeboard__*"
```

Each run, Claude reads the board's status, gathers today's events, tasks and
reminders from your connectors, and sends them in one `update_board` call.
Code does the rest (weather, ranking, drawing), so a run costs few tokens.

| MCP tool | What it does |
| --- | --- |
| `get_board` | Short status: what the board holds, your preferences, the ranking |
| `update_board` | Replace agenda, todos, reminders, upcoming, alerts or hints; checked, all or nothing |
| `set_preferences` | Remember what you care about ("weather only when it's bad") |
| `configure` | Location, °F or °C, layout, clock face |
| `open_display` | Start the display server and give its address |

Your board stays on your computer in `~/.lifeboard`. The display listens only
on this computer. To show it on a TV elsewhere on your network, start it with
`LIFEBOARD_HOST=0.0.0.0` (anyone on that network can then see it).

## Develop

```bash
npm test
```

```bash
npm --prefix display install
```

```bash
npm --prefix display run dev
```

The dev display at http://localhost:5173 shows example boards: add
`?board=quiet` or `?board=big-clock`, and `?face=roman`, `baton` or `gradient`.
After changing the display, run `npm --prefix display run build`, since the
plugin ships `display/dist`. Load a checkout with `claude --plugin-dir .`.

More detail: [architecture](docs/architecture.md), [research](docs/research.md),
[renderer notes](docs/spike-renderer.md).

## License

[MIT](LICENSE). The prebuilt display includes open-source libraries under
their own licenses, listed in `display/dist/THIRD_PARTY_LICENSES.txt`.
