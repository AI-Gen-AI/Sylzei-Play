import React from "react";
import { ImmersiveBackdrop } from "./ImmersiveBackdrop.js";
import { ENVIRONMENT_ART } from "../content/media.js";

export const NexoBand: React.FC = () => (
  <section id="nexo" className="nexo-band" aria-labelledby="nexo-title">
    <ImmersiveBackdrop src={ENVIRONMENT_ART.nexo} />
    <div className="container immersive-content nexo-band__content">
      <p className="eyebrow">Sylzei Play</p>
      <h2 id="nexo-title">El Nexo del Saber</h2>
      <p className="nexo-band__lede">
        Tres partidas locales, sin datos personales. Elige tu emblema, acompaña a Max y Nova y activa las conexiones del
        Nexo.
      </p>
      <a className="button button--primary button--large" href="/jugar">
        Jugar ahora
      </a>
    </div>
  </section>
);
