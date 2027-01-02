import { useEffect, useId, useRef, useState } from "react";
import { ROUTE_ORDERS, routeFamily, won, type RouteAction, type RouteCase, type RouteHeading } from "@sylzei/core";
import { gameCue, primeGameAudio } from "../../utils/gameAudio.js";
import "./orders-and-paths.css";

const headingText = { N: "arriba", E: "a la derecha", S: "abajo", W: "a la izquierda" } satisfies Record<RouteHeading, string>;
const arrows = { N: "↑", E: "→", S: "↓", W: "←" } satisfies Record<RouteHeading, string>;
const names = { F: "Avanzar", L: "Girar a la izquierda", R: "Girar a la derecha" } as const;

/** El carrito, dibujado desde arriba: la cesta, el asa detrás y el frente claro delante. */
function Cart({ heading }: { heading: RouteHeading }) {
  const turn = { N: 0, E: 90, S: 180, W: 270 }[heading];
  return <svg className="orders-paths__cart" viewBox="0 0 24 24" width="100%" height="100%" aria-hidden="true" style={{ transform: `rotate(${turn}deg)` }}>
    {/* Visto desde arriba: la punta verde es el frente, el asa va detrás. */}
    <path d="M8.6 9 12 3.2 15.4 9z" fill="#6f9a3e" stroke="#3f5a1f" strokeWidth="1" strokeLinejoin="round" />
    <rect x="6.2" y="8" width="11.6" height="9.6" rx="1.8" fill="#f6e7c1" stroke="#2b1c0e" strokeWidth="1.5" />
    <path d="M9.4 10.6v4.4M12 10.6v4.4M14.6 10.6v4.4" stroke="#cbb98d" strokeWidth="1" strokeLinecap="round" />
    <rect x="5.6" y="17.8" width="12.8" height="2.4" rx="1.2" fill="#2b1c0e" />
    <circle cx="7.6" cy="21.4" r="1.3" fill="#2b1c0e" />
    <circle cx="16.4" cy="21.4" r="1.3" fill="#2b1c0e" />
  </svg>;
}
const symbols = { F: "↑", L: "↶", R: "↷" } as const;

