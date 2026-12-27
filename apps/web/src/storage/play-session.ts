/** The beat that tells the rest of the app a screen is playing right now. It expires on its own. */
export const PLAY_SESSION_KEY = "sylzei.play.session";
const FRESH_MS = 30_000;
const BEAT_MS = 10_000;
type Beats = Record<string, number>;

function defaultArea(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function read(area: Storage): string | null {
  try {
    return area.getItem(PLAY_SESSION_KEY);
  } catch {
    return null;
  }
}

function parse(raw: string | null): Beats | "invalid" | null {
  if (raw === null) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null || Array.isArray(value)) return "invalid";
    const beats: Beats = {};
    for (const [tab, at] of Object.entries(value as Record<string, unknown>)) {
      if (typeof at !== "number" || !Number.isFinite(at)) return "invalid";
      beats[tab] = at;
    }
    return beats;
  } catch {
    return "invalid";
  }
}

/** A game is on screen while any tab's beat is fresh. A value that cannot be read blocks. */
export function playSessionLive(now = Date.now(), area: Storage | null = defaultArea()): boolean {
  if (!area) return false;
  const beats = parse(read(area));
  if (beats === null) return false;
  if (beats === "invalid") return true;
  return Object.values(beats).some(at => now - at < FRESH_MS);
}

/**
 * Beats for this tab until the returned function is called, the page is hidden, or the tab dies.
 * Each tab keeps and removes only its own entry, so two open tabs do not cancel each other.
 */
export function startPlaySessionBeat(area: Storage | null = defaultArea()): () => void {
  if (!area) return () => {};
  const tabId = crypto.randomUUID();
  const write = (next: Beats) => {
    try {
      if (Object.keys(next).length) area.setItem(PLAY_SESSION_KEY, JSON.stringify(next));
      else area.removeItem(PLAY_SESSION_KEY);
    } catch {
      // Full or blocked storage: the beat simply does not happen.
    }
  };
  const beat = () => {
    const now = Date.now();
    const beats = parse(read(area));
    const next: Beats = {};
    if (beats && beats !== "invalid") {
      for (const [tab, at] of Object.entries(beats)) if (now - at < FRESH_MS) next[tab] = at;
    }
    next[tabId] = now;
    write(next);
  };
  let timer = 0;
  const clear = () => {
    globalThis.clearInterval(timer);
    const beats = parse(read(area));
    if (!beats || beats === "invalid" || !(tabId in beats)) return;
    const next = { ...beats };
    delete next[tabId];
    write(next);
  };
  beat();
  timer = globalThis.setInterval(beat, BEAT_MS) as unknown as number;
  const host = typeof window === "undefined" ? null : window;
  host?.addEventListener("pagehide", clear);
  return () => {
    host?.removeEventListener("pagehide", clear);
    clear();
  };
}
