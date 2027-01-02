import { describe, expect, it } from "vitest";
import { createVoice } from "../src/adventure/sound/voice.js";

const tick = () => new Promise<void>(resolve => setTimeout(resolve));
function rig(load: (url: string) => Promise<string> = async url => url) {
  const live = new Set<string>(), heard: string[] = [];
  let most = 0;
  const ends: (() => void)[] = [];
  const voice = createVoice<string>(load, (clip, ended) => {
    live.add(clip); heard.push(clip); most = Math.max(most, live.size);
    ends.push(() => { live.delete(clip); ended(); });
    return () => { live.delete(clip); };
  });
  return { voice, live, heard, ends, most: () => most };
}

describe("AC-136: one voice at a time", () => {
  it("never overlaps in a hundred fast advances, even when recordings load out of order", async () => {
    const { voice, heard, most } = rig(url => new Promise(resolve => setTimeout(() => resolve(url), (Number(url) * 7) % 5)));
    for (let i = 0; i < 100; i++) { voice.say(String(i)); if (i % 9 === 0) await tick(); }
    await new Promise(resolve => setTimeout(resolve, 30));
    expect(most()).toBe(1);
    expect(heard.at(-1)).toBe("99");
  });
  it("AC-088: a missing recording is silent and the next one still plays", async () => {
    const { voice, heard } = rig(async url => { if (url === "missing") throw Error("404"); return url; });
    voice.say("missing"); await tick();
    voice.say(undefined); await tick();
    voice.say("ok"); await tick();
    expect(heard).toEqual(["ok"]);
  });
  it("muting cuts the current voice and keeps the next ones quiet until it is turned on", async () => {
    const { voice, live, heard } = rig();
    voice.say("a"); await tick();
    voice.mute(true);
    expect(live.size).toBe(0);
    voice.say("b"); await tick();
    voice.mute(false);
    voice.say("c"); await tick();
    expect(heard).toEqual(["a", "c"]);
  });
});

describe("varias frases de un mismo momento", () => {
  it("suenan una detrás de otra, sin pisarse, y se salta la que no tiene archivo", async () => {
    const { voice, heard, ends, most } = rig(async url => { if (url === "missing") throw Error("404"); return url; });
    voice.sayAll(["a", undefined, "missing", "b"]); await tick();
    expect(heard).toEqual(["a"]);
    ends[0]!(); await tick();
    expect(heard).toEqual(["a", "b"]);
    expect(most()).toBe(1);
  });
  it("avanzar corta la cola: el final de una frase vieja no trae la siguiente", async () => {
    const { voice, heard, ends } = rig();
    voice.sayAll(["a", "b"]); await tick();
    voice.say("c"); await tick();
    ends[0]!(); await tick();
    expect(heard).toEqual(["a", "c"]);
  });
});
