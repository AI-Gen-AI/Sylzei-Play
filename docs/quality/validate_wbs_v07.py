"""Comprueba la WBS v0.7: identificadores, dependencias, responsables y conciliación con v0.6."""
import csv
from collections import Counter
from pathlib import Path

wbs = Path(__file__).resolve().parents[2] / "docs/project/wbs"


def read(path):
    with (wbs / path).open(encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


tasks, old, moved = read("v0.7/actividades.csv"), read("v0.6-candidate/actividades-conciliadas.csv"), read("v0.7/conciliacion.csv")
by_id = {t["id"]: t for t in tasks}
old_ids = {o["id"] for o in old}
states = {"BACKLOG", "SPEC_READY", "READY", "IN_PROGRESS", "QA_REVIEW", "ACCEPTED", "DONE", "BLOCKED", "CHANGES_REQUESTED"}

assert len(by_id) == len(tasks), "identificadores repetidos"
assert not set(by_id) & old_ids, f"reutiliza un ID anterior: {set(by_id) & old_ids}"
deps = {t["id"]: [d for d in t["predecesoras"].split(",") if d] for t in tasks}
for t in tasks:
    i = t["id"]
    assert None not in t and None not in t.values(), f"{i}: una coma sin comillas parte la fila"
    assert i.startswith(t["paquete"] + "."), f"{i}: paquete"
    assert t["responsable"] and t["revisor"] and t["responsable"] != t["revisor"], f"{i}: nadie se revisa a sí mismo"
    assert t["talla"] in {"S", "M", "L"} and t["estado"] in states and len(t["criterio_de_aceptacion"]) > 30, f"{i}: datos"
    for d in deps[i]:
        assert d in by_id, f"{i}: depende de {d}, que no existe"
        assert by_id[d]["corte"] <= t["corte"], f"{i}: depende de un corte posterior ({d})"
    if t["estado"] in {"READY", "IN_PROGRESS"}:
        late = [d for d in deps[i] if by_id[d]["estado"] not in {"ACCEPTED", "DONE"}]
        assert not late, f"{i}: no está listo, espera a {late}"

seen, active = set(), set()


def visit(i):
    assert i not in active, f"dependencia circular en {i}"
    if i in seen:
        return
    active.add(i)
    for d in deps[i]:
        visit(d)
    active.remove(i)
    seen.add(i)


for i in by_id:
    visit(i)

assert [m["id"] for m in moved] == [o["id"] for o in old], "falta conciliar alguna actividad anterior"
for m in moved:
    assert m["decision"] in {"CONSERVAR", "CONTINUA", "APLAZAR"}
    assert (m["decision"] == "CONTINUA") == bool(m["continua_en"]) and (not m["continua_en"] or m["continua_en"] in by_id), m["id"]

print(f"WBS v0.7 correcta: {len(tasks)} actividades, {len(moved)} anteriores conciliadas")
print("Por corte:", dict(sorted(Counter(t["corte"] for t in tasks).items())))
print("Por responsable:", dict(Counter(t["responsable"] for t in tasks)))
print("Por estado:", dict(Counter(t["estado"] for t in tasks)))
