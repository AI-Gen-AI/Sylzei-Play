import React from "react";

const revealDelay = (ms: number) => ({ "--reveal-delay": `${ms}ms` }) as React.CSSProperties;

export const HeroSection: React.FC = () => (
  <section className="hero" aria-labelledby="hero-title">
    <div className="container hero-content">
      <p className="eyebrow reveal" style={revealDelay(0)}>
        Bienvenido al universo
      </p>
      <h1 id="hero-title" className="hero-title reveal" style={revealDelay(120)}>
        Sylzei
      </h1>
      <p className="hero-lede reveal" style={revealDelay(240)}>
        Aprender activa la energía; consolidar y demostrar conocimiento transforma al Sylzei.
      </p>
      <div className="hero-actions reveal" style={revealDelay(360)}>
        <a className="button button--primary" href="/jugar">
          Entrar a Sylzei Play
        </a>
        <a className="button button--ghost" href="#personajes">
          Conocer personajes
        </a>
      </div>
    </div>
    <div className="horizon" aria-hidden="true" />
  </section>
);
