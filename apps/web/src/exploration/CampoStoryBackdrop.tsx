import React,{memo} from 'react';
import {CampoTerrain,CampoRestoration} from './CampoTerrain.js';

/** Same visual world behind the existing story boards. No mechanics or navigation live here. */
export const CampoStoryBackdrop=memo(function CampoStoryBackdrop({restored=false}:{restored?:boolean}){
 return <div className="p1-campo-story-backdrop" aria-hidden="true">
  <div><CampoTerrain/><CampoRestoration stage={restored?'restored':'dormant'}/></div>
 </div>;
});
