import { StoryScriptSchema, type Line, type Speaker } from "@sylzei/content-schemas";

/**
 * Aventura 1 · «El patrón que cambió» (Libro II, cap. 22) y comienzo de «La semilla
 * impaciente» (cap. 23). El número de cada frase es el de su grabación en
 * public/assets/voice/es.
 */
const n3 = (n: number) => String(n).padStart(3, "0");
type Extra = Partial<Pick<Line, "onlyFor" | "onNote" | "show">>;
/** Frase que dice el héroe elegido (o su compañero): Nova la grabó con `n` y Max con `n + 1`. */
const pair = (who: Speaker) => (n: number, text: string, x: Extra = {}): Line => ({ who, text, voice: { nova: `nova_n${n3(n)}`, max: `max_m${n3(n + 1)}` }, ...x });
const hero = pair("hero"), buddy = pair("buddy");
const max = (n: number, text: string, x: Extra = {}): Line => ({ who: "max", text, voice: `max_m${n3(n)}`, ...x });
const pixel = (n: number, text: string, x: Extra = {}): Line => ({ who: "pixel", text, voice: `pixel_p${n3(n)}`, ...x });
const slab = (n: number, text: string, x: Extra = {}): Line => ({ who: "static", text, voice: `static_l${n3(n)}`, ...x });

const REPEATS = [1, 2, 3, 1, 2, 3], CLIMBS = [1, 2, 3, 4, 5, 6], MIRROR = [1, 2, 3, 3, 2, 1];
const merit = (key: string) => `merit.torre.${key}`;
// En los retos pregunta Max, que es quien propone una de las ideas: así solo hablan dos.
const LOOK = {
  agreeHeard: max(21, "Aquí las dos ideas dicen lo mismo. No nos ayuda."),
  seen: max(23, "Esa ya la hemos visto."),
  predict: max(25, "Antes de mirar: ¿qué crees que saldrá?"),
  retry: [max(182, "Hay 2. Pero las dos ideas decían 2. ¡Seguimos sin saberlo!"), max(96, "Busca una donde digan cosas distintas.")],
};
const CHOOSE = max(94, "¿Qué piedra nos dirá qué idea es buena? ¡Destápala!");
const FILL = hero(97, "Elige la luz que falta en cada hueco.");
const MISS = hero(29, "Casi. La luz se ha parado aquí. Mira otra vez el principio.");

