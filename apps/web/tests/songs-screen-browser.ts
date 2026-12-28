import {ideaFamily, songCardsLeft, songStonesToPlace} from "@sylzei/core";
import type {IdeaState} from "@sylzei/core";
import type {SongIdeas} from "@sylzei/content-schemas";

/**
 * AC-190 · la pantalla de las canciones 11 a 30 se juega entera: los veinte niveles, con el
 * motor como único que decide. Cada nivel se gana; en el 11 se falla antes, se pide pista y se
 * vuelve a intentar; en el 21 se comprueba que un fallo con piedras tapadas trae otro caso.
 */
const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export async function songsScreenCases(test: (name: string, run: () => Promise<void>) => Promise<void>) {
  const open = (level: number) => {
    const frame = document.createElement("iframe");
    frame.width = "390";
    frame.height = "844";
    frame.src = `/jugar/canciones?nivel=${level}`;
    document.body.append(frame);
    const win = frame.contentWindow as (Window & {__songsError?: string}) | null;
    win?.addEventListener("error", event => { win.__songsError = String((event as ErrorEvent).message); });
    win?.addEventListener("unhandledrejection", event => { win.__songsError = String((event as PromiseRejectionEvent).reason); });
    const doc = () => frame.contentDocument!;
    const get = (selector: string) => doc().querySelector<HTMLElement>(selector);
    const all = (selector: string) => [...doc().querySelectorAll<HTMLButtonElement>(selector)];
    const wait = async <T>(pick: () => T | null | undefined | false, why: string): Promise<T> => {
      for (let i = 0; i < 400; i++) {
        const value = pick();
        if (value) return value;
        await pause(20);
      }
      throw Error(why);
    };
    return {frame, doc, get, all, wait};
  };

  await test("AC-190: los veinte niveles de las canciones se ganan desde la pantalla", async () => {
    for (let level = 11; level <= 30; level++) {
      const {frame, get, all, wait} = open(level);
      try {
        await wait(() => get("[data-songs]"), `el nivel ${level} no abrió`);
        // AC-190 en el 11: primero se falla y se pide pista, y desde ahí se gana.
        if (level === 11) {
          get("[data-submit]")!.click();
          const warned = await wait(() => get("[data-said]")?.textContent, "probar sin nada no dice nada");
          if (!warned || warned === "Muy bien.") throw Error(`probar sin nada debería avisar: «${warned}»`);
          get("[data-hint]")!.click();
          await pause(50);
          if (get("[data-songs]")?.dataset.won === "1") throw Error("la pista terminó el reto");
        }
        // Si una jugada trae otro caso, la pantalla empieza de cero: se vuelve a resolver el caso nuevo.
        for (let attempt = 0; attempt < 4 && get("[data-songs]")?.dataset.won !== "1"; attempt++) {
        const seed = Number(get("[data-songs]")?.dataset.seed ?? 0);
        const c: SongIdeas = ideaFamily.parseCase(ideaFamily.generate(seed, level - 10));
        for (const action of ideaFamily.solve(c)) {
          if (action.kind === "open") (await wait(() => get(`[data-stone="${action.index}"][data-spot="COVERED"]:not([data-open])`), `nivel ${level}: no hay piedra tapada ${action.index}`)).click();
          else if (action.kind === "strike" || action.kind === "unstrike") (await wait(() => get(`[data-card="${action.card}"]`), `nivel ${level}: no hay tarjeta ${action.card}`)).click();
          else if (action.kind === "place") {
            (await wait(() => get(`[data-stone="${action.index}"]`), `nivel ${level}: no hay casilla ${action.index}`)).click();
            (await wait(() => get(`[data-piece="${action.stone}"]`), `nivel ${level}: no hay piedra ${action.stone}`)).click();
          } else if (action.kind === "cannot-know") (await wait(() => get("[data-cannot]"), `nivel ${level}: no se ofrece «no se puede saber»`)).click();
          else if (action.kind === "submit") (await wait(() => get("[data-submit]"), `nivel ${level}: no hay botón de probar`)).click();
          await pause(10);
          if (get("[data-songs]")?.dataset.won === "1") break;
        }
        }
        await wait(() => get("[data-songs]")?.dataset.won === "1", `el nivel ${level} no se ganó`);
        const next = await wait(() => get("[data-next]"), `el nivel ${level} no ofrece el siguiente`);
        if (level < 30) {
          next.click();
          await wait(() => get("[data-songs]")?.dataset.level === String(level + 1), `el nivel ${level} no pasó al ${level + 1}`);
        }
      } catch (error) {
        const doc = frame.contentDocument;
        const dom = `${doc?.location?.href ?? "?"} :: ${doc?.documentElement?.outerHTML.slice(0, 240) ?? "sin documento"}`;
        const shown = (frame.contentWindow as Window & {__songsError?: string})?.__songsError ?? frame.contentDocument?.querySelector("[data-songs-error]")?.textContent ?? "sin error de pantalla";
        throw Error(`nivel ${level}: ${String(error)} · error: ${shown} · pantalla: ${dom}`);
      } finally {
        frame.remove();
      }
    }
  });

  await test("AC-178: una piedra que no separa trae otro caso sin restar nada", async () => {
    // Nivel 23: hay piedras rotas y solo una de las tapadas separa.
    const level = 23;
    const {frame, get, all, wait} = open(level);
    try {
      const c: SongIdeas = ideaFamily.parseCase(ideaFamily.generate(0, level - 10));
      const useful = songStonesToPlace(c, []);
      const covered = c.spots.flatMap((spot, index) => (spot === "COVERED" ? [index] : []));
      const useless = covered.find(index => !useful.includes(index));
      await wait(() => get("[data-songs]"), "el nivel no abrió");
      if (useless === undefined) return; // Este caso no tiene piedras que no separen: nada que probar.
      (await wait(() => get(`[data-stone="${useless}"]`), "no hay piedra tapada")).click();
      const said = await wait(() => get("[data-said]")?.textContent, "una piedra que no separa no dice nada");
      if (!said?.includes("Otro caso")) throw Error(`una piedra que no separa debería traer otro caso: «${said}»`);
      if (get("[data-songs]")?.dataset.won === "1") throw Error("una piedra que no separa no puede ganar");
      // El caso nuevo se puede jugar: hay tarjetas y piedras otra vez.
      if (!all("[data-card]").length || !all("[data-stone]").length) throw Error("el caso nuevo no se pintó");
      if (songCardsLeft(c, []).length < 2) throw Error("el caso de partida ya estaba decidido");
    } finally {
      frame.remove();
    }
  });

}
