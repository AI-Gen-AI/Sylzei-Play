// Datos sintéticos para pruebas. No son un guion de Biblioteca ni canon.
export function grayZone({ activity = "SONGS", hasSongs = false }: {
  activity?: "SONGS" | "TRIAL"; hasSongs?: boolean;
} = {}) {
  return {
    formatVersion: 1, id: "prueba-gris", cast: ["max", "nova"], opens: [], voices: {},
    challenges: hasSongs ? [{ familyId: "songs", caseId: "fixture.song" }] : [],
    scenes: { sala: { width: 800, height: 600, layers: [], walk: [[[0, 50], [100, 50], [100, 100], [0, 100]]],
      hero: { y: 60, height: 20, perUnit: 0 } } },
    places: { sala: { kind: "scene", sceneId: "sala" } },
    story: { id: "story.fixture.gray", contentVersion: "1.0.0", title: "Prueba gris", bookChapter: 1, start: "inicio", beats: [
      { id: "inicio", place: "sala", kind: "TALK", next: "paseo", lines: [
        { who: "hero", text: "Esta es la prueba.", voice: { max: "max_m001", nova: "nova_n001" } },
      ] },
      { id: "paseo", place: "sala", kind: "WALK", spots: [
        { id: "actividad", label: "Actividad de prueba", at: [55, 60], stand: [55, 80], next: "fin", activity,
          goal: { who: "hero", text: "Toca el sitio.", voice: { max: "max_m002", nova: "nova_n002" } },
          award: { kind: "DISCOVER", meritKey: "fixture.gray.discovery" },
          lines: [{ who: "buddy", text: "Hemos llegado.", voice: { max: "max_m004", nova: "nova_n004" } }] },
      ] },
      { id: "fin", place: "sala", kind: "END", hook: { who: "hero", text: "Fin de la prueba.", voice: { max: "max_m003", nova: "nova_n003" } } },
    ] },
  };
}
