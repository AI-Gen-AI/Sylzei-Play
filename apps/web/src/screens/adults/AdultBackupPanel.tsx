import { useEffect, useId, useRef, useState } from "react";
import { SlotIdSchema, type SaveSlot, type SlotId } from "@sylzei/content-schemas";
import { db, deleteSlotSafely, exportSlotBackup, importSlotBackupSafely } from "../../storage/db";
import { previewSlotBackup } from "./backup-preview";
import { loadWorldProgress } from "../ux3/progress.js";
import "./adult-backup.css";

const names: Record<SlotId, string> = { slot_1: "Partida 1", slot_2: "Partida 2", slot_3: "Partida 3" };
const slotStamp = (slot?: SaveSlot) => slot ? JSON.stringify([
  slot.replayImportRevision, slot.createdAtIso, slot.lastActiveAtIso, slot.emblemId,
  slot.activeCompanionId, slot.audioMuted, slot.subtitlesEnabled,
]) : null;

type CheckedFile = ReturnType<typeof previewSlotBackup> & { raw: unknown; name: string };

/** AC-189: what the adult loses, not only the slot number. */
async function describeSlot(slotId: SlotId): Promise<string> {
  const [progress, energy, slot] = await Promise.all([
    loadWorldProgress(slotId).catch(() => null),
    db.journeyEvents.where("slotId").equals(slotId).count().catch(() => 0),
    db.saveSlots.get(slotId),
  ]);
  const heroes = progress ? (["Max", "Nova"] as const).filter(hero => progress[hero].status !== "NOT_STARTED") : [];
  const hero = heroes.length ? heroes.join(" y ") : "sin recorrido";
  const day = slot?.lastActiveAtIso
    ? new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(slot.lastActiveAtIso))
    : "sin fecha";
  return `${hero} · ${energy} de energía · último día ${day}`;
}
type Confirmation = { action: "restore" | "delete"; target: SlotId; stamp: string | null; lost: string };
type Feedback = { kind: "status" | "alert"; text: string };

