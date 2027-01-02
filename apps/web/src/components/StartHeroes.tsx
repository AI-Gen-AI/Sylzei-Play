import React, { useEffect, useState } from "react";
import { HERO_KEYS, HEROES, heroSprite } from "../screens/ux3/hero-data.js";
import type { Hero } from "../screens/ux3/progress.js";
import { loadWorldProgress } from "../screens/ux3/progress.js";
import { LAST_SLOT_KEY } from "../storage/active-slot.js";
import { db } from "../storage/db.js";
import "./start-heroes.css";

/** AC-084: quien vuelve ve primero a su héroe. Read-only: the Inicio never writes a partida. */
async function returningHero(): Promise<Hero | null> {
  try {
    const slots = await db.saveSlots.toArray();
    if (!slots.length) return null;
    let remembered: string | null = null;
    try { remembered = localStorage.getItem(LAST_SLOT_KEY); } catch { remembered = null; }
    const slot = slots.find(row => row.slotId === remembered)
      ?? [...slots].sort((a, b) => b.lastActiveAtIso.localeCompare(a.lastActiveAtIso))[0];
    if (!slot) return null;
    const progress = await loadWorldProgress(slot.slotId);
    const started = HERO_KEYS.filter(hero => progress[hero].status !== "NOT_STARTED");
    if (!started.length) return null;
    if (started.length === 1) return started[0] ?? null;
    return started.find(hero => progress[hero].status === "IN_PROGRESS")
      ?? [...started].sort((a, b) => progress[b].done - progress[a].done)[0] ?? null;
  } catch {
    return null;
  }
}

/**
 * WBS 3.4.1.01: the home starts with the two heroes. One tap on a hero enters
 * the world as that hero; the play screen reads it from the address (AC-084).
 * The instruction is deliberately short (fewer than fifteen words).
 */
export const StartHeroes: React.FC = () => {
  const [returning, setReturning] = useState<Hero | null>(null);

  useEffect(() => {
    let alive = true;
    void returningHero().then(hero => { if (alive) setReturning(hero); });
    return () => { alive = false; };
  }, []);

  const order: Hero[] = returning ? [returning, ...HERO_KEYS.filter(hero => hero !== returning)] : [...HERO_KEYS];

  return (
    <section className="start-heroes" aria-labelledby="start-heroes-title">
      <h1 id="start-heroes-title" className="sr-only">Sylzei Play</h1>
      <p className="start-heroes__invite">Elige a tu Sylzei y empieza.</p>
      <ul className="start-heroes__list">
        {order.map(hero => (
          <li key={hero}>
            <a
              className="start-heroes__card"
              href={`/jugar?hero=${HEROES[hero].id}`}
              data-start-hero={HEROES[hero].id}
              data-start-returning={hero === returning ? "true" : undefined}
            >
              <img className="start-heroes__art" src={heroSprite(hero, null)} alt="" aria-hidden="true" />
              <span className="start-heroes__name">{hero}</span>
              <span className="start-heroes__spec">{HEROES[hero].spec}</span>
              {hero === returning && <span className="start-heroes__go">Seguir</span>}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
};
