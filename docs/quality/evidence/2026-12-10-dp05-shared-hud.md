# DP-05 — interfaz común de juego, candidato local

Mandato [DP-05](https://github.com/AI-Gen-AI/Sylzei-Play/issues/22#issuecomment-7599008270); parent f715947 (cierre de regresión de 27706e2). P0 #27 queda congelado en 234eac98132980a7f07c1343d45962d9298b42b2.

## Entrega G1
- /jugar ya no monta cabecera comercial ni starfield; la web informativa conserva su navegación. HUD compartido Mundo/Configuración/Ayuda, contexto y partida. Ayuda no otorga pistas ni progreso; información local/provisional disponible, avisos de error y almacenamiento conservados. Ajustes y ayuda mutuamente excluyentes. Salida a web desde selector/Mundo. Modal de borrador de Max intacto.
- Nova usa las composiciones interiores existentes sin duplicar la Ciudadela en un fondo externo. Max mantiene contexto exterior en N2/N3 hasta diseñar los objetos de escena; N1/N4/N5 usan sus escenas existentes. No cambio de reglas, esquemas, activos ni dependencias.
- Tipado PASS; regresión integral real Chrome/IndexedDB 65/65, sesión 4b5b13e090774bdb85a4974649bf2c80 exit 0. Nuevo caso verifica HUD, controles 44 px, ausencia de overflow, ayuda/ajustes, Mundo, acceso a Max/Nova y no backdrop duplicado. Caso focal 1/1 (388c1a3b89674a2eb65760d5fc519fb9) para evidencia tras corregir únicamente el nombre de captura; filtro temporal restaurado. Capturas del HUD [1280 de ancho](dp05-hud/hud-desktop.webp) y [390 de ancho](dp05-hud/hud-mobile.webp); geometría comprobada en iframes 1280x720 y 390x844, no dispositivos físicos.
- 33/33 esquemas + 95/95 core, build/S9/diff PASS (63b2673eb82d491391fb071bd448e8d4 exit 0). 193/193 pruebas de autor. Advertencia bundle 503.63 KB minificado /154.39 KB gzip; sin medición de rendimiento.

## Contrato de siguiente composición G1/G3/G4
- Un escenario dominante por reto, HUD común fuera del mundo, objetivo breve y acción contextual junto al objeto. Mantener lectura/zoom/scroll accesibles, controles nativos, foco y feedback textual; sin depender solo de color o audio. No forzar pantalla completa.
- G3-N: conservar grafo R2, prefijo confirmado y guardado antes de iluminar; separar inspección/activación, no revelar dependencias de transferencia antes de ayuda autorizada. Reutilizar Nova V02, posición contextual y fallback.
- G3-M: empezar N2 con sellos físicos y detalle matemático exacto bajo Visión de Patrones; selección de sello y pieza discordante y confirmación contextual, sin cambiar R1/A1/A2. Después N3/N4. Max cuerpo estático reconocido hasta animación válida.
- G4: activos existentes y posiciones verificables; no generar arte nuevo. G2: revisar invariantes de aprendizaje y propuesta Nova por separado.
- Cierre siguiente: recorrido Mundo, primer gesto, error recuperable, éxito, retorno/retoma; acción principal cerca de objeto y visible a 1280x720 y 390x844 en condiciones normales. Todavía no acreditado para escenas rediseñadas. Validar teclado, ratón, toque, reduced motion, fallback, guardado y reglas; G5, arte, pedagogía, dispositivos y aceptación de Producto separados.

Estado: candidato de autor local. Sin push, merge, nueva preview ni producción.
