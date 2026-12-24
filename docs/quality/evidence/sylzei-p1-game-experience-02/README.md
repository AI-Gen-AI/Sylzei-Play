# GX02 · Max en el Campo de los Ensayos

**Candidato:** `3332fef7948a1f51810e52588b5ea58d181b6235`. Base exacta #34 `a3475b4a6fc5c29516933cc2ea02137a9cf21f8d`. Un tramo representativo, sin ampliar Nova. Sin fusión ni implementación en producción. Arte y animación provisionales rotulados; no se afirma que exista un atlas canónico.

- [Vídeo de producción, 57 segundos](P1-GX02-Campo.mp4). Camino y oclusión (0–9 s), simetría y núcleo local (9–19 s), aventura existente N1–N5 (19–48 s), volver al mismo Campo y ver la pasarela restaurada (48–57 s).
- [Campo y núcleo](p1-max-core-1024.webp), [reflejo con toque en viewport de tablet](p1-aventura-mesa-ipad.webp), [C03](p1-aventura-c03-768.webp), [Campo restaurado](p1-gx-restauracion.jpg), [movimiento reducido](p1-max-reduced-768.webp).
- [ZIP exacto](SYLZEI-P1-GX02-QA-3332fef7.zip), [hashes del paquete y MP4](SHA256SUMS.txt) y [manifiesto del contenido](FILES-SHA256.txt). [Instrucciones de preview privado para IT](Preview-IT.md), [guion independiente G5](Guion-QA-G5.md).

**Pruebas del autor:** 169/169 unitarias (36 esquema + 118 core + 15 web), 88/88 Chrome en seis grupos (15 + 15 + 15 + 15 + 14 + 14), build/typecheck/no-debug sin errores. El ensayo de producción fue interactivo y siguió desde el Campo hasta N5, volvió a la escena restaurada, pasó por la Nova existente y recargó: 62 peticiones locales, 0 externas y 0 errores JS no capturados. El ZIP fue servido en loopback con hashes confirmados y Host no autorizado 403. El build del HEAD produce los mismos archivos byte a byte que los grabados. Cambio final del harness de navegador: esperar a que la proyección llegue y no usar `scrollIntoView` para mover un blanco del Campo antes del toque real. Vite avisa que el bundle principal supera 500 kB minificados; no impide el build.

Los logs están en `logs/`. No hubo prueba física de Safari/iPad, apertura de VPS ni URL remota GX02 acreditada. Pendientes: Dirección valida el rumbo visual y asigna ventana o instancia aislada a IT; G5 valida en los dispositivos previstos; Muse/EFE produce capas y atlas y Gemini coordina experiencia y aprendizaje sin cambios persistentes no ratificados. DP-06 sigue separado.
