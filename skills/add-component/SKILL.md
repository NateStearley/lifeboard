---
name: add-component
description: Create a new Lifeboard dashboard component (a new widget type) in the lifeboard repository. Use only when the user asks for a widget that the existing catalog cannot express.
disable-model-invocation: true
---

# Add a Lifeboard component

Work in a checkout of the lifeboard repository, not the installed plugin copy.
This changes code, so a person reviews the diff before it is committed. Never do
it from a scheduled or unattended run.

1. Check `catalog/summary.md`. If existing components can show it, stop and say
   so.
2. Create `components/<Name>/schema.json` (PascalCase name). Copy the shape of
   `components/Reminders/schema.json`:
   - `properties.component.const` equals the folder name.
   - `required` includes `component`.
   - External `$ref`s only point into `common_types.json`.
   - Write a one-sentence `description` saying when to use it. It goes into the
     summary every agent run reads, so keep it short.
   - Add a `size` property: an `enum` of the presets it supports (small 1 cell,
     medium 2 wide, large 2 by 2, banner a full row), a `default`, and a `description` of
     what each size shows. Only offer sizes that would look different.
3. Create `components/<Name>/example.json` with fictional data.
4. Create `components/<Name>/rank.mjs`: a default export that takes
   `{data, live, curated, alerts, weatherAlerts, now, today}` (`data` is the
   widget's properties with bindings filled in) and returns
   `{score, size, why}`. Score 0 to 100 by how much the widget matters right
   now (alerts with warnings are 90, the clock 85, an ordinary widget about
   30, an empty one 5 to 15). Ask for a bigger size only when the data needs
   it. Copy the shape of `components/Weather/rank.mjs`, and add a case to
   `test/arrange.test.mjs`.
5. To show it on the default board, add it to `layouts/default.json` without a
   `size` (a size pins it), binding changing values to `/curated/<key>` or
   `/live/<key>`.
6. Add a React view in `display/src/widgets/` and register it in
   `display/src/catalog.jsx`; the display refuses to start without one.
7. Run `npm run build`, `npm run example`, then `npm test`.
8. Show the user the diff.