export const TORRE = StoryScriptSchema.parse({
  id: "adv.torre.pattern",
  contentVersion: "1.0.0",
  title: "El patrón que cambió",
  bookChapter: 22,
  start: "llegada",
  beats: [
    { id: "llegada", place: "torre", kind: "TALK", next: "patio", lines: [
      { who: "hero", onlyFor: "nova", text: "¡La Torre Logizei! Mira, las baldosas brillan… pero solo tres.", voice: "nova_n000" },
      { who: "hero", onlyFor: "max", text: "La Torre Logizei. Seis baldosas, y solo tres encendidas.", voice: "max_m003" },
    ] },
    { id: "patio", place: "torre", kind: "WALK", spots: [
      { id: "carta", label: "Un mensaje", at: [50.5, 60], stand: [53, 83],
        goal: hero(89, "Toca el mensaje que brilla para ir hasta él."), award: { kind: "DISCOVER", meritKey: merit("mensaje") },
        lines: [hero(4, "«Desde los Jardines Naturzei: la conexión está cortada. ¿Alguien nos oye?»"), hero(6, "Hay que volver a encenderla.")] },
      { id: "baldosas", label: "Las baldosas", at: [36, 70], stand: [51, 94], goal: hero(91, "Ahora, ve a las baldosas."), next: "idea-de-max" },
      { id: "mesa", label: "Una mesa con huecos", at: [17, 52], stand: [31, 86], optional: true,
        lines: [hero(8, "Una mesa con huecos vacíos. Todavía no sé para qué sirve.")] },
      // Lo que dice depende de los puntos: `knockDoor(PUERTA, …)`.
      { id: "puerta", label: "La puerta", at: [51.3, 45], stand: [57, 64], optional: true, activity: "TRIAL" },
    ] },
    { id: "idea-de-max", place: "torre", kind: "TALK", next: "idea-de-pixel",
      lines: [max(10, "Una, dos, tres ramas. ¡Ahora vienen cuatro!", { show: CLIMBS })] },
    { id: "idea-de-pixel", place: "torre", kind: "TALK", next: "ejemplo", lines: [
      pixel(11, "¡Esperad! O vuelve a empezar, como una canción: un, dos, tres.", { show: REPEATS }),
      hero(12, "Las dos ideas encajan con lo que vemos. ¿Me ayudas a mirar de cerca?"),
    ] },
    { id: "ejemplo", place: "baldosas", kind: "EXAMPLE", song: { notes: [1, 2, 1, 2, 1, 2], heard: 4 }, next: "baldosas-ideas", say: {
      offer: pixel(72, "Primero, una fácil. ¿Te enseño?"),
      listen: pixel(73, "Escucha la canción."),
      question: pixel(74, "Un, dos, un, dos. ¿Qué viene ahora?"),
      ideaA: pixel(75, "Una idea: viene un uno."),
      ideaB: pixel(76, "Otra idea: viene un tres."),
      look: pixel(77, "Aquí las ideas no dicen lo mismo. Toca esa piedra y lo sabremos."),
      answer: pixel(78, "¡Un uno! Gana la primera idea. Ahora pon tú la última."),
      miss: pixel(79, "Casi. Escúchala otra vez."),
      summary: pixel(80, "¡Eso es! Escuchas, buscas dónde no están de acuerdo, y miras."),
      onwards: pixel(81, "Ahora, la canción de la Torre."),
    } },
    { id: "baldosas-ideas", place: "baldosas", kind: "IDEAS", goal: CHOOSE, notes: REPEATS, heard: 3, say: LOOK,
      ideas: [
        { line: max(191, "La mía: cuatro, cinco, seis."), notes: CLIMBS },
        { line: pixel(192, "La mía: un, dos, tres… un, dos, tres."), notes: REPEATS },
      ],
      done: [
        max(26, "¡Una! Entonces tu idea era mejor que la mía.", { onNote: 1 }), max(201, "¡Dos! Entonces tu idea era mejor que la mía.", { onNote: 2 }),
        max(202, "¡Tres! Entonces tu idea era mejor que la mía.", { onNote: 3 }), pixel(27, "Para estas baldosas.")],
      award: { kind: "RECOGNIZE", meritKey: merit("baldosas_ideas") }, next: "baldosas-luces" },
    { id: "baldosas-luces", place: "baldosas", kind: "BUILD", goal: FILL, notes: REPEATS, heard: 3, firstMiss: MISS,
      hints: [pixel(193, "Cántala conmigo: un, dos, tres… ¡y otra vez!", { show: REPEATS })],
      done: [pixel(31, "¡Suena como una canción!")],
      award: { kind: "BUILD", meritKey: merit("baldosas_luces") }, next: "piedra-despierta" },
    { id: "piedra-despierta", place: "torre", kind: "TALK", next: "piedra",
      lines: [hero(32, "Esa piedra estaba apagada. ¿Quién la ha encendido?")] },
    { id: "piedra", place: "torre", kind: "WALK", spots: [
      { id: "losa", label: "¿Quién habla?", at: [78, 57], stand: [64, 83], goal: hero(99, "Acércate a la piedra encendida."), next: "oferta" },
    ] },
    { id: "oferta", place: "torre", kind: "TALK", next: "oferta-decide",
      lines: [slab(34, "¿Los Jardines? El camino se abre en la mesa de piedra. Ya tengo la respuesta.")] },
    { id: "oferta-decide", place: "torre", kind: "CHOICE",
      ask: slab(35, "1 · 2 · 3 · 1 · 2 · 3. No hace falta que lo compruebes.", { show: REPEATS }),
      options: [
        { text: "Usar la respuesta lista", tempting: true, next: "respuesta-lista" },
        // Copiar no quita nada; pararse a comprobar sí da.
        { text: "Mirar la mesa primero", lines: [hero(36, "Gracias, pero prefiero mirar.")], award: { kind: "DISCOVER", meritKey: merit("prefiero_mirar") }, next: "mesa-ideas" },
      ] },
    { id: "respuesta-lista", place: "mesa", kind: "TALK", next: "mesa-ideas", lines: [
      hero(14, "La pantalla ya ha puesto las luces. ¡Qué rápido!", { show: REPEATS }),
      // Nadie dice aquí si vale: las luces siguen puestas hasta que se destapa la piedra que las desmiente.
    ] },
    { id: "mesa-ideas", place: "mesa", kind: "IDEAS", goal: CHOOSE, notes: MIRROR, heard: 3, say: LOOK,
      ideas: [
        { line: slab(18, "Un, dos, tres. Un, dos, tres. No hace falta mirar."), notes: REPEATS },
        { line: max(19, "¿Y si es un espejo? Tres, dos, uno."), notes: MIRROR },
      ],
      done: [max(188, "¡Una! Es un espejo.", { onNote: 1 }), max(190, "¡Tres! Es un espejo.", { onNote: 3 }), max(28, "La pantalla estaba muy segura. Pero no había mirado.")],
      award: { kind: "RECOGNIZE", meritKey: merit("mesa_ideas") }, next: "mesa-luces" },
    { id: "mesa-luces", place: "mesa", kind: "BUILD", goal: FILL, notes: MIRROR, heard: 3, firstMiss: MISS,
      hints: [max(194, "Dobla la fila por la mitad: el tres toca con el tres.")],
      award: { kind: "BUILD", meritKey: merit("mesa_luces") }, next: "pregunta-del-heroe" },
    { id: "pregunta-del-heroe", place: "torre", kind: "TALK", next: "ensenar",
      lines: [hero(38, "Oye, tú que estás al otro lado. Hay algo que quiero entender bien.")] },
    { id: "ensenar", place: "torre", kind: "TEACH", ask: hero(40, "¿Por qué destapamos justo esa piedra y no otra?"), answer: 0,
      options: [
        { text: "Porque ahí las dos ideas decían cosas distintas" },
        { text: "Porque era la que más brillaba", reply: hero(44, "Pero brillar no nos dice cuál de las dos ideas vale…") },
        { text: "Porque en todas ponía lo mismo", reply: hero(42, "Si todas dicen lo mismo, no sabríamos quién acierta…") },
      ],
      done: [hero(46, "¡Eso es! Ahora sé explicarlo yo también."), hero(48, "Cuando pensamos juntos, algo nos une. Se llama Syn.")],
      award: { kind: "TEACH", meritKey: merit("ensenar") }, next: "mapa-incompleto" },
    { id: "mapa-incompleto", place: "torre", kind: "TALK", opens: ["jardines"], next: "salida", lines: [
      hero(50, "Qué raro. El mapa de la pantalla dice que está completo…"),
      max(52, "…pero no sale el camino que acabamos de abrir."),
    ] },
    { id: "salida", place: "torre", kind: "WALK", spots: [
      { id: "camino", label: "A los Jardines", at: [95, 72], stand: [97, 76], goal: hero(101, "El camino está abierto. Sal por la derecha."), next: "mapa" },
      { id: "canciones", label: "La canción de las piedras", at: [17, 52], stand: [31, 86], optional: true, activity: "SONGS" },
    ] },
    { id: "mapa", place: "mapa", kind: "WALK", spots: [
      { id: "jardines", label: "Jardines Naturzei", at: [32.5, 59.5], stand: [36.27, 60.3], goal: hero(107, "La niebla se ha ido. Toca los Jardines."), next: "jardines-llegada" },
    ] },
    { id: "jardines-llegada", place: "jardines", kind: "TALK", next: "jardines-paseo",
      lines: [hero(53, "Jungla a un lado y campo seco al otro. ¡Y seis plantas iguales!")] },
    { id: "jardines-paseo", place: "jardines", kind: "WALK", spots: [
      { id: "plantas", label: "Las seis plantas", at: [46, 50], stand: [48, 82], goal: hero(115, "Mira las seis plantas de cerca."),
        award: { kind: "DISCOVER", meritKey: merit("seis_plantas") },
        lines: [hero(55, "Una mira hacia otro lado. ¿Habrá sido la luz? ¿El agua?"), buddy(57, "Si cambiamos todo a la vez, no lo sabremos nunca.")] },
      { id: "dibujos", label: "Los dibujos", at: [61, 57], stand: [61, 78], goal: hero(117, "Ahora, mira los dibujos."),
        lines: [hero(59, "Alguien dibuja las plantas cada día. Son originales.")], next: "sombras" },
    ] },
    { id: "sombras", place: "jardines", kind: "TALK", next: "sombras-decide",
      lines: [hero(203, "¡Mira! Unas sombras tapan los dibujos con copias iguales."), { who: "nulls", text: "La respuesta está disponible.", voice: "nulls_n061" }] },
    { id: "sombras-decide", place: "jardines", kind: "CHOICE", ask: hero(62, "Quieren cambiar los dibujos por otros. ¿Qué hacemos?"), options: [
      { text: "Ponernos delante", lines: [hero(64, "Estos no se van a sustituir.")], next: "cual-era-la-pregunta" },
      { text: "Hacerles una pregunta", next: "cual-era-la-pregunta" },
    ] },
    { id: "cual-era-la-pregunta", place: "jardines", kind: "TALK", award: { kind: "DISCOVER", meritKey: merit("una_sombra_mira") }, next: "despedida",
      lines: [hero(66, "¿Y cuál era la pregunta?"), buddy(68, "Mira. Uno se ha parado a mirar una planta.")] },
    { id: "despedida", place: "jardines", kind: "TALK", next: "fin", lines: [hero(70, "No parecía malo. Parecía… apagado.")] },
    { id: "fin", place: "jardines", kind: "END", hook: hero(119, "Continuará en «La semilla impaciente».") },
  ],
});
