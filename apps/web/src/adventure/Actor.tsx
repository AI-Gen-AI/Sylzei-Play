import React from "react";
import type { Hero } from "@sylzei/content-schemas";

export type ActorPose = "quieto" | "anda" | "habla" | "piensa" | "celebra";
const still = {
  max: "/assets/companions/max-explorer.png",
  nova: "/assets/companions/nova-explorer.png",
} satisfies Record<Hero, string>;

/** A single visual adapter; no motion is simulated when the approved asset is missing. */
export function Actor({ hero, pose, images }: { hero: Hero; pose: ActorPose; images?: Partial<Record<ActorPose, string>> }) {
  return <img className="torre-actor-image" src={images?.[pose] ?? images?.quieto ?? still[hero]} alt="" draggable={false} />;
}
