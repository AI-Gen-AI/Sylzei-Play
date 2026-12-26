import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { buildLevelGroups } from "./level-groups.js";
import "./challenge-level-list.css";

export interface LevelGroupIdea {
  readonly label: string;
  /** Caller-owned picture. The visible label carries the same information. */
  readonly drawing: ReactNode;
}
export interface ChallengeLevelListProps {
  readonly familyName: string;
  readonly total: number;
  readonly current: number;
  readonly ideas: readonly LevelGroupIdea[];
  readonly openLevels: ReadonlySet<number>;
  readonly completedLevels: ReadonlySet<number>;
  readonly onOpenLevel: (level: number) => void;
}

/** Mount with a key per family. Progression belongs to the caller, not to this view. */
export function ChallengeLevelList({ familyName, total, current, ideas, openLevels, completedLevels, onOpenLevel }: ChallengeLevelListProps) {
  const { groups, currentGroup } = buildLevelGroups(total, current);
  if (ideas.length !== groups.length || ideas.some(idea => !idea.label.trim() || idea.drawing == null)) {
    throw new RangeError("challenge-levels.group-ideas");
  }
  const [selected, setSelected] = useState<number | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);
  const sectionId = useId();
  const shown = groups.find(g => g.number === selected) ?? groups[currentGroup - 1]!;
  const idea = ideas[shown.number - 1]!;
  useLayoutEffect(() => {
    if (!moveFocus.current) return;
    moveFocus.current = false;
    heading.current?.focus();
  }, [shown.number]);
  function showGroup(number: number) {
    if (shown.number === number) return;
    moveFocus.current = true;
    setSelected(number);
  }
  return <section className="challenge-levels" aria-label={`Niveles de ${familyName}`}>
    <h1>{familyName}</h1>
    <p>Niveles 1 a {total}</p>
    <section className="challenge-levels__active" id={sectionId} aria-labelledby={`${sectionId}-heading`}>
      <h2 id={`${sectionId}-heading`} ref={heading} tabIndex={-1} data-level-group={shown.number}>Tramo {shown.number}{shown.number === currentGroup ? " · Estás aquí" : ""}</h2>
      <p className="challenge-levels__idea"><span className="challenge-levels__drawing" aria-hidden="true">{idea.drawing}</span> {idea.label}</p>
      <ol className="challenge-levels__grid" aria-label={`Niveles ${shown.first} a ${shown.last}`}>
        {shown.levels.map(level => {
          const available = openLevels.has(level.number), completed = completedLevels.has(level.number);
          return <li key={level.number}><button type="button" data-challenge-level={level.number} aria-current={level.current ? "step" : undefined}
            disabled={!available} onClick={() => { if (available) onOpenLevel(level.number); }}>
            <strong>Nivel {level.number}</strong>
            {level.special && <span>Especial</span>}
            {completed && <span>✓ Hecho</span>}
            {!available && <span>Aún no disponible</span>}
          </button></li>;
        })}
      </ol>
    </section>
    {groups.length > 1 && <nav aria-label="Tramos" className="challenge-levels__nav"><h2>Ver otro tramo</h2><ol>
      {groups.map(g => <li key={g.number}><button type="button" data-select-level-group={g.number} aria-current={g.number === shown.number ? "true" : undefined}
        aria-controls={sectionId} onClick={() => showGroup(g.number)}>
        <span className="challenge-levels__drawing" aria-hidden="true">{ideas[g.number - 1]!.drawing}</span>
        <span><strong>Tramo {g.number}</strong> · {ideas[g.number - 1]!.label}{g.number === currentGroup ? " · Tu tramo" : ""}</span>
      </button></li>)}
    </ol></nav>}
  </section>;
}
