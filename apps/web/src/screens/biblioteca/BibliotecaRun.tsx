import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { JOURNEY_POLICY, journeyGains, sparksTotal } from "@sylzei/core";
import type { Award, Hero, JourneyEvent, SlotId } from "@sylzei/content-schemas";
import type { ZonePack } from "../../../../../packages/content-schemas/src/zone.schema";
import { createIndexedDbAdventureStore } from "../../storage/adventure-indexeddb";
import { db } from "../../storage/db";
import type { AdventureStore } from "../../storage/adventure-store";
import { useStoryRun } from "../../storage/use-story-run";
import { zones } from "../../zones/registry";
import { BibliotecaScreen } from "./BibliotecaScreen";

/** Un premio viaja al guardado como momento, con su día y su identificación, como en la Torre. */
const momentOf = (award: Award, hero: Hero, slotId: SlotId, assistance: "A0" | "A1" | "A2"): JourneyEvent => {
  const now = new Date();
  return {
    eventId: crypto.randomUUID(), slotId, characterId: `char.${hero}`, kind: award.kind, meritKey: award.meritKey,
    assistance, timestampIso: now.toISOString(),
    localDay: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`,
  };
};

/** La zona ya cargada, con su punto guardado y su guardado. */
function Run({ pack, hero, slotId, save, onFinish }: {
  pack: ZonePack; hero: Hero; slotId: SlotId; save: AdventureStore; onFinish?: () => void;
}) {
  const run = useStoryRun(save, slotId, hero, pack.story);
  // Lo ganado en esta sesión, para no pagar dos veces ni decir de más.
  const earned = useRef<JourneyEvent[]>([]);
  // La ayuda que se usó viaja con el premio: una pista no vale lo mismo que ninguna.
  const advance = useCallback((story: Parameters<typeof run.save>[0], award?: Award, assistance: "A0" | "A1" | "A2" = "A0") => {
    if (!award) { void run.save(story); return; }
    const moment = momentOf(award, hero, slotId, assistance);
    earned.current = [...earned.current, moment];
    void run.save(story, [moment]);
  }, [run, hero, slotId]);
  // Lo que suma de verdad: lo dice el motor, con la ayuda y con lo ya ganado.
  const gainOf = useCallback((award: Award, assistance: "A0" | "A1" | "A2") => {
    const history = [...(run.status === "ready" ? run.events : []), ...earned.current];
    const gains = journeyGains([...history, momentOf(award, hero, slotId, assistance)], JOURNEY_POLICY);
    return sparksTotal(gains[gains.length - 1]!.gain);
  }, [run, hero, slotId]);
  if (run.status === "loading") return <p className="biblioteca__said">Cargando la Biblioteca…</p>;
  if (run.status === "error") return <p className="biblioteca__said">No se ha podido abrir la Biblioteca. Vuelve a intentarlo.</p>;
  return <BibliotecaScreen pack={pack} hero={hero} saved={run.story} onAdvance={advance} gainOf={gainOf} onFinish={onFinish} />;
}

/**
 * La Biblioteca dentro del juego: carga la zona, retoma el punto guardado de esta partida y
 * guarda cada avance con el mismo guardado que la Torre. La pantalla no sabe de discos.
 */
export function BibliotecaRun({ hero, slotId, store, onFinish }: {
  hero: Hero; slotId: SlotId; onFinish?: () => void;
  /** Solo para pruebas: el guardado de verdad es el de la partida. */
  store?: AdventureStore;
}) {
  const [pack, setPack] = useState<ZonePack | null>(null);
  const [failed, setFailed] = useState(false);
  const save = useMemo(() => store ?? createIndexedDbAdventureStore(db), [store]);

  useEffect(() => {
    let live = true;
    void zones.load("biblioteca").then((loaded) => { if (live) setPack(loaded); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, []);

  if (failed) return <p className="biblioteca__said">No se ha podido abrir la Biblioteca. Vuelve a intentarlo.</p>;
  if (!pack) return <p className="biblioteca__said">Cargando la Biblioteca…</p>;
  return <Run pack={pack} hero={hero} slotId={slotId} save={save} onFinish={onFinish} />;
}
