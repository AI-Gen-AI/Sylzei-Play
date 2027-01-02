import { describe, expect, it } from "vitest";
import { TORRE } from "../src/content/torre/guion.js";
import { dialogueLines, initialDialogue, readDialogue, stepDialogue } from "../src/adventure/dialogue/dialogue.js";

const welcome = TORRE.beats.find(beat => beat.id === "llegada");
if (welcome?.kind !== "TALK") throw Error("Missing canon welcome dialogue");
const sample = [
  { who:"hero", text:"A", voice:{max:"voice_a",nova:"voice_b"} },
  { who:"buddy", text:"B", voice:{max:"voice_c",nova:"voice_d"} },
  { who:"static", text:"C", voice:"voice_e", onlyFor:"max" },
] as const;

describe("TC-087: walking dialogue projection", () => {
  it("cites the canonical line and voice for each hero and never shows the null cast", () => {
    expect(dialogueLines(welcome.lines,"max")).toEqual([{who:"max",name:"Max",text:welcome.lines[1]!.text,voice:"max_m003"}]);
    expect(dialogueLines(welcome.lines,"nova")).toEqual([{who:"nova",name:"Nova",text:welcome.lines[0]!.text,voice:"nova_n000"}]);
  });
  it("names Static with an ellipsis and only plays one speaker at a time", () => {
    const lines = dialogueLines(sample,"max");
    expect(lines.map(line=>line.name)).toEqual(["Max","Nova","…"]);
    const current = initialDialogue("example",lines);
    expect(readDialogue(current,lines)?.name).toBe("Max");
    const next = stepDialogue(current,lines,{kind:"NEXT",shown:current});
    expect(readDialogue(next,lines)?.name).toBe("Nova");
  });
  it("uses the established Spanish display name for the Nulos", () => {
    expect(dialogueLines([{who:"nulls",text:"Diálogo",voice:"test_nulos"}],"nova"))
      .toEqual([{who:"nulls",name:"Los Nulos",text:"Diálogo",voice:"test_nulos"}]);
  });
  it("repeat keeps the line, delivery of the same NEXT twice cannot skip, and explicit skip does not loop", () => {
    const lines = dialogueLines(sample,"max");
    const a = initialDialogue("example",lines);
    const repeat = stepDialogue(a,lines,{kind:"REPEAT",shown:a});
    expect(repeat).toMatchObject({index:0,delivery:1,done:false});
    const b = stepDialogue(repeat,lines,{kind:"NEXT",shown:repeat});
    expect(b.index).toBe(1);
    expect(stepDialogue(b,lines,{kind:"NEXT",shown:repeat})).toBe(b);
    const end = stepDialogue(b,lines,{kind:"SKIP",shown:b});
    expect(end.done).toBe(true);
    expect(readDialogue(end,lines)).toBeNull();
    expect(stepDialogue(end,lines,{kind:"NEXT",shown:end})).toBe(end);
  });
});
