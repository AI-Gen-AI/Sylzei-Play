import { TrialScriptSchema, type Hero, type JourneyEvent, type Line, type Sparks, type Speaker } from "@sylzei/content-schemas";

/**
 * «La puerta de la Torre»: gran prueba y paso a la forma II. Texto aprobado por Presidencia el
 * 26/12/2026 en docs/specs/v0.7/gran-prueba.md; aquí no se cambia ninguna frase sin volver allí.
 */
const pair = (who: Speaker) => (n: number, text: string, show?: Line["show"]): Line => ({ who, text, voice: { nova: `nova_n${n}`, max: `max_m${n + 1}` }, ...(show && { show }) });
const hero = pair("hero"), buddy = pair("buddy");
const only = (onlyFor: Hero, n: number, text: string): Line => ({ who: "hero", onlyFor, text, voice: onlyFor === "nova" ? `nova_n${n}` : `max_m${n + 1}` });
const SAME_OR_BACKWARDS = "Cada grupo es igual que el primero, o está al revés.";

export const PUERTA = TrialScriptSchema.parse({
  id: "trial.torre.door",
  contentVersion: "1.0.0",
  title: "La puerta de la Torre",
  toFormTier: 2,
  opens: ["techdomo"],
  door: {
    first: hero(300, "Una puerta sin cerradura. Arriba hay doce luces apagadas."),
    closed: hero(302, "Aún no responde. Se despertará cuando aprendamos más."),
    sings: hero(304, "¿Lo oyes? La puerta de la Torre está cantando."),
    goal: hero(306, "Vamos a la puerta de la Torre."),
  },
  scenes: {
    MEET: [buddy(308, "Se abre con una canción. Y nunca canta dos veces la misma."), hero(310, "¿Lo intentamos? Si hoy no sale, no perdemos nada.")],
    EXAMPLE: [
      hero(312, "Tiene dos hojas. Esta la abrimos tú y yo."),
      buddy(314, "Mirad: primero hago espejo. Uno, dos, dos, uno.", [1, 2, 2, 1]),
      buddy(316, "Y después, todo eso vuelve a empezar.", [1, 2, 2, 1, 1, 2, 2, 1]),
      buddy(318, "Si cambio el orden, sale otra canción. ¿Cuál será la de la puerta?", [1, 2, 1, 2, 2, 1, 2, 1]),
    ],
    DEFEND: [hero(320, "Elige una idea, aunque dudes. Yo me quedo con la otra.")],
    REVEAL: [hero(322, "Busca una luz con números distintos en las dos ideas. Tócala.")],
    TOGETHER: [hero(330, "Ahora enciende las que faltan.")],
    ALONE: [hero(342, "Aquí no hay tarjetas. Fíjate bien en la luz suelta."), hero(344, "Enciende las que faltan.")],
    OFFER: [{ who: "static", text: "Puedo abrirla yo. Así terminamos antes.", voice: "static_l348" }],
    OUT: [hero(356, "Se ha apagado. Pero lo que sabemos sigue aquí.")],
    EXPLAIN: [hero(358, "Espera. ¿Cómo hemos sabido qué iba primero?")],
    EYES: [
      buddy(382, "¡Has crecido! ¿Qué se siente?"),
      only("nova", 384, "Las mismas ganas de tocarlo todo."), only("max", 386, "Las mismas ganas de saber qué viene después."),
      hero(388, "Toca la pantalla. Verás lo que veo yo."),
    ],
  },
  buttons: {
    MEET: ["Vamos", "Ahora no"],
    DEFEND: ["Primero espejo", "Primero vuelve a empezar"],
    OFFER: ["Ver la respuesta", "No, gracias"],
    check: "Escuchar la canción",
    hint: "Una pista",
    offerNote: "Esta fila no contará. Después habrá otra",
    OUT: ["Probar con otra", "Practicar una canción", "Volver otro día"],
  },
  say: {
    agree: hero(324, "Ahí las dos dicen lo mismo. Prueba en otra."),
    yours: hero(326, "¡Era la tuya! Esa luz lo demuestra."),
    mine: hero(328, "¡Era la mía! Qué bien que hayamos mirado."),
    miss: hero(332, "Casi. La canción se ha parado en esta luz."),
    hintsTogether: [buddy(334, "Miradla en grupos de tres."), buddy(336, SAME_OR_BACKWARDS)],
    hintsAlone: [hero(346, "Imagina las dos ideas. ¿En cuál encaja la luz suelta?"), hero(336, SAME_OR_BACKWARDS)],
    firstLeaf: [buddy(338, "¡Una hoja abierta!"), hero(340, "Esta la piensas tú. Yo te acompaño.")],
    answerShown: [hero(350, "Ya están todas… y la puerta no se mueve."), hero(352, "Creo que quiere oír cómo lo pensamos. ¿Vamos con otra?")],
    noThanks: hero(354, "Gracias. Esta la queremos pensar."),
    explained: hero(364, "¡Eso es! Lo has explicado tú, y ahora lo sé yo."),
    ability: [
      only("nova", 390, "¡Hay un hilo de luz dentro! Llega hasta el Techdomo."),
      only("max", 392, "Es medio mapa. Si lo doblo como un espejo… ¡sale el Techdomo!"),
      hero(394, "El Techdomo siempre estuvo ahí. Nos faltaba saber mirar."),
    ],
  },
  why: {
    answer: 0,
    options: [
      { text: "Por una luz donde las dos ideas no coinciden" },
      { text: "Por las tres primeras luces", reply: hero(360, "Las tres primeras son iguales en las dos ideas. No nos lo dicen.") },
      { text: "Ha sido suerte", reply: hero(362, "Si fuera suerte, mañana no sabríamos abrirla.") },
    ],
  },
  room: [
    { cue: "ENTER", line: buddy(366, "Adelante. Yo espero fuera.") },
    { cue: "RESONANCE", line: hero(368, "Siempre brillo un poco cuando descubrimos algo. Esta vez no se apaga.") },
    { cue: "MEMORIES", line: hero(370, "No es por esta puerta. Es por todo lo que hemos aprendido.") },
    { cue: "ATTUNE", line: hero(372, "Me gusta tenerte aquí. Apoya el dedo, sin prisa.") },
    { cue: "REST", caption: "Está descansando. No hay que hacer nada." },
    { cue: "EMERGE", line: hero(374, "¿Sigues ahí? Yo sigo siendo yo.") },
    { cue: "EMERGE", line: only("nova", 376, "¡Y veo cosas que antes no veía!") },
    { cue: "EMERGE", line: only("max", 378, "Y ahora tengo todavía más preguntas.") },
    { cue: "BOND", line: hero(380, "Entre tú y yo hay algo que ahora brilla más. Es Syn.") },
  ],
});

