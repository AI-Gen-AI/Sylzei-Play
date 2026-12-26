import { bindChallengeTouch, type ChallengeDrop } from "../src/mechanics/challenges/challenge-touch.js";
const byId = (id: string) => document.getElementById(id)!;
const box = byId("box"), tray = byId("tray"), piece = byId("piece"), fallback = byId("fallback"), status = byId("status");
const surface = byId("surface");
function place(target: ChallengeDrop<"tray">) {
  const stored = target.kind === "box";
  piece.dataset.location = stored ? "box" : "tray";
  piece.textContent = stored ? "Pieza" : "↶ Pieza";
  piece.setAttribute("aria-label", stored ? "Pieza en caja" : "Pieza en bandeja, se puede devolver");
  fallback.hidden = stored;
  status.textContent = stored ? "Devuelta a la caja." : "En la bandeja.";
}
const tap = () => { status.textContent = "Toque detectado."; };
const unbind = bindChallengeTouch(surface, {
  pieceAt: target => target === piece ? piece : null,
  layout: () => ({ box: box.getBoundingClientRect(), trays: [{ id: "tray", rect: tray.getBoundingClientRect() }] }),
  onTap: tap, onDrop: (_piece, target) => place(target),
  onPreview: (_piece, point) => { surface.dataset.dragging = String(point !== null); },
});
fallback.addEventListener("click", () => place({ kind: "box" }));
piece.addEventListener("click", (event) => { if (event.detail === 0) tap(); });
window.addEventListener("pagehide", unbind, { once: true });
surface.dataset.ready = "true";
