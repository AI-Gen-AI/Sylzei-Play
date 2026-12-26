import type { ZodIssue } from "zod";
import { castLine } from "@sylzei/core";
import { linesIn } from "../../../../packages/content-schemas/src/story.schema.js";
import type { ZonePack } from "../../../../packages/content-schemas/src/zone.schema.js";
import { isWalkable, walkRoute } from "../adventure/scene-walk.js";

type Path = readonly (string | number)[];
export type ZoneWarning = Readonly<{ path: Path; message: string } & (
  { code: "MISSING_VOICE" | "UNUSED_VOICE"; voiceId: string }
  | { code: "MISSING_SONGS" }
)>;

type Stop = { stand: readonly [number, number]; id: string; beatId: string; path: (string | number)[] };

/** Usa las mismas rutas que la escena; comprobar referencias no descarga recursos. */
export function diagnoseZone(pack: ZonePack): { issues: ZodIssue[]; warnings: ZoneWarning[] } {
  const issues: ZodIssue[] = [], warnings: ZoneWarning[] = [], songWarnings: ZoneWarning[] = [];
  const stops = new Map<string, Stop[]>();
  const usedVoices = new Set<string>();
  const foundSongs = pack.challenges.some(({ familyId }) => familyId === "songs");
  pack.story.beats.forEach((beat, i) => {
    const beatPath = ["story", "beats", i];
    for (const line of linesIn(beat)) for (const hero of ["max", "nova"] as const) {
      const voiceId = castLine(line, hero)?.voice;
      if (!voiceId || usedVoices.has(voiceId)) continue;
      usedVoices.add(voiceId);
      if (!Object.hasOwn(pack.voices, voiceId)) warnings.push({ code: "MISSING_VOICE", path: beatPath, voiceId,
        message: `${beat.id}: falta la grabación ${voiceId}. Se mantiene el texto.` });
    }
    if (beat.kind !== "WALK") return;
    const place = pack.places[beat.place]!;
    beat.spots.forEach((spot, j) => {
      const path = [...beatPath, "spots", j];
      const at = `${beat.place}/${beat.id}/${spot.id}`;
      if (spot.activity === "SONGS" && !foundSongs) songWarnings.push({ code: "MISSING_SONGS", path: [...path, "activity"],
        message: `${at}: la actividad de canciones no tiene retos registrados.` });
      // Los destinos del mapa son enlaces, no puntos sobre un polígono transitable.
      if (place.kind !== "scene") return;
      const scene = pack.scenes[place.sceneId]!;
      if (!isWalkable(scene, spot.stand)) {
        issues.push({ code: "custom", path: [...path, "stand"],
          message: `${place.sceneId}/${beat.id}/${spot.id}: el punto de llegada queda fuera del suelo transitable.` });
        return;
      }
      const inScene = stops.get(place.sceneId) ?? [];
      inScene.push({ id: spot.id, beatId: beat.id, stand: spot.stand, path: [...path, "stand"] });
      stops.set(place.sceneId, inScene);
    });
  });

  for (const [sceneId, inScene] of stops) for (const [i, to] of inScene.entries()) {
    const scene = pack.scenes[sceneId]!;
    // Una ruta física es reversible. Se comprueban pares incluso entre momentos distintos.
    const disconnected = inScene.slice(0, i).find(from => !walkRoute(scene, from.stand, to.stand));
    if (disconnected) issues.push({ code: "custom", path: to.path,
      message: `${sceneId}/${to.beatId}/${to.id}: no hay camino desde ${disconnected.beatId}/${disconnected.id}.` });
  }
  for (const voiceId of Object.keys(pack.voices)) if (!usedVoices.has(voiceId)) {
    warnings.push({ code: "UNUSED_VOICE", path: ["voices", voiceId], voiceId,
      message: `La grabación ${voiceId} no corresponde a ninguna frase del guion.` });
  }
  return { issues, warnings: [...warnings, ...songWarnings] };
}
