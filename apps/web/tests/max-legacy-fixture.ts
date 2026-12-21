import {NarrativeProgressStateSchema,type SlotId} from '@sylzei/content-schemas';
import {db} from '../src/storage/db';

// Simulates a save written by the pre-C03 build. No alternate route or flag in production.
export async function seedLegacyMax(slotId:SlotId='slot_1',timestampIso='2026-12-09T10:00:00Z'){
 const adventureId='adv.max.symmetry_core';
 if(!await db.saveSlots.get(slotId))throw Error('Legacy fixture slot is absent');
 if(await db.narrativeProgress.get([slotId,adventureId]))throw Error('Legacy fixture cannot replace active progress');
 await db.narrativeProgress.add(NarrativeProgressStateSchema.parse({slotId,adventureId,status:'IN_PROGRESS',currentNodeId:'N1',updatedAtIso:timestampIso}));
}
