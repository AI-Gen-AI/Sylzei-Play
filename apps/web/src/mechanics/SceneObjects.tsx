import React from "react";
import type {GridPiece} from "@sylzei/content-schemas";

// Deterministic game objects for the internal scene, not new character canon.
export function CorePieceArt({piece,angle}:{piece:GridPiece;angle?:number}){
 const discordant=piece.kind==="CORRUPTED_SHARD";
 const fill=discordant?"#c45169":piece.kind==="FILAMENT_GOLD"?"#ffc76e":piece.kind==="ANCHOR_NODE"?"#c4b5fd":"#53dacf";
 return <svg className="core-piece-art" data-piece-kind={piece.kind} viewBox="0 0 64 64" aria-hidden="true">
  <ellipse cx="32" cy="50" rx="23" ry="7" fill="#06151d" opacity=".8"/>
  <g transform={angle===undefined?`rotate(${piece.orientationDeg} 32 30)`:undefined} style={angle===undefined?undefined:{transform:`rotate(${angle}deg)`,transformOrigin:"32px 30px"}}>
   {piece.kind==="FILAMENT_GOLD"?<><path d="M32 6V51" stroke="#794d23" strokeWidth="13" strokeLinecap="round"/><path d="M32 6V51" stroke={fill} strokeWidth="7" strokeLinecap="round"/><path d="M28 9V48" stroke="#fff1bc" strokeWidth="2"/></>:
    piece.kind==="ANCHOR_NODE"?<><path d="M32 6 54 19 54 42 32 55 10 42 10 19Z" fill="#302b53" stroke={fill} strokeWidth="3"/><path d="M32 13 46 22 46 39 32 47 18 39 18 22Z" fill={fill} opacity=".7"/></>:
    <><path d="M32 4 52 21 45 45 32 56 13 43 12 21Z" fill={fill} stroke={discordant?"#fda4af":"#a8fff2"} strokeWidth="2"/>
      <path d="M32 4 34 31 13 43M34 31 52 21M34 31 32 56" fill="none" stroke="#e0fff8" strokeWidth="1.5" opacity=".8"/>
      {discordant&&<path d="M24 13 38 25 27 36 39 48" stroke="#311828" strokeWidth="4" fill="none"/>}</>}
   <path d="M32 3 26 11 38 11Z" fill="#fff" stroke="#162b36" strokeWidth="1.5"/>
  </g>
 </svg>;
}

export function RelayDeviceArt({kind,active,blocked}:{kind:string;active:boolean;blocked:boolean}){
 const glow=blocked?"#ffbb90":active?"#87ffe4":"#5c849a";
 return <svg viewBox="0 0 104 76" className="relay-device-art" aria-hidden="true">
  <ellipse cx="52" cy="66" rx="42" ry="8" fill="#061323" opacity=".85"/>
  <path d="M10 55 25 65 79 65 94 55 94 47 10 47Z" fill="#253b56" stroke="#7394a9" strokeWidth="2"/>
  <path d="M10 47 26 36 78 36 94 47 78 56 26 56Z" fill="#314c66" stroke="#9ec4d3" strokeWidth="2"/>
  {kind==="stabilize_core"?<><path d="M52 5 70 21 65 44 52 53 36 42 34 21Z" fill={glow} stroke="#bceff2" strokeWidth="2"/>
    <path d="M52 5 53 30 34 21M53 30 70 21M53 30 52 53" fill="none" stroke="#d7fffa" strokeWidth="1.5"/><path d="M22 37Q52 53 82 37" fill="none" stroke={glow} strokeWidth="3"/></>:
   kind==="calibrate_emitter"?<><path d="M30 45 39 23 65 23 74 45Z" fill="#294461" stroke="#a3bfd1" strokeWidth="2"/>
    <ellipse cx="52" cy="23" rx="23" ry="10" fill="#102b46" stroke={glow} strokeWidth="4"/><path d="M52 23V5M43 10 52 5 61 10" stroke={glow} strokeWidth="3" fill="none"/></>:
   kind==="filter"?<><path d="M26 14H78L63 39V49H41V39Z" fill="#1e3a52" stroke="#9abac9" strokeWidth="2"/>
    <path d="M34 22H70M38 29H66M43 36H61" stroke={glow} strokeWidth="4" strokeLinecap="round"/><path d="M52 39V49" stroke={glow} strokeWidth="4"/></>:
   kind==="sensor"?<><circle cx="52" cy="29" r="22" fill="#17344c" stroke="#a3bfd1" strokeWidth="2"/>
    <circle cx="52" cy="29" r="11" fill="none" stroke={glow} strokeWidth="3"/><circle cx="52" cy="29" r="4" fill={glow}/><path d="M52 4V12M52 46V54M27 29H35M69 29H77" stroke={glow} strokeWidth="2"/></>:
    <><path d="M27 42V20L41 9H63L77 20V42L63 53H41Z" fill="#1e3a52" stroke="#9abac9" strokeWidth="2"/>
    <path d="M35 32H69" stroke={glow} strokeWidth="12" strokeLinecap="round"/><path d="M52 17V47" stroke="#e3fafc" strokeWidth="3"/>
    <text x="52" y="34" textAnchor="middle" fill="#10283c" fontWeight="bold" fontSize="12">{kind==="channel_a"?"A":"B"}</text></>}
 </svg>;
}
