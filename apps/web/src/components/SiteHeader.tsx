import React from "react";

const SECTION_LINKS = [
  { id: "universo", label: "Universo" },
  { id: "personajes", label: "Personajes" },
  { id: "historias", label: "Historias" },
  { id: "conocimiento", label: "Conocimiento" },
  { id: "libros", label: "Libros" },
  { id: "familias", label: "Familias" },
] as const;

export interface SiteHeaderProps {
  isHome: boolean;
}

export const SiteHeader: React.FC<SiteHeaderProps> = ({ isHome }) => (
  <header className="site-header">
    <a className="wordmark" href="/">
      Sylzei
    </a>
    <nav className="site-nav" aria-label="Secciones del universo">
      {SECTION_LINKS.map((link) => (
        <a key={link.id} href={isHome ? `#${link.id}` : `/#${link.id}`}>
          {link.label}
        </a>
      ))}
    </nav>
    <a
      className="button button--primary button--compact"
      href="/jugar"
      aria-current={isHome ? undefined : "page"}
    >
      Sylzei Play
    </a>
  </header>
);
