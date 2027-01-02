from pathlib import Path
import csv, json, hashlib, collections, graphlib
ROOT=Path.cwd()
W=ROOT/'docs/project/wbs'
D=W/'v0.6-candidate'
assert not D.exists(), "candidate already exists; reconcile instead of overwrite"
D.mkdir()
def read(p):
 with open(p,encoding='utf-8-sig',newline='') as f:return list(csv.DictReader(f))
def write(name,rows):
 with open(D/name,'w',encoding='utf-8',newline='') as f:
  w=csv.DictWriter(f,lineterminator="\n",fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
base=read(W/'v0.4/actividades.csv')
delta=read(W/'v0.5/activities-delta.csv')
ids={r['ID actividad'] for r in base+delta}
assert len(base)==144 and len(delta)==15 and len(ids)==159 and len({i.rsplit('.',1)[0] for i in ids})==43
e='docs/quality/evidence/'
final=e+'2026-12-11-dp06-b-nova-n2.md'
con=e+'2026-12-10-dp05-convergence-practice.md'
g5=e+'2026-12-10-g5-convergence-coverage.md'
reg=e+'dp06-b-nova-n2/full-regression.log'
# Evidence describes scope, not full acceptance. Do not copy historical BACKLOG as current truth.
rules=[
 ('1.1.1.01,1.1.1.02','AUTOR_VERIFICADO',final,'HEAD, instalación offline congelada, baseline reproducible.'),
 ('1.1.1.03','PARCIAL',final,'Comandos ejecutados y registrados; guía integral de arranque por verificar.'),
 ('1.1.2','AUTOR_VERIFICADO',e+'2026-12-08-g1-contracts.md','33 esquemas en corte actual; contratos y límites.'),
 ('1.1.3','AUTOR_VERIFICADO',final,'Typecheck, build y S9 del candidato.'),
 ('1.2.1.01,1.2.1.04','PARCIAL','GitHub #22/7628008096','Alcance dual actualizado; no aceptación interna completa.'),
 ('1.2.1.02,1.2.1.03','PENDIENTE_DECISION','docs/project/wbs/v0.5/README.md','D-FAM y D-MAX: no se acredita ratificación; runtime no se altera.'),
 ('1.2.2.01,1.2.2.02,1.2.2.03','PARCIAL',final,'Evidencia funcional disponible; conciliación ADR formal pendiente.'),
 ('1.2.2.04,1.2.2.05','PENDIENTE_FISICO','docs/project/wbs/v0.5/README.md','ADR-005 y ratificación con iPad no acreditados.'),
 ('1.2.3.01','PARCIAL','docs/project/wbs/v0.5/README.md','159/43 activa; propuesta v0.6 no sustituye línea base.'),
 ('1.2.3.02,1.2.3.03,1.2.3.04,1.2.4.01','PARCIAL','docs/project/wbs/v0.6-candidate/README.md','Conciliación y red condicionada; capacidad nominal y duraciones reales pendientes.'),
 ('1.2.3.05','PENDIENTE_DECISION','GitHub #22/7628008096','Ratificar v0.6 y calendario, no ejecutado.'),
 ('1.2.4.02','SPEC_READY','GitHub #22/7628008096','GDD/LDD y anexos recibidos, contrato del siguiente corte aún candidato.'),
 ('2.1.1,2.1.2,2.1.3','AUTOR_VERIFICADO',e+'2026-12-08-g2-evaluators.md','Regresión R1/R2 exacta; 97 core actuales. No ratificación educativa.'),
 ('2.2.1.01,2.2.1.02,2.2.1.03,2.2.1.04','PARCIAL',e+'2026-12-09-g2-max-content.md','JSON, grafo y catálogo internos validados; D-MAX/canon/política pendientes.'),
 ('2.2.2,2.2.3','AUTOR_VERIFICADO',e+'2026-12-08-g2-progression.md','Ayudas/monotonía/slot/evolución, pruebas core; política de autor no ratificada.'),
 ('2.2.4.01','PARCIAL',e+'2026-12-09-g2-max-content.md','15 variantes y grupos estáticos; validez pedagógica pendiente.'),
 ('2.2.4.02,2.2.4.03,2.2.4.04','AUTOR_VERIFICADO',e+'2026-12-08-g2-variants.md','Derivador y selector/agotamiento; no asegura diversidad pedagógica.'),
 ('2.2.5.01','PARCIAL',final,'Nova R2 persistente N1–N4; política narrativa-only, falta revisión independiente y variantes autónomas.'),
 ('2.2.5.02','DISEÑO_CANDIDATO','GitHub #22/7627711857','Accesos declarativos propuestos; no nuevas regiones/personajes.'),
 ('3.1.1,3.1.2.01,3.1.2.02,3.1.2.04,3.1.3','AUTOR_VERIFICADO',reg,'Recorrido real Max R1/R2 y pruebas de diagnóstico, construcción, reparación.'),
 ('3.1.2.03','PARCIAL',e+'2026-12-09-dp02-controls.md','Control alternativo y cancelación probados; cobertura específica arrastre pendiente.'),
 ('3.1.4.01,3.1.4.02,3.1.4.03','PARCIAL',con,'Teclado, tacto emulado, etiquetas/comparación; P14/lector/físico pendientes.'),
 ('3.1.4.04','AUTOR_VERIFICADO',reg,'A2 antes de mostrar, error de escritura no revela.'),
 ('3.1.5.01','PARCIAL',con,'Escena Max contextual; puente/soportes C pendientes.'),
 ('3.1.5.02','PARCIAL',final,'B-N2 real y N3 funcional con otra disposición anterior; nuevo acabado N3 pendiente.'),
 ('3.1.5.03','PARCIAL',final,'Caminos contextuales probados; movimiento libre acotado y viajes regionales/rápidos no implementados.'),
 ('3.2.1','AUTOR_VERIFICADO',e+'2026-12-08-g3-storage.md','Native IndexedDB, tres slots, persistencia y recuperación.'),
 ('3.2.2.01','PARCIAL',e+'2026-12-08-g3-storage.md','Suite navegador real existente; fake-indexeddb específico no acreditado ni necesario sin decisión.'),
 ('3.2.2.02,3.2.2.03,3.2.2.04,3.2.2.05','AUTOR_VERIFICADO',e+'2026-12-09-g3-atomic-learning.md','Transacciones, rollback, idempotencia, A2.'),
 ('3.2.3','AUTOR_VERIFICADO',e+'2026-12-10-dp05-backup-atomic.md','Copia/restauración y snapshot atómico; G5 final pendiente.'),
 ('3.2.4','AUTOR_VERIFICADO',reg,'Concurrencia, reentrada, presentación pendiente y recuperación.'),
 ('3.3.1','AUTOR_VERIFICADO',e+'2026-12-09-dp04-world.md','Mundo, retoma, selector, lectura fallida; integración D y físico pendientes.'),
 ('3.3.2','AUTOR_VERIFICADO',reg,'N1–N5 Max autónomo y guiado conservados.'),
 ('3.3.3','AUTOR_VERIFICADO',con,'Banco agotado, pausa, práctica voluntaria y evolución tardía.'),
 ('3.3.4','AUTOR_VERIFICADO',reg,'Forma/ficha, capacidades latentes y presentación persistida. Arte final pendiente.'),
 ('3.3.5.01','AUTOR_VERIFICADO',reg,'Preferencias locales sonido/subtítulos.'),
 ('3.3.5.02,3.3.5.03','PARCIAL',con,'Funciones locales y preferencias probadas; D-FAM y alcance familiar por ratificar.'),
 ('3.3.6.01','AUTOR_VERIFICADO',reg,'Mundo dual y retoma; integración D pendiente.'),
 ('3.3.6.02','AUTOR_VERIFICADO',reg,'N1–N4 real y aislamiento Max/Nova, A2; nuevo acabado N3 y revisión G2.'),
 ('3.3.6.03','PARCIAL',e+'2026-12-09-g3-living-collection.md','Recuerdo Max y ficha; colección dual/función opcional pendiente de canon.'),
 ('3.3.6.04','DISEÑO_CANDIDATO','GitHub #22/7627711857','Colaboración y siguiente personaje; P2 no estimado aquí.'),
 ('4.1.1.01,4.1.1.02,4.1.1.03','PARCIAL','docs/specs/v0.6-learning/media-inventory.json','Inventario local y hashes; no prueba de maestros aprobados completos.'),
 ('4.1.1.04','PENDIENTE_REVISION','docs/specs/v0.6-learning/media-inventory.json','Publicación/licencias, correspondencia audiovisual y aceptación pendientes.'),
 ('4.1.2.01,4.1.2.02,4.1.2.04','PARCIAL',e+'2026-12-09-g4-media-vignettes.md','Derivados internos ilustrados y verificación; no máster animado ni derechos.'),
 ('4.1.2.03','NO_VERIFICADO',e+'2026-12-09-g4-media-vignettes.md','No acreditar spike Safari por navegador Chrome.'),
 ('4.1.3.01,4.1.3.02,4.1.3.03','PARCIAL',e+'2026-12-09-g4-media-vignettes.md','Voz/subtítulos de recorte, aprobación de audio/voz no equivale a derechos.'),
 ('4.1.4.01,4.1.4.02','PARCIAL',final,'Nova atlas y N2; N3/Max arte final, rendimiento y derechos pendientes.'),
 ('4.2.1','PARCIAL',e+'2026-12-09-g4-media-vignettes.md','Fallback, media opcional y subtítulos probados; no acreditar elemento persistente completo.'),
 ('4.2.2','PARCIAL',e+'2026-12-09-g4-media-vignettes.md','Apertura/cierre internos, presentación forma probada; secuencia máster pendiente.'),
 ('4.2.3','PENDIENTE_FISICO',g5,'No evidencia suficiente de iPad físico; reservar y ejecutar con consentimiento.'),
 ('5.1.1','PARCIAL',g5,'Casos/matriz y entorno existentes, falta ejecución independiente completa.'),
 ('5.1.2,5.1.3.01,5.1.3.02,5.1.3.03','PARCIAL',g5,'Revisión focal G5 y autor; no atribuir PASS de autor al independiente.'),
 ('5.1.3.04','PENDIENTE_REVISION',g5,'P14 accesibilidad completa pendiente.'),
 ('5.1.3.05','PENDIENTE_FISICO',g5,'P15 no ejecutado en físico acreditado.'),
 ('5.1.4.01','PARCIAL',final,'Red focal 44 locales, 0 externos; no auditoría integral.'),
 ('5.1.4.02,5.1.4.03','PENDIENTE_REVISION',g5,'Canon/derechos/seguridad y autorización de publicación separadas.'),
 ('5.1.5.01,5.1.5.02,5.1.5.03','PARCIAL',final,'Candidato local y regresión autor; falta integración/aceptación autorizada.'),
 ('5.1.5.04,5.1.5.05,5.1.6.01','PENDIENTE_G5',g5,'Dictamen independiente global exacto pendiente.'),
 ('5.1.6.02','PENDIENTE_FISICO_PRODUCTO',g5,'Físicos y aceptación de Producto separados.')
]
def matched(i,spec):
 return any(i==s or (len(s.split('.'))==3 and i.startswith(s+'.')) for s in spec.split(','))
out=[]
for r in base+delta:
 i=r['ID actividad']; matches=[(st,ev,n) for spec,st,ev,n in rules if matched(i,spec)]
 assert len(matches)<=1,(i,matches)
 st,ev,n=matches[0] if matches else ('NO_VERIFICADO','', 'Sin evidencia específica en el corte inspeccionado.')
 owner=r['Cuenta']
 nominal='DT/ChatGPT (integración y pruebas de autor)' if owner in ('G1','G3') else ('DT/ChatGPT (evidencia técnica de autor); especialista G2 por confirmar' if owner=='G2' else 'Nominal y disponibilidad por confirmar')
 out.append({'id':i,'paquete':i.rsplit('.',1)[0],'cuenta':owner,'actividad':r.get('Actividad ejecutable',r.get('Actividad')),'prioridad':r.get('Prioridad','HEREDADA'),'estado_historico':r.get('Estado',r.get('Estado inicial')),'estado_observado':st,'evidencia':ev,'brecha_siguiente':n,'responsable_nominal_o_capacidad':nominal,'predecesoras_fs_historicas':r['Predecesoras FS (propuestas)'],'esfuerzo_real_h':'N/D','esfuerzo_restante_h':'Ver plan de corte; N/D por hoja sin medición','duracion_restante_dias':'N/D; sin capacidad validada','decision_delta':'CONSERVAR_BASE','fuente':'v0.4' if r in base else 'v0.5.1'})
# Candidate estimates are planning assumptions, not time reports.
# Phase I G1/G3: 16–24 local control + 40–56 integrated objects (including 12–16 author QA) = 56–80.
cand=[
 ('4.1.4.03','I','G4','Arte de dos tramos, obstáculo y objeto','4.1.4.01,1.2.4.02',12,20,'ACEPTAR_CANDIDATO','Dos layouts y anclas, activos reutilizables, sin generación autorizada.'),
 ('3.3.6.05','I','G3','Dos tramos; objeto temporal, obstáculo, rango, persistencia e idempotencia','3.1.5.03@local,3.3.6.02,4.1.4.03',40,56,'REFINAR','Depender de entrega local, no de Corrientes/Sinapsis; 12–16 h pruebas autor incluidas.'),
 ('5.1.7.01','I','G5','Validación independiente piloto movimiento/recogida','3.3.6.05,5.1.6.02',12,20,'ACEPTAR_CANDIDATO','P15 físicos aplicables y Producto, no sustituir G5 por autor.'),
 ('2.2.6.01','II','G2','Contrato común de contenido/fichas, mapeo y fuentes','2.2.1.04,2.2.5.01',8,12,'ACEPTAR_CANDIDATO','Diseño en paralelo ahora; estimación restante para revisión/ratificación, no recrear núcleo.'),
 ('2.2.6.02','II','G2','Dos fichas, ejemplos y variantes revisados','2.2.6.01',12,20,'ACEPTAR_CANDIDATO','Artefactos versionados iniciales entregados; revisión especializada y pruebas pendientes.'),
 ('4.1.4.04','II','G4','Medios y metadatos de un segmento por personaje','2.2.6.01,4.1.1.04',8,16,'ACEPTAR_CANDIDATO','Derechos y disponibilidad; alternativa texto/imagen.'),
 ('3.3.7.01','II','G3','Libro mínimo, dos fichas, estado real y práctica retomable','2.2.6.02,3.3.3.03,3.3.4.02,5.1.7.01',16,24,'REFINAR','Diseño anticipado; implementación después del piloto I ratificado. Sin nueva tabla.'),
 ('3.3.7.02','II','G3','Vincular Historias/episodios, concepto y juego','3.3.7.01,4.1.4.04',8,12,'ACEPTAR_CANDIDATO','Vídeo opcional, fallback, no acreditación por consumo.'),
 ('5.1.7.02','II','G5','Validación educativa y audiovisual mínima','3.3.7.02,5.1.6.02',12,20,'ACEPTAR_CANDIDATO','LD, aislamiento y revisión G2/Producto; piloto adulto.'),
 ('3.3.8.01','III','G3','Compañero activo reversible Max/Nova','3.3.6.01,3.3.4.02,5.1.7.01,5.1.7.02',12,16,'REFINAR','Solo preferencia opcional; iniciar implementación tras II, no nueva identidad.'),
 ('3.3.8.02','III','G3/G2','Práctica compartida; Syn opcional comparado con ausencia de contador','3.3.8.01,3.3.7.01,2.2.6.02',20,32,'REFINAR','16–24 h G3 +4–8 h G2; sin persistencia hasta valorar utilidad; decidir retirada.'),
 ('5.1.7.03','III','G5','Validación compañero y Syn, seguridad y accesibilidad','3.3.8.02,5.1.7.02',8,12,'ACEPTAR_CANDIDATO','Sin presión o bloqueo; aprobación Producto o retirar contador.')
]
assert len(cand)==12 and not ids.intersection({r[0] for r in cand})
for i,phase,role,act,deps,lo,hi,decision,reason in cand:
 nominal='DT/ChatGPT (si se ratifica capacidad)' if role=='G3' else 'Especialista/ejecutor por confirmar; DT solo autor'
 if role=='G3/G2':nominal='DT/ChatGPT G3; G2 especialista por confirmar'
 out.append({'id':i,'paquete':i.rsplit('.',1)[0],'cuenta':role,'actividad':act,'prioridad':('P2' if phase=='III' else 'P1')+'/'+phase,'estado_historico':'NO_EXISTE','estado_observado':'DISEÑO_CANDIDATO' if i in ('2.2.6.01','2.2.6.02','4.1.4.04') else 'PROPUESTA_NO_AUTORIZADA_IMPLEMENTACION','evidencia':'GitHub #22/7628008096; docs/specs/v0.6-learning/' if i in ('2.2.6.01','2.2.6.02','4.1.4.04') else 'GitHub #22/7628008096','brecha_siguiente':reason,'responsable_nominal_o_capacidad':nominal,'predecesoras_fs_historicas':deps,'esfuerzo_real_h':'N/D','esfuerzo_restante_h':f'{lo}–{hi}','duracion_restante_dias':f'{lo/8:g}–{hi/8:g} a 8 h/día; sin esperas','decision_delta':decision,'fuente':'v0.6 CANDIDATA'})
assert len(out)==171 and len({r['paquete'] for r in out})==47
p1=[r for r in out if not r['prioridad'].startswith('P2/')]
assert len(p1)==168 and len({r['paquete'] for r in p1})==46
write('actividades-conciliadas.csv',out)
write('delta-decisiones.csv',[r for r in out if r['fuente']=='v0.6 CANDIDATA'])
# Check original dependency graph and candidate graph including logical gate; do not modify originals.
g={r['ID actividad']:set(x.strip() for x in r['Predecesoras FS (propuestas)'].replace(';',',').split(',') if x.strip()) for r in base+delta}
assert set().union(*g.values())<=ids
list(graphlib.TopologicalSorter(g).static_order())
g['3.1.5.03@local']={'3.1.5.01','3.1.5.02'}
for i,phase,role,act,deps,lo,hi,decision,reason in cand:g[i]=set(deps.split(','))
assert set().union(*g.values())<=g.keys()
list(graphlib.TopologicalSorter(g).static_order())
# Conditional scenario after DP06 acceptance: all historical gates assumed satisfied,
# except local subdelivery. Preparation may start earlier; this is not a dated schedule.
cost={'DP06-GATE':(0,0),'3.1.5.03@local':(16,24)}
ng={'DP06-GATE':set(),'3.1.5.03@local':{'DP06-GATE'}}
for i,phase,role,act,deps,lo,hi,decision,reason in cand:
 cost[i]=(lo,hi)
 ng[i]=set(x for x in deps.split(',') if x in cost or x in {c[0] for c in cand})
 if not ng[i]:ng[i]={'DP06-GATE'}
order=list(graphlib.TopologicalSorter(ng).static_order())
def schedule(which):
 ef={};es={};pred={}
 for k in order:
  prev=max(ng[k],key=lambda x:(ef[x],x),default=None)
  es[k]=ef[prev] if prev else 0;ef[k]=es[k]+cost[k][which];pred[k]=prev
 return es,ef,pred
l=schedule(0);h=schedule(1)
write('red-condicional.csv',[{'hito_o_id':i,'predecesoras_condicionales':','.join(sorted(ng[i])),'esfuerzo_min_h':cost[i][0],'esfuerzo_max_h':cost[i][1],'inicio_temprano_min_h':l[0][i],'fin_temprano_min_h':l[1][i],'inicio_temprano_max_h':h[0][i],'fin_temprano_max_h':h[1][i],'supuesto':'Recursos por rol independientes; DP06 y entradas heredadas aceptadas; sin espera ni calendario'} for i in order])
def path(s,k):
 p=[]
 while k is not None:p.append(k);k=s[2][k]
 return ' → '.join(reversed(p))
totals={}
for phase in ('I','II','III'):
 rows=[c for c in cand if c[1]==phase]
 totals[phase]=(sum(c[5] for c in rows)+(16 if phase=='I' else 0),sum(c[6] for c in rows)+(24 if phase=='I' else 0))
data={'base':159,'base_packages':43,'candidate':171,'candidate_packages':47,'p1':168,'p1_packages':46,'state_counts_active':dict(collections.Counter(r['estado_observado'] for r in out[:159])),'historical_nominals_missing':sum(not r['Ejecutor nominal (confirmar)'] for r in base),'historical_effort_missing':sum(not r['Esfuerzo (h)'] for r in base),'unmapped_active':[r['id'] for r in out[:159] if not r['evidencia']],'delta_effort_hours':totals,'critical_paths':{k:{'min_h':l[1][k],'max_h':h[1][k],'min_path':path(l,k),'max_path':path(h,k)} for k in ['5.1.7.01','5.1.7.02','5.1.7.03']},'base_files':{str(p.relative_to(ROOT)):hashlib.sha256(p.read_bytes()).hexdigest() for p in (W/'v0.4/actividades.csv',W/'v0.5/activities-delta.csv')}}
(D/'summary.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(data,ensure_ascii=False,indent=2))
