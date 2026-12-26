import { SorterScriptSchema, type Hero, type Line } from "@sylzei/content-schemas";

/**
 * «¿En qué se fija la máquina?»: el reto del Techdomo. Texto PROPUESTO en docs/specs/v0.7/techdomo.md;
 * no se graba ni se enseña a nadie hasta que Presidencia lo apruebe.
 */
const hero = (n: number, text: string): Line => ({ who: "hero", text, voice: { nova: `nova_n${n}`, max: `max_m${n + 1}` } });
const only = (onlyFor: Hero, n: number, text: string): Line => ({ who: "hero", onlyFor, text, voice: onlyFor === "nova" ? `nova_n${n}` : `max_m${n + 1}` });
const pixel = (n: number, text: string): Line => ({ who: "pixel", text, voice: `pixel_p${n}` });

export const MAQUINA = SorterScriptSchema.parse({
  id: "sorter.techdomo.maquina",
  contentVersion: "0.1.0",
  title: "¿En qué se fija la máquina?",
  place: "techdomo",
  scenes: {
    MEET: [pixel(400, "¡Habéis venido! Esta máquina separa piezas y no falla nunca."), hero(402, "¿Nunca? Vamos a ver cómo lo hace.")],
    WATCH: [hero(404, "Cuatro piezas, cuatro aciertos. Pero ¿en qué se fija?")],
    SCAN: [only("nova", 406, "Toca la máquina. Voy a mirarla por dentro."), only("max", 406, "Toca la máquina. Voy a buscar lo que se repite.")],
    SHOW: [hero(438, "Estas dos son distintas en todo. No sabría en qué fijarse."), hero(440, "Estas dos solo cambian en una cosa. Así aprende a mirar esa.")],
    TEACH: [hero(442, "Vamos a enseñarle otra vez. Solo caben dos piezas.")],
    EXPLAIN: [hero(460, "Una cosa. ¿Por qué parecía que no fallaba nunca?")],
    AGAIN: [pixel(470, "Tengo otra máquina. ¿Os atrevéis?")],
  },
  buttons: { MEET: ["Vamos", "Ahora no"], AGAIN: ["Otra máquina", "Volver al mapa"], hint: "Una pista", check: "Enseñar" },
  ideas: {
    shape: { name: "La forma", values: ["redonda", "cuadrada"] },
    color: { name: "El color", values: ["azul", "ámbar"] },
    mark: { name: "El dibujo", values: ["lisa", "de rayas"] },
    size: { name: "El tamaño", values: ["grande", "pequeña"] },
  },
  say: {
    ruledOut: [only("nova", 408, "A este ojo no le llega luz. Ahí no se fija."), only("max", 408, "En las dos bandejas hay de los dos tipos. Ahí no se fija.")],
    twoIdeas: hero(410, "Quedan dos ideas. Busca una pieza que manden a bandejas distintas."),
    threeIdeas: hero(436, "Quedan tres ideas. Busca una pieza que no manden todas a la misma bandeja."),
    dull: hero(412, "Con esa pieza, las ideas que quedan dicen lo mismo. Prueba otra."),
    splits: hero(414, "¡Esta sí! Ya podemos tachar una idea."),
    decided: hero(416, "Ya lo tenemos. ¿En qué se fija la máquina?"),
    notYet: hero(418, "Puede ser. Pero otra idea también encaja."),
    contradicted: hero(420, "Si se fijara en eso, esta pieza habría ido a la otra bandeja."),
    testHint: hero(422, "Mira una pieza. ¿A qué bandeja la mandaría cada idea?"),
    found: {
      color: hero(424, "¡Eso es! Se fijaba en el color."), shape: hero(426, "¡Eso es! Se fijaba en la forma."),
      mark: hero(428, "¡Eso es! Se fijaba en el dibujo."), size: hero(430, "¡Eso es! Se fijaba en el tamaño."),
    },
    needed: {
      shape: pixel(432, "Pues el taller necesita que mire la forma."), color: pixel(433, "Pues el taller necesita que mire el color."),
      mark: pixel(434, "Pues el taller necesita que mire el dibujo."), size: pixel(435, "Pues el taller necesita que mire el tamaño."),
    },
    oneTray: hero(444, "Las dos tendrían que ir a la misma bandeja. Pon una de cada."),
    learnedWrong: hero(446, "Tus piezas cambian en más de una cosa. Ahora mira la que no es."),
    teachHints: [hero(448, "Pon una pieza de cada bandeja."), hero(450, "Que sean iguales en todo, menos en lo que importa.")],
    swapped: hero(452, "Cambiamos las piezas. Lo que sabemos sigue aquí."),
    taught: pixel(454, "¡Mirad! Ahora se fija en lo que queremos y acierta todas."),
    explained: hero(466, "¡Eso es! Acertar no basta. Hay que saber por qué."),
  },
  why: {
    answer: 0,
    options: [
      { text: "Porque en sus ejemplos varias cosas iban siempre juntas" },
      { text: "Porque estaba rota", reply: hero(462, "Hacía siempre lo que había aprendido. No estaba rota.") },
      { text: "Porque había visto pocas piezas", reply: hero(464, "Con cien piezas iguales a esas, habría aprendido lo mismo.") },
    ],
  },
});
