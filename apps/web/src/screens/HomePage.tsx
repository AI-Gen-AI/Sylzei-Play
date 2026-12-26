import React from "react";
import { HeroSection } from "../components/HeroSection.js";
import { NexoBand } from "../components/NexoBand.js";
import { CharacterGallery } from "../components/CharacterGallery.js";
import { TopicSection } from "../components/TopicSections.js";
import { ENVIRONMENT_ART } from "../content/media.js";

export const HomePage: React.FC = () => (
  <>
    <main>
      <HeroSection />
      <NexoBand />
      <TopicSection
        id="universo"
        eyebrow="Universo"
        title="El universo Sylzei"
        description="Mundos, energías y el Nexo del Saber que sostienen cada travesía."
        image={{ src: ENVIRONMENT_ART.ciudadela, alt: "Ilustración de la Ciudadela Central del universo Sylzei" }}
      />
      <CharacterGallery />
      <TopicSection
        id="historias"
        eyebrow="Historias"
        title="Relatos del Sylzei"
        description="Episodios breves que siguen a Max y Nova por el universo."
        status="Próximamente"
      />
      <TopicSection
        id="conocimiento"
        eyebrow="Conocimiento"
        title="Disciplinas que activan la energía"
        description="Las materias que alimentan el Nexo y se consolidan al demostrarlas."
        status="Próximamente"
        image={{ src: ENVIRONMENT_ART.llanuras, alt: "Ilustración de las Llanuras de práctica del universo Sylzei" }}
      />
      <TopicSection
        id="libros"
        eyebrow="Libros"
        title="Ediciones del universo"
        description="Lecturas del universo Sylzei para llevar fuera de la pantalla."
        status="Próximamente"
      />
      <TopicSection
        id="familias"
        eyebrow="Familias"
        title="Logizei y Techzei"
        description="Las especialidades reúnen a los Sylzei según sus capacidades."
      />
    </main>
    <footer className="site-footer">
      <div className="container">
        Sylzei · Universo educativo
        <details>
          <summary>Información de la vista previa para adultos</summary>
          <p style={{ overflowWrap: "anywhere" }}>
            SHA de compilación: {__SYLZEI_BUILD_SHA__ ? <code>{__SYLZEI_BUILD_SHA__}</code> : "No disponible"}
          </p>
        </details>
      </div>
    </footer>
  </>
);
