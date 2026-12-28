import { useEffect, useRef, useState } from "react";
import { AdultBackupPanel } from "./AdultBackupPanel";
import { AdultSettings } from "./AdultSettings";
import { playSessionLive } from "../../storage/play-session.js";
import "./adult-zone.css";

/**
 * Adult area of the home page. WBS 3.4.1.02 / AC-189.
 * Opens from the menu, never from a game screen, and closes with Escape or the
 * close button, returning the focus to whoever opened it.
 */
export function AdultZone({ onClose }: { onClose: () => void }) {
  const [blocked, setBlocked] = useState(() => playSessionLive());
  const layer = useRef<HTMLDivElement>(null);
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    close.current?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !layer.current) return;
      const focusable = [...layer.current.querySelectorAll<HTMLElement>(
        'button:not(:disabled), select:not(:disabled), input:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
      )];
      if (!focusable.length) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      const active = document.activeElement;
      if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && (active === first || active === layer.current)) {
        event.preventDefault();
        last.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    const timer = window.setInterval(() => setBlocked(playSessionLive()), 5000);
    return () => window.clearInterval(timer);
  }, []);

  return <div className="adult-zone" ref={layer} role="dialog" aria-modal="true" aria-labelledby="adult-zone-title">
    <div className="adult-zone__sheet">
      <header className="adult-zone__head">
        <h2 id="adult-zone-title">Para adultos</h2>
        <button type="button" className="adult-zone__close" ref={close} onClick={onClose}>Cerrar</button>
      </header>
      {blocked
        ? <p className="adult-zone__blocked" role="alert">Hay una partida en curso. Ciérrala para abrir esta zona.</p>
        : <AdultBackupPanel isGameRunning={playSessionLive} />}
      {!blocked && <AdultSettings />}
      <footer className="adult-zone__version">
        <h3>Versión</h3>
        <p>Compilación: {__SYLZEI_BUILD_SHA__ ? <code>{__SYLZEI_BUILD_SHA__}</code> : "No disponible"}</p>
      </footer>
    </div>
  </div>;
}
