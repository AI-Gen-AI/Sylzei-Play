import React, { useEffect, useMemo, useRef, useState } from "react";
import { ideaFamily, songCardsLeft, ideaSongs, songStonesToPlace } from "@sylzei/core";
import type { IdeaState } from "@sylzei/core";
import type { SongIdeas, Stone } from "@sylzei/content-schemas";
import { Actor } from "../adventure/Actor.js";
import { Mark } from "../adventure/StoneLights.js";
import { notes as playNotes, primeAudio } from "../adventure/sound/browser-sound.js";
import "../adventure/board/stone-board.css";
import "./songs-screen.css";

/**
 * 3.6.7.14 · Pantalla de las canciones 11 a 30.
 *
 * La pantalla no decide nada: pide el caso a `ideaFamily`, manda las jugadas a `step` y obedece a
 * los efectos que devuelve. La pista la dice el motor (`hint`) y aquí solo se señala y se suena.
 */
const FIRST = 11, LAST = 30;
const levelOf = (raw: string | null) => {
  const value = Number(raw ?? FIRST);
  return Number.isInteger(value) && value >= FIRST && value <= LAST ? value : FIRST;
};
const seedOf = (raw: string | null) => {
  const value = Number(raw ?? 0);
  return Number.isInteger(value) && value >= 0 ? value : 0;
};

/**
 * Casos jugables de un nivel. El motor puede rechazar una semilla concreta y generar un caso cuesta:
 * se guardan dos por nivel y se van turnando, en vez de buscar uno nuevo en cada fallo.
 */
const POOL = new Map<number, {case: SongIdeas; seed: number}[]>();
/** Caso numero `turn` de un nivel: se generan y se guardan, sin repetir hasta agotar los guardados. */
function caseAt(level: number, turn: number): {case: SongIdeas; seed: number} {
  const kept = POOL.get(level) ?? [];
  POOL.set(level, kept);
  for (let seed = kept.length ? kept[kept.length - 1]!.seed + 1 : 0; kept.length <= turn && seed < 64; seed++) {
    try {
      kept.push({case: ideaFamily.parseCase(ideaFamily.generate(seed, level - 10)), seed});
    } catch {
      // Esa semilla no da un caso jugable; se prueba la siguiente.
    }
  }
  if (!kept.length) throw new Error(`canciones: el nivel ${level} no da ningun caso jugable`);
  return kept[turn % kept.length]!;
}

const SAID: Record<string, string> = {
  "cards-left": "Faltan tarjetas por apartar.",
  "not-sure-yet": "Todavía no se sabe cuál es.",
  "can-know": "Sí se puede saber.",
  "last-card": "Una tarjeta se queda siempre.",
};

/** Si la pantalla falla, se ve qué pasó en vez de quedarse en blanco. */
class SongsBoundary extends React.Component<{children: React.ReactNode}, {error: string | null}> {
  state = {error: null as string | null};
  static getDerivedStateFromError(error: unknown) {
    return {error: String((error as Error)?.message ?? error)};
  }
  render() {
    return this.state.error ? <main data-songs-error>{this.state.error}</main> : this.props.children;
  }
}

export function SongsScreen() {
  return <SongsBoundary><SongsBoard /></SongsBoundary>;
}

