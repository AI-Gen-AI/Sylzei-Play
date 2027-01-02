import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { initialDialogue, readDialogue, stepDialogue, type DialogueState, type SpokenLine } from "./dialogue.js";
import "./dialogue-panel.css";

const Ear = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11" /></svg>;

type Props = {
  /** A different cue occurrence needs a new id, even on the same story beat. */
  beatId: string;
  lines: readonly SpokenLine[];
  onComplete: () => void;
  onDelivery?: (line: SpokenLine) => void;
};

/** A bubble. The scene hangs it over whoever speaks. */
export function DialoguePanel(props: Props) {
  return <DialogueCue key={props.beatId} {...props} />;
}

function Bubble({ line, onRepeat, children }: { line: SpokenLine; onRepeat: () => void; children?: React.ReactNode }) {
  return <section className="torre-bubble" data-dialogue-panel data-voice={line.voice} data-who={line.who} aria-label="Diálogo">
    <div role="status" aria-live="polite" aria-atomic="true">
      <strong data-dialogue-speaker>{line.name}</strong>
      <p data-dialogue-text>{line.text}</p>
    </div>
    <button type="button" className="torre-bubble-ear" data-dialogue-repeat aria-label="Oírlo otra vez" onClick={onRepeat}><Ear /></button>
    {children}
  </section>;
}

function DialogueCue({ beatId, lines, onComplete, onDelivery }: Props) {
  const [cue, setCue] = useState(() => initialDialogue(beatId, lines));
  const next = useRef<HTMLButtonElement>(null);
  const reported = useRef<DialogueState | null>(null);
  const line = readDialogue(cue, lines);
  useLayoutEffect(() => { next.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    if (reported.current === cue) return;
    reported.current = cue;
    if (cue.done) onComplete();
    else if (line) onDelivery?.(line);
  }, [cue, line, onComplete, onDelivery]);
  if (!line) return null;
  const act = (kind: "NEXT" | "REPEAT" | "SKIP") => setCue(current => stepDialogue(current, lines, { kind, shown: cue }));
  return <Bubble line={line} onRepeat={() => act("REPEAT")}>
    <div className="torre-bubble-actions" onKeyDown={event => { if (event.repeat && (event.key === "Enter" || event.key === " ")) event.preventDefault(); }}>
      {cue.index < lines.length - 1 && <button type="button" className="torre-bubble-skip" data-dialogue-skip onClick={() => act("SKIP")}>Saltar</button>}
      <button type="button" className="torre-bubble-next" data-dialogue-next ref={next} onClick={event => { if (event.detail < 2) act("NEXT"); }}>Sigue</button>
    </div>
  </Bubble>;
}

/** A question stays until the child decides: there is no Next. */
export function QuestionBubble({ line, onDelivery }: { line: SpokenLine; onDelivery: (line: SpokenLine) => void }) {
  useEffect(() => onDelivery(line), [line, onDelivery]);
  return <Bubble line={line} onRepeat={() => onDelivery(line)} />;
}
