import React, { lazy, Suspense } from "react";
import { SiteHeader } from "./components/SiteHeader.js";
import { HomePage } from "./screens/HomePage.js";
import { SylzeiPlayApp } from "./screens/SylzeiPlayApp.js";

const WalkingPreview = lazy(() => import("./adventure/WalkingPreview.js").then(module => ({ default: module.WalkingPreview })));
const SongsScreen = lazy(() => import("./screens/SongsScreen.js").then(module => ({ default: module.SongsScreen })));
const TechdomoRoute = lazy(() => import("./challenges/techdomo/TechdomoRoute.js").then(module => ({ default: module.TechdomoRoute })));
const TechdomoScenePreview = lazy(() => import("./challenges/techdomo/scene/TechdomoScenePreview.js").then(module => ({ default: module.TechdomoScenePreview })));
const PLAY_PATH = "/jugar";

export const App: React.FC = () => {
  const path = window.location.pathname.replace(/\/$/, "");
  if (path === "/jugar/torre") return <Suspense fallback={null}><WalkingPreview /></Suspense>;
  if (path === "/jugar/canciones") return <Suspense fallback={null}><SongsScreen /></Suspense>;
  if (path === "/jugar/techdomo/escena") return <Suspense fallback={null}><TechdomoScenePreview /></Suspense>;
  if (path === "/jugar/techdomo") return <Suspense fallback={null}><TechdomoRoute /></Suspense>;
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
