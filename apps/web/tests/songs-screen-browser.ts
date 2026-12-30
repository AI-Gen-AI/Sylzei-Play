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
    /** Un toque de verdad: el navegador entrega pointerdown/up y el clic, como un dedo. */
    const press = async (el: HTMLElement) => {
      el.setAttribute("data-test-user-gesture", "");
      await wait(() => !el.isConnected || !el.hasAttribute("data-test-user-gesture"), "el navegador no entregó el toque");
    };
    /** Cuenta los osciladores que se crean de verdad dentro de la pantalla. */
    const oscillators = () => {
      const win = frame.contentWindow as (Window & {AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext}) | null;
      const proto = (win?.AudioContext ?? win?.webkitAudioContext)?.prototype as (AudioContext & {createOscillator: () => OscillatorNode}) | undefined;
      if (!proto) throw Error("la pantalla no tiene AudioContext");
      let count = 0;
      const original = proto.createOscillator;
      proto.createOscillator = function (this: AudioContext) { count++; return original.call(this); };
      return () => count;
    };
    return {frame, doc, get, all, wait, press, oscillators};
  };

  await test("AC-190: los veinte niveles de las canciones se ganan desde la pantalla", async () => {
    for (let level = 11; level <= 30; level++) {
      const {frame, get, all, wait} = open(level);
      try {
        await wait(() => get("[data-songs]"), `el nivel ${level} no abrió`);
        // Los niveles que estrenan gesto lo enseñan antes; se cierra para jugar.
        const begin = get("[data-begin]");
        if (begin) {
          if (!(frame.contentDocument!.querySelector(".songs-intro")?.textContent ?? "").trim()) throw Error(`el nivel ${level} no enseña el gesto`);
          begin.click();
          await pause(40);
        }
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
          // Un fallo con piedras tapadas deja el caso nuevo detras de su boton.
          const another = get("[data-another]");
          if (another) { another.click(); await pause(40); break; }
          if (get("[data-songs]")?.dataset.won === "1") break;
        }
        }
        await wait(() => get("[data-songs]")?.dataset.won === "1", `el nivel ${level} no se ganó`);
        if (level < 30) {
          const next = await wait(() => get("[data-next]"), `el nivel ${level} no ofrece el siguiente`);
          next.click();
          await wait(() => get("[data-songs]")?.dataset.level === String(level + 1), `el nivel ${level} no pasó al ${level + 1}`);
        } else {
          // El 30 no ofrece siguiente, pero siempre hay salida.
          if (get("[data-next]")) throw Error("el nivel 30 ofrece otro nivel");
          if (!get("[data-exit]")) throw Error("el nivel 30 no deja salir");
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
      if (!said) throw Error("una piedra que no separa no dice nada");
      const again = await wait(() => get("[data-another]"), "una piedra que no separa no ofrece otro caso");
      again.click();
      await pause(60);
      if (get("[data-songs]")?.dataset.won === "1") throw Error("una piedra que no separa no puede ganar");
      // El caso nuevo se puede jugar: hay tarjetas y piedras otra vez.
      if (!all("[data-card]").length || !all("[data-stone]").length) throw Error("el caso nuevo no se pintó");
      if (songCardsLeft(c, []).length < 2) throw Error("el caso de partida ya estaba decidido");
    } finally {
      frame.remove();
    }
  });


  await test("3.6.7.14: la pista habla del tramo y señala la pieza que dice", async () => {
    // Nivel 11: se apartan tarjetas. La segunda pista tiene que señalar una tarjeta concreta, no solo el botón.
    const cards = open(11);
    try {
      await cards.wait(() => cards.get("[data-songs]"), "el nivel 11 no abrió");
      const begin = cards.get("[data-begin]");
      if (begin) { begin.click(); await pause(40); }
      cards.get("[data-hint]")!.click();
      await pause(60);
      const first = cards.get("[data-said]")?.textContent ?? "";
      if (!/tarjeta/i.test(first)) throw Error(`la primera pista del 11 no habla de tarjetas: «${first}»`);
      cards.get("[data-hint]")!.click();
      await pause(60);
      if (!cards.doc().querySelector('[data-card][data-pointed="yes"]')) throw Error("la segunda pista del 11 no señala ninguna tarjeta");
    } finally { cards.frame.remove(); }
    // Nivel 23: se destapan piedras. La primera pista no puede hablar de tarjetas y tiene que señalar una tapada.
    const stones = open(23);
    try {
      await stones.wait(() => stones.get("[data-songs]"), "el nivel 23 no abrió");
      stones.get("[data-hint]")!.click();
      await pause(60);
      const said = stones.get("[data-said]")?.textContent ?? "";
      if (/tarjeta/i.test(said)) throw Error(`la primera pista del 23 habla de tarjetas: «${said}»`);
      if (!stones.doc().querySelector('[data-stone][data-spot="COVERED"][data-pointed="yes"]')) throw Error("la primera pista del 23 no señala ninguna piedra tapada");
    } finally { stones.frame.remove(); }
  });

  await test("3.6.7.14: cuando toca poner una nota, la pista lo dice y la enciende", async () => {
    const level = 11;
    const {frame, doc, get, wait} = open(level);
    try {
      await wait(() => get("[data-songs]"), "el nivel 11 no abrió");
      const begin = get("[data-begin]");
      if (begin) { begin.click(); await pause(40); }
      const seed = Number(get("[data-songs]")?.dataset.seed ?? 0);
      const c: SongIdeas = ideaFamily.parseCase(ideaFamily.generate(seed, level - 10));
      const away = c.cards.findIndex((_, card) => card !== c.truth);
      (await wait(() => get(`[data-card="${away}"]`), "no hay tarjeta que apartar")).click();
      await pause(60);
      get("[data-hint]")!.click();
      await pause(40);
      get("[data-hint]")!.click();
      await pause(60);
      const said = get("[data-said]")?.textContent ?? "";
      if (!/nota/i.test(said)) throw Error(`la pista no dice que hay que poner una nota: «${said}»`);
      const lit = doc().querySelector<HTMLElement>('[data-lit="yes"]');
      if (!lit) throw Error("la pista no enciende la nota que falta");
      const owner = lit.closest<HTMLElement>("[data-card]")?.dataset.card;
      if (owner !== String(c.truth)) throw Error(`la nota encendida está en la tarjeta ${owner} y la que queda es la ${c.truth}`);
    } finally { frame.remove(); }
  });

  await test("AC-194: lo que se dice se ve: dos canciones se distinguen en una piedra a la vista", async () => {
    // La pantalla dice «las piedras dicen cuál sobra»: en alguna piedra que se ve, las dos canciones tienen que diferir.
    for (const level of [11, 13, 15, 17, 19]) {
      const {frame, doc, get, wait} = open(level);
      try {
        await wait(() => get("[data-songs]"), `el nivel ${level} no abrió`);
        const begin = get("[data-begin]");
        if (begin) { begin.click(); await pause(40); }
        const notesOf = (card: number) => [...doc().querySelectorAll(`[data-card="${card}"] [data-note]`)].map(cell => Number(cell.dataset.note));
        const heard = [...doc().querySelectorAll('[data-stone][data-spot="HEARD"]')].map(stone => Number(stone.dataset.stone));
        const first = notesOf(0), second = notesOf(1);
        if (!first.length || !second.length) throw Error(`el nivel ${level} no pinta las dos canciones`);
        if (!heard.some(index => first[index] !== second[index])) {
          throw Error(`el nivel ${level} dice que las piedras dicen cuál sobra y ninguna piedra a la vista separa las dos canciones`);
        }
      } finally { frame.remove(); }
    }
  });

  await test("3.6.7.14: la tarjeta es una sola pieza y todo lo que se toca mide 44x44", async () => {
    const level = 11;
    const {frame, doc, get, wait, all} = open(level);
    try {
      await wait(() => get("[data-songs]"), "el nivel 11 no abrió");
      const begin = get("[data-begin]");
      if (begin) { begin.click(); await pause(40); }
      // La tarjeta es UN botón con las notas dentro; las notas no son botones.
      const cards = all("[data-card]");
      if (cards.length < 2) throw Error(`se esperaban dos tarjetas y hay ${cards.length}`);
      if (cards.some(card => card.tagName !== "BUTTON")) throw Error("la tarjeta no es un solo botón");
      if (doc().querySelector("[data-card] [data-note] button")) throw Error("las notas siguen siendo botones dentro de la tarjeta");
      const notes = doc().querySelectorAll("[data-card] [data-note]");
      if (notes.length < 8) throw Error(`la tarjeta no lleva sus notas dentro: ${notes.length}`);
      // Todo lo que se toca mide 44x44 o más, en los cinco tamaños y en cada estado de la pantalla.
      const measure = async (where: string) => {
        for (const [width, height] of [[1180, 820], [820, 1180], [390, 844], [320, 568], [844, 390]]) {
          frame.width = String(width);
          frame.height = String(height);
          await pause(180);
          const small = [...doc().querySelectorAll<HTMLElement>("[data-songs] button")]
            .filter(button => !button.disabled)
            .map(button => ({ label: (button.textContent ?? "").trim().slice(0, 20) || button.dataset.stone || button.dataset.piece || button.dataset.card || "?", rect: button.getBoundingClientRect() }))
            .filter(({ rect }) => rect.width < 44 || rect.height < 44);
          if (small.length) throw Error(`${where}, a ${width}x${height}: ${small.map(({ label, rect }) => `${label} ${Math.round(rect.width)}x${Math.round(rect.height)}`).join(", ")} por debajo de 44x44`);
        }
      };
      await measure("al abrir");
      // Con el selector de piedras abierto (una casilla vacía elegida).
      const empty = all("[data-stone]").find(stone => !stone.disabled && stone.dataset.spot !== "COVERED" && stone.dataset.spot !== "BROKEN");
      if (empty) { empty.click(); await pause(120); await measure("con las piedras para poner"); get("[data-stone]") && doc().querySelector<HTMLElement>("[data-submit]")!.click(); await pause(60); }
      // Y al ganar, con «Nivel siguiente» y «Otro caso» a la vista.
      const seed = Number(get("[data-songs]")?.dataset.seed ?? 0);
      const c: SongIdeas = ideaFamily.parseCase(ideaFamily.generate(seed, level - 10));
      for (const action of ideaFamily.solve(c)) {
        if (action.kind === "open") doc().querySelector<HTMLElement>(`[data-stone="${action.index}"][data-spot="COVERED"]:not([data-open])`)?.click();
        else if (action.kind === "strike" || action.kind === "unstrike") doc().querySelector<HTMLElement>(`[data-card="${action.card}"]`)?.click();
        else if (action.kind === "place") { doc().querySelector<HTMLElement>(`[data-stone="${action.index}"]`)?.click(); await pause(60); doc().querySelector<HTMLElement>(`[data-piece="${action.stone}"]`)?.click(); }
        else if (action.kind === "cannot-know") doc().querySelector<HTMLElement>("[data-cannot]")?.click();
        else if (action.kind === "submit") doc().querySelector<HTMLElement>("[data-submit]")?.click();
        await pause(60);
      }
      await wait(() => get("[data-songs]")?.dataset.won === "1", "no se ganó el nivel para medir la pantalla ganada");
      await measure("al ganar");
    } finally { frame.remove(); }
  });

  await test("AC-190: la pista dice algo, senala y suena, y no gana sola", async () => {
    const level = 23;
    const {frame, get, all, wait, press, oscillators: countOscillators} = open(level);
    try {
      await wait(() => get("[data-songs]"), "el nivel no abrio");
      const sounded = () => Number(get("[data-songs]")?.dataset.sounded ?? 0);
      const oscillators = countOscillators();
      const before = sounded();
      const hint = await wait(() => get("[data-hint]"), "no hay pista");
      // QA: la pista se toca con un dedo de verdad; sin gesto el navegador no deja sonar.
      await press(hint);
      const said = await wait(() => get("[data-said]")?.textContent, "la pista no dice nada");
      if (!said || said.length < 8) throw Error(`la pista no explica nada: «${said}»`);
      if (!frame.contentDocument!.querySelectorAll("[data-pointed='yes']").length) throw Error("la pista no senala nada en pantalla");
      if (sounded() <= before) throw Error("la pista no suena");
      if (oscillators() <= 0) throw Error("la pista no creó ni un oscilador: la pantalla está muda");
      if (get("[data-songs]")?.dataset.won === "1") throw Error("la pista gano el reto sola");
      const opened = sounded();
      const stone = all("[data-stone]").find(b => b.dataset.spot === "COVERED" && !b.dataset.open);
      if (stone) {
        const heard = oscillators();
        await press(stone);
        await pause(120);
        if (sounded() <= opened) throw Error("destapar una piedra no suena");
        if (oscillators() <= heard) throw Error("destapar una piedra no creó ningún oscilador");
      }
      if (get("[data-left]")) throw Error("la pantalla sigue diciendo cuantas tarjetas quedan");
    } finally {
      frame.remove();
    }
  });
}
