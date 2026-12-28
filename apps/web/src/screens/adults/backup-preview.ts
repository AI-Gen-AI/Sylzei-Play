import { SlotBackupPackageSchema } from "@sylzei/content-schemas";
import { z } from "zod";
import { backupAdventureArrays, readPortableAdventureRows, readPortableLegacyRows } from "../../storage/adventure-backup";

const envelopeSchema = z.object({
  format: z.literal("sylzei-play-slot-backup"),
  saveSchemaVersion: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  exportedAtIso: z.string(),
  checksumHex: z.string().min(8),
  payload: z.record(z.unknown()),
});
const v3Rows = z.object(backupAdventureArrays);

// Mirror the existing portable checksum, not a signature. The import engine
// remains authoritative and revalidates before writing; preview never uses IDB.
function portableChecksum(payload: unknown) {
  const text = JSON.stringify(payload);
  let checksum = 2166136261;
  for (let i = 0; i < text.length; i++) checksum = Math.imul(checksum ^ text.charCodeAt(i), 16777619);
  return (checksum >>> 0).toString(16).padStart(8, "0");
}

export function previewSlotBackup(raw: unknown) {
  const envelope = envelopeSchema.safeParse(raw);
  if (!envelope.success) throw Error("Copia dañada");
  const { payload, saveSchemaVersion, ...rest } = envelope.data;
  if (portableChecksum(payload) !== envelope.data.checksumHex) throw Error("Copia dañada");
  // AC-130: the same damaged-row rule as the engine, so the preview can tell
  // how many rows will be set aside before the adult confirms.
  const portable = readPortableLegacyRows(payload);
  const legacy = SlotBackupPackageSchema.parse({
    ...rest,
    saveSchemaVersion: saveSchemaVersion === 3 ? 2 : saveSchemaVersion,
    payload: { ...payload, ...portable.rows },
  });
  const source = legacy.payload.slot.slotId;
  const adventure = saveSchemaVersion === 3 ? readPortableAdventureRows(source, v3Rows.parse(payload)).skipped : 0;
  return { source, version: saveSchemaVersion, skipped: portable.skipped + adventure };
}
