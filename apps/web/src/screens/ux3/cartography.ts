/* Vector cartography ported from UX-VERTICAL-V03 (map-v2.js). Static, trusted strings: no user data is interpolated. */
export type HeroId="Max"|"Nova";
export type RegionState="open"|"locked"|"hidden";
export type WorldRegion={id:string;name:string;x:number;y:number;kind:string;state:RegionState;hero?:"Max"|"Nova"};
export const worldRegions:WorldRegion[]=[
 {id:'mountains',name:'Montañas del Fundamento',x:450,y:88,kind:'mountain',state:'locked'},
 {id:'canyons',name:'Cañones de la Contradicción',x:155,y:218,kind:'canyon',state:'locked'},
 {id:'forest',name:'Bosques de Conexión',x:725,y:225,kind:'forest',state:'locked'},
 {id:'city',name:'Ciudadela Central',x:450,y:289,kind:'city',hero:'Nova',state:'open'},
 {id:'plains',name:'Llanuras de la Práctica',x:230,y:478,kind:'plain',hero:'Max',state:'open'},
 {id:'sea',name:'Mar de las Ideas',x:695,y:454,kind:'sea',state:'locked'},
 {id:'refuge',name:'Región oculta',x:92,y:405,kind:'hidden',state:'hidden'},
 {id:'abyss',name:'Región oculta',x:815,y:86,kind:'hidden',state:'hidden'},
 {id:'islands',name:'Región oculta',x:808,y:571,kind:'hidden',state:'hidden'}];
