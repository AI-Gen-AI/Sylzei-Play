import React from "react";
import { createRoot } from "react-dom/client";
import { teachFamily } from "@sylzei/core";
import type { TeachCase, TeachPlace } from "@sylzei/content-schemas";

import { TechdomoBoard } from "../src/challenges/techdomo/TechdomoBoard.js";
import { TechdomoScreen } from "../src/challenges/techdomo/TechdomoScreen.js";
import { describePiece } from "../src/challenges/techdomo/board.js";
import { pieceMesh } from "../src/challenges/techdomo/stage/workshop.js";
import { startTechdomo, stepTechdomo } from "../src/challenges/techdomo/session.js";

type Register = (name: string, run: () => Promise<void>) => Promise<void>;
const paint = () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

function Harness({ value }: { value: TeachCase }) {
  const [placed, setPlaced] = React.useState<readonly { piece: number; place: TeachPlace }[]>([]);
  const [selected, setSelected] = React.useState<number>();
  return <TechdomoBoard case={value} placed={placed} selected={selected} lit={[0]} crossed={value.features.slice(0, 1)}
    onSelect={setSelected}
    onPlace={(place) => {
      if (selected === undefined) return;
      setPlaced((all) => [...all.filter((x) => x.piece !== selected), { piece: selected, place }]);
      setSelected(undefined);
    }}
    onRemove={(piece) => setPlaced((all) => all.filter((x) => x.piece !== piece))} />;
}

const predictWithShelf = (): TeachCase => {
  for (let seed = 1; seed < 400; seed++) {
    const c = teachFamily.generate(seed, 26);
    if (c.mode === "PREDICT" && c.unsure) return c;
  }
  throw Error("No prediction case with the unsure shelf");
};

