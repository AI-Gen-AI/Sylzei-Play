import { StoryScriptSchema, type Line, type Speaker } from "@sylzei/content-schemas";

/**
 * Biblioteca · «El cuento de las seis páginas» (WBS 2.6.1.02).
 * Guion aprobado por Presidencia el 28/12/2026 en `docs/specs/v0.7/biblioteca-guion.md`.
 * Los textos son los de la tabla, palabra por palabra: no se añade ni se recorta nada.
 *
 * VOCES PENDIENTES DE GRABAR. Estas frases todavía no están grabadas, así que sus
 * identificadores viven en un bloque reservado (401 en adelante) que nadie usaba:
 * se comprueba en `apps/web/tests/biblioteca-guion.test.ts`. La zona no declara
 * ninguna grabación para ellas, que es válido: la frase sigue teniendo texto y se lee.
 * Quien grabe rellena ese bloque sin tocar este archivo.
 */
const n3 = (n: number) => String(n).padStart(3, "0");
/** Frase del héroe elegido o de su compañero: Nova la graba con `n` y Max con `n + 1`. */
const pair = (who: Speaker) => (n: number, text: string): Line => ({
  who, text, voice: { nova: `nova_n${n3(n)}`, max: `max_m${n3(n + 1)}` },
});
const hero = pair("hero"), buddy = pair("buddy");