const land=(x:number,y:number,w:number,h:number,top:string,side:string,extra=""):string=>'<g transform="translate('+x+' '+y+')"><path d="M'+(-w/2)+' 0 L'+(-w*.27)+' '+(-h/2)+' L'+(w*.29)+' '+(-h*.43)+' L'+(w/2)+' 0 L'+(w*.23)+' '+(h*.52)+' L'+(-w*.22)+' '+(h*.55)+'Z" fill="'+side+'" transform="translate(0 19)"/><path d="M'+(-w/2)+' 0 L'+(-w*.27)+' '+(-h/2)+' L'+(w*.29)+' '+(-h*.43)+' L'+(w/2)+' 0 L'+(w*.23)+' '+(h*.52)+' L'+(-w*.22)+' '+(h*.55)+'Z" fill="'+top+'" stroke="#8bb4ac" stroke-opacity=".35" stroke-width="1.5"/>'+extra+'</g>';
const crystal=(x:number,y:number,s:number,c="#69d9d4"):string=>'<g transform="translate('+x+' '+y+') scale('+s+')"><ellipse cy="4" rx="14" ry="5" fill="#0c2532" opacity=".55"/><path d="M-9 1 -11 -17 -2 -32 10 -19 8 1 0 7Z" fill="'+c+'" stroke="#c1f4e3" stroke-opacity=".75"/><path d="M-2 -32 2 -13 0 7 -9 1 -11 -17Z" fill="#204b63" opacity=".4"/><path d="M2 -13 10 -19" stroke="#d1ffff" opacity=".7"/></g>';
const tree=(x:number,y:number,s=1,c="#4a9d77"):string=>'<g transform="translate('+x+' '+y+') scale('+s+')"><ellipse cy="5" rx="22" ry="8" fill="#122d35" opacity=".45"/><path d="M-5 5 -3 -20 5 -20 7 5Z" fill="#8a6c45"/><path d="M-4 -1 -18 5 M4 -1 16 6" stroke="#9e8a5e" stroke-width="3"/><ellipse cx="-11" cy="-24" rx="19" ry="15" fill="'+c+'"/><ellipse cx="9" cy="-31" rx="20" ry="17" fill="'+c+'"/><ellipse cy="-39" rx="18" ry="15" fill="#76b989"/><path d="M0 -21 Q-15 -28 -20 -24 M0 -22 Q16 -33 22 -30" stroke="#b3d5a5" stroke-opacity=".45" fill="none"/></g>';
const tower=(x:number,y:number,s:number,c="#6ad4df"):string=>'<g transform="translate('+x+' '+y+') scale('+s+')"><ellipse cy="9" rx="23" ry="9" fill="#1e3c4b"/><path d="M-18 4 -14 -31 0 -48 14 -31 18 4 0 11Z" fill="#4a7680" stroke="#9dc3bd"/><path d="M0 -48 0 11 18 4 14 -31Z" fill="#294a60"/><path d="M-9 -16 -7 -28 0 -35 7 -28 9 -16 0 -10Z" fill="'+c+'"/></g>';
const fog=(x:number,y:number,w=100):string=>'<g transform="translate('+x+' '+y+')"><ellipse rx="'+w*.56+'" ry="'+w*.28+'" fill="#758aa4" opacity=".13"/><ellipse cx="-20" cy="3" rx="'+w*.34+'" ry="'+w*.19+'" fill="#a2b3c9" opacity=".16"/><ellipse cx="22" cy="-7" rx="'+w*.4+'" ry="'+w*.22+'" fill="#98a9c5" opacity=".12"/><text y="6" text-anchor="middle" fill="#b9c9de" font-size="21" font-weight="800">?</text></g>';
const contour=(d:string,c="#96bcaa"):string=>'<path d="'+d+'" stroke="'+c+'" fill="none" stroke-width="2" opacity=".22"/>';
export function worldArt():string{
 let out='<defs><radialGradient id="worldGlow"><stop stop-color="#21485a"/><stop offset="1" stop-color="#0c1a31"/></radialGradient><linearGradient id="mount" x2="0" y2="1"><stop stop-color="#a1b7bf"/><stop offset="1" stop-color="#4f7994"/></linearGradient></defs><rect width="900" height="640" rx="20" fill="url(#worldGlow)"/>';
 out+='<g opacity=".17" stroke="#78b8cf" fill="none">'+[110,180,255,330,410].map(r=>'<ellipse cx="450" cy="302" rx="'+r+'" ry="'+r*.63+'"/>').join('')+'</g>';
 out+='<g stroke="#559fb2" stroke-width="8" fill="none" opacity=".22"><path d="M450 285 Q370 375 230 478"/><path d="M450 285 Q438 180 450 90"/><path d="M450 285 Q255 260 155 218"/><path d="M450 285 Q590 220 725 225"/><path d="M450 285 Q620 350 695 454"/></g><g stroke="#78d8d6" fill="none" stroke-width="3" stroke-dasharray="7 7" opacity=".55"><path d="M450 285 Q438 180 450 90"/><path d="M450 285 Q255 260 155 218"/><path d="M450 285 Q590 220 725 225"/><path d="M450 285 Q620 350 695 454"/></g><path d="M450 285 Q370 375 230 478" fill="none" stroke="#d8c684" stroke-width="4" stroke-linecap="round"/>';
 out+=land(450,88,232,95,'#57778b','#293b54','<g transform="translate(0 -8)"><path d="M-92 -18 -54 -42 -20 -20 -35 43Z M-24 -26 18 -52 63 -18 33 65Z M45 -14 73 -35 100 -13 75 37Z" fill="url(#mount)" stroke="#aacbd7" stroke-width="1.8"/><path d="M-92 -18 -35 43 -20 -20 M-24 -26 33 65 63 -18" stroke="#203f5b" fill="none"/></g>');
 out+=land(155,218,210,120,'#936e50','#4b4650','<path d="M-90 -13 -50 -35 -26 1 -41 44 -82 27Z" fill="#c39b61"/><path d="M20 -34 75 -13 86 13 40 39 15 9Z" fill="#4d4c66"/><path d="M-26 -34 13 -15 -3 10 14 35" stroke="#273448" stroke-width="14" fill="none"/><path d="M-32 3 Q-3 -17 29 5" stroke="#d2c7a2" stroke-width="6" fill="none"/>'+crystal(57,9,.72,'#b3a5dc'));
 out+=land(725,225,230,130,'#47765c','#274852',[[-78,0,.7],[-42,-26,.88],[10,-24,1],[58,-14,.85],[-22,25,.75],[51,33,.8]].map(p=>tree(p[0]!,p[1]!,p[2]!)).join('')+contour('M-80 12 Q-20 -17 28 15 T90 8'));
 out+=land(695,454,242,145,'#286f87','#1e4968','<path d="M-103 7 Q-65 -24 -20 0 T86 -4 M-94 27 Q-48 5 0 27 T91 13 M-81 -14 Q-36 -33 11 -10 T86 -24" stroke="#83e9e3" stroke-width="4" opacity=".65" fill="none"/>'+crystal(0,7,.6,'#a8e1de')+crystal(45,28,.45,'#f2d89e'));
 out+=land(450,289,280,174,'#507a69','#2c4d54','<g stroke="#a9bb93" fill="none" stroke-width="3" opacity=".6"><path d="M-107 16 Q0 57 112 18"/><ellipse cy="0" rx="90" ry="42"/><ellipse cy="-14" rx="64" ry="34"/></g>'+tower(-76,24,.82)+tower(76,20,.9,'#bfa3df')+tower(0,41,.65,'#efd285')+tree(0,-12,1.8,'#558e62')+'<path d="M-105 27 Q-48 14 -3 3 Q55 18 106 26" stroke="#68d9d8" stroke-width="2.5" fill="none"/>');
 out+=land(230,478,286,155,'#6d8b63','#3c5a51',contour('M-127 5 Q-72 -31 0 -16 T116 -12')+contour('M-94 32 Q-26 -6 22 17 T100 27')+crystal(-87,13,1.04,'#86d8d3')+crystal(16,-27,.85,'#d7c586')+crystal(80,30,1.15,'#83cddd')+'<path d="M-105 30 Q-55 2 -17 20 T96 -4" stroke="#d1c38f" stroke-width="5" fill="none"/>'+tree(-46,-22,.55)+tree(92,-25,.56));
 out+=fog(92,405,105)+fog(815,86,115)+fog(808,571,125);
 for(const r of worldRegions){if(r.state==='hidden')continue;out+='<text x="'+r.x+'" y="'+(r.y+(r.kind==='city'?99:r.kind==='mountain'?78:90))+'" text-anchor="middle" fill="#f3f5e9" stroke="#102239" stroke-width="5" paint-order="stroke" font-size="17" font-weight="700">'+(r.id==='mountains'?'Montañas del Fundamento':r.id==='canyons'?'Cañones':r.id==='forest'?'Bosques de Conexión':r.id==='city'?'Ciudadela Central':r.id==='plains'?'Llanuras de la Práctica':'Mar de las Ideas')+'</text>'}
 return out;

}

