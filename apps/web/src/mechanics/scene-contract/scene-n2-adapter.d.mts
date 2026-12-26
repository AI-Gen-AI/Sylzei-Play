import type {Scene} from "./scene-contract.mjs";
export function adaptNovaN2(art:unknown,stage?:"N2"):Scene;
export function adaptNovaN3(art:unknown):Scene;
export function conduitPowered(edge:{from:string;to:string},confirmed:string[]):boolean;
export function cameraFor(viewport:number):{x:number;y:number;w:number;h:number};
