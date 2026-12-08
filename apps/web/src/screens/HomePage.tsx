import React from "react";
import { HeroSection } from "../components/HeroSection.js";
import { CharacterGallery } from "../components/CharacterGallery.js";
import { PlayBanner, TopicSection } from "../components/TopicSections.js";

export const HomePage: React.FC = () => (
  <>
    <main>
      <HeroSection />
      <PlayBanner />
      <TopicSection
        id="universo"
        eyebrow="Universo"
        title="El universo Sylzei"
        description="Mundos, energías y el Nexo del Saber que sostienen cada travesía."
      />
      <CharacterGallery />
      <TopicSection
        id="historias"
        eyebrow="Historias"
        title="Relatos del Sylzei"
        description="Episodios breves que siguen a Max y Nova por el universo."
      />
      <TopicSection
        id="conocimiento"
        eyebrow="Conocimiento"
        title="Disciplinas que activan la energía"
        description="Las materias que alimentan el Nexo y se consolidan al demostrarlas."
      />
      <TopicSection
        id="libros"
        eyebrow="Libros"
        title="Ediciones del universo"
        description="Lecturas del universo Sylzei para llevar fuera de la pantalla."
      />
      <TopicSection
        id="familias"
        eyebrow="Familias"
        title="Logizei y Techzei"
        description="Las especialidades reúnen a los Sylzei según sus capacidades."
      />
    </main>
    <footer className="site-footer">
      <div className="container">Sylzei · Universo educativo</div>
    </footer>
  </>
);
