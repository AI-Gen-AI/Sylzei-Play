export type Point=[number,number];
export type Station={id:string;name:string;approach:Point;base:Point};
export type Scene={actor_spawn:Point;stations:Station[];walkable_polygon:Point[];walk_lane:Point[];branch_paths:Point[][]};
export function logical(p:Point):Point;
export function route(scene:Scene,from:string|null,to:string|null):{path:Point[];lengthPx:number};
export function atDistance(path:Point[],progress:number):Point;

export function sceneFor(kind:"max",stage:"N2",seals:{sealId:string;label:string}[]):Scene;
