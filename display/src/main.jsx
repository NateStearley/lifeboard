import { createRoot } from "react-dom/client";
import { useEffect, useState } from "react";
import { MessageProcessor } from "@a2ui/web_core";
import { A2uiSurface } from "@a2ui/react";
import { lifeboardCatalog } from "./catalog.jsx";
import morning from "../../examples/morning.jsonl?raw";
import bigClock from "../../examples/big-clock.jsonl?raw";
import quiet from "../../examples/quiet.jsonl?raw";
import "./styles.css";

// Shows the user's board from the display server (board.jsonl), reloading
// when the server says it changed. ?board=morning, big-clock or quiet shows an
// example instead, and ?face=roman, baton or gradient previews a clock face.
// Under the Vite dev server, with no board, the morning example is shown.
const EXAMPLES = { morning, "big-clock": bigClock, quiet };
const params = new URLSearchParams(location.search);
const parseJsonl = (text) => text.split("\n").filter((line) => line.trim()).map((line) => JSON.parse(line));

function load(text) {
  const processor = new MessageProcessor([lifeboardCatalog]);
  try {
    const messages = parseJsonl(text);
    const face = params.get("face");
    if (face) for (const c of messages.flatMap((m) => m.updateComponents?.components ?? [])) if (c.component === "Clock") c.face = face;
    processor.processMessages(messages);
    return { processor };
  } catch (error) {
    console.error(error);
    return { processor, error };
  }
}

async function fetchBoard() {
  const example = params.get("board");
  if (example) return EXAMPLES[example] ?? morning;
  try {
    const response = await fetch("board.jsonl", { cache: "no-store" });
    if (response.ok) return await response.text();
  } catch {
    // Server unreachable; keep what is on screen.
  }
  return import.meta.env.DEV ? morning : null;
}

function App() {
  const [state, setState] = useState(null);
  useEffect(() => {
    let live = true;
    const refresh = () => fetchBoard().then((text) => live && text !== null && setState(load(text)));
    refresh();
    const events = params.get("board") ? null : new EventSource("events");
    events?.addEventListener("board", refresh);
    events?.addEventListener("open", refresh); // catch up after a reconnect
    return () => {
      live = false;
      events?.close();
    };
  }, []);

  if (!state) return <Waiting />;
  if (state.error) return <pre className="error">{String(state.error.message ?? state.error)}</pre>;
  return [...state.processor.model.surfacesMap.values()].map((surface) => <A2uiSurface key={surface.id} surface={surface} />);
}

function Waiting() {
  return (
    <div className="waiting">
      <div className="hero">Lifeboard</div>
      <div className="muted">No board yet. Ask Claude to update your Lifeboard.</div>
    </div>
  );
}

// Reuse the root when Vite hot-reloads this module.
const container = document.getElementById("app");
container.root ??= createRoot(container);
container.root.render(<App />);
