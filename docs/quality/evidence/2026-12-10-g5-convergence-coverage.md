# G5-DP04-234eac9 — convergencia DP-05 y matriz de aceptación

ACK a [decisión Producto](https://github.com/AI-Gen-AI/Sylzei-Play/issues/22#issuecomment-7602849049). Base autorizada 4c6fdf6; sucesor correctivo 63360bc9cb78e2ce2fb30dd331535b76a81e7199 (backup atómico). Este corte agrega pruebas/evidencia, no código de ejecución ni contenido. No cambia el encargo G5 ni WBS v0.5.1. #27 permanece 234eac9, abierto y sin merge. Dictamen global: EVIDENCIA INSUFICIENTE para aceptación independiente; dos defectos focales corregidos.

## Evidencia y clasificación

A = pruebas de autor acreditadas en 63360bc: 69/69 Chrome/IndexedDB, 33/33 esquemas, 95/95 core, tipado/build/S9 PASS, [regresión completa](dp05-backup-atomic/full-regression.log), sesión ee0855990b5848bbbd05b4dc3206bbeb. D = prueba dirigida por revisor externo, ejecutada por DT, no ejecución independiente. T = nueva verificación focal de DT sobre el mismo runtime; I = revisión estática externa delimitada. Ninguna fila implica aceptación integral G5.

- I/D: Qwen a503 corroboró la carrera de llegada en P0. Prueba exacta archivada y añadida permanentemente a play-ui-browser.ts, sin filtro temporal. [Script original, logs RED/GREEN y hashes](g5-convergence-arrival/SHA256SUMS). P0 FAIL 0/1; 4c6fdf6 PASS 1/1 en copias detached. T: misma prueba sobre runtime 63360bc PASS 1/1 (b6a02d9b9fa34ce59d7856c4bcc498d9), aserciones intactas. La corrección antecede a la revisión externa. No repetir suite íntegra por un delta solo de pruebas/evidencia.
- T: node apps/web/scripts/test-production-network.mjs, build previo exacto 63360bc. Chrome aislado/Vite preview local: fresh slot, Max N2 error/reintento, Nova N2 error/éxito, recarga y retoma. CDP Network/Fetch observa y bloquea terceros; 36 GET locales, 0 externos, sin cuerpos/queries ni WebSockets, 0 excepciones no capturadas; [log](g5-convergence-arrival/production-network.log), misma sesión exit 0. JS index-aHC96oFV.js SHA256 5ed2d1538b74c49590335c6e5d3eba9ba9f8ddb172f97b9cf29875d9063e4c97; CSS index-Cp6sUqdi.css 5b5cea6d4f9aa6ba9082a3c22ebad4f88d00647b53fdfae2670ef1ba0b704861. No certifica hosting/CDN, offline completo, todos los recorridos ni audio/media no activados durante esta prueba. Audio y subtítulos: evidencia A separada.
- a504 Qwen Flash y a505 Qwen local: terminal outcome unknown/TimeoutError, no retry, sin dictamen. a506 NVIDIA Nemotron Lightning free, nuevo alcance P07/P12: HTTP 200 pero non_text_completion por límite (700 tokens razonamiento, sin texto), no dictamen. Mistral cbcf3bad549df21572931a3ebb229f37 P14 pendiente rev1, 0 entregas, no duplicado. Sin rutas de evaluación potencialmente de pago. Coste Alibaba efectivo no informado. No acreditar ejecución independiente por tener buzón o repetir pruebas propias.

## P01–P15 (criterios en ../ACCEPTANCE.md)

| Caso | Evidencia/cobertura en runtime 63360bc | Estado y brecha |
|---|---|---|
| P01 build/contratos/anti-debug | A typecheck, 33 schemas + 95 core, build/S9; T recorrido sobre bundle identificado | A acreditada; G5 pendiente |
| P02 exactitud R1 | A r1-geometry 37, max-content, N2 incompleto, N3/N4, controles y comparación | A acreditada; exactitud visual/artística independiente pendiente |
| P03 causalidad R2 | A r2-dag 12, DP01 ambos órdenes, prefijos inválidos, transferencia, rollback; I/D llegada Nova, T revalidación | A + I/D focal; G5 restante pendiente |
| P04 ayudas/ledger | A eligibility, manual/auto A2, fallos de escritura, reentrada, transferencia sin revelar, A2 no crédito | A acreditada; G5 restante pendiente |
| P05 evidencia diversa | A competency, variants, atomic-learning: grupos, roles, rechazo crédito doble, transferencia | A acreditada; G5 pendiente |
| P06 evolución independiente | A no préstamo de personaje/slot, N1–N5 y Nova no acredita evolución, ficha latente | A acreditada; G2 reglas Nova aún no autorizadas |
| P07 banco agotado | A variants: derivación/no reciclaje y pausa a cap; guided journey y retorno | PARCIAL: storage/max-story.ts:124–127 fuerza cap y aplaza recomendaciones opcionales; MaxStoryScreen:67–79 no presenta pausa/variante de esa recomendación. Falta prueba de agotamiento, pausa voluntaria y retorno en UI. No ampliar alcance sin Producto |
| P08 tres partidas | A tres slots, aislamiento de narrativa/preferencias, cambio y recarga | Almacenamiento A acreditado; revisar en dispositivo y flujo UI de tres slots con datos distintos |
| P09 transacción/recarga | A rollback en último write, idempotencia, concurrencia dos conexiones, recuperación PENDING; nuevo RED/GREEN backup | A acreditada; hallazgo backup DT, no externo |
| P10 respaldo | A copia válida/corrupta/colisión/slot inválido/Nova; test concurrente en atomic-learning | A acreditada tras corrección; sin dictamen externo por timeout |
| P11 autónomo | A UX N1–N5, recarga intermedia, forma II y presentación, colección | A acreditada; física/G5 pendientes |
| P12 guiado | A N1–N5 guiado COMPLETED, forma I; retorno, ficha | PARCIAL: retoma voluntaria posterior con nueva acreditación sin reiniciar no acreditada; MaxStoryScreen:119–124 solo muestra cierre/retorno. Revisar contrato con Producto |
| P13 presentación/no regresión | A recovery/reopen/idempotencia PENDING, forma adquirida, operadores latentes | PARCIAL: rejuego voluntario completo sin doble ascenso aún no acreditado en UI; replay del eventId no equivale a rejuego |
| P14 activos/accesibilidad | A teclado, puntero, tamaño/viewport, foco modal, reduced motion, fallback, audio opcional, mute, subtítulos; T red local | PARCIAL: zoom/contraste, lector de pantalla, toque/arrastre físico, canon/voz/derechos; Mistral pendiente; red hosting no probada |
| P15 iPad físico | Ninguna prueba física acreditada | NO EVALUADO: Safari iPad vídeo A/glifo/vídeo B/suspensión 30 s/reanudación; además Windows e iPhone AC-DUAL |

## AC-WORLD (world-map-and-travel.md)

| Caso | Evidencia | Estado |
|---|---|---|
| 01/TC-W01 | A DP04 world, missing pointer, retoma, selector, fallo escritura; T recarga real | PARCIAL: recuperación fallo lectura específico no ejercitada adversarialmente; tres slots UI/dispositivo pendiente |
| 02/TC-W02 | A panorama/pines/lista, 1440/1024/390/320, puntero y Enter | A acreditada; visual/zoom y física pendiente |
| 03/TC-W03 | A estados reales Max/Nova, borrador protegido, retoma, PENDING y A2, separación slots | A acreditada; G5 restante pendiente |
| 04/TC-W04 (P1) | A caminos vivos, llegada, cancelación, cambio compañero, reduced motion/fallback, sin crédito; I/D + T llegada Nova | A + I/D focal; física/artística pendiente |
| 05/TC-W05 (P1) | No conexiones regionales/Sinapsis implementadas | NO EVALUADO, fuera de gate P0; no inventar conexiones |
| 06/TC-W06 | A y T separados de I/D; controles, audio apagado, emulación toque, viewport, recorrido grabado anterior | PARCIAL: iPad/iPhone/Windows, zoom/contraste/lector de pantalla y recorrido adulto sin guía; no inferir resultados en menores |

## Reconciliación única de integración (propuesta, no ejecución remota)

Ancestros locales y metadatos GitHub: #24 37c44e3 → #25 449c916 → #26 ed80443 → #27 234eac9 → base DP05 4c6fdf6 → 63360bc. Base remota integración 5f9556f también ancestro. #28 a213af1 no es ancestro por SHA, pero sus cuatro paths están incorporados: activities-delta.csv, world-map-and-travel.md y world-map-layout.md idénticos; README.md solo añade enlace operativo. No cherry-pick/reaplicar delta. #24–28 abiertas.

Secuencia: (1) Producto decide tratamiento de P07/P12/P13 y correctivos UI acotados, G5 delimita cobertura técnica y físicos; (2) G1 verifica heads remotos y prepara actualización exclusivamente fast-forward de la rama #27 al sucesor autorizado de DP05, manteniendo trazabilidad P0, no otra rama; (3) tras autorización expresa de gates, consolidar cadena dependiente en orden #24→25→26→27, reconciliar #28 una vez sin duplicar documentación (método exacto según revisión y protección del repo); (4) verificar HEAD/CI, coste/consumo Vercel y protección de preview, publicar una sola preview interna cuando autorizado, vinculada al SHA; (5) aceptación física/artística/Producto y decisión de producción separadas. No se ha actualizado ningún ref remoto ni PR, no push, merge, nueva preview o gasto. WBS conserva sus IDs.

Siguiente acción focal: cubrir fallo de lectura de partidas y controles de accesibilidad/solapamiento Nova y comparación Max bajo contrato; resolver alcance de práctica voluntaria y rejuego con Producto antes de implementar. Priorizar prueba física cuando se disponga de preview autorizada. Mantener congeladas copias previas; no cambiar diana con funcionalidades nuevas.
