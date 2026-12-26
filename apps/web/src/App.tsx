import React, { lazy, Suspense } from "react";
import { SiteHeader } from "./components/SiteHeader.js";
import { HomePage } from "./screens/HomePage.js";
import { SylzeiPlayApp } from "./screens/SylzeiPlayApp.js";

const WalkingPreview = lazy(() => import("./adventure/WalkingPreview.js").then(module => ({ default: module.WalkingPreview })));
const PLAY_PATH = "/jugar";

export const App: React.FC = () => {
  if (window.location.pathname.replace(/\/$/, "") === "/jugar/torre") return <Suspense fallback={null}><WalkingPreview /></Suspense>;
  const isPlayRoute = window.location.pathname.startsWith(PLAY_PATH);

  if(isPlayRoute)return <SylzeiPlayApp />;
  return (
    <>
      <div className="starfield" aria-hidden="true" />
      <SiteHeader isHome={true} />
      <HomePage />
    </>
  );
};
