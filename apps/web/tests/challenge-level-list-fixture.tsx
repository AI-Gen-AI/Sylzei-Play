import { useState } from "react";
import { createRoot } from "react-dom/client";
import { ChallengeLevelList } from "../src/mechanics/challenges/ChallengeLevelList.js";

const ideas = [
  ["Una sola regla", "①"], ["No dejarse despistar", "≠"], ["Predecir antes de mirar", "→"], ["Encontrar el fallo", "⌕"],
  ["Hacerlo con lo mínimo", "−"], ["Dos condiciones a la vez", "②"], ["Una u otra, y excepciones", "∨"],
  ["Depende de lo anterior", "↶"], ["Encadenar", "⇉"], ["Descubrir la regla con datos dudosos", "?"],
].map(([label, drawing]) => ({ label: label!, drawing }));
function Fixture() {
  const [opened, setOpened] = useState<number>();
  return <><ChallengeLevelList familyName="Ejemplo de pantalla de niveles" total={100} current={73} ideas={ideas}
    openLevels={new Set(Array.from({ length: 80 }, (_, i) => i + 1))} completedLevels={new Set([71, 72])} onOpenLevel={setOpened}/>
    <p role="status" data-level-opened={opened ?? ""}>{opened ? `Abierto: nivel ${opened}` : ""}</p></>;
}
createRoot(document.getElementById("fixture")!).render(<Fixture/>);
