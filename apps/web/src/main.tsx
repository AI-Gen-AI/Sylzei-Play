import React from "react";
import { createRoot } from "react-dom/client";
import { SylzeiPlayApp } from "./screens/SylzeiPlayApp.js";

const container = document.getElementById("root");
if (container) {
  createRoot(container).render(
    <React.StrictMode>
      <SylzeiPlayApp />
    </React.StrictMode>
  );
}
