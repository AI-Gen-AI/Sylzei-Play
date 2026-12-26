import { useState } from "react";
import { createRoot } from "react-dom/client";
import { ROUTES } from "@sylzei/core";
import { OrdersAndPaths } from "../src/mechanics/routes/OrdersAndPaths.js";

function Fixture() {
  const [index, setIndex] = useState(0);
  const challenge = ROUTES[index]!;
  return <><label>Tablero de prueba <select value={index} onChange={event => setIndex(Number(event.target.value))}>
    {ROUTES.map((item, i) => <option key={item.level} value={i}>{item.level}</option>)}
  </select></label><OrdersAndPaths key={challenge.level} challenge={challenge}/></>;
}
createRoot(document.getElementById("fixture")!).render(<Fixture/>);
