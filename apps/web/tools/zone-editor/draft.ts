import {ZonePackSchema, type ZonePack} from "../../../../packages/content-schemas/src/zone.schema";

export type Coordinate = readonly [x: number, y: number];
export type SpotKey = {beatId: string; spotId: string};

export function moveMarker(pack: ZonePack, key: SpotKey, at: Coordinate): ZonePack {
  if (!at.every(value => Number.isFinite(value) && value >= 0 && value <= 100)) {
    throw new RangeError("Usa coordenadas del 0 al 100.");
  }
  const beat = pack.story.beats.find(item => item.id === key.beatId);
  if (beat?.kind !== "WALK" || !beat.spots.some(spot => spot.id === key.spotId)) throw Error("Sitio no disponible");
  const updated = {...beat, spots:beat.spots.map(spot => spot.id === key.spotId ? {...spot,at:[...at] as [number,number]} : spot)};
  return {...pack,story:{...pack.story,beats:pack.story.beats.map(item => item.id === beat.id ? updated : item)}};
}

export function toDraftJson(pack: ZonePack): string {
  ZonePackSchema.parse(pack);
  return JSON.stringify(pack,null,2) + "\n";
}