export const BIBLIOTECA_STORY = StoryScriptSchema.parse({
  id: "adv.biblioteca.cuento",
  contentVersion: "1.0.0",
  title: "El cuento de las seis páginas",
  bookChapter: 24,
  start: "llegada",
  beats: [
    { id: "llegada", place: "biblioteca", kind: "TALK", next: "sala", lines: [
      hero(401, "¡La Biblioteca! Y ese es su árbol pequeño."),
      buddy(403, "Tiene las seis ramas apagadas."),
    ] },
    { id: "sala", place: "biblioteca", kind: "WALK", spots: [
      // Las posiciones son de la zona en gris: las cambia el carril de arte, no el guion.
      { id: "nota", label: "La nota del atril", at: [30, 50], stand: [34, 62],
        goal: hero(405, "Toca la nota que hay en el atril."),
        lines: [
          hero(407, "«Esta tarde hay cuento. Pero sus seis páginas están por las mesas. ¿Las traéis?»"),
          hero(409, "Hay que traer las seis páginas."),
        ] },
      { id: "arbol", label: "El árbol pequeño", at: [50, 28], stand: [52, 50], optional: true,
        lines: [buddy(411, "Seis ramas y seis páginas. ¡No puede ser casualidad!")] },
      { id: "carrito", label: "El carrito", at: [62, 55], stand: [66, 68], next: "carrito",
        goal: hero(413, "Ahora, ve al carrito.") },
    ] },
    { id: "carrito", place: "biblioteca", kind: "TALK", next: "pagina-1", lines: [
      buddy(415, "Hola, carrito. ¿Nos ayudas?"),
      hero(417, "Ha pitado, pero no se mueve. Creo que espera órdenes."),
    ] },
    { id: "pagina-1", place: "biblioteca", kind: "CHALLENGE", familyId: "routes", caseId: "biblioteca.1",
      goal: hero(419, "Pon las flechas y suelta el carrito."),
      miss: hero(421, "Se ha quedado corto. Cada flecha es un paso."),
      hints: [buddy(423, "Cuenta las casillas con el dedo.")],
      done: [hero(425, "¡La primera página! Y mira el árbol: una rama encendida.")], next: "pagina-2" },
    { id: "pagina-2", place: "biblioteca", kind: "CHALLENGE", familyId: "routes", caseId: "biblioteca.2",
      goal: buddy(427, "Hay una caja en medio. Busca otro camino."),
      miss: buddy(429, "Ha hecho justo lo que le hemos dicho."),
      hints: [hero(431, "Girar no lo mueve de sitio. Después hay que avanzar.")],
      done: [buddy(433, "¡Dos! En el dibujo empieza a verse un camino.")], next: "pagina-3" },
    { id: "pagina-3", place: "biblioteca", kind: "CHALLENGE", familyId: "routes", caseId: "biblioteca.3",
      goal: buddy(435, "Estas flechas las he puesto yo y no llega. ¿Me ayudas?"),
      miss: buddy(437, "Se para en una flecha, pero quizá el fallo está antes."),
      hints: [hero(439, "Ve una a una. ¿En cuál se aparta del camino?")],
      done: [buddy(441, "¡Solo había que cambiar una! Las demás estaban bien.")], next: "pagina-4" },
    { id: "pagina-4", place: "biblioteca", kind: "CHALLENGE", familyId: "routes", caseId: "biblioteca.4",
      goal: hero(443, "Misma mesa, pero el carrito mira hacia otro lado."),
      miss: hero(445, "Antes de moverlo, mira adónde apunta."),
      hints: [buddy(447, "Ponte en su sitio. ¿Qué tienes delante?")],
      done: [hero(449, "¡Cuatro! El mismo sitio pedía otras flechas.")], next: "flechas-de-nadie" },
    { id: "flechas-de-nadie", place: "biblioteca", kind: "TALK", next: "que-hacemos", lines: [
      hero(451, "Qué raro. Aquí ya hay unas flechas puestas."),
      buddy(453, "Pone «Listo». Pero no dice quién las ha probado."),
    ] },
    { id: "que-hacemos", place: "biblioteca", kind: "CHOICE", ask: hero(455, "¿Qué hacemos?"), options: [
      { text: "Soltar el carrito", tempting: true, next: "se-para" },
      { text: "Seguirlas antes con el dedo", next: "las-seguimos",
        award: { kind: "DISCOVER", meritKey: "merit.biblioteca.mirado_antes" } },
    ] },
    { id: "se-para", place: "biblioteca", kind: "TALK", next: "pagina-5", lines: [
      hero(457, "Se ha parado. «Listo» no quería decir que funcionara."),
    ] },
    { id: "las-seguimos", place: "biblioteca", kind: "TALK", next: "pagina-5", lines: [
      hero(459, "Aquí se pararía. ¡Menos mal que hemos mirado!"),
    ] },
    { id: "pagina-5", place: "biblioteca", kind: "CHALLENGE", familyId: "routes", caseId: "biblioteca.5",
      goal: buddy(461, "Casi todas sirven. Encuentra la que falla."),
      miss: buddy(463, "Mira un poco antes de donde se para."),
      hints: [hero(465, "Aquí debería mirar hacia la página. ¿Hacia dónde mira?")],
      done: [buddy(467, "¡Cinco! Ya solo queda un hueco en el dibujo.")], next: "pagina-6" },
    { id: "pagina-6", place: "biblioteca", kind: "CHALLENGE", familyId: "routes", caseId: "biblioteca.6",
      goal: hero(469, "La última. Esta vez la haces tú de principio a fin."),
      miss: hero(471, "Vas bien. Deja lo que funciona y cambia solo lo demás."),
      hints: [buddy(473, "Hasta aquí está bien. ¿Y después?"), hero(475, "Fíjate en hacia dónde mira en esta casilla.")],
      done: [hero(477, "¡Seis páginas y seis ramas! ¡Has encendido el árbol!")], next: "pregunta" },
    { id: "pregunta", place: "biblioteca", kind: "TEACH", next: "el-cuento",
      ask: buddy(479, "Quiero dejar una nota para el próximo. ¿Qué pongo primero?"),
      options: [
        { text: "Dónde empieza el carrito y hacia dónde mira" },
        { text: "Que vaya muy deprisa", reply: hero(481, "Si va mal, solo llegará antes al sitio que no es…") },
        { text: "Cuántas flechas hemos usado", reply: hero(483, "Con otra salida, ese número no le servirá…") },
      ],
      answer: 0,
      done: [buddy(485, "¡Claro! Las mismas flechas, desde otro sitio, van a otro lado.")],
      award: { kind: "TEACH", meritKey: "merit.biblioteca.nota" } },
    { id: "el-cuento", place: "biblioteca", kind: "TALK", next: "fin", lines: [
      hero(487, "Mira el dibujo entero. Es un taller, y en la puerta hay una luz encendida."),
    ] },
    { id: "fin", place: "biblioteca", kind: "END", hook: buddy(489, "Yo conozco ese tejado. ¡Es el Techdomo!") },
  ],
});

/** Los seis retos que la zona declara: uno por página, todos de Órdenes y caminos. */
export const BIBLIOTECA_CHALLENGES = [
  { familyId: "routes", caseId: "biblioteca.1" },
  { familyId: "routes", caseId: "biblioteca.2" },
  { familyId: "routes", caseId: "biblioteca.3" },
  { familyId: "routes", caseId: "biblioteca.4" },
  { familyId: "routes", caseId: "biblioteca.5" },
  { familyId: "routes", caseId: "biblioteca.6" },
] as const;

/** Nada grabado todavía: el bloque reservado está pendiente de voces. */
export const BIBLIOTECA_VOICES: Record<string, string> = {};
