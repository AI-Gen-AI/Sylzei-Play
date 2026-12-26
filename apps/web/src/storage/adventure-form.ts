import { JOURNEY_POLICY, journeyStatus } from "@sylzei/core";
import type { Hero, SlotId } from "@sylzei/content-schemas";
import type { AdventureSave } from "./adventure-store.js";
import { adventureSnapshotTables, readAdventureSnapshot } from "./adventure-storage.js";
import type { SylzeiPlayDatabase } from "./db.js";
export function formForAdventure(slotId:SlotId,hero:Hero,snapshot:AdventureSave) {
  return journeyStatus({events:snapshot.events,slotId,characterId:`char.${hero}`,policy:JOURNEY_POLICY,grantedFormTier:snapshot.grantedFormTier});
}

export { adventureSnapshotTables };

/** Read the world projection without granting or persisting a form. */
export async function readAdventureForm(db:SylzeiPlayDatabase,slotId:SlotId,hero:Hero) {
  return formForAdventure(slotId,hero,await readAdventureSnapshot(db,slotId,hero));
}
