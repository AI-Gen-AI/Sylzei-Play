import {describe,it,expect} from 'vitest';
import {NarrativeProgressStateSchema} from '../src/save.schema.js';

const base={slotId:'slot_1',adventureId:'adv.max.symmetry_core',status:'IN_PROGRESS',currentNodeId:'N2',updatedAtIso:'2026-12-21T20:00:00Z'};
const a={eventId:'9b75f757-3d00-4b2b-8b81-8db20621bbd4',step:'A',role:'PRACTICE'};
const b={eventId:'8d68b5c0-341e-4d10-897e-153ded6e3fe0',step:'B',role:'PRACTICE'};
const c={eventId:'aa93f0c5-7f67-4d28-9bb9-9071794d2df5',step:'C',role:'PRACTICE'};
const p={version:1,steps:[a],guided:['B']};
describe('C03 additive narrative save contract',()=>{
 it('retains legacy saves and accepts incomplete C03 with a guide in the current mode',()=>{
  expect(NarrativeProgressStateSchema.parse(base).maxC03).toBeUndefined();
  expect(NarrativeProgressStateSchema.parse({...base,maxC03:p}).maxC03?.replayRound).toBe(0);
 });
 it('rejects false accreditation, repeated event IDs, reversed order and unknown versions',()=>{
  for(const invalid of [{...p,version:2},{...p,steps:[{...a,role:'RETENTION_CHECK'}]}, {...p,steps:[b,a]}, {...p,steps:[a,{...b,eventId:a.eventId}]}]){
   expect(NarrativeProgressStateSchema.safeParse({...base,maxC03:invalid}).success).toBe(false);
  }
 });
 it('accepts full progress at N3 and rejects incomplete replay, premature completion and future guide',()=>{
  expect(NarrativeProgressStateSchema.safeParse({...base,currentNodeId:'N3',maxC03:{...p,steps:[a,b,c]}}).success).toBe(true);
  for(const invalid of [{...p,steps:[a,b,c]},{...p,replay:[]},{...p,guided:['C']}])expect(NarrativeProgressStateSchema.safeParse({...base,maxC03:invalid}).success).toBe(false);
  expect(NarrativeProgressStateSchema.safeParse({...base,adventureId:'adv.nova.ciudadela_relay',maxC03:p}).success).toBe(false);
 });
});
