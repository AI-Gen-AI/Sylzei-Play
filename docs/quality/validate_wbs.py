"""Read-only integrity check of WBS v0.4 and its initial SDD register."""
import csv
import hashlib
import json
import re
import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path
from collections import Counter

root = Path(__file__).resolve().parents[2]
wbs = root / "docs/project/wbs/v0.4"
meta = json.loads((wbs / "source.json").read_text(encoding="utf-8"))

def read(name):
    with (wbs / name).open(encoding="utf-8", newline="") as f:
        return list(csv.reader(f))

for name, expected in meta["sourceCsvSha256"].items():
    assert hashlib.sha256((wbs/name).read_bytes()).hexdigest() == expected, name

edt = read("edt.csv")[1:]
tasks = read("actividades.csv")[1:]
p_cases = read("aceptacion.csv")[1:]
packages = {r[0] for r in edt if r[1] == "3"}
parents = {r[0]:r[2] for r in edt}
assert len(edt) == len(parents) == 53
assert all(k=="0" or v in parents for k,v in parents.items())
assert Counter(r[1] for r in edt)=={"0":1,"1":5,"2":10,"3":37}
ids = [r[0] for r in tasks]
assert len(ids) == len(set(ids)) == 144
assert len(packages) == 37 and len(p_cases) == 15
assert all(r[1] in packages and r[0].startswith(r[1]+".") for r in tasks)
deps = {r[0]: [x.strip() for x in r[4].split(",") if x.strip()] for r in tasks}
seen, active = set(), set()
def visit(k):
    assert k in deps and k not in active, f"invalid dependency/cycle: {k}"
    if k in seen: return
    active.add(k)
    for dep in deps[k]: visit(dep)
    active.remove(k)
    seen.add(k)
for k in ids: visit(k)

# Verify the reconstructed Excel data copy against every exported cell.
book = next(wbs.glob("*.xlsx"))
assert hashlib.sha256(book.read_bytes()).hexdigest()==meta["xlsxDataCopySha256"]
ns = {"s":"http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
def col_index(ref):
    n=0
    for ch in re.match(r"[A-Z]+",ref).group():
        n=n*26+ord(ch)-64
    return n-1
with zipfile.ZipFile(book) as z:
    names=[s.attrib["name"] for s in ET.fromstring(z.read("xl/workbook.xml")).findall("s:sheets/s:sheet",ns)]
    assert names==["Guia","EDT","Actividades","Aceptacion","Fuentes"]
    shared=[]
    if "xl/sharedStrings.xml" in z.namelist():
        for si in ET.fromstring(z.read("xl/sharedStrings.xml")).findall("s:si",ns):
            shared.append("".join(t.text or "" for t in si.findall(".//s:t",ns)))
    for i,name in enumerate(names,1):
        wanted=read(name.lower()+".csv")
        actual=[[""]*len(wanted[0]) for _ in wanted]
        x=ET.fromstring(z.read(f"xl/worksheets/sheet{i}.xml"))
        for rr in x.findall("s:sheetData/s:row",ns):
            ridx=int(rr.attrib["r"])-1
            for c in rr.findall("s:c",ns):
                v=c.find("s:v",ns)
                typ=c.get("t")
                val=(v.text or "") if v is not None else ""
                if typ=="s" and val: val=shared[int(val)]
                if typ=="inlineStr": val="".join(t.text or "" for t in c.findall(".//s:t",ns))
                if val:
                    j=col_index(c.attrib["r"])
                    assert 0<=ridx<len(wanted) and 0<=j<len(wanted[0]), (name,c.attrib["r"])
                    actual[ridx][j]=val
        assert actual==wanted, (name,[(i,a,b) for i,(a,b) in enumerate(zip(actual,wanted)) if a!=b][:3])

spec_root=root/"docs/specs/v0.1-alpha"
specs = json.loads((spec_root/"specifications.json").read_text(encoding="utf-8"))["tasks"]
assert len(specs) == 144 and {x["id"] for x in specs} == set(ids)
assert len(list(spec_root.glob("*.md")))==37
original = {r[0]: r for r in tasks}
source_ids={r[0] for r in read("fuentes.csv")[1:]}
for s in specs:
    r = original[s["id"]]
    assert s["acceptanceOriginal"] == r[6] and s["deliverable"] == r[5]
    assert s["predecessors"] == deps[s["id"]]
    assert set(s["sourceRefs"]) <= source_ids
    assert s["scenario"] and s["guardrail"] and s["verificationKind"] and s["definitionOfDone"]
    assert s["specState"] == "DRAFT_REVIEW" and s["testImplementation"] is None and s["result"] is None
    text = (root / s["specPath"]).read_text(encoding="utf-8")
    assert s["acceptanceId"] in text and s["caseId"] in text and s["anchor"] in text
    assert s["scenario"] in text and s["guardrail"] in text and s["definitionOfDone"] in text
with (root/"docs/quality/traceability.csv").open(encoding="utf-8",newline="") as f:
    trace = list(csv.reader(f))[1:]
assert len(trace) == len(ids) and {r[0] for r in trace} == set(ids)
for p in p_cases:
    assert all(x.strip() in deps for x in p[3].split(",") if x.strip())
    assert p[0] in (root/"docs/quality/ACCEPTANCE.md").read_text(encoding="utf-8")
for p in [root/"AGENTS.md",root/"docs/specs/README.md",root/"docs/project/wbs/README.md",root/"docs/product/REFERENCE.md",root/"docs/architecture/REFERENCE.md"]:
    for link in re.findall(r"\]\(([^)]+)\)",p.read_text(encoding="utf-8")):
        if not link.startswith(("http://","https://","#")):
            assert (p.parent/link.split("#")[0]).exists(), (p,link)
print("PASS: 5/5 CSV exact normalized hashes and Excel data cells match.")
print("PASS: 5 control accounts, 10 deliverables, 37 work packages, 144 activities, 144 SDD contracts, 144 trace rows, 15 P cases; dependencies acyclic.")
print("Methods:",dict(Counter(x["verificationKind"] for x in specs)))
print("This verifies document integrity, not acceptance of product behavior.")
