# 3.6.3.01 · Taller de zonas, primer corte local

[Contrato del Taller, AC-158](../../../../docs/specs/v0.7/universo.md#36301-taller-de-zonas). Desarrollo implementa; Dirección revisa. Se apoya en el contrato y registro de ZonePack de 3.6.1.01, ya presentes. No cambia el registro ni da por terminado el validador AC-164.

## Ficha SDD · AC-158

- **TC-158-A.** Cargar la Torre desde el registro, seleccionar «Un mensaje» en el patio y mover su marca en la escena. Al descargar JSON, solo cambia `story.beats[patio].spots[carta].at`. El punto al que llega el héroe (`stand`), los otros sitios, guion, suelo, voces, arte y archivos de origen no cambian.
- **TC-158-B.** El editor permite el mismo cambio por coordenadas con teclado. Rechaza valores no finitos, fuera de 0 a 100 o un sitio desconocido. El resultado debe pasar el esquema actual de ZonePack antes de descargarse.
- Primer corte: **marca visible**, no el punto de llegada. Los puntos de llegada y suelo que se pisa requieren comprobación de caminos; editar capas, escuchar voces y jugar desde cualquier momento quedan para otros cortes. No se escribe al juego, al registro, a los guardados ni al repositorio. Una copia descargada es material de revisión, nunca canon aprobado.

## Uso

Con `corepack pnpm install --frozen-lockfile`, arranca la web en bucle local:

```sh
corepack pnpm --filter @sylzei/web dev --host 127.0.0.1 --port 5173 --strictPort
```

Abre `http://127.0.0.1:5173/tools/zone-editor/index.html`. Elige momento y sitio, arrastra la marca amarilla o cambia X/Y y aplica. El círculo azul indica dónde se para el héroe; no se mueve. «Descargar borrador JSON» exporta una copia. Recargar la página descarta el borrador en memoria. El editor no entra en el build de producción.
