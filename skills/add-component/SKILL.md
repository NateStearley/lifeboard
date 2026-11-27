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
4. To show it on the default board, add it to `layouts/default.json`, binding
   changing values to `/curated/<key>` or `/live/<key>`.
5. Run `npm run build`, `npm run example`, then `npm test`.
6. Show the user the diff. Say that no renderer exists yet, so the component
   cannot be displayed.
