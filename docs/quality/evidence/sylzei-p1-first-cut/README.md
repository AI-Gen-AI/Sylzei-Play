# Sylzei Play P1 · Primer corte (3.3.6.05)

**Estado:** candidato local del integrador. No es una aceptación de Producto ni QA independiente. Base exacta: `5db6bd540c354534b03045dbe99c8e47c6f10f8c`, candidata DP-06 en la [PR #30](https://github.com/AI-Gen-AI/Sylzei-Play/pull/30). No se sustituye la base ni se presume aprobada mientras sigue su revisión. Este corte no cierra `3.1.5.03` (OpenCode), `4.1.4.02` (Gemini CLI) ni `5.1.7.01` (QA independiente de G5, tramitada por Dirección), ni cambia la WBS.

## Prueba manual para G5 (PC e iPad físico)

Dirección tramita el encargo de revisión independiente.

1. En una partida ficticia, entrar por Mundo → Explorar. Max aparece en Entrada. Elige Núcleo desde Entrada: no debe cruzar la roca; el estado anuncia el bloqueo. Intenta activar el núcleo desde aquí: debe pedir que te acerques, sin abrir el portal.
2. En PC, enfoca el escenario y mantén WASD o flechas; al soltar, el cuerpo se detiene. Repite hacia la roca, pelea el borde y cambia de foco en movimiento. En iPad físico, usa flechas táctiles, destinos y toque directo sobre un terreno libre; no hace falta arrastrar. Prueba un toque detrás de la roca, giro de iPad, suspensión y vuelta, y salida durante un trayecto. No debe haber salto ni llegada atrasada.
3. Sigue Entrada → Sendero → Claro → Núcleo. Observa los pies y la orientación durante el movimiento. Al activar, verás una pose de acción, el núcleo iluminado y el acceso a la aventura. Pulsa Apagar núcleo: se restaura la escena y se oculta el acceso. Cambia la preferencia de movimiento reducido: se conserva el desplazamiento y se suprime el gesto animado. La animación vectorial es de uso interno, no es un atlas aprobado de Max.
4. Ilumina el núcleo. Sal, cambia de personaje o recarga: la escena vuelve a Entrada y el objeto no conserva el cambio. Compara el almacenamiento antes y después en dos partidas (el timestamp de actividad puede cambiar por la reanudación normal del shell). No deben cambiar mérito, variantes/ledger, evidencia, progreso, presentaciones pendientes ni los datos de la otra partida.
5. Abre Max desde su portal, abandona y vuelve a entrar para comprobar reanudación. Prueba Nova en su exploración previa y entra al relé. Comprueba Max C03, Nova V01, Retos y rejugado DP-06 contra el SHA de este corte, sin importar como evidencia las pruebas de un SHA anterior.

## Contratos y sustitución de módulos

- `src/exploration/local-exploration.ts`: sustituto local temporal para motor. Geometría declarativa, coordenadas del escenario, huella rectangular por debajo del actor. Barre todo el segmento contra rectángulos ampliados por la huella; aplica paso acotado incluso después de interrupciones. Si la trayectoria no es válida, conserva el último punto confirmado. La interacción requiere proximidad y línea de visión, devuelve un resultado y solo modifica el estado en memoria. No consulta persistencia ni carga gráficos.
- `src/exploration/MaxExplorationScene.tsx`: adaptador de Instinct. Convierte dirección, toque, cancelar y acción en intenciones comunes. Limpia entradas al soltar, perder foco, suspender y desmontar, y no deja ningún puntero capturado. Solo llama al callback de aventura existente en caso de petición explícita de entrar.
- `src/exploration/MaxExplorationActor.tsx`: sustituto temporal de presentación. Vector procedimental original creado para QA, estados desde fase y orientación confirmadas. Usa la pose estática de la forma guardada en reposo o con movimiento reducido, y si dicha imagen falla mantiene el vector inmóvil. No emite eventos de llegada o guardado. El fondo y la pose estática se reutilizan del repositorio; sin activos ni dependencias externas nuevas.
- Para integrar OpenCode/Gemini CLI, contrastar rama, HEAD, base y diferencias de cada módulo con la base definitiva aprobada. Sustituir los adaptadores temporales, no añadir segundo motor ni otro shell; no importar un atlas sin procedencia/aprobación. No tocar guardado, C03, V01, Libro o Syn.

Las pruebas y capturas de autor no simulan un iPad físico ni acreditan Safari/iPadOS. No hay despliegue, URL de preview de P1 ni coste nuevo.

## Pruebas de autor registradas

Código ejecutado: `3950f7ed6f4d9a6dc1e360376c4c5eb51ce261b0`. El commit de evidencias posterior no cambia el código que se entrega a Vite; amplía el smoke de producción, ejecutado sobre el mismo build.

- Typecheck, build y verify:no-debug: PASS. Vite avisa del tamaño del JS principal, no impide la compilación.
- Unitarias y Zod: 142/142 (36 esquemas, 100 núcleo, seis nuevas de Exploración).
- Navegador: 87/87 casos distintos, seis tramos sin solapamientos. Incluye el recorrido de Max completo, forma/amuletos, Nova, Retos, rejugado y separación de partidas. El toque sobre terreno libre y detrás de la roca se despachó con eventos táctiles reales de Chrome emulado, no en iPad físico.
- Smoke de producción en loopback: 46 solicitudes locales, 0 externas, sin violaciones ni excepciones. Incluye bloqueo y desvío P1, núcleo y portal, recuperación de Max C03, relé de Nova y reanudación tras recarga.
- Capturas visualmente revisadas: [núcleo activo a 1024 × 768](p1-max-core-1024.webp), [pose estática a 768 × 1024](p1-max-reduced-768.webp) y [Nova en modo reducido](p1-nova-reduced.webp). Son recortes del panel en sus tamaños emulados, no fotos de un iPad.
- Logs: [`logs/`](logs/), incluido [inventario de cobertura](logs/coverage.log) y [smoke de producción](logs/production-smoke.log).
