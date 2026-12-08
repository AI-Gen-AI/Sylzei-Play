import React from "react";

export const PlayBanner: React.FC = () => (
  <section id="sylzei-play" className="section play-banner" aria-labelledby="play-banner-title">
    <div className="container">
      <p className="eyebrow">Sylzei Play</p>
      <h2 id="play-banner-title">Entra al Nexo del Saber</h2>
      <p>
        Tres partidas locales, sin datos personales. Elige tu emblema, acompaña a Max y Nova y activa
        las conexiones del Nexo.
      </p>
      <a className="button button--primary button--large" href="/jugar">
        Jugar ahora
      </a>
    </div>
  </section>
);

export interface TopicSectionProps {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
}

export const TopicSection: React.FC<TopicSectionProps> = ({ id, eyebrow, title, description }) => (
  <section id={id} className="section" aria-labelledby={`${id}-title`}>
    <div className="container topic-card">
      <div className="section-heading">
        <p className="eyebrow">{eyebrow}</p>
        <h2 id={`${id}-title`}>{title}</h2>
        <p className="section-description">{description}</p>
      </div>
      <p className="status-pill">Próximamente</p>
    </div>
  </section>
);
