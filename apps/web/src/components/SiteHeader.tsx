import React, { useEffect, useRef, useState } from "react";
import { LOGO_HEIGHT, LOGO_SRC, LOGO_WIDTH } from "../content/media.js";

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

export const SiteHeader: React.FC<SiteHeaderProps> = ({ isHome }) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setIsMenuOpen(false);
      toggleRef.current?.focus();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isMenuOpen]);

  const closeMenu = () => setIsMenuOpen(false);
  const sectionHref = (id: string) => (isHome ? `#${id}` : `/#${id}`);

  return (
    <header className="site-header">
      <a className="brand-link" href="/" onClick={closeMenu}>
        <img
          className="brand-logo"
          src={LOGO_SRC}
          alt="Sylzei, ir al inicio"
          width={LOGO_WIDTH}
          height={LOGO_HEIGHT}
        />
      </a>
      <button
        ref={toggleRef}
        type="button"
        className="menu-toggle"
        aria-expanded={isMenuOpen}
        aria-controls="site-menu"
        onClick={() => setIsMenuOpen((open) => !open)}
      >
        <span className="sr-only">{isMenuOpen ? "Cerrar menú" : "Abrir menú"}</span>
        <span className="menu-toggle__icon" aria-hidden="true" />
      </button>
      <nav id="site-menu" className="site-nav" data-open={isMenuOpen} aria-label="Secciones del universo">
        {SECTION_LINKS.map((link) => (
          <a key={link.id} href={sectionHref(link.id)} onClick={closeMenu}>
            {link.label}
          </a>
        ))}
        <a
          className="site-nav__play button button--primary button--compact"
          href="/jugar"
          aria-current={isHome ? undefined : "page"}
          onClick={closeMenu}
        >
          Sylzei Play
        </a>
      </nav>
    </header>
  );
};
