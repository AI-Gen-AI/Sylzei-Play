import {describe,expect,it} from 'vitest';
import {inspectReflection,type ReflectionMechanism} from '../src/exploration/index';
const mechanism:ReflectionMechanism={id:'test',axisX:12,reference:{x:8,y:3},sockets:[
 {id:'aligned',point:{x:16,y:3}},{id:'axis',point:{x:12,y:3}},{id:'far',point:{x:17,y:3}},
 {id:'sameSide',point:{x:8,y:3}},{id:'lower',point:{x:16,y:4}},
]};
describe('exploration environmental reflection',()=>{
 it('accepts only opposite equal distance at equal height',()=>{
  expect(inspectReflection(mechanism,'aligned')).toBe('aligned');
  for(const id of ['axis','far','sameSide'])expect(inspectReflection(mechanism,id)).toBe('distance');
  expect(inspectReflection(mechanism,'lower')).toBe('height');
  expect(inspectReflection(mechanism,'other')).toBe('unknown-socket');
 });
 it('is immutable and independent from browser scale and state',()=>{
  const before=JSON.stringify(mechanism);
  expect(inspectReflection(mechanism,'aligned')).toBe('aligned');
  expect(inspectReflection(mechanism,'lower')).toBe('height');
  expect(JSON.stringify(mechanism)).toBe(before);
 });
});
