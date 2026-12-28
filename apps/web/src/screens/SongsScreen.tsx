import React, { useMemo, useState } from "react";
import { ideaFamily, songCardsLeft, ideaSongs, songStonesToPlace } from "@sylzei/core";
import type { IdeaState } from "@sylzei/core";
import type { SongIdeas, Stone } from "@sylzei/content-schemas";
import "./songs-screen.css";

/**
 * 3.6.7.14 · Pantalla de las canciones 11 a 30.
 *
 * La pantalla no decide nada: pide el caso al motor, manda las jugadas a `ideaFamily.step` y
 * obedece a los efectos que devuelve (`new-case`, `completed`, `cards-left`, `wrong:*`…).
 * Se abre en `/jugar/canciones?nivel=11` y sube de nivel con el botón del final.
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
 * se guardan cuatro por nivel y se van turnando, en vez de buscar uno nuevo en cada fallo.
 */
const POOL = new Map<number, {case: SongIdeas; seed: number}[]>();
function pool(level: number): {case: SongIdeas; seed: number}[] {
  const kept = POOL.get(level);
  if (kept?.length) return kept;
  const built: {case: SongIdeas; seed: number}[] = [];
  for (let seed = 0; seed < 8 && built.length < 2; seed++) {
    try {
      built.push({case: ideaFamily.parseCase(ideaFamily.generate(seed, level - 10)), seed});
    } catch {
      // Esa semilla no da un caso jugable; se prueba la siguiente.
    }
  }
  if (!built.length) throw new Error(`canciones: el nivel ${level} no da ningún caso jugable`);
  POOL.set(level, built);
  return built;
}
const caseAt = (level: number, turn: number) => pool(level)[turn % pool(level).length]!;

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
  const [seed, setSeed] = useState(() => seedOf(params.get("semilla")));
  const [caseOf, setCaseOf] = useState<SongIdeas>(() => caseAt(levelOf(params.get("nivel")), seedOf(params.get("semilla"))).case);
  const [state, setState] = useState<IdeaState>(() => ideaFamily.start(caseOf));
  const [said, setSaid] = useState("");
  const [slot, setSlot] = useState<number | null>(null);
  const notes = useMemo(() => ideaSongs(caseOf), [caseOf]);
  const toPlace = useMemo(() => songStonesToPlace(caseOf, state.opened), [caseOf, state.opened]);
  const left = useMemo(() => songCardsLeft(caseOf, state.opened), [caseOf, state.opened]);

  function play(action: Parameters<typeof ideaFamily.step>[2]) {
    const next = ideaFamily.step(caseOf, state, action);
    if (next.effects.includes("new-case")) {
      // Otro caso del mismo nivel: lo anterior ya enseñó la respuesta y no se resta nada.
      const other = caseAt(level, seed + 1);
      setSeed(seed + 1);
      setCaseOf(other.case);
      setState(ideaFamily.start(other.case));
      setSaid("Otro caso.");
      setSlot(null);
      return;
    }
    setState(next.state);
    setSaid(saidFor(next.effects));
  }

  function saidFor(effects: readonly string[]) {
    if (effects.includes("completed")) return "Muy bien.";
    const wrong = effects.find(effect => effect.startsWith("wrong:"));
    if (wrong) return wrong.startsWith("wrong:stone") ? "Casi. Mira otra vez las piedras." : "Casi. Mira otra vez las tarjetas.";
    const same = effects.find(effect => effect.startsWith("same:"));
    if (same) return "Esa piedra no cambia nada.";
    return SAID[effects[0] ?? ""] ?? "";
  }

  function nextLevel() {
    const following = Math.min(LAST, level + 1);
    const other = caseAt(following, 0);
    setLevel(following);
    setSeed(0);
    setCaseOf(other.case);
    setState(ideaFamily.start(other.case));
    setSaid("");
    setSlot(null);
  }

  const open = (index: number) => play({kind: "open", index});

  return <main className="songs" data-songs data-level={level} data-won={state.won ? "1" : "0"} data-seed={seed}>
    <header className="songs-bar">
      <strong>Nivel {level}</strong>
      <button type="button" data-hint onClick={() => play({kind: "hint"})}>Pista</button>
    </header>

    <section className="songs-cards" aria-label="Tarjetas">
      {caseOf.cards.map((_, card) => <button key={card} type="button" data-card={card}
        aria-pressed={state.struck.includes(card)} className={state.struck.includes(card) ? "struck" : ""}
        onClick={() => play({kind: state.struck.includes(card) ? "unstrike" : "strike", card})}>
        <span className="songs-notes">{notes[card]!.map((note, i) => <i key={i} data-note={note}>{note}</i>)}</span>
      </button>)}
    </section>

    <section className="songs-stones" aria-label="Piedras">
      {caseOf.spots.map((spot, index) => {
        const heard = spot === "HEARD", covered = spot === "COVERED", missing = spot === "MISSING";
        const opened = state.opened.includes(index), filled = state.slots[index];
        const note = heard || opened ? notes[caseOf.truth]![index] : null;
        return <button key={index} type="button" data-stone={index} data-spot={spot}
          data-open={covered && opened ? "yes" : undefined} data-note={filled ?? undefined}
          disabled={state.won || !(toPlace.includes(index) || (covered && !opened))}
          className={`${spot.toLowerCase()}${opened ? " opened" : ""}${slot === index ? " choosing" : ""}`}
          onClick={() => (toPlace.includes(index) ? setSlot(index) : covered && !opened ? open(index) : undefined)}>
          {note ?? (spot === "BROKEN" ? "×" : "?")}
        </button>;
      })}
    </section>

    {slot !== null && <section className="songs-picker" aria-label="Piedras para poner">
      {[1, 2, 3, 4, 5, 6].map(stone => <button key={stone} type="button" data-piece={stone}
        onClick={() => { play({kind: "place", index: slot, stone: stone as Stone}); setSlot(null); }}>{stone}</button>)}
    </section>}

    <footer className="songs-actions">
      {caseOf.unknowable && <button type="button" data-cannot onClick={() => play({kind: "cannot-know"})}>No se puede saber</button>}
      <button type="button" data-submit onClick={() => play({kind: "submit"})}>Probar</button>
    </footer>

    <p className="songs-said" role="status" data-said>{said}</p>
    {state.won && <button type="button" className="songs-next" data-next onClick={nextLevel}>Nivel siguiente</button>}
    {!state.won && <p className="songs-left" data-left>{left.length === 1 ? "Queda una tarjeta." : `Quedan ${left.length} tarjetas.`}</p>}
  </main>;
}
