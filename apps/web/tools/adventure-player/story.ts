/**
 * 3.6.4.01 · segundo corte: la aventura entera por la pantalla, con diálogos y retos.
 *
 * El primer corte recorre el tramo a pie (player.ts). Este añade lo que faltaba según el WBS:
 * diálogos, ejemplo guiado, reto con fallo y con pista, y salir a medias. Una captura por momento,
 * a los cuatro tamaños y con los dos héroes. No cambia la aplicación: solo la toca como un niño.
 */
export type StoryRun = {
  hero: "max" | "nova";
  width: number;
  height: number;
};

type Options = {
  capture: boolean;
  stepTimeout: number;
  /** Se llama con cada momento nuevo, antes de pedir la captura. Sirve para la hoja y para el registro. */
  onMoment?: (moment: string) => void;
};

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

export async function playAdventure(frame: HTMLIFrameElement, run: StoryRun, options: Options): Promise<readonly string[]> {
  const {capture, stepTimeout, onMoment} = options;
  const {hero, width, height} = run;
  const slug = `story-${hero}-${width}x${height}`;
  const doc = () => frame.contentDocument!;
  const get = (selector: string) => doc().querySelector<HTMLElement>(selector);
  const all = (selector: string) => [...doc().querySelectorAll<HTMLButtonElement>(selector)];
  const beat = () => get("[data-beat]")?.dataset.beat ?? "";
  const moments: string[] = [];
  const seen = new Set<string>();

  const wait = async <T>(read: () => T | null | undefined | false, what: string, budget = stepTimeout): Promise<T> => {
    const deadline = performance.now() + budget;
    do {
      const value = read();
      if (value) return value;
      await sleep(20);
    } while (performance.now() < deadline);
    throw Error(`${slug} · ${beat() || "sin momento"}: ${what}`);
  };

  /** Una captura por momento: el nombre no se repite dentro de la misma pasada. */
  async function shot(moment: string) {
    if (!capture || seen.has(moment)) return;
    seen.add(moment);
    const name = `${slug}-${String(seen.size).padStart(2, "0")}-${moment}`;
    moments.push(name);
    onMoment?.(name);
    await Promise.all([doc().fonts.ready, ...Array.from(get("[data-beat]")?.querySelectorAll("img") ?? [], img => img.decode())]);
    const root = doc().documentElement;
    root.setAttribute("data-test-capture", name);
    await wait(() => !root.hasAttribute("data-test-capture"), `Chrome no confirmó la captura ${name}`);
  }

  const stone = (index: number) => all(beat() === "mesa-luces" ? "[data-ours]" : "[data-stone]")[index]!;
  const fits = (element: Element, what: string) => {
    const r = element.getBoundingClientRect();
    if (r.left < -1 || r.right > width + 1 || r.top < 0 || r.bottom > height + 1) {
      throw Error(`${beat()}: ${what} se sale de la pantalla ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`);
    }
  };
  /** El bocadillo se mide cuando el navegador lo ha pintado. */
  const settled = async (check: () => void) => {
    for (let i = 0; ; i++) {
      try {
        check();
        return;
      } catch (error) {
        if (i > 25) throw error;
        await sleep(20);
      }
    }
  };
  const clear = (box: Element) => {
    const p = box.getBoundingClientRect();
    for (const target of all("[data-stone],[data-ours]")) {
      const r = target.getBoundingClientRect();
      const x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2;
      for (const [dx, dy] of [[-21.5, 0], [21.5, 0], [0, -21.5], [0, 21.5]] as const) {
        if (doc().elementFromPoint(x + dx, y + dy)?.closest("button") !== target) throw Error("Una piedra mide menos que un dedo");
      }
      if (p.top < r.bottom - 2 && p.bottom > r.top && p.left < r.right && p.right > r.left) throw Error(`${beat()}: los mandos tapan una piedra`);
    }
  };
  /** Escucha cada frase hasta que el niño tiene algo que hacer. */
  const listen = async () => {
    for (;;) {
      await wait(() => get("[data-dialogue-next]") || get("[data-choice]") || get("[data-target]") || get("[data-piece]")
        || get("[data-stone][data-ask]") || get("[data-world-destination]") || get("[data-chapter-end]"), "nada que hacer");
      const next = get("[data-dialogue-next]");
      if (!next) {
        await shot(beat() || "sin-momento");
        return;
      }
      await settled(() => fits(get("[data-dialogue-panel]")!, "el bocadillo"));
      if (get("[data-stone]")) clear(get("[data-dialogue-panel]")!);
      const was = get("[data-dialogue-text]")?.textContent;
      next.click();
      await wait(() => get("[data-dialogue-text]")?.textContent !== was || !get("[data-dialogue-next]"), "la frase no avanzó");
    }
  };
  const choose = async (text: string) => {
    const button = await wait(() => all("[data-choice]").find(b => b.textContent?.includes(text)), `no hay opción «${text}»`);
    fits(button, text);
    if (get("[data-stone]")) clear(button);
    button.click();
  };
  const go = async (id: string) => {
    await listen();
    (await wait(() => get(`[data-target][data-spot-id="${id}"]`), `no hay camino a ${id}`)).click();
    await wait(() => get("[data-dialogue-next]") || get("[data-choice]") || get("[data-stone]") || get(".world-map"), `no llegó a ${id}`);
  };
  const place = async (index: number, note: number) => {
    stone(index).click();
    (await wait(() => get(`[data-piece="${note}"]`), "no hay luces que poner")).click();
    await wait(() => stone(index).dataset.note === String(note), "la luz no se colocó");
  };

  // Abrir la página incluye una compilación local en frío; un arranque lento no es un callejón sin salida.
  await wait(() => get("[data-dialogue-next]"), "la aventura no abrió", 30_000);
  await shot(beat() || "apertura");
  await go("carta");
  await go("baldosas");
  await listen();
  await choose("enséñame");
  await listen();
  await shot("ejemplo-ofrecido");
  stone(4).click();
  await listen();
  (await wait(() => get('[data-piece="1"]'), "no hay luces en el ejemplo")).click();
  await wait(() => get("[data-dialogue-text]")?.textContent?.includes("Casi") || null, "el fallo del ejemplo no se explicó");
  await shot("ejemplo-fallo");
  await listen();
  (await wait(() => get('[data-piece="2"]'), "no deja volver a probar")).click();
  await wait(() => beat() === "baldosas-ideas" || (get("[data-dialogue-next]")?.click(), null), "el ejemplo no lleva al reto");
  await listen();
  await shot("reto-ideas");
  stone(0).click();
  await wait(() => get("[data-dialogue-text]")?.textContent?.includes("lo mismo") || null, "la piedra que no ayuda no se explicó");
  await listen();
  stone(3).click();
  await choose("Max");
  await wait(() => beat() === "baldosas-luces", "la piedra no despejó la duda");
  await listen();
  // Una luz se puede cambiar o quitar antes de probar la fila.
  await place(4, 3);
  stone(4).click();
  await wait(() => stone(4).dataset.mark === "ask", "la luz no se puede elegir");
  stone(4).click();
  await wait(() => !stone(4).dataset.note, "la luz puesta no se puede quitar");
  await place(4, 3);
  await place(5, 3);
  // La forma de cambiar una luz también se dice con palabras.
  await choose("Cambiar");
  stone(5).click();
  await wait(() => !stone(5).dataset.note, "la luz no se quitó");
  await place(5, 3);
  await choose("Encender");
  await wait(() => get("[data-dialogue-text]")?.textContent?.includes("Casi") || null, "la fila equivocada no se explicó");
  if (stone(4).dataset.note !== "3") throw Error("La luz que falló desaparece antes de explicarse");
  await shot("reto-fallo");
  await listen();
  if (stone(5).dataset.note !== "3") throw Error("Se perdió una luz acertada con la equivocada");
  await choose("Pista");
  await listen();
  await shot("reto-pista");
  await place(4, 2);
  await choose("Encender");
  await wait(() => beat() === "piedra-despierta", "la primera canción no terminó");
  await shot("piedra-despierta");
  await go("losa");
  await listen();
  await wait(() => {
    const r = get(`[data-cast="${hero}"]`)!.getBoundingClientRect();
    return r.left > -r.width * .2 && r.right < width + r.width * .2;
  }, "el héroe se sale de la pantalla mientras habla la losa");
  // Salir pregunta antes, y quedarse no pierde nada.
  get(".torre-bar .torre-paper")!.click();
  (await wait(() => all("[data-stay]")[0], "salir no pregunta")).click();
  await wait(() => !get("[data-stay]"), "no deja quedarse");
  await shot("salir-pregunta");
  await choose("respuesta lista");
  await listen();
  if (beat() !== "mesa-ideas" || all("[data-copied]").length !== 3) throw Error("La respuesta lista no está en la mesa");
  await shot("mesa-ideas");
  stone(4).click();
  await wait(() => get("[data-dialogue-text]")?.textContent?.includes("sin saberlo") || null, "la piedra donde los dos coinciden no se explicó");
  await listen();
  stone(3).click();
  await choose("Max");
  await wait(() => beat() === "mesa-luces", "no se encontró el espejo");
  if (all("[data-copied]").length) throw Error("La respuesta desmentida se queda en la mesa");
  await listen();
  for (const [index, note] of [[4, 2], [5, 1]] as const) if (!stone(index).dataset.note) await place(index, note);
  await choose("Encender");
  await listen();
  const order = () => all("[data-choice]").map(b => b.textContent).join("|");
  const asked = await wait(() => all("[data-choice]").length === 3 && order(), "no hay pregunta para enseñar");
  await shot("ensenar");
  await choose("la que más brillaba");
  await listen();
  if (order() !== asked) throw Error("Las razones se mueven mientras el niño piensa");
  await choose("cosas distintas");
  await wait(() => get('[data-gain="syn"]')?.textContent === "+10 Syn" || null, "no se ve la energía recién ganada");
  await wait(() => get("[data-bond]"), "falta el hilo de Syn");
  await go("camino");
  await listen();
  fits(get(".torre-goal")!, "la meta");
  fits(await wait(() => get('[data-world-place="jardines"] button'), "los jardines no están en el mapa"), "el camino a los jardines");
  await shot("mapa");
  (await wait(() => get('[data-world-place="jardines"] button') ?? all("[data-world-destination]")[0], "no hay camino a los jardines")).click();
  await wait(() => beat() === "jardines-llegada", "el mapa no llevó a los jardines");
  await shot("jardines-llegada");
  await go("plantas");
  await go("dibujos");
  await listen();
  await shot("jardines-dibujos");
  await choose("Ponernos");
  await listen();
  const end = await wait(() => get("[data-chapter-end]"), "no hay cierre");
  fits(end.firstElementChild!, "el cierre");
  await shot("cierre");
  const points = all(".torre-points dd").map(d => Number(d.textContent));
  if (points.some(p => !(p > 0))) throw Error(`No se ganó energía: ${points}`);
  return moments;
}

