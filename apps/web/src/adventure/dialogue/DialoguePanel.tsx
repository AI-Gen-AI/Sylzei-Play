import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { initialDialogue, readDialogue, stepDialogue, type DialogueState, type SpokenLine } from "./dialogue.js";
import "./dialogue-panel.css";

type Props = {
  /** A different cue occurrence needs a new id, even on the same story beat. */
  beatId: string;
  lines: readonly SpokenLine[];
  onComplete: () => void;
  onDelivery?: (line: SpokenLine) => void;
};

/** Place in the layout outside the scene canvas, so no line covers an actor or destination. */
export function DialoguePanel(props: Props) {
  return <DialogueCue key={props.beatId} {...props} />;
}

function DialogueCue({ beatId, lines, onComplete, onDelivery }: Props) {
  const [cue,setCue] = useState(() => initialDialogue(beatId,lines));
  const next = useRef<HTMLButtonElement>(null);
  const reported = useRef<DialogueState | null>(null);
  const line = readDialogue(cue,lines);
  useLayoutEffect(() => { next.current?.focus(); }, []);
  useEffect(() => {
    if (reported.current === cue) return;
    reported.current = cue;
    if (cue.done) onComplete();
    else if (line) onDelivery?.(line);
  }, [cue,line,onComplete,onDelivery]);
  if (!line) return null;
  const act = (kind: "NEXT" | "REPEAT" | "SKIP") => setCue(current => stepDialogue(current,lines,{kind,shown:cue}));
  return <section className="torre-dialogue-panel" data-dialogue-panel aria-label="Diálogo">
    <div role="status" aria-live="polite" aria-atomic="true">
      <strong data-dialogue-speaker>{line.name}</strong>
      <p data-dialogue-text>{line.text}</p>
    </div>
    <div className="torre-dialogue-actions" onKeyDown={event=>{if(event.repeat&&(event.key==="Enter"||event.key===" "))event.preventDefault();}}>
      <button type="button" data-dialogue-repeat onClick={() => act("REPEAT")}>Otra vez</button>
      <button type="button" data-dialogue-next ref={next} onClick={event => { if(event.detail<2)act("NEXT"); }}>Siguiente</button>
      <button type="button" data-dialogue-skip onClick={() => act("SKIP")}>Saltar</button>
    </div>
  </section>;
}
