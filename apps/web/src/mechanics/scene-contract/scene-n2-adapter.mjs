// Adapter for the existing A motion contract; no learning or storage implementation.
export function adaptNovaN2(art,stage='N2'){
 if(stage!=='N2')throw Error('N3 requires an independent scene layout');
 const ids=['stabilize_core','channel_a','channel_b','calibrate_emitter'];
 if(art.logical_size.join(',')!=='1280,720'||art.stations.length!==4||!ids.every(id=>art.stations.some(s=>s.id===id)))throw Error('Invalid N2 geometry');
 return adaptGeometry(art);
}
export function adaptNovaN3(art){
 const ids=['source','filter','sensor','terminal'];
 if(art.logical_size.join(',')!=='1280,720'||art.stations.length!==4||!ids.every(id=>art.stations.some(s=>s.id===id)))throw Error('Invalid N3 geometry');
 return adaptGeometry(art);
}
function adaptGeometry(art){
 const percent=([x,y])=>[x/12.8,y/7.2];
 return {actor_spawn:percent(art.actor_spawn),walkable_polygon:art.walkable_polygon.map(percent),stations:art.stations.map(s=>({...s,base:percent(s.base),approach:percent(s.approach)})),walk_lane:art.walk_paths[0].map(percent),branch_paths:art.walk_paths.slice(1).map(p=>p.map(percent))};
}
export function conduitPowered(edge,confirmed){return confirmed.includes(edge.from)&&confirmed.includes(edge.to);}
// All positions/objects/overlays share this transform; fixed camera crops scenery, never a station.
export function cameraFor(viewport){return viewport<=600?{x:210,y:230,w:780,h:420}:{x:0,y:0,w:1280,h:720};}
