import type { Hero } from "@sylzei/content-schemas";
import { asset } from "./asset.js";

export type CastId = Hero | "pixel";
export type ActorPose = "quieto" | "anda" | "habla" | "piensa" | "celebra";
/** A sheet of frames. `ax`/`ay` is where the feet are, `tall` how tall the figure is, `looks` where it faces as drawn. */
export interface Clip { src: string; w: number; h: number; columns: number; frames: number; fps: number; ax: number; ay: number; tall: number; looks: "left" | "right"; bounce?: boolean }
export type CastArt = Partial<Record<CastId, Partial<Record<ActorPose, Clip>>>> & { shadow?: string; boards?: Partial<Record<string, string>> };

/**
 * Animations are not in the public repository, by decision of Presidencia. A build that has them
 * says where with VITE_CAST_ART; without them the approved still pictures are used.
 */
export async function loadCastArt(from: string | undefined = import.meta.env.VITE_CAST_ART): Promise<CastArt> {
  if (!from) return {};
  try {
    const answer = await fetch(asset(from));
    return answer.ok ? await answer.json() as CastArt : {};
  } catch { return {}; }
}
