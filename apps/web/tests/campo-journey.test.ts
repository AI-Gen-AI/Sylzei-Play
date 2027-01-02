import {describe,expect,it} from 'vitest';
import {campoRestoration,learningSignals} from '../src/exploration/campo-journey.js';

const narrative=(currentNodeId:string,status:'IN_PROGRESS'|'COMPLETED'='IN_PROGRESS',visitedNodeIds:string[]=[])=>({currentNodeId,status,visitedNodeIds});
describe('Campo reads the confirmed adventure without treating a visual effect as learning',()=>{
 it('lights only the corresponding stretch and reserves permanent restoration for confirmed N5',()=>{
  expect(campoRestoration(narrative('N2'),false)).toBe('dormant');
  expect(campoRestoration(narrative('N3'),false)).toBe('insight');
  expect(campoRestoration(narrative('N3'),true)).toBe('span');
  expect(campoRestoration(narrative('N4'),true)).toBe('crossing');
  expect(campoRestoration(narrative('N5'),true)).toBe('relay');
  expect(campoRestoration(narrative('N5','COMPLETED'),true)).toBe('relay');
  expect(campoRestoration(narrative('N5','COMPLETED',['N5']),true)).toBe('restored');
 });
 it('separates a reversible discovery from pedagogical accreditation',()=>{
  expect(learningSignals({stage:'NONE',discovered:true,experimented:true,formTier:1,transfer:false})).toMatchObject({syl:'discovering',zei:'experimenting',confirmed:[],form:'explorer',next:'understand'});
 });
 it('derives educational milestones only from the pedagogical state and never infers evolution',()=>{
  expect(learningSignals({stage:'COMPREHENDED',discovered:false,experimented:false,formTier:1,transfer:false})).toMatchObject({confirmed:['understand'],next:'apply',form:'explorer'});
  expect(learningSignals({stage:'APPLIED',discovered:false,experimented:false,formTier:1,transfer:false})).toMatchObject({confirmed:['understand','apply'],next:'transfer',form:'explorer'});
  expect(learningSignals({stage:'CONSOLIDATED',discovered:true,experimented:true,formTier:1,transfer:false})).toMatchObject({confirmed:['understand','apply','consolidate'],next:'transfer',form:'explorer'});
  expect(learningSignals({stage:'CONSOLIDATED',discovered:true,experimented:true,formTier:1,transfer:true})).toMatchObject({next:'verify',form:'explorer'});
  expect(learningSignals({stage:'CONSOLIDATED',discovered:true,experimented:true,formTier:2,transfer:true})).toMatchObject({next:'secured',form:'apprentice'});
 });
});
