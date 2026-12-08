import React, { useState } from "react";
import { CHARACTERS, type CharacterProfile } from "../content/characters.js";

interface ArtworkFrameProps {
  src: string;
  alt: string;
  sheetCode: string;
}

export const ArtworkFrame: React.FC<ArtworkFrameProps> = ({ src, alt, sheetCode }) => {
  const [isMissing, setIsMissing] = useState(false);

  if (isMissing) {
    return (
      <div className="artwork artwork--missing" role="img" aria-label={`Ilustración pendiente: ${sheetCode}`}>
        <p className="artwork-missing-title">Ilustración aprobada pendiente de carga</p>
        <p className="sheet-code">{sheetCode}</p>
      </div>
    );
  }

  return (
    <div className="artwork">
      <img src={src} alt={alt} loading="lazy" onError={() => setIsMissing(true)} />
    </div>
  );
};

const CharacterCard: React.FC<{ character: CharacterProfile }> = ({ character }) => {
  const [primaryForm] = character.forms;
  const headingId = `character-${character.id}`;

  return (
    <article className={`character-card character-card--${character.accent}`} aria-labelledby={headingId}>
      <ArtworkFrame
        src={primaryForm.assetPath}
        sheetCode={primaryForm.sheetCode}
        alt={`${character.name}, ${primaryForm.displayName}`}
      />
      <div className="character-body">
        <p className="eyebrow">{character.specialty}</p>
        <h3 id={headingId}>{character.name}</h3>
        <ul className="trait-list" aria-label={`Rasgos de ${character.name}`}>
          {character.traits.map((trait) => (
            <li key={trait}>{trait}</li>
          ))}
        </ul>
        <ul className="form-list">
          {character.forms.map((form) => (
            <li key={form.sheetCode}>
              <span>{form.displayName}</span>
              <span className="sheet-code">{form.sheetCode}</span>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
};

export const CharacterGallery: React.FC = () => (
  <section id="personajes" className="section" aria-labelledby="characters-title">
    <div className="container">
      <div className="section-heading">
        <p className="eyebrow">Personajes</p>
        <h2 id="characters-title">Max y Nova</h2>
        <p className="section-description">
          Las primeras figuras del universo Sylzei. Los retratos son provisionales, recortes de hojas aprobadas.
        </p>
      </div>
      <div className="character-grid">
        {CHARACTERS.map((character) => (
          <CharacterCard key={character.id} character={character} />
        ))}
      </div>
    </div>
  </section>
);
