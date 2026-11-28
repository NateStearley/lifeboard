// Joins the repo's JSON catalog (the single source of component definitions)
// to the React implementations in ./widgets.
import { Catalog } from "@a2ui/web_core";
import { createComponentImplementation } from "@a2ui/react";
import catalogJson from "../../catalog/catalog.json";
import { Board } from "./widgets/Board.jsx";
import { Clock } from "./widgets/Clock.jsx";
import { Weather } from "./widgets/Weather.jsx";
import { Alerts } from "./widgets/Alerts.jsx";
import { Agenda, Reminders, TodoList, UpcomingEvents } from "./widgets/Lists.jsx";

const VIEWS = { Board, Clock, Weather, Alerts, Agenda, TodoList, Reminders, UpcomingEvents };
const loaded = Catalog.fromJson(catalogJson);

const missing = [...loaded.components.keys()].filter((name) => !VIEWS[name]);
if (missing.length) throw new Error(`No React view for: ${missing.join(", ")}`);

export const lifeboardCatalog = new Catalog(
  loaded.id,
  "1.0",
  [...loaded.components.values()].map((api) => createComponentImplementation(api, VIEWS[api.name])),
  [],
);