export interface Memory { text: string; spark: keyof Sparks }
/** Lo que el héroe recuerda en la sala, por orden de importancia. Son hechos: nada de «muy bien». */
const MEMORIES: readonly (Memory & { merit: string })[] = [
  { merit: "merit.torre.ensenar", text: "Me lo explicaste", spark: "syn" },
  { merit: "merit.torre.prefiero_mirar", text: "Preferiste mirar", spark: "syl" },
  { merit: "merit.torre.mesa_luces", text: "Encendiste la mesa", spark: "zei" },
  { merit: "merit.torre.mensaje", text: "Encontraste el mensaje", spark: "syl" },
  { merit: "merit.song.", text: "Encendiste una canción", spark: "zei" },
  { merit: "merit.torre.baldosas_luces", text: "Encendiste las baldosas", spark: "zei" },
  { merit: "merit.torre.mesa_ideas", text: "Descubriste el espejo", spark: "syl" },
  { merit: "merit.torre.baldosas_ideas", text: "Supiste dónde mirar", spark: "syl" },
  { merit: "merit.torre.una_sombra_mira", text: "Viste la sombra", spark: "syl" },
  { merit: "merit.torre.seis_plantas", text: "Contaste las plantas", spark: "syl" },
  { merit: "merit.symmetry.repair", text: "Arreglaste un dibujo", spark: "zei" },
  { merit: "merit.symmetry.construction", text: "Completaste un dibujo", spark: "zei" },
  { merit: "merit.symmetry.diagnosis", text: "Viste qué fallaba", spark: "syl" },
];
/** Hasta cinco momentos que de verdad ha vivido este héroe. */
export function memoriesOf(events: readonly JourneyEvent[], who: Hero): Memory[] {
  const lived = events.filter((e) => e.characterId === `char.${who}`);
  return MEMORIES.filter((m) => lived.some((e) => e.meritKey.startsWith(m.merit))).slice(0, 5).map(({ text, spark }) => ({ text, spark }));
}
