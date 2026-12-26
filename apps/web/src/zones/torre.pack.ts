import { TORRE_SONGS } from "../content/torre/canciones";
import { SCENES } from "../content/torre/escenas";
import { TORRE } from "../content/torre/guion";
import voices from "../content/torre/voces.json";

/** Reúne los datos que ya usa la Torre. No duplica las escenas ni el guion. */
export default {
  formatVersion: 1,
  id: "torre",
  scenes: SCENES,
  sceneAssetRoot: "/assets/environments",
  places: {
    torre: { kind: "scene", sceneId: "torre" },
    baldosas: { kind: "scene", sceneId: "torre" },
    mesa: { kind: "scene", sceneId: "torre" },
    jardines: { kind: "scene", sceneId: "jardines" },
    mapa: { kind: "map" },
  },
  cast: ["max", "nova", "pixel", "static", "nulls"],
  story: TORRE,
  // TRIAL sigue en Story, con su ruta y condición actuales. No pertenece a la familia de canciones.
  challenges: TORRE_SONGS.map(({ song }) => ({ familyId: "songs", caseId: song.id })),
  voices: Object.fromEntries(Object.keys(voices).map((id) => [id, `/assets/voice/torre/${id}.mp3`])),
  opens: ["jardines"],
};
