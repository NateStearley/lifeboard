// The grid itself. Each widget places itself by its size class, so the board
// only lists children in reading order.
export function Board({ props, buildChild }) {
  return <main className="board">{(props.children ?? []).map((child) => buildChild(child))}</main>;
}