/** Mount with a key per case. The host owns progression; this view is independent of storage. */
export function OrdersAndPaths({ challenge, muted = false, onSolved, onTell }: {
  challenge: RouteCase; muted?: boolean; onSolved?: () => void;
  /** Avisa de lo que ha pasado para que quien monta el tablero pueda decirlo con sus palabras. */
  onTell?: (what: "edited" | "failed" | "hint1" | "hint2") => void;
}) {
  const [seed, setSeed] = useState(0);
  // Decisión 4: en predecir hay tres casos por nivel, así que al fallar se juega otro.
  const current = seed === 0 ? challenge : routeFamily.generate(seed, challenge.level);
  const [state, setState] = useState(() => routeFamily.start(current));
  const [selected, setSelected] = useState<number | null>(null);
  const [frame, setFrame] = useState(0);
  const title = useId(), goal = useId();
  const predicting = current.mode === "predict";
  const { program, result, flag } = state;
  const position = result?.path[frame] ?? current.start;
  const animating = result !== null && frame < result.path.length - 1;
  useEffect(() => {
    if (!animating || !result) return;
    const id = window.setTimeout(() => setFrame(i => i + 1), 180);
    return () => window.clearTimeout(id);
  }, [animating, result, frame]);
  // Sonido de la casa: el mismo sintetizador local que el resto de mecánicas. Se abre con el primer
  // toque de verdad y calla si la partida está en silencio o si se pide menos movimiento.
  function apply(action: RouteAction, event?: { nativeEvent: Event }) {
    if (event) primeGameAudio(event.nativeEvent, muted);
    const next = routeFamily.step(current, state, action).state;
    if (action.kind === "run") {
      // El sonido de acierto o fallo espera a que el carrito se pare (efecto de abajo).
      cued.current = false;
      setFrame(window.matchMedia("(prefers-reduced-motion: reduce)").matches ? (next.result?.path.length ?? 1) - 1 : 0);
    }
    if (action.kind === "hint") onTell?.(next.help >= 2 ? "hint2" : "hint1");
    if (action.kind === "append" || action.kind === "replace" || action.kind === "remove") {
      setSelected(null);
      setFrame(0);
      onTell?.("edited");
      gameCue(action.kind !== "remove" && action.order !== "F" ? "rotate" : "place", muted);
    }
    if (action.kind === "flag") gameCue("place", muted);
    setState(next);
  }
  // Al fallar se juega otro caso del mismo nivel: la semilla avanza y el generador da el siguiente.
  function nextCase() {
    const following = seed + 1;
    setSeed(following);
    setState(routeFamily.start(routeFamily.generate(following, challenge.level)));
    setSelected(null);
    setFrame(0);
    told.current = false;
    cued.current = false;
  }
  // La familia responde siempre (AC-191/192/193); la pantalla enseña la pista solo si se ha pedido,
  // y pide la del nivel anterior para que el primer toque dé la pista suave.
  const hint = state.help > 0 ? routeFamily.hint(current, { ...state, help: (state.help - 1) as 0 | 1 | 2 }) : null;
  const [, indexText, hintOrder] = hint?.target.split(":") ?? [];
  const hintIndex = hint?.target.startsWith("flag") ? -1 : Number(indexText);
  const finished = !!result && !animating;
  const solved = finished && won(current, state);
  // Quien monta el tablero puede enterarse de la llegada sin copiar las reglas del juego.
  const told = useRef(false);
  const cued = useRef(false);
  useEffect(() => { if (solved && !told.current) { told.current = true; onSolved?.(); } }, [solved, onSolved]);
  // El carrito se para y entonces suena: acierto si llegó (o si la bandera estaba en su sitio), fallo si no.
  useEffect(() => {
    if (!result || animating || cued.current) return;
    cued.current = true;
    const arrived = won(current, state);
    gameCue(arrived ? "success" : "error", muted);
    if (!arrived) onTell?.("failed");
  }, [result, animating, current, state, muted, onTell]);
  const width = current.rows[0]!.length;
  const goalDescription = predicting
    ? `La salida mira ${headingText[current.start.heading]}. Mira la fila y pon la bandera donde crees que se parará el carrito.`
    : `Destino: fila ${current.goal.y + 1}, columna ${current.goal.x + 1}. La salida mira ${headingText[current.start.heading]}.`;
  const hintText = !hint ? ""
    : hint.target === "run" ? "Suelta el carrito y mira qué hace."
    : hint.target === "flag" ? "Mira la fila y cuenta dónde acaba el carrito."
    : hint.target === "otro caso" ? "Este caso ya enseñó la respuesta: toca «Otro caso» y mira la fila que viene."
    : hint.target.startsWith("flag:") ? `La bandera va en la fila ${Number(hint.target.split(":")[1]!.split(",")[1]) + 1}, columna ${Number(hint.target.split(":")[1]!.split(",")[0]) + 1}.`
    : hint.target.startsWith("remove:") ? `Sobra la orden ${hintIndex + 1}: quítala y mira la fila.`
    : hintOrder ? `En la orden ${hintIndex + 1} va «${names[hintOrder as "F" | "L" | "R"]}».`
    : hintIndex === program.length ? "Fíjate en dónde acaba la fila; puedes añadir otra orden." : `Fíjate en la orden ${hintIndex + 1}.`;
  return <section className="orders-paths" aria-labelledby={title} data-route-mode={current.mode}>
    <header><p>Tablero {current.level}{current.level === 1 ? " · Ejemplo" : ""}{predicting ? " · Predecir" : ""}</p>
      <h1 id={title}>Órdenes y caminos</h1>
      <p id={goal}>{predicting
        ? "Mira la fila y pon la bandera donde crees que se parará el carrito. Después, suéltalo."
        : "Pon las órdenes en fila y lleva el carrito hasta la estrella. Girar no lo mueve de casilla."}</p>
    </header>
    <div className="orders-paths__board" role="group" aria-label={goalDescription} style={{ gridTemplateColumns: `repeat(${width}, minmax(0, 1fr))` }}>
      {current.rows.flatMap((row, y) => [...row].map((cell, x) => {
        const cart = x === position.x && y === position.y;
        const start = x === current.start.x && y === current.start.y;
        // En predecir no se enseña la meta: señalarla acertaría sin leer la fila.
        const target = cell === "*" && !predicting;
        const flagged = !!flag && flag.x === x && flag.y === y;
        const canFlag = predicting && cell !== "#" && result === null;
        const face = cart ? <Cart heading={position.heading} /> : flagged ? "⚑" : target ? "★" : cell === "#" ? "■" : start ? arrows[current.start.heading] : "";
        const label = `Fila ${y + 1}, columna ${x + 1}: ${[cell === "#" ? "caja" : "suelo", start && `salida hacia ${headingText[current.start.heading]}`, target && "destino", flagged && "bandera", cart && `carrito hacia ${headingText[position.heading]}`].filter(Boolean).join(", ")}`;
        return canFlag
          ? <button key={`${x},${y}`} type="button" className="orders-paths__cell" data-route-cart={cart || undefined} data-route-target={target || undefined}
            data-route-box={cell === "#" || undefined} data-route-flag={flagged || undefined} aria-label={`${label}. Poner aquí la bandera.`}
            aria-pressed={flagged} onClick={(event) => apply({ kind: "flag", point: { x, y } }, event)}>
            <span aria-hidden="true">{face}</span>
          </button>
          : <div key={`${x},${y}`} className="orders-paths__cell" data-route-cart={cart || undefined} data-route-target={target || undefined}
            data-route-box={cell === "#" || undefined} data-route-flag={flagged || undefined} aria-label={label} role="img">
            <span aria-hidden="true">{face}</span>
            {start && cart && !predicting && <small aria-hidden="true">{arrows[current.start.heading]}</small>}
            {flagged && cart && <small aria-hidden="true">⚑</small>}
          </div>;
      }))}
    </div>
    <p className="orders-paths__start">{predicting
      ? `Salida ${arrows[current.start.heading]} · La meta no se enseña`
      : `Salida ${arrows[current.start.heading]} · Destino ★`}</p>
    <div className="orders-paths__line" role="group" aria-label="Fila de órdenes" aria-describedby={goal}>
      {program.length === 0 && <p>Añade la primera orden.</p>}
      {program.map((command, index) => {
        const blocked = finished && result.kind === "blocked" && result.blockedAt === index;
        return <button key={index} type="button" disabled={animating || predicting} aria-pressed={selected === index}
          aria-label={`${index + 1}. ${names[command]}${blocked ? ", bloqueada" : ""}${hintIndex === index ? ", indicada por la ayuda" : ""}`}
          data-route-order={index + 1} data-route-blocked={blocked || undefined} data-route-hint={hintIndex === index || undefined}
          onClick={() => setSelected(selected === index ? null : index)}>
          <small>{index + 1}</small> {symbols[command]}
          {blocked && <span className="orders-paths__blocked" aria-hidden="true">✕</span>}
        </button>;
      })}
    </div>
    {predicting
      ? result === null && <p className="orders-paths__edit" role="status">{flag
        ? "Bandera puesta. Puedes moverla hasta soltar el carrito."
        : "Toca una casilla para poner la bandera."}</p>
      : <p className="orders-paths__edit" role="status">{selected === null ? "Toca una orden de la fila para cambiarla." : `Elige con qué cambiar la orden ${selected + 1}, o quítala.`}</p>}
    {!predicting && <div className="orders-paths__actions" role="group" aria-label={selected === null ? "Añadir orden" : "Cambiar orden"}>
      {ROUTE_ORDERS.map(order => <button key={order} type="button" className="orders-paths__chip" disabled={animating}
        aria-label={`${selected === null ? "Poner" : "Cambiar por"} ${names[order]}`} data-route-add={order}
        onClick={(event) => apply(selected === null ? { kind: "append", order } : { kind: "replace", index: selected, order }, event)}>
        <span aria-hidden="true">{symbols[order]}</span>
      </button>)}
      {selected !== null && <button type="button" className="orders-paths__chip orders-paths__chip--remove" disabled={animating}
        aria-label={`Quitar la orden ${selected + 1}`} data-route-remove={selected + 1}
        onClick={(event) => apply({ kind: "remove", index: selected }, event)}>
        <span aria-hidden="true">✕</span>
      </button>}
    </div>}
    <div className="orders-paths__actions">
      {predicting && result !== null
        // En predecir, después de soltar el carrito solo queda volver a empezar: una salida, no tres.
        ? <button type="button" className="orders-paths__run" onClick={nextCase}>Otro caso</button>
        : <>
          <button type="button" className="orders-paths__run" disabled={program.length === 0 || animating || (predicting && !flag)}
            onClick={(event) => apply({ kind: "run" }, event)}>{result ? "Volver a probar" : "Soltar el carrito"}</button>
          <button type="button" disabled={animating || state.help === 2 || solved} onClick={(event) => apply({ kind: "hint" }, event)}>
            {state.help === 0 ? "Pedir pista" : "Dime qué orden va"}</button>
        </>}
    </div>
    <p role="status" data-route-feedback>{animating ? "El carrito sigue tus órdenes." : !result ? "" : predicting
      ? (solved ? "¡La bandera estaba donde el carrito se para!"
        : `El carrito se paró en la fila ${result.position.y + 1}, columna ${result.position.x + 1}${result.kind === "blocked" ? `, antes de ${result.obstacle === "box" ? "la caja" : "salirse del tablero"}` : ""}. Este caso ya está visto: toca «Otro caso» y mira la fila que viene.`)
      : result.kind === "arrived" ? "¡El carrito terminó en el destino!" : result.kind === "blocked"
        ? `El carrito se paró en la orden ${result.blockedAt + 1}, antes de ${result.obstacle === "box" ? "la caja" : "salirse del tablero"}. Tu fila se conserva.`
        : "El carrito no terminó en la estrella. Puedes cambiar la fila y probar de nuevo."}</p>
    {hint && <p role="status" data-route-help>{hintText}</p>}
  </section>;
}