function platform(x:number,y:number,rx:number,ry:number,c:string):string{return '<g><ellipse cx="'+x+'" cy="'+(y+18)+'" rx="'+rx+'" ry="'+ry+'" fill="#23394e"/><ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+c+'" stroke="#a2c6c3" stroke-opacity=".55" stroke-width="2"/><ellipse cx="'+x+'" cy="'+y+'" rx="'+(rx*.84)+'" ry="'+(ry*.75)+'" fill="none" stroke="#b6d2c4" stroke-opacity=".33" stroke-width="2"/></g>'}
export type LocalPath={points:number[][];segments:string[];names:string[]};
export const LOCAL_PATHS:Record<HeroId,LocalPath>={
 Max:{points:[[94,460],[225,362],[455,288],[650,155]],segments:["M94 460 Q128 414 170 417 Q211 412 225 362","M225 362 Q316 373 358 312 Q397 262 455 288","M455 288 Q528 296 559 225 Q591 162 650 155"],names:["Sello del espejo","Núcleo desajustado","Núcleo de reparación"]},
 Nova:{points:[[82,472],[207,378],[313,325],[462,274],[663,131]],segments:["M82 472 Q110 450 150 442 Q192 429 207 378","M207 378 Q293 381 313 325","M313 325 Q365 265 462 274","M462 274 Q539 270 550 211 Q573 139 663 131"],names:["Una conexión interrumpida","Restablece el relé","Una red diferente","La conexión restaurada"]},
};
export function routeColor(i:number,done:number,next:number):string{return i<done?"#74dbb0":i<=next?"#f4d276":"#9aabba";}
export function localArt(h:HeroId,done:number,next:number):string{
 const a=LOCAL_PATHS[h];
 let art='<defs><linearGradient id="localbg" x2="0" y2="1"><stop stop-color="#17374a"/><stop offset="1" stop-color="#0b1c2f"/></linearGradient></defs><rect width="800" height="550" rx="18" fill="url(#localbg)"/>';
 if(h==='Max'){
 art+=land(385,280,744,440,'#4e755c','#2e4e50',contour('M-320 36 Q-140 -80 20 -30 T320 -45')+contour('M-320 88 Q-130 -10 25 36 T280 49')+contour('M-238 155 Q-100 70 60 90 T295 15')+'<path d="M-295 -77 Q-130 -110 -77 -16 T173 3 Q230 -9 317 -70" stroke="#4b9ca1" stroke-width="17" fill="none" opacity=".42"/><path d="M-295 -77 Q-130 -110 -77 -16 T173 3 Q230 -9 317 -70" stroke="#9de1d6" stroke-width="2" fill="none" opacity=".7"/>'+[[-245,-60,.67],[-184,-120,.82],[25,-129,.82],[220,-126,.66],[291,-35,.7],[-202,136,.75],[130,145,.7]].map(p=>tree(p[0]!,p[1]!,p[2]!)).join(''));
 art+=platform(225,354,70,42,'#789770')+platform(455,280,82,46,'#6d8d70')+platform(650,147,72,41,'#78936b');
 art+=crystal(192,339,1.0)+crystal(255,340,1.1,'#e1c781')+crystal(421,258,1.25)+crystal(486,258,.8,'#b9a2d9')+crystal(620,130,1.3,'#86e0d7')+crystal(680,134,1.2,'#e4cb85');
 }else{
 art+=land(385,288,730,438,'#345f6a','#203e55','<path d="M-300 102 Q-165 -25 -60 24 T145 -14 Q250 -30 318 -123" stroke="#63d2d7" stroke-width="11" fill="none" opacity=".25"/><path d="M-310 -70 Q-100 4 -30 -95 T265 -104" stroke="#9ce0d4" stroke-width="3" opacity=".35" fill="none"/>');
 art+=platform(82,464,61,36,'#416d76')+platform(207,370,106,65,'#517980')+platform(462,266,126,69,'#547c86')+platform(663,123,100,61,'#527c83');
 art+=tower(158,337,.86)+tower(251,343,.72,'#efd285')+tower(403,224,1.05)+tower(510,222,.95,'#bda7df')+tower(615,90,.93,'#71dce0')+tower(710,89,.75,'#efd285');
 art+=tree(355,125,1.25,'#4f8d75')+tree(585,380,.88)+crystal(132,423,.65)+crystal(555,312,.85);
 }
 for(let i=0;i<a.segments.length;i++){const p=a.segments[i]!;art+='<path d="'+p+'" stroke="#182f3d" stroke-width="23" stroke-linecap="round" fill="none"/><path d="'+p+'" stroke="'+(h==="Max"?"#9c9c77":"#507d91")+'" stroke-width="15" stroke-linecap="round" fill="none"/><path id="route-'+i+'" d="'+p+'" stroke="'+routeColor(i,done,next)+'" stroke-width="4" stroke-linecap="round" stroke-dasharray="'+(i<done?"none":"6 6")+'" opacity="'+(i<=next?"1":".48")+'" fill="none"/>'}
 for(let i=0;i<a.names.length;i++){const [x,y]=a.points[i+1]!;art+='<text x="'+x+'" y="'+(y!+49)+'" text-anchor="middle" fill="#f3f5e9" stroke="#102239" stroke-width="5" paint-order="stroke" font-size="17" font-weight="750">'+a.names[i]+'</text>'}
 return art;
}
