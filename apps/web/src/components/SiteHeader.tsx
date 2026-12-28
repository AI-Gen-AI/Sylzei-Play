import React, { lazy, Suspense, useEffect, useRef, useState } from "react";
import { LOGO_HEIGHT, LOGO_SRC, LOGO_WIDTH } from "../content/media.js";
import { playSessionLive } from "../storage/play-session.js";

const AdultZone = lazy(() => import("../screens/adults/AdultZone.js").then(module => ({ default: module.AdultZone })));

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
  const [isAdultZoneOpen, setIsAdultZoneOpen] = useState(false);
  // AC-189: the entry is not offered while a game is open in this browser.
  const [isGameRunning, setIsGameRunning] = useState(() => playSessionLive());
  const toggleRef = useRef<HTMLButtonElement>(null);
  const adultTrigger = useRef<HTMLButtonElement>(null);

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
  const closeAdultZone = () => {
    const opener = adultTrigger.current;
    setIsAdultZoneOpen(false);
    // The entry lives inside the collapsed menu, so the focus falls back to the
    // menu button whenever the entry is no longer visible.
    if (opener && opener.offsetParent !== null) opener.focus();
    else toggleRef.current?.focus();
  };
  const sectionHref = (id: string) => (isHome ? `#${id}` : `/#${id}`);

  return (
    <>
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
        onClick={() => { setIsMenuOpen((open) => !open); setIsGameRunning(playSessionLive()); }}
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
        {!isGameRunning && (
          <button
            ref={adultTrigger}
            type="button"
            className="site-nav__adults"
            aria-haspopup="dialog"
            onClick={() => { closeMenu(); setIsAdultZoneOpen(true); }}
          >
            Para adultos
          </button>
        )}
      </nav>
    </header>
    {isAdultZoneOpen && <Suspense fallback={null}><AdultZone onClose={closeAdultZone} /></Suspense>}
    </>
  );
};
