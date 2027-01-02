import React,{useEffect,useState} from 'react';
import type {ExplorationFacing} from '@sylzei/core';
import {atlasFrame,MAX_ATLAS_CLIPS,type AtlasClip,type MaxAtlasAsset} from './max-atlas.js';

export function MaxAtlasLayer({asset,clip,facing}:{asset:MaxAtlasAsset;clip:AtlasClip;facing:ExplorationFacing}){
 const [elapsed,setElapsed]=useState(0);
 const [ready,setReady]=useState(false);
 useEffect(()=>{
  let active=true;let timer:ReturnType<typeof setInterval>|undefined;
  const media=window.matchMedia('(prefers-reduced-motion: reduce)');
  const img=new Image();
  const stop=()=>{if(timer!==undefined)clearInterval(timer);timer=undefined;setReady(false);setElapsed(0);};
  function play(){
   stop();
   if(media.matches||!img.complete||img.naturalWidth!==asset.width||img.naturalHeight!==asset.height)return;
   const config=MAX_ATLAS_CLIPS[clip],start=performance.now();
   setReady(true);
   timer=setInterval(()=>{
    const ms=performance.now()-start;
    setElapsed(ms);
    if(!config.loop&&ms>=(config.frames-1)*config.ms){clearInterval(timer);timer=undefined;}
   },config.ms);
  }
  img.onload=()=>{if(active)play();};img.onerror=stop;img.src=asset.src;
  media.addEventListener('change',play);
  return()=>{active=false;img.onload=null;img.onerror=null;media.removeEventListener('change',play);if(timer!==undefined)clearInterval(timer);};
 },[asset,clip]);
 if(!ready)return null;
 const frame=atlasFrame(clip,facing,elapsed);
 const style={backgroundImage:`url(${asset.src})`,backgroundSize:`${frame.count*100}% 400%`,backgroundPosition:`${100*frame.col/(frame.count-1)}% ${100*frame.row/3}%`};
 return <span className="gx3-max-atlas" style={style} data-canonical-atlas-active="true" aria-hidden="true"/>;
}
