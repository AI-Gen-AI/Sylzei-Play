export const CHALLENGE_TOUCH_SLOP_PX = 26;
export type TouchPoint = Readonly<{ x: number; y: number }>;
export type TouchRect = Readonly<{ left: number; top: number; right: number; bottom: number }>;
export type ChallengeTouch = Readonly<{ pointer: number; origin: TouchPoint; dragging: boolean }>;
export type TouchOutcome = { kind: "tap" } | { kind: "drop"; point: TouchPoint };
export type ChallengeDrop<T> = { kind: "box" } | { kind: "tray"; id: T };

export const beginChallengeTouch = (pointer: number, origin: TouchPoint): ChallengeTouch => ({ pointer, origin, dragging: false });
const movedPastSlop = (origin: TouchPoint, now: TouchPoint) => Math.hypot(now.x - origin.x, now.y - origin.y) > CHALLENGE_TOUCH_SLOP_PX;
export const moveChallengeTouch = (state: ChallengeTouch, pointer: number, at: TouchPoint): ChallengeTouch =>
  state.pointer === pointer && !state.dragging && movedPastSlop(state.origin, at) ? { ...state, dragging: true } : state;
export function finishChallengeTouch(state: ChallengeTouch, pointer: number, point: TouchPoint): TouchOutcome | null {
  if (state.pointer !== pointer) return null;
  return moveChallengeTouch(state, pointer, point).dragging ? { kind: "drop", point } : { kind: "tap" };
}
const contains = (r: TouchRect, p: TouchPoint) => p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom;

/** Rectangles and touch points must both be relative to the viewport (clientX/clientY). */
export function challengeDropTarget<T>(point: TouchPoint, box: TouchRect | null, trays: readonly { id: T; rect: TouchRect }[]): ChallengeDrop<T> | null {
  if (box && contains(box, point)) return { kind: "box" };
  const tray = trays.find(item => contains(item.rect, point));
  return tray ? { kind: "tray", id: tray.id } : null;
}

/** Finger, pencil and mouse behave alike; a second finger or a secondary button never starts a gesture. */
export const acceptsPointer = (e: Pick<PointerEvent, "isPrimary" | "button" | "pointerType">) => e.isPrimary && e.button === 0;

interface ChallengeTouchCallbacks<Piece, Tray> {
  pieceAt(target: EventTarget | null): Piece | null;
  layout(): { box: TouchRect | null; trays: readonly { id: Tray; rect: TouchRect }[] };
  onTap(piece: Piece): void;
  onDrop(piece: Piece, target: ChallengeDrop<Tray>): void;
  /** Optional visual movement only; null ends the preview. */
  onPreview?(piece: Piece, point: TouchPoint | null): void;
}

/** Bind a single primary pointer on a surface. Put `touch-action: none` on movable pieces only. */
export function bindChallengeTouch<Piece, Tray>(surface: HTMLElement, callbacks: ChallengeTouchCallbacks<Piece, Tray>): () => void {
  let active: { piece: Piece; gesture: ChallengeTouch } | null = null;
  const point = (e: PointerEvent): TouchPoint => ({ x: e.clientX, y: e.clientY });
  function clear(pointer?: number) {
    const previous = active;
    if (!previous || (pointer !== undefined && previous.gesture.pointer !== pointer)) return null;
    active = null;
    if (surface.hasPointerCapture(previous.gesture.pointer)) surface.releasePointerCapture(previous.gesture.pointer);
    if (previous.gesture.dragging) callbacks.onPreview?.(previous.piece, null);
    return previous;
  }
  function down(e: PointerEvent) {
    if (active || !acceptsPointer(e)) return;
    const piece = callbacks.pieceAt(e.target);
    if (piece === null) return;
    surface.setPointerCapture(e.pointerId);
    active = { piece, gesture: beginChallengeTouch(e.pointerId, point(e)) };
  }
  function move(e: PointerEvent) {
    if (!active || active.gesture.pointer !== e.pointerId) return;
    active.gesture = moveChallengeTouch(active.gesture, e.pointerId, point(e));
    if (active.gesture.dragging) callbacks.onPreview?.(active.piece, point(e));
  }
  function up(e: PointerEvent) {
    const previous = clear(e.pointerId);
    if (!previous) return;
    const outcome = finishChallengeTouch(previous.gesture, e.pointerId, point(e));
    if (outcome?.kind === "tap") callbacks.onTap(previous.piece);
    else if (outcome?.kind === "drop") {
      const { box, trays } = callbacks.layout();
      const target = challengeDropTarget(outcome.point, box, trays);
      if (target) callbacks.onDrop(previous.piece, target);
    }
  }
  const cancel = (e: PointerEvent) => { clear(e.pointerId); };
  surface.addEventListener("pointerdown", down);
  surface.addEventListener("pointermove", move);
  surface.addEventListener("pointerup", up);
  surface.addEventListener("pointercancel", cancel);
  surface.addEventListener("lostpointercapture", cancel);
  return () => {
    surface.removeEventListener("pointerdown", down);
    surface.removeEventListener("pointermove", move);
    surface.removeEventListener("pointerup", up);
    surface.removeEventListener("pointercancel", cancel);
    surface.removeEventListener("lostpointercapture", cancel);
    clear();
  };
}
