import React from "react";

export interface TopicSectionProps {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  status?: string;
  image?: { src: string; alt: string };
}

export const TopicSection: React.FC<TopicSectionProps> = ({ id, eyebrow, title, description, status, image }) => {
  const headingId = `${id}-title`;

  return (
    <section id={id} className="section" aria-labelledby={headingId}>
      <div className={image ? "container topic-layout" : "container"}>
        <div className="section-heading">
          <p className="eyebrow">{eyebrow}</p>
          <h2 id={headingId}>{title}</h2>
          <p className="section-description">{description}</p>
          {status && <p className="status-pill">{status}</p>}
        </div>
        {image && (
          <figure className="topic-media">
            <img src={image.src} alt={image.alt} loading="lazy" decoding="async" />
          </figure>
        )}
      </div>
    </section>
  );
};
