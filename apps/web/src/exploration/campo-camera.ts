import {SCENE_SIZE} from './campo-scene.js';
import type {Vec2} from '@sylzei/core';

export type CampoView={width:number;height:number};
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
/** Presentation only: preserves the world’s metres, origin, and foot pivot. */
export function frameCampo(view:CampoView,focus:Vec2){
 const scale=Math.max(view.width/SCENE_SIZE.width,view.height/SCENE_SIZE.height);
 const width=SCENE_SIZE.width*scale,height=SCENE_SIZE.height*scale;
 const x=clamp(view.width*.5-focus.x*scale,view.width-width,0);
 const y=clamp(view.height*.61-focus.y*scale,view.height-height,0);
 const onScreen=(p:Vec2,margin=0)=>{
  const at={x:x+p.x*scale,y:y+p.y*scale};
  return at.x>=margin&&at.x<=view.width-margin&&at.y>=margin&&at.y<=view.height-margin;
 };
 return {width,height,x,y,scale,onScreen};
}
