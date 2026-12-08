import React from "react";
import { SiteHeader } from "./components/SiteHeader.js";
import { HomePage } from "./screens/HomePage.js";
import { SylzeiPlayApp } from "./screens/SylzeiPlayApp.js";

const PLAY_PATH = "/jugar";

export const App: React.FC = () => {
  const isPlayRoute = window.location.pathname.startsWith(PLAY_PATH);

  return (
    <>
      <div className="starfield" aria-hidden="true" />
      <SiteHeader isHome={!isPlayRoute} />
      {isPlayRoute ? <SylzeiPlayApp /> : <HomePage />}
    </>
  );
};
