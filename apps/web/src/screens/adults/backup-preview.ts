import { SlotBackupPackageSchema } from "@sylzei/content-schemas";
import { z } from "zod";
import { backupAdventureArrays, readPortableAdventureRows } from "../../storage/adventure-backup";

const v3Envelope = z.object({
  format: z.literal("sylzei-play-slot-backup"),
  saveSchemaVersion: z.literal(3),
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
  const candidate = v3Envelope.safeParse(raw);
  const v3 = candidate.success ? candidate.data : null;
  const legacy = SlotBackupPackageSchema.parse(v3 ? { ...v3, saveSchemaVersion: 2 } : raw);
  const envelope = v3 ?? legacy;
  if (portableChecksum(envelope.payload) !== envelope.checksumHex) throw Error("Copia dañada");
  const source = legacy.payload.slot.slotId;
  return {
    source,
    version: envelope.saveSchemaVersion,
    skipped: v3 ? readPortableAdventureRows(source, v3Rows.parse(v3.payload)).skipped : 0,
  };
}
