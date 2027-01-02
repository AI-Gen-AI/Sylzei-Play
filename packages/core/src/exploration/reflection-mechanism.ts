import type {Vec2} from './types.js';

/** A local environmental observation. No credit, assistance, persistence, or progression. */
export type ReflectionMechanism = Readonly<{
 id:string;
 axisX:number;
 reference:Readonly<Vec2>;
 sockets:readonly Readonly<{id:string;point:Readonly<Vec2>}>[];
}>;
export type ReflectionOutcome='unknown-socket'|'height'|'distance'|'aligned';

/** Compare on the authored integer scene grid, not pixels or pointer coordinates. */
export function inspectReflection(mechanism:ReflectionMechanism,socketId:string):ReflectionOutcome{
 const socket=mechanism.sockets.find(entry=>entry.id===socketId);
 if(!socket)return 'unknown-socket';
 if(socket.point.y!==mechanism.reference.y)return 'height';
 const left=mechanism.axisX-mechanism.reference.x;
 const right=socket.point.x-mechanism.axisX;
 return left>0&&right===left?'aligned':'distance';
}
