import React from "react";
import { CHARACTERS } from "../content/characters.js";
import { ArtworkFrame } from "./CharacterGallery.js";

export interface MisSylzeiCollectionProps {
  onBackToHub: () => void;
}

export const MisSylzeiCollection: React.FC<MisSylzeiCollectionProps> = ({ onBackToHub }) => (
  <section className="collection" aria-labelledby="mis-sylzei-title">
    <div className="collection-header">
      <div className="section-heading">
        <p className="eyebrow">Mis Sylzei</p>
        <h1 id="mis-sylzei-title" className="play-heading">
          Formas de Max y Nova
        </h1>
        <p className="section-description">
          Vista previa de las formas aprobadas. Ver una forma no asigna progreso de aprendizaje.
        </p>
      </div>
      <button type="button" className="button button--ghost button--compact" onClick={onBackToHub}>
        Volver al Nexo del Saber
      </button>
    </div>

    {CHARACTERS.map((character) => (
      <article
        key={character.id}
        className={`collection-card collection-card--${character.accent}`}
        aria-labelledby={`collection-${character.id}`}
      >
        <header className="collection-card__header">
          <p className="eyebrow">{character.specialty}</p>
          <h2 id={`collection-${character.id}`}>{character.name}</h2>
        </header>
        <ol className="evolution-track">
          {character.forms.map((form) => (
            <li key={form.sheetCode} className="evolution-step">
              <ArtworkFrame
                src={form.assetPath}
                sheetCode={form.sheetCode}
                alt={`${character.name}, ${form.displayName}`}
              />
              <div className="evolution-step__body">
                <h3>{form.displayName}</h3>
                <p className="sheet-code">{form.sheetCode}</p>
                <span className="status-pill">Vista previa</span>
              </div>
            </li>
          ))}
        </ol>
        {character.id === "max" && (
          <p className="collection-note">
            Referencia canónica: Nivel I SYL-MAX-05 y Nivel II SYL-MAX-06. Los operadores + − × ÷ permanecen latentes
            hasta acreditar aritmética.
          </p>
        )}
      </article>
    ))}
  </section>
);
