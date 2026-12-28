import { useEffect, useId, useRef, useState } from "react";
import { ROUTE_ORDERS, routeFamily, type RouteAction, type RouteCase, type RouteHeading } from "@sylzei/core";
import "./orders-and-paths.css";

const headingText = { N: "arriba", E: "a la derecha", S: "abajo", W: "a la izquierda" } satisfies Record<RouteHeading, string>;
const arrows = { N: "↑", E: "→", S: "↓", W: "←" } satisfies Record<RouteHeading, string>;
const names = { F: "Avanzar", L: "Girar a la izquierda", R: "Girar a la derecha" } as const;
const symbols = { F: "↑", L: "↶", R: "↷" } as const;

/** Mount with a key per case. The host owns progression; this view is independent of storage. */
export function OrdersAndPaths({ challenge, onSolved, onCue }: {
  challenge: RouteCase; onSolved?: () => void;
  /** Avisos de sonido para quien monta el tablero; sin esto el tablero sigue callado. */
  onCue?: (cue: "rotate" | "place" | "success" | "error") => void;
}) {
  const [state, setState] = useState(() => routeFamily.start(challenge));
  const [selected, setSelected] = useState<number | null>(null);
  const [frame, setFrame] = useState(0);
  const title = useId(), goal = useId();
  const { program, result } = state;
  const position = result?.path[frame] ?? challenge.start;
  const animating = result !== null && frame < result.path.length - 1;
  useEffect(() => {
    if (!animating || !result) return;
    const id = window.setTimeout(() => setFrame(i => i + 1), 180);
    return () => window.clearTimeout(id);
  }, [animating, result, frame]);
  function apply(action: RouteAction) {
    const next = routeFamily.step(challenge, state, action).state;
    onCue?.(action.kind === "run"
      ? next.result?.kind === "arrived" ? "success" : "error"
      : action.kind === "append" || action.kind === "replace" ? (action.order === "F" ? "place" : "rotate")
      : action.kind === "remove" ? "place" : "rotate");
    if (action.kind === "run") setFrame(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? (next.result?.path.length ?? 1) - 1 : 0);
    if (action.kind === "append" || action.kind === "replace" || action.kind === "remove") {
      setSelected(null);
      setFrame(0);
    }
    setState(next);
  }
  const hint = routeFamily.hint(challenge, state);
  const [, indexText, hintHeading] = hint?.target.split(":") ?? [];
  const hintIndex = Number(indexText);
  const finished = result && !animating;
  // Quien monta el tablero puede enterarse de la llegada sin copiar las reglas del juego.
  const solved = finished && result.kind === "arrived", told = useRef(false);
  useEffect(() => { if (solved && !told.current) { told.current = true; onSolved?.(); } }, [solved, onSolved]);
  const width = challenge.rows[0]!.length;
  const goalDescription = `Destino: fila ${challenge.goal.y + 1}, columna ${challenge.goal.x + 1}. La salida mira ${headingText[challenge.start.heading]}.`;
  return <section className="orders-paths" aria-labelledby={title}>
    <header><p>Tablero {challenge.level}{challenge.level === 1 ? " · Ejemplo" : ""}</p>
      <h1 id={title}>Órdenes y caminos</h1>
      <p id={goal}>Pon las órdenes en fila y lleva el carrito hasta la estrella. Girar no lo mueve de casilla.</p>
    </header>
    <div className="orders-paths__board" role="group" aria-label={goalDescription} style={{ gridTemplateColumns: `repeat(${width}, minmax(0, 3.25rem))` }}>
      {challenge.rows.flatMap((row, y) => [...row].map((cell, x) => {
        const cart = x === position.x && y === position.y;
        const start = x === challenge.start.x && y === challenge.start.y;
        const target = cell === "*";
        return <div key={`${x},${y}`} className="orders-paths__cell" data-route-cart={cart || undefined} data-route-target={target || undefined} data-route-box={cell === "#" || undefined}
          aria-label={`Fila ${y + 1}, columna ${x + 1}: ${[cell === "#" ? "caja" : "suelo", start && `salida hacia ${headingText[challenge.start.heading]}`, target && "destino", cart && `carrito hacia ${headingText[position.heading]}`].filter(Boolean).join(", ")}`} role="img">
          <span aria-hidden="true">{cart ? arrows[position.heading] : target ? "★" : cell === "#" ? "■" : start ? arrows[challenge.start.heading] : ""}</span>
          {start && cart && <small aria-hidden="true">{arrows[challenge.start.heading]}</small>}
        </div>;
      }))}
    </div>
    <p className="orders-paths__start">Salida {arrows[challenge.start.heading]} · Destino ★</p>
    <div className="orders-paths__line" role="group" aria-label="Fila de órdenes" aria-describedby={goal}>
      {program.length === 0 && <p>Añade la primera orden.</p>}
      {program.map((command, index) => {
        const blocked = finished && result.kind === "blocked" && result.blockedAt === index;
        return <button key={index} type="button" disabled={animating} aria-pressed={selected === index}
          aria-label={`${index + 1}. ${names[command]}${blocked ? ", bloqueada" : ""}${hintIndex === index ? ", indicada por la ayuda" : ""}`}
          data-route-order={index + 1} data-route-blocked={blocked || undefined} data-route-hint={hintIndex === index || undefined}
          onClick={() => setSelected(selected === index ? null : index)}>
          <small>{index + 1}</small> {symbols[command]}{blocked && " ×"}
        </button>;
      })}
    </div>
    <p className="orders-paths__edit" role="status">{selected === null ? "Toca una orden de la fila para cambiarla." : `Elige con qué cambiar la orden ${selected + 1}, o quítala.`}</p>
    <div className="orders-paths__actions" role="group" aria-label={selected === null ? "Añadir orden" : "Cambiar orden"}>
      {ROUTE_ORDERS.map(order => <button key={order} type="button" disabled={animating}
        onClick={() => apply(selected === null ? { kind: "append", order } : { kind: "replace", index: selected, order })}>
        <span aria-hidden="true">{symbols[order]} </span>{names[order]}
      </button>)}
      {selected !== null && <button type="button" disabled={animating} onClick={() => apply({ kind: "remove", index: selected })}>Quitar la orden {selected + 1}</button>}
    </div>
    <div className="orders-paths__actions">
      <button type="button" className="orders-paths__run" disabled={program.length === 0 || animating} onClick={() => apply({ kind: "run" })}>{result ? "Volver a probar" : "Soltar el carrito"}</button>
      <button type="button" disabled={animating || state.help === 2 || result?.kind === "arrived"} onClick={() => apply({ kind: "hint" })}>{state.help === 0 ? "Pedir pista" : "Ver hacia dónde mira"}</button>
    </div>
    <p role="status" data-route-feedback>{animating ? "El carrito sigue tus órdenes." : !result ? "" : result.kind === "arrived" ? "¡El carrito terminó en el destino!" : result.kind === "blocked"
      ? `El carrito se paró en la orden ${result.blockedAt + 1}, antes de ${result.obstacle === "box" ? "la caja" : "salirse del tablero"}. Tu fila se conserva.`
      : "El carrito no terminó en la estrella. Puedes cambiar la fila y probar de nuevo."}</p>
    {hint && <p role="status" data-route-help>{hint.target === "run" ? "Suelta el carrito y mira qué hace." : hintIndex === program.length ? "Fíjate en dónde acaba la fila; puedes añadir otra orden." : `Fíjate en la orden ${hintIndex + 1}.`}
      {hintHeading ? ` El carrito mira ${headingText[hintHeading as RouteHeading]} antes de esa orden.` : ""}</p>}
  </section>;
}
