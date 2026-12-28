import React from "react";
import { HERO_KEYS, HEROES } from "../screens/ux3/hero-data.js";
import "./start-heroes.css";

/**
 * WBS 3.4.1.01: the home starts with the two heroes. One tap on a hero enters
 * the world as that hero; the play screen remembers the last one on return.
 * The instruction is deliberately short (fewer than fifteen words).
 */
export const StartHeroes: React.FC = () => (
  <section className="start-heroes" aria-labelledby="start-heroes-title">
    <h1 id="start-heroes-title" className="sr-only">Sylzei Play</h1>
    <p className="start-heroes__invite">Elige a tu Sylzei y empieza.</p>
    <ul className="start-heroes__list">
      {HERO_KEYS.map(hero => (
        <li key={hero}>
          <a className="start-heroes__card" href={`/jugar?hero=${HEROES[hero].id}`} data-start-hero={HEROES[hero].id}>
            <span className="start-heroes__art" style={{ backgroundImage: `url(${HEROES[hero].art})` }} aria-hidden="true" />
            <span className="start-heroes__name">{hero}</span>
            <span className="start-heroes__spec">{HEROES[hero].spec}</span>
          </a>
        </li>
      ))}
    </ul>
  </section>
);
