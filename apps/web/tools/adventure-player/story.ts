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
  /** AC-187: con «double», cada botón se toca dos veces y solo puede contar una. */
  taps?: "single" | "double";
  /** 3.6.4.01: cierra la pestaña a medias en este momento y retoma la partida guardada. */
  resumeAt?: string;
  /** Se llama con cada momento nuevo, antes de pedir la captura. Sirve para la hoja y para el registro. */
  onMoment?: (moment: string) => void;
};

const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));

export async function playAdventure(frame: HTMLIFrameElement, run: StoryRun, options: Options): Promise<readonly string[]> {
  const {capture, stepTimeout, onMoment, taps = "single", resumeAt} = options;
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

  /** Un toque, o dos seguidos como un dedo impaciente: el segundo no puede contar. */
  async function tap(element: HTMLElement) {
    element.click();
    if (taps !== "double") return;
    await sleep(16);
    element.click();
    await sleep(16);
  }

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
      await tap(next);
      await wait(() => get("[data-dialogue-text]")?.textContent !== was || !get("[data-dialogue-next]"), "la frase no avanzó");
    }
  };
  const choose = async (text: string) => {
    const button = await wait(() => all("[data-choice]").find(b => b.textContent?.includes(text)), `no hay opción «${text}»`);
    fits(button, text);
    if (get("[data-stone]")) clear(button);
    await tap(button);
  };
  const go = async (id: string) => {
    await listen();
    await tap(await wait(() => get(`[data-target][data-spot-id="${id}"]`), `no hay camino a ${id}`));
    await wait(() => get("[data-dialogue-next]") || get("[data-choice]") || get("[data-stone]") || get(".world-map"), `no llegó a ${id}`);
  };
  const place = async (index: number, note: number) => {
    await tap(stone(index));
    await tap(await wait(() => get(`[data-piece="${note}"]`), "no hay luces que poner"));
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
  await tap(stone(4));
  await listen();
  await tap(await wait(() => get('[data-piece="1"]'), "no hay luces en el ejemplo"));
  await wait(() => get("[data-dialogue-text]")?.textContent?.includes("Casi") || null, "el fallo del ejemplo no se explicó");
  await shot("ejemplo-fallo");
  await listen();
  await tap(await wait(() => get('[data-piece="2"]'), "no deja volver a probar"));
  for (let guard = 0; guard < 20 && beat() !== "baldosas-ideas"; guard++) {
    const advance = get("[data-dialogue-next]");
    if (advance) await tap(advance); else await sleep(60);
  }
  if (beat() !== "baldosas-ideas") throw Error("el ejemplo no lleva al reto");
  await listen();
  await shot("reto-ideas");
  await tap(stone(0));
  await wait(() => get("[data-dialogue-text]")?.textContent?.includes("lo mismo") || null, "la piedra que no ayuda no se explicó");
  await listen();
  await tap(stone(3));
  await choose("Max");
  await wait(() => beat() === "baldosas-luces", "la piedra no despejó la duda");
  await listen();
  // Una luz se puede cambiar o quitar antes de probar la fila.
  await place(4, 3);
  await tap(stone(4));
  await wait(() => stone(4).dataset.mark === "ask", "la luz no se puede elegir");
  await tap(stone(4));
  await wait(() => !stone(4).dataset.note, "la luz puesta no se puede quitar");
  await place(4, 3);
  await place(5, 3);
  // La forma de cambiar una luz también se dice con palabras.
  await choose("Cambiar");
  await tap(stone(5));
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
  // 3.6.4.01: cerrar a medias y retomar. Se recarga la pestaña como quien cierra el navegador:
  // la partida guardada tiene que devolver al mismo momento, no al principio.
  if (resumeAt) {
    const at = beat();
    await wait(() => beat() === resumeAt, `no se llegó a ${resumeAt} para cerrar (${at})`);
    frame.contentWindow!.location.reload();
    await wait(() => get("[data-beat]"), "no volvió a abrir al retomar", 30_000);
    await wait(() => beat() === at, `al retomar volvió a ${beat()} y no a ${at}`);
    await shot("retomada");
  }
  await go("losa");
  await listen();
  await wait(() => {
    const r = get(`[data-cast="${hero}"]`)!.getBoundingClientRect();
    return r.left > -r.width * .2 && r.right < width + r.width * .2;
  }, "el héroe se sale de la pantalla mientras habla la losa");
  // Salir pregunta antes, y quedarse no pierde nada.
  await tap(get(".torre-bar .torre-paper")!);
  await tap(await wait(() => all("[data-stay]")[0], "salir no pregunta"));
  await wait(() => !get("[data-stay]"), "no deja quedarse");
  await shot("salir-pregunta");
  await choose("respuesta lista");
  await listen();
  if (beat() !== "mesa-ideas" || all("[data-copied]").length !== 3) throw Error("La respuesta lista no está en la mesa");
  await shot("mesa-ideas");
  await tap(stone(4));
  await wait(() => get("[data-dialogue-text]")?.textContent?.includes("sin saberlo") || null, "la piedra donde los dos coinciden no se explicó");
  await listen();
  await tap(stone(3));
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
  await tap(await wait(() => get('[data-world-place="jardines"] button') ?? all("[data-world-destination]")[0], "no hay camino a los jardines"));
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
  const wait = async <T>(read: () => T | null | undefined | false, what: string, budget = stepTimeout): Promise<T> => {
    const deadline = performance.now() + budget;
    do {
      const value = read();
      if (value) return value;
      await sleep(20);
    } while (performance.now() < deadline);
    throw Error(`${slug}: ${what}`);
  };
  // Abrir la página incluye una compilación local en frío; un arranque lento no es un fallo del juego.
  await wait(() => get("[data-dialogue-next]"), "la aventura no abrió", 30_000);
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

/**
 * 3.6.4.01 · partida guardada: abrir, cerrar a medias y retomar.
 * Se recarga la pestaña como quien cierra el navegador; la partida tiene que devolver al mismo
 * momento y seguir viva, no empezar de cero.
 */
export async function playSavedGame(frame: HTMLIFrameElement, run: StoryRun, options: Options): Promise<readonly string[]> {
  const {stepTimeout} = options;
  const {hero, width, height} = run;
  const slug = `guardada-${hero}-${width}x${height}`;
  const doc = () => frame.contentDocument!;
  const get = (selector: string) => doc().querySelector<HTMLElement>(selector);
  const beat = () => get("[data-beat]")?.dataset.beat ?? "";
  const phrase = () => get("[data-dialogue-text]")?.textContent ?? "";
  const done: string[] = [];
  const wait = async <T>(read: () => T | null | undefined | false, what: string, budget = stepTimeout): Promise<T> => {
    const deadline = performance.now() + budget;
    do {
      const value = read();
      if (value) return value;
      await sleep(20);
    } while (performance.now() < deadline);
    throw Error(`${slug} · ${beat() || "sin momento"}: ${what}`);
  };
  const tap = async (element: HTMLElement) => { element.click(); await sleep(16); };

  await wait(() => get("[data-dialogue-next]"), "la aventura no abrió", 30_000);
  // La partida puede traer su propio punto: se juega un poco y se cierra donde se esté.
  for (let guard = 0; guard < 8; guard++) {
    const next = get("[data-dialogue-next]");
    if (!next) break;
    await tap(next);
    await sleep(60);
  }
  const at = await wait(() => beat(), "el momento no tiene nombre");
  const targets = () => [...doc().querySelectorAll<HTMLElement>("[data-target][data-spot-id]")].map(b => b.dataset.spotId).join("|");
  const walking = targets();
  done.push(`abrir y jugar hasta ${at}`);

  frame.contentWindow!.location.reload();
  await wait(() => get("[data-beat]"), "no volvió a abrir al retomar", 30_000);
  await wait(() => beat() === at, `al retomar volvió a ${beat()} y no a ${at}`);
  if (targets() !== walking) throw Error(`al retomar los destinos cambiaron: «${walking}» → «${targets()}»`);
  done.push("cerrar y retomar en el mismo momento");

  // Y sigue viva: el mismo botón que había antes vuelve a avanzar.
  const next = get("[data-dialogue-next]") ?? get("[data-target][data-spot-id]");
  if (!next) throw Error("al retomar no hay nada que tocar");
  const was = phrase();
  await tap(next);
  await wait(() => phrase() !== was || targets() !== walking || beat() !== at, "al retomar la partida no avanza");
  done.push("seguir jugando");
  return done;
}
