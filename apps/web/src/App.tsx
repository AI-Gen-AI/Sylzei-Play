import React from "react";
import { SiteHeader } from "./components/SiteHeader.js";
import { HomePage } from "./screens/HomePage.js";
import { SylzeiPlayApp } from "./screens/SylzeiPlayApp.js";
import { ExplorationPreview } from "./screens/ExplorationPreview.js";

const PLAY_PATH = "/jugar";

export const App: React.FC = () => {
  const isPlayRoute = window.location.pathname.startsWith(PLAY_PATH);
  const isExplorationPreview = window.location.pathname.replace(/\/$/, "") === "/jugar/explorar";

  return (
    <>
      <div className="starfield" aria-hidden="true" />
      <SiteHeader isHome={!isPlayRoute} />
      {isExplorationPreview ? <ExplorationPreview /> : isPlayRoute ? <SylzeiPlayApp /> : <HomePage />}
    </>
  );
};