export async function techdomoBoardCases(test: Register) {
  await test("AC-195: con una pieza elegida, el toque en el centro de la bandeja la coloca", async () => {
    const c = teachFamily.generate(2, 8);
    const mount = document.createElement("div");
    mount.style.cssText = "width:390px;height:844px;position:relative";
    document.body.append(mount);
    const root = createRoot(mount);
    const toca = (x: number, y: number) => {
      const el = document.elementFromPoint(x, y) as HTMLElement | null;
      if (!el) throw Error("AC-195: no hay nada en ese punto");
      el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, clientX: x, clientY: y }));
      el.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, clientX: x, clientY: y }));
      el.click();
    };
    try {
      root.render(<Harness value={c} />);
      await paint();
      const piezas = [...mount.querySelectorAll<HTMLElement>(".techdomo-box [data-piece]")];
      const bandeja = mount.querySelector<HTMLElement>('[data-tray="LEFT"]')!;
      const r = bandeja.getBoundingClientRect();
      const centro = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      // La primera, en el centro de la bandeja.
      piezas[0]!.click();
      await paint();
      toca(centro.x, centro.y);
      await paint();
      // La segunda: se elige y se vuelve a tocar el mismo centro, donde ya hay una puesta.
      const otra = [...mount.querySelectorAll<HTMLElement>(".techdomo-box [data-piece]")][0]!;
      otra.click();
      await paint();
      toca(centro.x, centro.y);
      await paint();
      const puestas = mount.querySelectorAll("[data-placed]").length;
      if (puestas !== 2) throw Error(`AC-195: con una elegida, el centro de la bandeja no coloca la segunda (puestas ${puestas})`);
    } finally {
      root.unmount();
      mount.remove();
    }
  });

  await test("los botones que se tocan miden 44x44 o más", async () => {
    const c = teachFamily.generate(2, 8);
    const mount = document.createElement("div");
    mount.style.cssText = "width:320px;height:568px;position:relative";
    document.body.append(mount);
    const root = createRoot(mount);
    try {
      root.render(<Harness value={c} />);
      await paint();
      for (const el of mount.querySelectorAll<HTMLElement>("button")) {
        const r = el.getBoundingClientRect();
        if (r.width && (r.width < 44 || r.height < 44)) {
          throw Error(`botón pequeño: «${el.textContent?.trim() || el.getAttribute("aria-label")}» ${Math.round(r.width)}x${Math.round(r.height)}`);
        }
      }
    } finally {
      root.unmount();
      mount.remove();
    }
  });

  await test("AC-194: dos piezas que solo cambian en un rasgo se dibujan distinto", async () => {
    // El rasgo que nombra una frase o una regla tiene que verse sin leer. Se comparan dos piezas que solo
    // se diferencian en ese rasgo y su dibujo (contorno, tamaño, agujero, rayas o color) tiene que cambiar.
    type Look = { shape: number; color: number; hole: number; size: number; mark: number };
    const base: Look = { shape: 0, color: 0, hole: 0, size: 0, mark: 0 };
    const firma = (look: Look) => {
      const mesh = pieceMesh(look);
      mesh.geometry.computeBoundingBox();
      const bb = mesh.geometry.boundingBox!;
      const material = mesh.material as { color?: { getHexString(): string }; map?: unknown };
      const f = {
        vertices: mesh.geometry.attributes.position!.count,
        ancho: +(bb.max.x - bb.min.x).toFixed(3),
        alto: +(bb.max.z - bb.min.z).toFixed(3),
        color: material.color?.getHexString() ?? "",
        rayas: !!material.map,
      };
      return JSON.stringify(f);
    };
    const iguales = firma(base);
    for (const feature of ["shape", "color", "hole", "size", "mark"] as const) {
      const otro = firma({ ...base, [feature]: 1 });
      if (otro === iguales) throw Error(`AC-194: el rasgo «${feature}» no cambia el dibujo de la pieza`);
    }
    // Y no al revés: dos piezas iguales se dibujan igual.
    if (firma({ ...base }) !== iguales) throw Error("AC-194: dos piezas iguales se dibujan distinto");
  });

  await test("TC-168 board: pieces keep 44 px at 390 and 320, nothing moves without choosing and a piece goes to its tray", async () => {
    const c = teachFamily.generate(5, 2);
    const mount = document.createElement("div");
    mount.style.cssText = "width:390px";
    document.body.append(mount);
    const root = createRoot(mount);
    try {
      root.render(<Harness value={c} />);
      await paint();
      const pieces = [...mount.querySelectorAll<HTMLButtonElement>(".techdomo-box [data-piece]")];
      if (pieces.length !== c.pieces.length) throw Error("The box does not show every piece");
      if (pieces.some((b) => b.getBoundingClientRect().width < 44 || b.getBoundingClientRect().height < 44)) throw Error("A piece is smaller than 44 px");
      if (pieces.some((b, i) => b.getAttribute("aria-label") !== describePiece(c.pieces[i]!, c.features))) throw Error("A piece has no readable name");
      const trays = [...mount.querySelectorAll<HTMLButtonElement>("[data-tray]")];
      if (trays.length !== 2 || trays.some((t) => !t.disabled)) throw Error("A tray accepts a drop before a piece is chosen");
      pieces[0]!.click();
      await paint();
      const left = mount.querySelector<HTMLButtonElement>('[data-tray="LEFT"]')!;
      if (left.disabled) throw Error("The tray stays closed after choosing a piece");
      left.click();
      await paint();
      if (!mount.querySelector('[data-placed="0"]')) throw Error("The piece did not move to its tray");
      mount.querySelector<HTMLButtonElement>('[data-placed="0"] button')!.click();
      await paint();
      if (!mount.querySelector('.techdomo-box [data-piece="0"]')) throw Error("A placed piece cannot go back to the box");
      mount.style.width = "320px";
      await paint();
      const box = mount.querySelector<HTMLElement>(".techdomo-board")!;
      if (box.scrollWidth > box.clientWidth + 2) throw Error("The board scrolls sideways at 320 px");
      const small = [...mount.querySelectorAll<HTMLButtonElement>(".techdomo-box [data-piece]")];
      if (small.some((b) => b.getBoundingClientRect().width < 44 || b.getBoundingClientRect().height < 44)) throw Error("A piece shrinks below 44 px at 320 px");
    } finally {
      root.unmount();
      mount.remove();
    }
  });

  await test("TC-185 board: el 7 enseña las piezas en sus bandejas y predecir enseña ejemplos y lo ya puesto", async () => {
    const mount = document.createElement("div");
    mount.style.cssText = "width:390px";
    document.body.append(mount);
    const root = createRoot(mount);
    const tapped: number[] = [];
    try {
      const spot = teachFamily.generate(3, 7);
      if (spot.mode !== "SPOT") throw Error("El 7 debe ser encontrar el malo");
      root.render(<TechdomoBoard case={spot} placed={[]} onSelect={() => {}} onPlace={() => {}} onRemove={() => {}} onTap={(piece) => tapped.push(piece)} />);
      await paint();
      const casePieces = [...mount.querySelectorAll("[data-case-piece]")];
      if (casePieces.length !== spot.pieces.length) throw Error("El 7 no enseña las seis piezas puestas");
      casePieces.forEach((li) => {
        const index = Number(li.getAttribute("data-case-piece"));
        if (li.getAttribute("data-place") !== spot.trays[index]) throw Error("Una pieza del 7 no está en su bandeja");
      });
      if (mount.querySelectorAll(".techdomo-box [data-piece]").length !== 0) throw Error("El 7 repite en la caja las piezas que ya están puestas");
      (casePieces[0]!.querySelector("button") as HTMLButtonElement).click();
      await paint();
      if (tapped.length !== 1) throw Error("Tocar una pieza del 7 no avisa");

      const guess = teachFamily.generate(3, 26);
      if (guess.mode !== "PREDICT") throw Error("El 26 debe ser predecir");
      root.render(<TechdomoBoard case={guess} placed={[]} onSelect={() => {}} onPlace={() => {}} onRemove={() => {}} />);
      await paint();
      if (mount.querySelectorAll("[data-example]").length !== guess.examples.length) throw Error("Predecir no enseña los ejemplos");
      if (mount.querySelectorAll("[data-machine-piece]").length !== guess.shown.length) throw Error("Predecir no enseña lo que la máquina ya colocó");

      const teach = teachFamily.generate(1, 2);
      root.render(<TechdomoBoard case={teach} placed={[]} machine={[{ piece: 0, tray: "LEFT" }]} onSelect={() => {}} onPlace={() => {}} onRemove={() => {}} />);
      await paint();
      if (!mount.querySelector('[data-machine-piece="0"][data-place="LEFT"]')) throw Error("La máquina no enseña dónde pone la pieza");
    } finally {
      root.unmount();
      mount.remove();
    }
  });

  await test("TC-185 screen: frases aprobadas, se elige y se coloca, y al fallar se ve lo que hace la máquina", async () => {
    const mount = document.createElement("div");
    mount.style.cssText = "width:390px";
    document.body.append(mount);
    const root = createRoot(mount);
    try {
      root.render(<TechdomoScreen level={1} hero="nova" seed={1} onExit={() => {}} onLevel={() => {}} />);
      await paint();
      const next = () => mount.querySelector<HTMLButtonElement>("[data-techdomo-next]")!;
      const voice = mount.querySelector<HTMLElement>("[data-voice]")?.getAttribute("data-voice");
      if (voice !== "pixel_u00") throw Error(`La primera frase no es la aprobada de Pixel: ${voice}`);
      if (!mount.querySelector("[data-techdomo-line]")?.textContent?.includes("Las redondas van aquí")) throw Error("La frase no es la de la maqueta");
      for (let i = 0; i < 4; i++) { next().click(); await paint(); }
      if (mount.querySelector("[data-techdomo-next]")) throw Error("Las frases de entrada no terminan");
      const teach = mount.querySelector<HTMLButtonElement>("[data-techdomo-check]")!;
      if (!teach.disabled) throw Error("Se puede enseñar sin piezas");
      const kase = teachFamily.generate(1, 1);
      if (kase.mode !== "TEACH") throw Error("El nivel 1 debe ser enseñar");
      const home = (i: number): TeachPlace => (kase.pieces[i]![kase.target] === 0 ? "LEFT" : "RIGHT");
      for (const [piece, tray] of [[1, home(1)], [2, home(2)]] as const) {
        const el = mount.querySelector<HTMLButtonElement>(`.techdomo-box [data-piece="${piece}"]`);
        if (!el || el.disabled) throw Error(`la pieza ${piece} no se puede elegir`);
        el.click();
        await paint();
        const t = mount.querySelector<HTMLButtonElement>(`[data-tray="${tray}"]`)!;
        if (t.disabled) throw Error(`la bandeja ${tray} sigue cerrada tras elegir la pieza ${piece}`);
        t.click();
        await paint();
      }
      const teachNow = mount.querySelector<HTMLButtonElement>("[data-techdomo-check]");
      if (!teachNow || teachNow.disabled) throw Error(`Con dos piezas no se puede enseñar: ${mount.querySelectorAll("[data-placed]").length} puestas`);
      teachNow.click();
      await paint();
      if (!mount.querySelector("[data-techdomo-line]")) throw Error("Al fallar no se dice nada");
      if (!mount.querySelector('[data-machine-piece="0"]') || !mount.querySelector('[data-machine-piece="3"]')) throw Error("No se ve dónde pone la máquina las otras piezas");
      if (mount.querySelector("[data-techdomo-check]:not([disabled])")) throw Error("Se puede enseñar mientras habla");
    } finally {
      root.unmount();
      mount.remove();
    }
  });

  await test("TC-190 board con anclas: sobre la escena se coge una pieza y se pone en su bandeja", async () => {
    // Con anclas el tablero pinta botones invisibles encima de la escena. Es el camino que se juega de verdad.
    const c = teachFamily.generate(1, 1);
    const anchors = {
      trays: {
        LEFT: { x: 10, y: 220, w: 160, h: 110 },
        RIGHT: { x: 220, y: 220, w: 160, h: 110 },
      },
      pieces: Object.fromEntries(c.pieces.map((_, i) => [i, { x: 20 + i * 60, y: 40, w: 52, h: 52 }])),
      button: { x: 160, y: 340, w: 70, h: 44 },
    } as unknown as React.ComponentProps<typeof TechdomoBoard>["anchors"];
    const mount = document.createElement("div");
    mount.style.cssText = "width:390px;height:500px;position:relative";
    document.body.append(mount);
    const root = createRoot(mount);
    function Stage() {
      const [placed, setPlaced] = React.useState<readonly { piece: number; place: TeachPlace }[]>([]);
      const [selected, setSelected] = React.useState<number>();
      return <TechdomoBoard case={c} placed={placed} anchors={anchors} selected={selected}
        onSelect={setSelected}
        onPlace={(place) => {
          if (selected === undefined) return;
          setPlaced((all) => [...all.filter((x) => x.piece !== selected), { piece: selected, place }]);
          setSelected(undefined);
        }}
        onRemove={(piece) => setPlaced((all) => all.filter((x) => x.piece !== piece))} />;
    }
    try {
      root.render(<Stage />);
      await paint();
      const piece = mount.querySelector<HTMLButtonElement>('[data-piece="0"]');
      if (!piece) throw Error("Con anclas no se puede coger ninguna pieza");
      if (piece.getBoundingClientRect().width < 44) throw Error("La pieza de la escena mide menos de 44 px");
      piece.click();
      await paint();
      const casa = c.pieces[0]![c.target] === 0 ? "LEFT" : "RIGHT";
      const tray = mount.querySelector<HTMLButtonElement>(`[data-tray="${casa}"]`);
      if (!tray || tray.disabled) throw Error("La bandeja no se abre al coger la pieza");
      tray.click();
      await paint();
      if (!mount.querySelector('[data-placed="0"]')) throw Error("La pieza no se queda puesta en la bandeja");
    } finally {
      root.unmount();
      mount.remove();
    }
  });

  await test("TC-185b: en el 7 cada pieza de la bandeja es lo que se toca, no la bandeja de debajo", async () => {
    const c = teachFamily.generate(1, 7);
    if (c.mode !== "SPOT") throw Error("El nivel 7 debe ser encontrar el malo");
    // Las bandejas tapan todo su rectángulo, como en la escena: si la bandeja queda encima,
    // el dedo cae en ella y la pieza no se puede señalar.
    const anchors = {
      trays: {
        LEFT: { x: 10, y: 60, w: 170, h: 150 },
        RIGHT: { x: 200, y: 60, w: 170, h: 150 },
      },
      pieces: Object.fromEntries(c.pieces.map((_, i) => {
        const base = c.trays[i] === "LEFT" ? { x: 10, y: 60 } : { x: 200, y: 60 };
        const k = i % 2, fila = Math.floor(i / 2);
        return [i, { x: base.x + 20 + k * 70, y: base.y + 20 + fila * 55, w: 52, h: 52 }];
      })),
      button: { x: 160, y: 340, w: 70, h: 44 },
    } as unknown as React.ComponentProps<typeof TechdomoBoard>["anchors"];
    const mount = document.createElement("div");
    mount.style.cssText = "width:390px;height:420px;position:relative";
    document.body.append(mount);
    const root = createRoot(mount);
    const tocadas: number[] = [];
    try {
      root.render(<TechdomoBoard case={c} placed={[]} anchors={anchors}
        onSelect={() => {}} onPlace={() => {}} onRemove={() => {}} onTap={(piece) => tocadas.push(piece)} />);
      await paint();
      for (let i = 0; i < c.pieces.length; i++) {
        const el = mount.querySelector<HTMLElement>(`[data-case-piece="${i}"]`);
        if (!el) throw Error(`La pieza ${i} no está en pantalla`);
        const rect = el.getBoundingClientRect();
        // Nueve puntos por pieza, como el muestreo de QA: los cuatro cuartos y el centro.
        const puntos = [0.25, 0.5, 0.75].flatMap((fx) => [0.25, 0.5, 0.75].map((fy) =>
          [rect.x + rect.width * fx, rect.y + rect.height * fy] as const));
        for (const [cx, cy] of puntos) {
          const encima = document.elementFromPoint(cx, cy);
          if (!encima || !(encima as HTMLElement).matches("[data-case-piece]")) {
            throw Error(`En la pieza ${i} el punto (${Math.round(cx)},${Math.round(cy)}) lo recibe ${(encima as HTMLElement | null)?.className ?? "nada"}, no la pieza`);
          }
        }
        const [cx, cy] = puntos[4]!;
        (document.elementFromPoint(cx, cy) as HTMLElement).dispatchEvent(new PointerEvent("click", { bubbles: true, clientX: cx, clientY: cy }));
        await paint();
      }
      if (tocadas.length !== c.pieces.length) throw Error(`Se tocaron ${tocadas.length} piezas de ${c.pieces.length}`);
    } finally {
      root.unmount();
      mount.remove();
    }
  });

  await test("AC-190: la pantalla se juega entera: pista que enseña, fallo, reintento y nivel siguiente", async () => {
    const mount = document.createElement("div");
    mount.style.cssText = "width:390px";
    document.body.append(mount);
    const root = createRoot(mount);
    const levels: number[] = [];
    const kase = teachFamily.generate(1, 1);
    if (kase.mode !== "TEACH") throw Error("El nivel 1 debe ser enseñar");
    const home = (i: number): TeachPlace => (kase.pieces[i]![kase.target] === 0 ? "LEFT" : "RIGHT");
    // Un grupo que falla de verdad, buscado con la misma sesión que juega la pantalla.
    const opened = stepTechdomo(startTechdomo(1, 1), { kind: "begin" }).session;
    let failing: readonly number[] | undefined;
    for (let a = 0; a < kase.pieces.length && !failing; a++) {
      for (let b = a + 1; b < kase.pieces.length && !failing; b++) {
        let probe = opened;
        for (const piece of [a, b]) probe = stepTechdomo(probe, { kind: "place", piece, place: home(piece) }).session;
        if (probe.play.placed.length !== 2) continue;
        if (stepTechdomo(probe, { kind: "check" }).session.phase === "failed") failing = [a, b];
      }
    }
    if (!failing) throw Error("El nivel 1 no tiene ningún intento que falle");
    const clearSpeech = async () => {
      for (let i = 0; i < 12 && mount.querySelector("[data-techdomo-next]"); i++) {
        mount.querySelector<HTMLButtonElement>("[data-techdomo-next]")!.click();
        await paint();
      }
    };
    const put = async (piece: number, place: TeachPlace) => {
      mount.querySelector<HTMLButtonElement>(`.techdomo-box [data-piece="${piece}"]`)!.click();
      await paint();
      mount.querySelector<HTMLButtonElement>(`[data-tray="${place}"]`)!.click();
      await paint();
    };
    try {
      root.render(<TechdomoScreen level={1} hero="nova" seed={1} onExit={() => {}} onLevel={(n) => levels.push(n)} />);
      await paint();
      await clearSpeech();
      mount.querySelector<HTMLButtonElement>("[data-techdomo-hint]")!.click();
      await paint();
      if (!mount.querySelector("[data-lit]") && !mount.querySelector("[data-rule]")) throw Error("La pista no enciende nada");
      for (const piece of failing) await put(piece, home(piece));
      mount.querySelector<HTMLButtonElement>("[data-techdomo-check]")!.click();
      await paint();
      if (!mount.querySelector("[data-machine-piece]")) throw Error("Al fallar no se ve lo que hace la máquina");
      await clearSpeech();
      const boxAfter = [...mount.querySelectorAll<HTMLButtonElement>(".techdomo-box [data-piece]")];
      if (!boxAfter.length) throw Error("Tras reintentar no hay piezas en la caja");
      if (boxAfter.every((b) => b.disabled)) throw Error("Tras reintentar las piezas siguen apagadas");
      for (const action of teachFamily.solve(kase)) {
        if (action.kind === "place") await put(action.piece, action.place);
      }
      mount.querySelector<HTMLButtonElement>("[data-techdomo-check]")!.click();
      await paint();
      await clearSpeech();
      const next = mount.querySelector<HTMLButtonElement>("[data-techdomo-next-level]");
      if (!next) throw Error("Al ganar no aparece el nivel siguiente");
      next.click();
      await paint();
      if (levels[0] !== 2) throw Error(`El botón de nivel no avanza: ${levels.join(",")}`);
    } finally {
      root.unmount();
      mount.remove();
    }
  });

  await test("TC-185 names: two different pieces never share a name", async () => {
    for (const level of [11, 12, 13, 14, 15, 16, 17, 19, 20, 27, 30]) {
      const c = teachFamily.generate(3, level);
      const names = c.pieces.map((piece) => describePiece(piece, c.features));
      if (new Set(names).size !== names.length) throw Error(`nivel ${level}: dos piezas se llaman igual (${names.join(" | ")})`);
    }
  });

  await test("TC-177 board: the unsure shelf appears only when offered and lit or crossed marks are visible", async () => {
    const guess = predictWithShelf();
    const mount = document.createElement("div");
    mount.style.cssText = "width:390px";
    document.body.append(mount);
    const root = createRoot(mount);
    try {
      root.render(<TechdomoBoard case={guess} placed={[]} lit={[0]} crossed={guess.features.slice(0, 1)} onSelect={() => {}} onPlace={() => {}} onRemove={() => {}} />);
      await paint();
      if (!mount.querySelector('[data-tray="UNSURE"]')) throw Error("The unsure shelf is missing when the case offers it");
      if (!mount.querySelector('[data-piece="0"][data-lit]')) throw Error("The lit pieces are not marked");
      if (!mount.querySelector("[data-crossed]")) throw Error("The crossed ideas are not shown");
      root.render(<TechdomoBoard case={teachFamily.generate(5, 2)} placed={[]} onSelect={() => {}} onPlace={() => {}} onRemove={() => {}} />);
      await paint();
      if (mount.querySelector('[data-tray="UNSURE"]')) throw Error("The unsure shelf appears when it was not offered");
    } finally {
      root.unmount();
      mount.remove();
    }
  });

  await test("el «Siguiente» de la intro mide 44x44 o más a 320 y a 844x390", async () => {
    for (const [width, height] of [[320, 568], [390, 844], [844, 390]] as const) {
      const mount = document.createElement("div");
      mount.style.cssText = `width:${width}px;height:${height}px;position:relative`;
      document.body.append(mount);
      const root = createRoot(mount);
      try {
        root.render(<TechdomoScreen level={1} seed={1} />);
        await paint();
        let next: HTMLElement | null = null;
        for (let i = 0; i < 60 && !next; i++) { await paint(); next = mount.querySelector<HTMLElement>("[data-techdomo-next]"); }
        if (!next) throw Error(`a ${width}x${height} no apareció el «Siguiente» de la intro`);
        const r = next.getBoundingClientRect();
        if (r.width < 44 || r.height < 44) throw Error(`el «Siguiente» de la intro mide ${Math.round(r.width)}x${Math.round(r.height)} a ${width}x${height}`);
      } finally { root.unmount(); mount.remove(); }
    }
  });
}
