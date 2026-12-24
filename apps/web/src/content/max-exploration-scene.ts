import type { ExplorationScene } from "@sylzei/core";
import { ENVIRONMENT_ART } from "./media.js";

/**
 * First playable 2.5D demo scene. Walkable geometry and spawn coordinates are
 * derived from `apps/web/src/mechanics/scene-contract/layout.mjs` (`layout.max`),
 * converted from percentages of a 1280x720 Campo de los Ensayos frame.
 */
export const MAX_EXPLORATION_SCENE: ExplorationScene = {
  id: "scene.max.campo_ensayos.p1",
  name: "Campo de los Ensayos",
  backgroundSrc: ENVIRONMENT_ART.campoEnsayos,
  bounds: { width: 1280, height: 720 },
  walkablePolygons: [
    [
      { x: 51.2, y: 648 },
      { x: 51.2, y: 525.6 },
      { x: 179.2, y: 381.6 },
      { x: 1126.4, y: 381.6 },
      { x: 1228.8, y: 525.6 },
      { x: 1228.8, y: 655.2 },
      { x: 1100.8, y: 691.2 },
      { x: 166.4, y: 691.2 },
    ],
  ],
  spawn: { x: 153.6, y: 590.4 },
  actor: { radius: 22, speed: 260, displayHeight: 138 },
  obstacles: [
    {
      id: "roca_sendero",
      kind: "STATIC",
      polygon: [
        { x: 470, y: 548 },
        { x: 555, y: 516 },
        { x: 652, y: 538 },
        { x: 638, y: 606 },
        { x: 540, y: 620 },
        { x: 458, y: 594 },
      ],
    },
    {
      id: "compuerta_pasarela",
      kind: "BARRIER",
      barrierId: "gate.pasarela",
      depthY: 660,
      polygon: [
        { x: 816, y: 360 },
        { x: 848, y: 360 },
        { x: 848, y: 720 },
        { x: 816, y: 720 },
      ],
    },
  ],
  barriers: [
    {
      id: "gate.pasarela",
      name: "Compuerta de la pasarela",
      requiredFlags: ["pasarela_abierta"],
    },
  ],
  interactables: [
    {
      id: "crystal",
      kind: "COLLECTIBLE",
      label: "Cristal de equilibrio",
      actionLabel: "Recoger Cristal de equilibrio",
      position: { x: 340, y: 560 },
      proximityRadius: 72,
      grantsFlags: ["cristal_equilibrio"],
    },
    {
      id: "lever",
      kind: "MECHANISM",
      label: "Palanca de luz",
      actionLabel: "Accionar Palanca de luz",
      position: { x: 720, y: 455 },
      proximityRadius: 80,
      requiresFlags: ["cristal_equilibrio"],
      grantsFlags: ["pasarela_abierta"],
    },
    {
      id: "portal",
      kind: "PORTAL",
      label: "Acceso al misterio de Max",
      actionLabel: "Entrar en aventura de Max",
      position: { x: 1080, y: 590 },
      proximityRadius: 95,
      requiresFlags: ["pasarela_abierta"],
    },
  ],
  occluders: [
    {
      id: "arco_esporas",
      label: "Arco de esporas del sendero",
      depthY: 540,
      polygon: [
        { x: 292, y: 436 },
        { x: 326, y: 380 },
        { x: 388, y: 360 },
        { x: 446, y: 396 },
        { x: 456, y: 474 },
        { x: 420, y: 530 },
        { x: 356, y: 540 },
        { x: 302, y: 502 },
      ],
    },
  ],
};
