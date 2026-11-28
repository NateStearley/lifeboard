import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import { MessageProcessor } from "@a2ui/web_core";
import { A2uiSurface } from "@a2ui/react";
import { lifeboardCatalog } from "./catalog.jsx";
import morning from "../../examples/morning.jsonl?raw";
import bigClock from "../../examples/big-clock.jsonl?raw";
import "./styles.css";

// Spike: boards come from the example files. Pick one with ?board=big-clock,
// and preview another analog face with ?face=roman, baton or gradient.
const BOARDS = { morning, "big-clock": bigClock };
const parseJsonl = (text) => text.split("\n").filter((line) => line.trim()).map((line) => JSON.parse(line));

function App() {
  const [state] = useState(() => {
    const processor = new MessageProcessor([lifeboardCatalog]);
    const name = new URLSearchParams(location.search).get("board") ?? "morning";
    try {
      const face = new URLSearchParams(location.search).get("face");
      const messages = parseJsonl(BOARDS[name] ?? morning);
      if (face) {
        for (const c of messages.flatMap((m) => m.updateComponents?.components ?? [])) if (c.component === "Clock") c.face = face;
      }
      processor.processMessages(messages);
      return { processor };
    } catch (error) {
      console.error(error);
      return { processor, error };
    }
  });
  const [surfaces, setSurfaces] = useState(() => [...state.processor.model.surfacesMap.values()]);
  useEffect(() => {
    const sync = () => setSurfaces([...state.processor.model.surfacesMap.values()]);
    const subs = [state.processor.onSurfaceCreated(sync), state.processor.onSurfaceDeleted(sync)];
    return () => subs.forEach((sub) => sub.unsubscribe());
  }, [state]);

  if (state.error) return <pre className="error">{String(state.error.message ?? state.error)}</pre>;
  return surfaces.map((surface) => <A2uiSurface key={surface.id} surface={surface} />);
}

// Reuse the root when Vite hot-reloads this module.
const container = document.getElementById("app");
container.root ??= createRoot(container);
container.root.render(<App />);
