# Renderer spike

Done 2026-11-28. The question: can Google's A2UI React renderer draw our boards
as A2UI 1.0, with our own components, on a TV?

**Answer: yes.** Both example boards render through A2UI 1.0 with no errors.

![Default layout at 1080p](images/board-default.jpg)

![Big-clock layout at 1080p](images/board-big-clock.jpg)

## How it works

| Piece | What it does |
| --- | --- |
| `MessageProcessor` (`@a2ui/web_core`) | Reads the board's A2UI messages and keeps the data model |
| `Catalog.fromJson` (`@a2ui/web_core`) | Loads our generated `catalog/catalog.json` as is |
| `createComponentImplementation` (`@a2ui/react`) | Pairs each catalog component with a React view in `display/src/widgets/` |
| `A2uiSurface` (`@a2ui/react`) | Draws the surface |

The JSON catalog stays the only definition of each component. The display
refuses to start if a catalog component has no React view.

## Findings

- **1.0 works from the package root.** The missing `./v1_0` export was a false
  alarm; the root handles 1.0, 0.9.1 and 0.9.
- **Our bindings resolve,** including the list properties (`oneOf` of an array
  or a binding) and the weather icon code. Views receive plain values.
- **Grid sizes work as designed.** A2UI wraps each component in a host element
  with `display: contents`, so each widget is a grid item itself and places
  itself by its size class.
- **Checked at 1280 × 720, 1440 × 1080, 1920 × 1080, 2560 × 1080 and
  3840 × 2160:** nothing overflows and the page doesn't scroll. Body text is
  40 px at 1080p. The clock's time fits a small widget at 1280 × 720. Below 1280 × 720 the page scrolls, as intended.
- **Alerts cycle** using `display/alerts.mjs`, timed from the clock.
- **Production build** is 648 KB of JavaScript, 179 KB gzipped. Fine for a TV;
  could be split later.

## Clock faces

The large clock has four analog faces, picked with `face` in the layout. To
preview one, add `?face=roman`, `?face=baton` or `?face=gradient` to the
display's address.

| `glass` (default) | `roman` | `baton` | `gradient` |
| --- | --- | --- | --- |
| ![Glass face](images/clock-glass.png) | ![Roman face](images/clock-roman.png) | ![Baton face](images/clock-baton.png) | ![Gradient face](images/clock-gradient.png) |
| After Liquid Glass: a clear frosted disc with a bright rim and lens highlight, glass hour markers, white capsule hands | Ivory round dial in a gold case, Roman numerals, a railway minute track, blued sword hands | Dark textured dial, thick batons at every hour, long oval hands, no numbers | Bright gradient disc, no markers; the hands grow in from the rim |

## Decisions

| Decision | Why |
| --- | --- |
| A2UI 1.0, `@a2ui/react` 0.16.1 | Works; no need for a fallback |
| React views in plain JavaScript for now | Fast to iterate; TypeScript can come later |
| [Tabler Icons](https://tabler.io/icons) for weather (MIT) | Bold, simple line icons that read at distance, and already a React package |
| Partly cloudy = a cloud over a small amber sun or moon | Tabler has no partly-cloudy icon |
| Glass panels in plain CSS (blur, saturation, rim highlight), no glass library | Works in every engine; the refraction libraries need SVG filters that only Chromium supports and cost GPU time on TV hardware |
| Dark theme, system font | As in the display design rules |

## Not done yet

- Boards come from the example files. Pick one with `?board=big-clock`. The
  board server (roadmap step 2) will push live updates.
- No "Updated 6:02" freshness line yet; the board data doesn't carry a time.
- Times show in the display's time zone. The example data is in Central time,
  so a browser in another zone shows shifted times.
- Not tried on a real TV browser yet.

## Run it

```bash
npm --prefix display install
```

```bash
npm --prefix display run dev
```

Then open http://localhost:5173 full screen. Add `?board=big-clock` for the
other layout.
