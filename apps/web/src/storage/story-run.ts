import { resumeStory, startStory } from "@sylzei/core";
import { JourneyEventSchema, type Hero, type JourneyEvent, type SlotId, type StoryScript, type StoryState } from "@sylzei/content-schemas";
import type { AdventureStore } from "./adventure-store.js";

export interface OpenedRun {
  /** The exact point to paint: the saved one when there is one, otherwise the start. */
  readonly story: StoryState;
  /** Moments already won in this run, so the counters continue instead of starting again. */
  readonly events: readonly JourneyEvent[];
  readonly resumed: boolean;
  readonly revision: string;
}

/**
 * What stays pending after a save: only what was sent and really stored leaves the list.
 * A save that failed, or that another tab won, stored nothing, so nothing is dropped.
 */
export function pendingAfterSave(
  pending: readonly JourneyEvent[],
  sent: readonly JourneyEvent[],
  outcome: "SAVED" | "STALE" | "FAILED",
): readonly JourneyEvent[] {
  if (outcome !== "SAVED") return pending;
  return pending.filter(event => !sent.includes(event));
}

export type SavedRun =
  | { readonly status: "SAVED"; readonly story: StoryState }
  /** Another tab wrote first: this gesture is discarded and the stored point is returned. */
  | { readonly status: "STALE"; readonly story: StoryState };

/** Dónde se apunta lo ganado que todavía no consta guardado, para que cerrar a medias no lo borre. */
export interface PendingMoments {
  read(): readonly JourneyEvent[];
  write(moments: readonly JourneyEvent[]): void;
}

const PREFIX = "sylzei.run.pending.";

/** Lo pendiente vive en el navegador: si se cierra la pestaña a mitad de un guardado, sigue ahí. */
/** El navegador puede no tener almacén (sin `localStorage`, o negado): la aventura se abre igual. */
function safeStorage(): Storage | null {
  try { return typeof localStorage === "undefined" ? null : localStorage; } catch { return null; }
}

/**
 * Lo pendiente de una partida se va con ella. Si se borra la partida, o se restaura una copia en su
 * hueco, los puntos de la anterior no pueden volver a la nueva.
 */
export function clearPending(slotId: SlotId): void {
  const storage = safeStorage();
  if (!storage) return;
  const prefix = `${PREFIX}${slotId}.`, keys: string[] = [];
  try {
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (key?.startsWith(prefix)) keys.push(key);
    }
    for (const key of keys) storage.removeItem(key);
  } catch { /* sin almacén no hay nada que borrar */ }
}

export function browserPending(slotId: SlotId, hero: Hero, scriptId: string): PendingMoments {
  const key = `${PREFIX}${slotId}.${hero}.${scriptId}`;
  const storage = safeStorage;
  const parse = (raw: string | null): JourneyEvent[] => {
    if (!raw) return [];
    try {
      const list: unknown = JSON.parse(raw);
      if (!Array.isArray(list)) return [];
      return list.flatMap(item => { const event = JourneyEventSchema.safeParse(item); return event.success ? [event.data] : []; });
    } catch { return []; }
  };
  return {
    read: () => { try { return parse(storage()?.getItem(key) ?? null); } catch { return []; } },
    write: (moments) => {
      try { if (moments.length) storage()?.setItem(key, JSON.stringify(moments)); else storage()?.removeItem(key); }
      catch { /* sin sitio para apuntarlo: se queda solo en memoria */ }
    },
  };
}

/**
 * One hero's run of one zone, saved after every accepted change. The revision comes from the
 * store, never from the screen, so a second tab cannot make this one overwrite it.
 */
export function createStoryRun(store: AdventureStore, slotId: SlotId, hero: Hero, script: StoryScript, pendingStore: PendingMoments = browserPending(slotId, hero, script.id)) {
  let revision: string | null = null;
  // Saves go in a row: a quick second touch must not read the revision the first one already used.
  let queue: Promise<unknown> = Promise.resolve();
  // 3.6.4.02: momentos ganados que todavía no consta que estén guardados. Solo se quita lo que se
  // envió y de verdad quedó en el disco: un corte, o que otra pestaña escriba antes, no borra nada.
  let pending: readonly JourneyEvent[] = pendingStore.read();
  const resumed = (saved: StoryState | null) => resumeStory(script, saved, hero).state;

  async function open(): Promise<OpenedRun> {
    const save = await store.load(slotId, hero, script.id);
    revision = save.revision;
    // A save from another adventure or hero is not resumed; it is replaced by this run's first change.
    return { story: resumed(save.story), events: save.events, resumed: save.story !== null && resumed(save.story).beatId === save.story.beatId, revision };
  }

  function save(story: StoryState, moments: readonly JourneyEvent[] = []): Promise<SavedRun> {
    const known = new Set(pending.map(event => event.eventId));
    pending = [...pending, ...moments.filter(event => !known.has(event.eventId))];
    pendingStore.write(pending);
    const task = queue.then(async () => {
      if (revision === null) throw Error("La aventura todavía no se ha abierto");
      const batch = pending;
      const result = await store.commit(slotId, hero, script.id, revision, { story, moments: batch });
      revision = result.save.revision;
      // Lo guardado se reconoce por su identificador, no por "el envío entero": si durante la espera
      // se ganó algo más, eso sigue pendiente; y si otra pestaña escribió antes, lo que sí llegó a
      // estar en el disco se descuenta igual.
      const stored = new Set(result.save.events.map(event => event.eventId));
      pending = pending.filter(event => !stored.has(event.eventId));
      pendingStore.write(pending);
      return result.status === "SAVED" ? { status: "SAVED" as const, story } : { status: "STALE" as const, story: resumed(result.save.story) };
    });
    // One failure must not stop the saves that come after it.
    queue = task.catch(() => undefined);
    return task;
  }

  return { open, save, get revision() { return revision; }, get pending() { return pending; } };
}
