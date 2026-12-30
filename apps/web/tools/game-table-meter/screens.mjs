// Las pantallas que mide el medidor de la mesa, tal como están hoy.
//
// Este archivo es del carril 4: lee las pantallas de los demás carriles sin
// tocar sus archivos. Cada adaptador dice qué selector hace de objeto, de héroe,
// de rótulo, de frase, de pieza y de toque. Si una pantalla cambia de clases, se
// cambia aquí y se ve en la hoja, no se toca la pantalla.

/** Lo que se toca de verdad: piedras, tarjetas, fichas, piezas y bandejas. */
const TOUCHABLE = "[data-stone], [data-card], [data-piece], [data-tray], .techdomo-piece";

export const MESA_SCREENS = [
  {
    id: "ordenes",
    title: "Órdenes y caminos · nivel 1",
    // La Biblioteca todavía no tiene dirección propia: se mide por su página de
    // prueba, que monta el mismo tablero con el mismo motor.
    url: "/tests/biblioteca-browser.html?hero=max&beat=pagina-1",
    ready: '!!document.querySelector(".orders-paths__board")',
    enter: [],
    roles: {
      objeto: ".orders-paths__board",
      heroe: ".biblioteca__hero",
      rotulos: ".biblioteca__goal, .biblioteca__where, .biblioteca__line, .biblioteca__hint",
      frases: ".biblioteca__said",
      piezas: ".orders-paths__cell",
      toques: ".orders-paths__cell, .orders-paths__line button, .orders-paths__actions button",
    },
  },
  {
    id: "canciones",
    title: "Canciones · nivel 11",
    url: "/jugar/canciones?nivel=11",
    ready: '!!document.querySelector("[data-songs]")',
    // El gesto que se enseña al empezar: se pasa con un toque de verdad.
    enter: ["[data-begin]"],
    roles: {
      objeto: ".songs-scene",
      heroe: ".songs-hero",
      rotulos: ".songs-card-name",
      frases: ".songs-said",
      piezas: "[data-stone], [data-card]",
      toques: "[data-stone], [data-card]",
    },
  },
  {
    id: "techdomo",
    title: "Techdomo · nivel 7",
    url: "/jugar/techdomo?nivel=7&semilla=3&hero=max",
    ready: '!!document.querySelector(".techdomo-screen")',
    // La primera vez habla y hay que pasar sus frases con el dedo.
    enter: ["[data-techdomo-next]", "[data-techdomo-next]", "[data-techdomo-next]", "[data-techdomo-next]"],
    roles: {
      objeto: ".techdomo-screen__stage",
      heroe: ".techdomo-stage__hero, .techdomo-screen__stage [data-hero]",
      rotulos: ".techdomo-screen__bubble, .techdomo-screen__mode",
      frases: "[data-techdomo-line]",
      piezas: TOUCHABLE,
      toques: TOUCHABLE,
    },
  },
];
