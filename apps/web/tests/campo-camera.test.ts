import {describe,expect,it} from 'vitest';
import {frameCampo} from '../src/exploration/campo-camera';

describe('Campo viewport projection',()=>{
 const feet={x:150,y:155};
 for(const [width,height] of [[1280,720],[1024,768],[768,1024],[390,844],[320,618]] as const){
  it(`covers ${width}x${height} with uniform scale and leaves Max in view`,()=>{
   const f=frameCampo({width,height},feet);
   expect(f.width/300).toBeCloseTo(f.height/200);
   expect(f.x).toBeLessThanOrEqual(0);expect(f.x+f.width).toBeGreaterThanOrEqual(width);
   expect(f.y).toBeLessThanOrEqual(0);expect(f.y+f.height).toBeGreaterThanOrEqual(height);
   expect(f.onScreen(feet,22)).toBe(true);
   expect((f.x+feet.x*f.scale-f.x)/f.scale).toBeCloseTo(feet.x);
   expect((f.y+feet.y*f.scale-f.y)/f.scale).toBeCloseTo(feet.y);
  });
 }
 it('captures an off-camera landmark via no hit target until it is within the current frame',()=>{
  const narrow={width:320,height:844};const core={x:261,y:73};
  expect(frameCampo(narrow,{x:50,y:151}).onScreen(core,22)).toBe(false);
  expect(frameCampo(narrow,{x:250,y:83}).onScreen(core,22)).toBe(true);
 });
});
