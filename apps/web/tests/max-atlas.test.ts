import {describe,expect,it} from 'vitest';
import {approvedMaxAtlas,atlasFrame,MAX_ATLAS_CLIPS,validMaxAtlas,type MaxAtlasSource} from '../src/exploration/max-atlas.js';
const example:MaxAtlasSource={tier:1,sheetCode:'SYL-MAX-05',approvalRef:'test-only',version:'1.0.0',cell:192,foot:[96,166],rows:['DOWN','LEFT','RIGHT','UP'],clips:Object.fromEntries(Object.entries(MAX_ATLAS_CLIPS).map(([name,c])=>[name,{src:`/assets/companions/max-canonical/fixture/${name}.webp`,sha256:'1'.repeat(64),width:c.frames*192,height:768}])) as MaxAtlasSource['clips']};
describe('Max atlas ingress',()=>{
 it('keeps both forms provisional until curated art is actually present',()=>{expect(approvedMaxAtlas(1)).toBeUndefined();expect(approvedMaxAtlas(2)).toBeUndefined();});
 it('rejects missing proof, wrong form and geometry, or external clips',()=>{
  expect(validMaxAtlas(example)).toBe(true);expect(validMaxAtlas({...example,approvalRef:''})).toBe(false);expect(validMaxAtlas({...example,tier:2})).toBe(false);
  expect(validMaxAtlas({...example,clips:{...example.clips,walk:{...example.clips.walk,width:1200}}})).toBe(false);
  expect(validMaxAtlas({...example,clips:{...example.clips,walk:{...example.clips.walk,src:'https://example.test/walk.webp'}}})).toBe(false);
 });
 it('uses four directional rows, loops ground travel and does not repeat actions',()=>{
  expect(atlasFrame('idle','DOWN',500)).toEqual({col:0,row:0,count:4});expect(atlasFrame('walk','LEFT',639)).toEqual({col:7,row:1,count:8});
  expect(atlasFrame('walk','RIGHT',640)).toEqual({col:0,row:2,count:8});expect(atlasFrame('activate','UP',1200)).toEqual({col:7,row:3,count:8});
  expect(atlasFrame('interact','UP',1000)).toEqual({col:5,row:3,count:6});
 });
});