function SongsBoard() {
  const params = new URLSearchParams(window.location.search);
  const [level, setLevel] = useState(() => levelOf(params.get("nivel")));
  const first = caseAt(levelOf(params.get("nivel")), seedOf(params.get("semilla")));
  const [seed, setSeed] = useState(first.seed);
  const [turn, setTurn] = useState(seedOf(params.get("semilla")));
  const [caseOf, setCaseOf] = useState<SongIdeas>(first.case);
  const [state, setState] = useState<IdeaState>(() => ideaFamily.start(caseOf));
  const [said, setSaid] = useState("");
  const [slot, setSlot] = useState<number | null>(null);
  const [pointed, setPointed] = useState<string | null>(null);
  const [sounded, setSounded] = useState(0);
  const [waiting, setWaiting] = useState(false);
  // Cada tramo estrena un gesto: el nivel que lo estrena lo enseña antes de empezar.
  const [showing, setShowing] = useState(() => [11, 21].includes(levelOf(params.get("nivel"))));
  const [lit, setLit] = useState(-1);
  // La nota que la pista enciende cuando toca ponerla (no destapar la piedra).
  const [litNote, setLitNote] = useState<number | null>(null);
  /** El audio se prepara en el primer toque de verdad; sin gesto el navegador no deja sonar. */
  const primed = useRef(false);
  const prime = () => { if (!primed.current) { primed.current = true; primeAudio(); } };
  /** Suena y se cuenta: `data-sounded` solo sube si de verdad hay osciladores sonando. */
  const sound = (list: readonly number[]) => { const played = playNotes(list, .12); if (played > 0) setSounded(n => n + played); };
  const notesOf = useMemo(() => ideaSongs(caseOf), [caseOf]);
  const toPlace = useMemo(() => songStonesToPlace(caseOf, state.opened), [caseOf, state.opened]);
  const left = useMemo(() => songCardsLeft(caseOf, state.opened), [caseOf, state.opened]);

  function play(action: Parameters<typeof ideaFamily.step>[2]) {
    setLitNote(null);
    const next = ideaFamily.step(caseOf, state, action);
    if (next.effects.includes("new-case")) {
      // Primero se ve y se oye lo que ha pasado; el caso nuevo llega cuando el niño lo pide.
      setState(next.state);
      setSaid(saidFor(next.effects) || "Esa piedra no cambia nada.");
      setWaiting(true);
      setPointed(null);
      setSlot(null);
      return;
    }
    setState(next.state);
    setSaid(saidFor(next.effects));
    if (next.effects.includes("completed")) {
      // La canción entera, piedra a piedra, con sus luces.
      const song = notesOf[caseOf.truth]!;
      setLit(0);
      sound(song);
      song.forEach((_, i) => window.setTimeout(() => setLit(i + 1), 260 * (i + 1)));
    }
  }

  function saidFor(effects: readonly string[]) {
    if (effects.includes("completed")) return "Muy bien.";
    const wrong = effects.find(effect => effect.startsWith("wrong:"));
    if (wrong) return wrong.startsWith("wrong:stone") ? "Casi. Mira otra vez las piedras." : "Casi. Mira otra vez las tarjetas.";
    const same = effects.find(effect => effect.startsWith("same:"));
    if (same) return "Esa piedra no cambia nada.";
    return SAID[effects[0] ?? ""] ?? "";
  }

  /**
   * La pista la decide el motor. Aquí se enseña a quién señala, se dice qué toca y se oye.
   * El primer toque habla de lo que hay que mirar en este tramo; el segundo señala la jugada exacta.
   */
  function askHint() {
    const hint = ideaFamily.hint(caseOf, state);
    play({kind: "hint"});
    if (!hint) { setSaid("Ya está: prueba."); setPointed(null); return; }
    const index = Number(hint.target.split(":").pop());
    if (hint.level === 1) {
      // En 21-30 lo que se hace es destapar piedras: la primera pista no puede hablar de tarjetas.
      const stones = level >= 21;
      setPointed(stones ? "stones" : "cards");
      setSaid(stones ? "Mira las piedras: una de ellas separa las dos canciones." : "Mira las tarjetas: una sobra. Las piedras dicen cuál.");
      sound(notesOf[caseOf.truth]!.slice(0, 3));
      return;
    }
    setPointed(hint.target);
    if (hint.target.startsWith("open:stone")) {
      setSaid("Destapa esta piedra.");
      const note = notesOf[caseOf.truth]?.[index];
      if (note) sound([note]);
      return;
    }
    // Poner una nota no es destapar una piedra: se dice lo que toca y se enciende la nota de la canción que queda.
    if (hint.target.startsWith("slot:stone")) {
      setSaid("Pon la nota que falta.");
      setLitNote(index);
      const note = notesOf[caseOf.truth]?.[index];
      if (note) sound([note]);
      return;
    }
    // La tarjeta que hay que apartar (o devolver) se señala ella misma, no solo el botón de la pista.
    if (hint.target.startsWith("strike:card") || hint.target.startsWith("unstrike:card")) {
      setSaid(hint.target.startsWith("strike") ? "Aparta esta tarjeta: no vale." : "Devuelve esta tarjeta: sí vale.");
      sound(notesOf[caseOf.truth]!.slice(0, 3));
      return;
    }
    if (hint.target === "cannot-know") { setSaid("Aquí no se puede saber: dilo."); return; }
    setSaid("Ya está: prueba.");
  }

  /** El caso siguiente del mismo nivel, cuando el niño ya ha visto que paso. */
  function anotherCase() {
    const other = caseAt(level, turn + 1);
    setTurn(turn + 1);
    setSeed(other.seed);
    setCaseOf(other.case);
    setState(ideaFamily.start(other.case));
    setSaid("");
    setWaiting(false);
    setPointed(null);
    setSlot(null);
  }

  function nextLevel() {
    if (level >= LAST) return;
    const following = level + 1;
    const other = caseAt(following, 0);
    setLevel(following);
    setTurn(0);
    setSeed(other.seed);
    setCaseOf(other.case);
    setState(ideaFamily.start(other.case));
    setSaid("");
    setPointed(null);
    setSlot(null);
  }

  // Decisión 5: por debajo de 360 px la canción se parte en dos filas de cinco, cada tarjeta por el mismo sitio.
  const [wide, setWide] = useState(() => window.innerWidth);
  useEffect(() => {
    const measure = () => setWide(window.innerWidth);
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  const columns = wide < 360 ? 5 : caseOf.spots.length;
  const lines = <T,>(list: readonly T[]): T[][] => {
    const out: T[][] = [];
    for (let i = 0; i < list.length; i += columns) out.push(list.slice(i, i + columns));
    return out;
  };

  const open = (index: number) => {
    const note = notesOf[caseOf.truth]?.[index];
    if (note) sound([note]);
    play({kind: "open", index});
  };

  return <main className="songs" onPointerDown={prime} data-songs data-level={level} data-won={state.won ? "1" : "0"} data-seed={seed} data-sounded={sounded} data-lit={lit} data-showing={showing ? "1" : "0"}>
    {showing && <section className="songs-intro" role="dialog" aria-label="Cómo se juega">
      <p>{level < 21 ? "Aparta las tarjetas que no valgan. Las piedras te dicen cuál sobra." : "Destapa una piedra que separe las tarjetas."}</p>
      <button type="button" data-begin onClick={() => setShowing(false)}>Empezar</button>
    </section>}
    <header className="songs-bar">
      <strong>Nivel {level}</strong>
      <button type="button" data-hint data-pointed={pointed === "cards" ? "yes" : undefined} onClick={askHint}>Pista</button>
      <button type="button" className="songs-exit" data-exit onClick={() => { window.location.href = "/jugar/torre"; }}>Salir</button>
    </header>

    <section className="songs-scene" aria-label="La mesa del taller">
      <div className="songs-grid" role="group" aria-label="Piedras y canciones" style={{["--cols" as string]: String(columns)}}>
        {lines(caseOf.spots.map((spot, index) => ({spot, index}))).map((line, row) => <div className="songs-line" key={`piedras-${row}`}>
          {line.map(({spot, index}) => {
            const heard = spot === "HEARD", covered = spot === "COVERED";
            const opened = state.opened.includes(index), filled = state.slots[index];
            const note = heard || opened ? notesOf[caseOf.truth]![index] : null;
            // Señalar las piedras tapadas es lo que pide la primera pista en los niveles 21-30.
            const pointedAt = pointed === `open:stone:${index}` || pointed === `slot:stone:${index}` || (pointed === "stones" && covered && !opened);
            return <button key={index} type="button" data-stone={index} data-spot={spot}
              data-open={covered && opened ? "yes" : undefined} data-note={filled ?? undefined}
              data-pointed={pointedAt ? "yes" : undefined}
              disabled={state.won || !(toPlace.includes(index) || (covered && !opened))}
              className={`songs-stone ${spot.toLowerCase()}${opened ? " opened" : ""}${slot === index ? " choosing" : ""}${pointedAt ? " pointed" : ""}${state.won && lit > index ? " sung" : ""}`}
              onClick={() => (toPlace.includes(index) ? setSlot(index) : covered && !opened ? open(index) : undefined)}>
              {note ? <Mark note={note} /> : spot === "BROKEN" ? "×" : filled ? <Mark note={filled} /> : "?"}
            </button>;
          })}
        </div>)}
        {caseOf.cards.map((_, card) => {
          // La tarjeta es UN objeto: un solo botón con su marco y las notas dentro (revisión del 30/12).
          const struck = state.struck.includes(card);
          const on = pointed === "cards" || pointed === `strike:card:${card}` || pointed === `unstrike:card:${card}`;
          return <button key={card} type="button" data-card={card} aria-pressed={struck}
            data-pointed={on ? "yes" : undefined}
            className={`songs-card${struck ? " struck" : ""}${on ? " pointed" : ""}`}
            onClick={() => play({kind: struck ? "unstrike" : "strike", card})}>
            <span className="songs-card-name">{`Canción ${card + 1}`}</span>
            <span className="songs-notes" style={{["--cols" as string]: String(columns)}}>
              {notesOf[card]!.map((note, i) => {
                // La nota que hay que poner se enciende en la canción que sigue valiendo.
                const lit = litNote === i && !struck;
                return <span key={i} data-note={note} data-lit={lit ? "yes" : undefined}
                  className={`songs-note${lit ? " lit" : ""}`}><Mark note={note} /></span>;
              })}
            </span>
          </button>;
        })}
      </div>
    </section>

    <section className="songs-teach" aria-label="Max">
      <div className="songs-hero" aria-hidden="true"><Actor who="max" pose="quieto" facing="derecha" height={72} /></div>
      <p className="songs-said" role="status" data-said>{said || (level < 21 ? "Aparta la canción que no valga: las piedras dicen cuál sobra." : "Destapa la piedra que separa las dos canciones.")}</p>
    </section>
    {slot !== null && <section className="songs-picker" role="group" aria-label="Piedras para poner">
      {[1, 2, 3, 4, 5, 6].map(stone => <button key={stone} type="button" data-piece={stone}
        onClick={() => { sound([stone]); play({kind: "place", index: slot, stone: stone as Stone}); setSlot(null); }}><Mark note={stone as Stone} /></button>)}
    </section>}

    <footer className="songs-actions">
      {caseOf.unknowable && <button type="button" data-cannot onClick={() => play({kind: "cannot-know"})}>No se puede saber</button>}
      <button type="button" data-submit onClick={() => play({kind: "submit"})}>Probar</button>
    </footer>

    {waiting && <button type="button" className="songs-next" data-another onClick={anotherCase}>Otro caso</button>}
    {state.won && level < LAST && <button type="button" className="songs-next" data-next onClick={nextLevel}>Nivel siguiente</button>}
  </main>;
}
