import { JourneyEventSchema, type EvidenceRecord, type JourneyEvent, type JourneyKind } from "@sylzei/content-schemas";

/** Retos de la primera aventura de Max y lo que se hace en cada uno. */
const KIND_OF: readonly (readonly [RegExp, JourneyKind])[] = [
  [/diagnosis/, "RECOGNIZE"], [/construction/, "BUILD"], [/repair/, "REPAIR"],
];

/** Día del calendario en el lugar donde se juega (AAAA-MM-DD). */
export function localDayOf(timestampIso: string): string {
  const d = new Date(timestampIso), two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/**
 * Convierte los retos ya superados en momentos del nuevo recorrido, para que nadie pierda lo
 * que ganó antes de los puntos. Se puede repetir sin duplicar: conserva el `eventId`.
 */
export function journeyFromEvidence(records: readonly EvidenceRecord[], dayOf: (iso: string) => string = localDayOf): JourneyEvent[] {
  return records.flatMap((r) => {
    const kind = KIND_OF.find(([name]) => name.test(r.variantId))?.[1];
    if (r.outcomeBand !== "SATISFIED" || !kind) return [];
    return [JourneyEventSchema.parse({
      eventId: r.eventId, slotId: r.slotId, characterId: r.protagonistCharacterId, kind,
      meritKey: r.variantId.replace(/^var\./, "merit."), assistance: r.assistanceLevel,
      timestampIso: r.timestampIso, localDay: dayOf(r.timestampIso),
    })];
  });
}