/** Tocar sin parar no puede saltarse una frase: cada toque avanza una y solo una. */
export async function playRapidTaps(frame: HTMLIFrameElement, run: StoryRun, options: Options): Promise<void> {
  const {stepTimeout} = options;
  const {hero, width, height} = run;
  const slug = `rapid-${hero}-${width}x${height}`;
  const get = (selector: string) => frame.contentDocument?.querySelector<HTMLElement>(selector);
  const wait = async <T>(read: () => T | null | undefined | false, what: string): Promise<T> => {
    const deadline = performance.now() + stepTimeout;
    do {
      const value = read();
      if (value) return value;
      await sleep(20);
    } while (performance.now() < deadline);
    throw Error(`${slug}: ${what}`);
  };
  await wait(() => get("[data-dialogue-next]"), "la aventura no abrió");
  for (let press = 0; press < 6; press++) {
    const before = get("[data-dialogue-text]")?.textContent;
    const next = get("[data-dialogue-next]");
    if (!next) break;
    // Dos toques seguidos, sin esperar entre ellos, como un dedo impaciente.
    next.click();
    get("[data-dialogue-next]")?.click();
    await wait(() => get("[data-dialogue-text]")?.textContent !== before || !get("[data-dialogue-next]"), "el toque rápido no avanzó la frase");
    if (get("[data-target]") && get("[data-dialogue-next]")) throw Error("Un toque de más saltó el momento de caminar");
  }
}
