import type {ExplorationScene,Polygon,ReflectionMechanism} from '@sylzei/core';
const polygon=(points:readonly (readonly [number,number])[]):Polygon=>points.map(([x,y])=>({x,y}));
export const SCENE_SIZE={width:300,height:200} as const;
// Collision and drawing share these footprints. Only the floor polygon is walkable.
const floor=polygon([[13,145],[45,104],[83,94],[131,93],[179,82],[221,57],[262,46],[286,58],
 [292,92],[279,121],[258,142],[244,168],[204,181],[150,193],[63,187],[29,173]]);
const root=polygon([[115,116],[128,104],[152,105],[171,112],[165,127],[150,134],[129,132],[116,125]]);
const grasses=polygon([[91,148],[98,142],[110,145],[123,154],[117,162],[102,164],[93,157]]);
export const CAMPO_NUCLEO:ExplorationScene={
 id:'campo-ensayos-local',name:'Campo de los Ensayos',bounds:SCENE_SIZE,
 walkablePolygons:[floor],obstacles:[{id:'raiz',kind:'STATIC',polygon:root}],
 spawn:{x:50,y:151},actor:{radius:4.5,speed:94},barriers:[],
 occluders:[{id:'pastos-del-sendero',polygon:grasses,depthY:158}],
 interactables:[
  {id:'nucleo',kind:'MECHANISM',label:'Núcleo',actionLabel:'Iluminar núcleo',position:{x:261,y:73},proximityRadius:20,once:false},
  {id:'mesa-reflejo',kind:'MECHANISM',label:'Mesa de los reflejos',actionLabel:'Examinar mesa de los reflejos',position:{x:211,y:125},proximityRadius:27,once:false},
  {id:'huella-raiz',kind:'MECHANISM',label:'Raíz caída',actionLabel:'Examinar raíz',position:{x:146,y:144},proximityRadius:18,once:false},
 ],
};
export const WAYPOINTS=[
 {label:'Entrada',position:CAMPO_NUCLEO.spawn}, {label:'Mirador',position:{x:66,y:119}},
 {label:'Sendero',position:{x:150,y:155}}, {label:'Claro',position:{x:228,y:144}},
 {label:'Núcleo',position:{x:250,y:83}},
] as const;

// Points of the in-world relief, authored in the same plane used by movement and rendered sockets.
export const CAMPO_REFLECTION:ReflectionMechanism={id:'mesa-reflejo',axisX:208,reference:{x:199,y:117},sockets:[
 {id:'al-borde',point:{x:226,y:117}},
 {id:'junto-al-surco',point:{x:217,y:117}},
 {id:'hacia-el-sendero',point:{x:217,y:126}},
]};
