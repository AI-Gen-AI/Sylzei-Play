import { z } from "zod";
import { linesIn, StoryScriptSchema } from "./story.schema.js";

const localId = z.string().regex(/^[a-z][a-z0-9-]*$/, "Usa un identificador en minúsculas.");
const referenceId = z.string().regex(/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/, "Usa un identificador estable en minúsculas.");
const percent = z.number().finite().min(0).max(100);
const size = percent.gt(0);
const point = z.tuple([percent, percent]);
const polygon = z.array(point).min(3).refine((points) => {
  const area2 = points.reduce((area, [x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length]!;
    return area + x * nextY - nextX * y;
  }, 0);
  return Math.abs(area2) > 1e-9;
}, "La zona transitable debe tener superficie.");

const layerBounds = { id: localId, x: percent, y: percent, w: size, h: size };
const layer = z.discriminatedUnion("plane", [
  z.strictObject({ ...layerBounds, plane: z.literal("far") }),
  z.strictObject({ ...layerBounds, plane: z.literal("ground") }),
  z.strictObject({ ...layerBounds, plane: z.literal("object"), base: percent }),
  z.strictObject({ ...layerBounds, plane: z.literal("near") }),
]);
const scene = z.strictObject({
  width: z.number().int().positive().safe(), height: z.number().int().positive().safe(),
  layers: z.array(layer), walk: z.array(polygon).min(1),
  hero: z.strictObject({ y: percent, height: size, perUnit: z.number().finite() }),
}).superRefine(({ layers, hero, walk }, ctx) => {
  const ids = new Set<string>();
  layers.forEach(({ id, x, y, w, h }, i) => {
    if (ids.has(id)) issue(ctx, ["layers", i, "id"], "La capa está repetida.");
    ids.add(id);
    if (x + w > 100 + 1e-9 || y + h > 100 + 1e-9) issue(ctx, ["layers", i], "La capa sale del dibujo.");
  });
  if (walk.some((points) => points.some(([, y]) => {
    const height = hero.height + (y - hero.y) * hero.perUnit;
    return height <= 0 || height > 100;
  }))) issue(ctx, ["hero"], "El tamaño del héroe queda fuera del dibujo en el suelo transitable.");
});

const place = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("scene"), sceneId: localId }),
  z.strictObject({ kind: z.literal("map") }),
]);
const actor = z.enum(["max", "nova", "pixel", "static", "nulls"]);
const assetDirectory = z.string().regex(/^\/assets(?:\/[a-z0-9_-]+)+$/, "Usa una carpeta de recursos de la aplicación.");
const clipPath = z.string().regex(/^\/assets(?:\/[a-z0-9_-]+)+\.(?:mp3|ogg|webm)$/, "Usa un archivo de voz de la aplicación.");
const challenge = z.strictObject({ familyId: referenceId, caseId: referenceId });

function issue(ctx: z.RefinementCtx, path: (string | number)[], message: string) {
  ctx.addIssue({ code: z.ZodIssueCode.custom, path, message });
}

/** Los puntos que se tocan y sus destinos viven una sola vez, en los momentos WALK de Story. */
export const ZonePackSchema = z.strictObject({
  formatVersion: z.literal(1),
  id: localId,
  scenes: z.record(localId, scene),
  /** Una escena sin capas no necesita directorio ni archivos de imagen. */
  sceneAssetRoot: assetDirectory.optional(),
  places: z.record(localId, place),
  cast: z.array(actor).min(1),
  story: StoryScriptSchema,
  /** El módulo de cada familia comprueba que el caso exista y se pueda resolver. */
  challenges: z.array(challenge),
  /** Que no exista una grabación es válido: la frase de Story sigue teniendo texto. */
  voices: z.record(referenceId, clipPath),
  /** Identificadores externos. El registro no carga otras zonas solo para comprobarlos. */
  opens: z.array(localId),
}).superRefine((pack, ctx) => {
  for (const [id, location] of Object.entries(pack.places)) {
    if (location.kind === "scene" && !Object.hasOwn(pack.scenes, location.sceneId)) {
      issue(ctx, ["places", id, "sceneId"], "La escena no existe en esta zona.");
    }
  }
  if (!pack.sceneAssetRoot && Object.values(pack.scenes).some((s) => s.layers.length)) {
    issue(ctx, ["sceneAssetRoot"], "Indica la carpeta de recursos para las capas.");
  }
  const cast = new Set<string>(pack.cast);
  if (cast.size !== pack.cast.length) issue(ctx, ["cast"], "Hay personajes repetidos.");
  if (!cast.has("max") || !cast.has("nova")) issue(ctx, ["cast"], "La zona se juega con Max y con Nova.");
  pack.story.beats.forEach((beat, i) => {
    if (!Object.hasOwn(pack.places, beat.place)) issue(ctx, ["story", "beats", i, "place"], "El lugar no existe en esta zona.");
    for (const { who } of linesIn(beat)) {
      if (who !== "hero" && who !== "buddy" && !cast.has(who)) {
        issue(ctx, ["story", "beats", i], `Falta un personaje en el reparto: ${who}.`);
        break;
      }
    }
  });
  // AC-182: el reto que cuenta la historia tiene que estar declarado en la zona, y se dice en qué momento falta.
  const declaredChallenges = new Set(pack.challenges.map(({ familyId, caseId }) => `${familyId}:${caseId}`));
  pack.story.beats.forEach((beat, i) => {
    if (beat.kind !== "CHALLENGE") return;
    if (!declaredChallenges.has(`${beat.familyId}:${beat.caseId}`)) {
      issue(ctx, ["story", "beats", i], `El reto ${beat.familyId}:${beat.caseId} no está entre los retos de la zona.`);
    }
  });
  const cases = new Set<string>();
  pack.challenges.forEach(({ familyId, caseId }, i) => {
    const key = `${familyId}:${caseId}`;
    if (cases.has(key)) issue(ctx, ["challenges", i], "El reto está repetido.");
    cases.add(key);
  });
  const opened = new Set(pack.story.beats.flatMap(({ opens }) => opens));
  const declared = new Set(pack.opens);
  if (declared.has(pack.id)) issue(ctx, ["opens"], "La zona no puede abrirse a sí misma.");
  if (declared.size !== pack.opens.length || declared.size !== opened.size || pack.opens.some((id) => !opened.has(id))) {
    issue(ctx, ["opens"], "Las aperturas deben coincidir con las del guion, sin repetirlas.");
  }
});

export type ZonePack = z.infer<typeof ZonePackSchema>;
