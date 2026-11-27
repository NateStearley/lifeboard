---
name: add-component
description: Create a new Lifeboard dashboard component (a new widget type) in the lifeboard repository. Use only when the user asks for a widget that the existing catalog cannot express.
disable-model-invocation: true
---

# Add a Lifeboard component

Work in a checkout of the lifeboard repository, not the installed plugin copy.
This changes code, so a person reviews the diff before it is committed. Never do
it from a scheduled or unattended run.

1. Check `catalog/catalog.json`. If existing components can show it, stop and say
   so.
2. Create `components/<Name>/schema.json` (PascalCase name). Copy the shape of
   `components/Reminders/schema.json`:
   - `properties.component.const` equals the folder name.
   - `required` includes `component`.
   - External `$ref`s only point into `common_types.json`.
   - Write a `description` saying when to use it.
3. Create `components/<Name>/example.json` with fictional data.
4. Run `npm run build`, then `npm test`.
5. Show the user the diff. Say that no renderer exists yet, so the component
   cannot be displayed.
