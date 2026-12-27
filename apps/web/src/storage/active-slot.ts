import type { SlotId } from "@sylzei/content-schemas";
import type { SylzeiPlayDatabase } from "./db.js";

/** The play screen remembers here the partida it was playing; the Torre reads the same key. */
export const LAST_SLOT_KEY = "sylzei.play.lastSlot.v1";

/**
 * The partida in play: the one the play screen used last, and only while it still exists.
 * It never creates one, so without a partida the adventure is played without saving.
 */
export async function readActiveSlot(db: SylzeiPlayDatabase): Promise<SlotId | null> {
  let slotId: string | null = null;
  try { slotId = localStorage.getItem(LAST_SLOT_KEY); } catch { return null; }
  if (!slotId) return null;
  const found = await db.saveSlots.get(slotId as SlotId);
  return found ? found.slotId : null;
}
