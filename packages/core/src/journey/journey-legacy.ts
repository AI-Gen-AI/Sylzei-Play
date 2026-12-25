import { JourneyEventSchema, type EvidenceRecord, type JourneyEvent, type JourneyKind } from "@sylzei/content-schemas";

/**
 * Retos de la primera aventura de Max: qué se hace en cada uno y cuántos distintos pide la
 * historia. Las variantes de más son repasos del mismo reto, no méritos nuevos.
 */
const CHALLENGES: readonly { name: RegExp; key: string; kind: JourneyKind; distinct: number }[] = [
  { name: /diagnosis/, key: "diagnosis", kind: "RECOGNIZE", distinct: 1 },
  { name: /construction/, key: "construction", kind: "BUILD", distinct: 2 },
  { name: /repair/, key: "repair", kind: "REPAIR", distinct: 1 },
];

/** Día del calendario en el lugar donde se juega (AAAA-MM-DD). */
export function localDayOf(timestampIso: string): string {
  const d = new Date(timestampIso), two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/**
 * Convierte los retos ya superados en momentos del nuevo recorrido, para que nadie pierda lo
 * que ganó antes de los puntos. Se puede repetir sin duplicar: conserva el `eventId`.
 * Cuentan los mejores resultados, así que añadir uno antiguo nunca resta. Aquí no se mira si
 * fue el mismo día: esos retos se guardaron sin esa regla, y como mucho pagan cuatro méritos.
 */
export function journeyFromEvidence(records: readonly EvidenceRecord[], dayOf: (iso: string) => string = localDayOf): JourneyEvent[] {
  const solved = records.flatMap((r) => {
    const challenge = CHALLENGES.find(({ name }) => name.test(r.variantId));
    return challenge && r.outcomeBand === "SATISFIED" ? [{ r, challenge, group: `${r.slotId}|${r.protagonistCharacterId}|${challenge.key}` }] : [];
  });
  // De menos a más ayuda: las primeras variantes distintas de cada reto se llevan los méritos.
  const variants = new Map<string, string[]>();
  for (const { r, group } of [...solved].sort((a, b) => (order(a.r) < order(b.r) ? -1 : 1))) {
    const known = variants.get(group) ?? [];
    if (!known.includes(r.variantId)) variants.set(group, [...known, r.variantId]);
  }
  return solved.map(({ r, challenge, group }) => {
    const timestampIso = readable(r.timestampIso);
    return JourneyEventSchema.parse({
      eventId: r.eventId, slotId: r.slotId, characterId: r.protagonistCharacterId, kind: challenge.kind,
      meritKey: `merit.symmetry.${challenge.key}_${Math.min(variants.get(group)!.indexOf(r.variantId) + 1, challenge.distinct)}`,
      assistance: r.assistanceLevel, timestampIso, localDay: dayOf(timestampIso),
    });
  });
}
/** Una copia importada puede traer una fecha rara. El mérito cuenta igual; sin fecha, es el más antiguo. */
function readable(iso: string): string {
  const time = Date.parse(iso);
  return new Date(Number.isNaN(time) ? 0 : time).toISOString();
}
const order = (r: EvidenceRecord) => `${r.assistanceLevel}|${r.variantId}`;