/** Mount only inside the adult area, outside an active adventure. WBS 3.2.5.02. */
export function AdultBackupPanel({ isGameRunning }: { isGameRunning?: () => boolean } = {}) {
  const id = useId();
  const [slots, setSlots] = useState<SaveSlot[] | null>(null);
  const [selected, setSelected] = useState<SlotId | "">("");
  const [checked, setChecked] = useState<CheckedFile | null>(null);
  const [download, setDownload] = useState<{ blob: Blob; name: string } | null>(null);
  const [url, setUrl] = useState("");
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const prompt = useRef<HTMLDivElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const promptTrigger = useRef<HTMLButtonElement | null>(null);
  const returning = useRef(false);
  const picker = useRef<HTMLSelectElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const selectedSlot = slots?.find(slot => slot.slotId === selected);

  useEffect(() => {
    let active = true;
    void db.saveSlots.toArray().then(value => { if (active) setSlots(value); }, () => {
      if (active) setFeedback({ kind: "alert", text: "No se pueden leer las partidas. Vuelve a abrir este panel para reintentar." });
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!download) { setUrl(""); return; }
    const objectUrl = URL.createObjectURL(download.blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [download]);

  // AC-189: the focused button is always the one that does nothing.
  // Only when the prompt opens: the detail that arrives later must not pull the focus back.
  const asking = !!confirmation;
  useEffect(() => { if (asking) cancel.current?.focus(); }, [asking]);

  // The trigger stays disabled while a copy is being prepared, so the focus goes back once it can take it.
  useEffect(() => {
    if (asking || busy || !returning.current) return;
    returning.current = false;
    promptTrigger.current?.focus();
  }, [asking, busy]);

  async function run(work: () => Promise<void>, failure: string) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setFeedback(null);
    try { await work(); }
    catch { setFeedback({ kind: "alert", text: failure }); }
    finally { lock.current = false; setBusy(false); }
  }

  function selectFile(file?: File) {
    setChecked(null);
    setConfirmation(null);
    setFeedback(null);
    if (!file) return;
    void run(async () => {
      const raw: unknown = JSON.parse(await file.text());
      setChecked({ ...previewSlotBackup(raw), raw, name: file.name });
    }, "No se puede abrir la copia. El archivo no es compatible o está dañado. No se ha cambiado ninguna partida.");
  }

  function prepare(trigger: HTMLButtonElement, action: Confirmation["action"]) {
    if (!selected || lock.current) return;
    promptTrigger.current = trigger;
    setFeedback(null);
    const target = selected;
    setConfirmation({ action, target, stamp: slotStamp(selectedSlot), lost: "" });
    void describeSlot(target).then(lost => {
      setConfirmation(current => current && current.target === target && current.action === action ? { ...current, lost } : current);
    });
  }

  function confirm() {
    if (!confirmation || confirmation.target !== selected || lock.current) return;
    const { action, target, stamp } = confirmation;
    if (action === "restore" && !checked) return;
    // AC-189: check again right before restoring or deleting, not only on open.
    if (isGameRunning?.()) {
      setConfirmation(null);
      picker.current?.focus();
      setFeedback({ kind: "alert", text: "Hay una partida en curso. Ciérrala antes de cambiar las partidas." });
      return;
    }
    const file = checked;
    setConfirmation(null);
    picker.current?.focus();
    void run(async () => {
      // Check the slot reviewed by the adult in the same transaction as the
      // engine write. An empty target cannot silently become a replacement.
      const result = await db.transaction("rw", db.tables, async () => {
        if (isGameRunning?.()) return "playing" as const;
        if (slotStamp(await db.saveSlots.get(target)) !== stamp) return null;
        if (action === "delete") { await deleteSlotSafely(target); return { skippedRows: 0 }; }
        return importSlotBackupSafely(file!.raw, target);
      });
      if (result === "playing") {
        setFeedback({ kind: "alert", text: "Hay una partida en curso. Ciérrala antes de cambiar las partidas." });
        return;
      }
      const nextSlots = await db.saveSlots.toArray().catch(() => null);
      setSlots(nextSlots);
      if (!result) {
        setFeedback({ kind: "alert", text: `${names[target]} cambió desde que la elegiste. No se ha cambiado ninguna partida. Revisa el destino y vuelve a confirmar.` });
        return;
      }
      if (action === "restore") {
        setChecked(null);
        if (fileInput.current) fileInput.current.value = "";
      }
      const skipped = result.skippedRows;
      const text = action === "delete" ? `Se ha borrado ${names[target]}.` :
        `Copia restaurada en ${names[target]}.${skipped ? skipped === 1 ? " Se ha apartado 1 dato que no se pudo leer." : ` Se han apartado ${skipped} datos que no se pudieron leer.` : ""}`;
      setFeedback({ kind: "status", text: text + (nextSlots ? "" : " Vuelve a abrir el panel para actualizar la lista de partidas.") });
    }, "No se ha podido completar la operación. No se ha cambiado ninguna partida.");
  }

  const detail = confirmation?.lost ? ` · ${confirmation.lost}` : "";

  return <section className="adult-backup" aria-labelledby={`${id}-title`}>
    <header>
      <h2 id={`${id}-title`}>Copia de seguridad</h2>
      <p>Guarda una copia en un archivo o recupera una partida desde una copia. No se envía nada por internet.</p>
    </header>
    <div className="adult-backup__field">
      <label htmlFor={`${id}-slot`}>Partida para copiar, restaurar o borrar</label>
      <select id={`${id}-slot`} ref={picker} value={selected} disabled={busy || !slots} onChange={event => {
        const parsed = SlotIdSchema.safeParse(event.currentTarget.value);
        setSelected(parsed.success ? parsed.data : "");
        setDownload(null);
        setConfirmation(null);
        setFeedback(null);
      }}>
        <option value="">Elige una partida</option>
        {SlotIdSchema.options.map(slot => <option key={slot} value={slot}>
          {names[slot]} · {slots?.some(row => row.slotId === slot) ? "Ocupada" : "Vacía"}
        </option>)}
      </select>
    </div>
    <fieldset disabled={busy || !!confirmation}>
      <legend>Guardar una copia</legend>
      <button type="button" disabled={!selectedSlot} onClick={() => {
        if (!selectedSlot) return;
        const target = selectedSlot.slotId;
        setDownload(null);
        void run(async () => {
          const copy = await exportSlotBackup(target, new Date().toISOString());
          const blob = new Blob([JSON.stringify(copy)], { type: "application/json" });
          setDownload({ blob, name: `sylzei-partida-${SlotIdSchema.options.indexOf(target) + 1}.json` });
          const skipped = copy.saveSchemaVersion === 3 ? copy.skippedRows : 0;
          setFeedback({ kind: "status", text: `Copia preparada.${skipped ? skipped === 1 ? " No incluye 1 dato que no se pudo leer." : ` No incluye ${skipped} datos que no se pudieron leer.` : ""}` });
        }, "No se ha podido preparar la copia. No se ha cambiado ninguna partida.");
      }}>Preparar copia</button>
      {download && url && <a className="adult-backup__download" href={url} download={download.name}>Descargar archivo JSON</a>}
    </fieldset>
    <fieldset disabled={busy || !!confirmation}>
      <legend>Restaurar desde un archivo</legend>
      <div className="adult-backup__field">
        <div className="adult-backup__file">
          <input id={`${id}-file`} ref={fileInput} className="sr-only" type="file" accept=".json,application/json" onChange={event => selectFile(event.currentTarget.files?.[0])} />
          <label htmlFor={`${id}-file`}>Elegir archivo de copia</label>
        </div>
      </div>
      {checked && <div className="adult-backup__preview" role="status">
        <p><strong>{checked.name}</strong></p>
        <p>Origen: {names[checked.source]}. {checked.version === 3
          ? "Formato actual, compatible con el recorrido y los puntos de aventura."
          : "Formato antiguo: no incluye el recorrido ni los puntos del formato actual."}</p>
        {checked.skipped > 0 && <p>{checked.skipped === 1 ? "Se apartará 1 dato que no se puede leer." : `Se apartarán ${checked.skipped} datos que no se pueden leer.`}</p>}
      </div>}
      <button type="button" disabled={!checked || !selected || !slots} onClick={event => prepare(event.currentTarget, "restore")}>Revisar restauración</button>
    </fieldset>
    <fieldset disabled={busy || !!confirmation}>
      <legend>Borrar una partida local</legend>
      <p>Descarga una copia antes de borrar si quieres conservar esta partida.</p>
      <button type="button" disabled={!selectedSlot} onClick={event => prepare(event.currentTarget, "delete")}>Revisar borrado</button>
    </fieldset>
    {confirmation && <div className="adult-backup__confirm" ref={prompt} tabIndex={-1} role="group" aria-labelledby={`${id}-confirm`}>
      <h3 id={`${id}-confirm`}>{confirmation.action === "delete" ? "Confirmar borrado" : "Confirmar restauración"}</h3>
      <p>{confirmation.action === "delete" ? `Se borrará ${names[confirmation.target]}${detail} de este navegador. No se puede deshacer desde aquí.`
        : confirmation.stamp ? `La copia sustituirá por completo el contenido de ${names[confirmation.target]}${detail}, que ya está ocupada.`
        : `La copia se guardará en ${names[confirmation.target]}, que está vacía.`} Las otras partidas no se cambiarán.</p>
      {confirmation.stamp && <div className="adult-backup__keep">
        <p>{confirmation.action === "delete" ? "Antes de borrarla puedes guardar una copia de lo que hay ahora." : "Antes de sustituirla puedes guardar una copia de lo que hay ahora."}</p>
        <button type="button" disabled={busy} onClick={() => void run(async () => {
          const copy = await exportSlotBackup(confirmation.target, new Date().toISOString());
          const blob = new Blob([JSON.stringify(copy)], { type: "application/json" });
          setDownload({ blob, name: `sylzei-partida-${SlotIdSchema.options.indexOf(confirmation.target) + 1}.json` });
        }, "No se ha podido preparar la copia. No se ha cambiado ninguna partida.")}>Guardar copia de lo que hay</button>
        {download && url && <a className="adult-backup__download" href={url} download={download.name}>Descargar copia</a>}
      </div>}
      <div className="adult-backup__actions">
        <button type="button" ref={cancel} onClick={() => {
          returning.current = true;
          setConfirmation(null);
        }}>Cancelar</button>
        <button type="button" data-backup-confirm onClick={confirm}>{confirmation.action === "delete" ? "Borrar partida" : "Restaurar copia"}</button>
      </div>
    </div>}
    {busy && <p role="status">Un momento…</p>}
    {feedback && <p className="adult-backup__feedback" role={feedback.kind}>{feedback.text}</p>}
  </section>;
}
