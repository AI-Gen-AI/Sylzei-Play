import React from "react";
import { createRoot } from "react-dom/client";
import { teachFamily } from "@sylzei/core";
import type { TeachCase, TeachPlace } from "@sylzei/content-schemas";

import { TechdomoBoard } from "../src/challenges/techdomo/TechdomoBoard.js";
import { describePiece } from "../src/challenges/techdomo/board.js";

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
}
