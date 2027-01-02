# 3.6.4.03 · Comparar pantallas, local

[Contrato del Taller, AC-161](../../../../docs/specs/v0.7/universo.md#36403-comparar-pantallas). Desarrollo implementa; QA independiente revisa. La entrada son dos carpetas de PNG del jugador 3.6.4.01, una captura por momento. No hay servicio externo, subida, autoaprobación ni dependencia nueva. Este parche puede aplicarse por separado; para comparar el juego primero hay que obtener sus capturas.

## Ficha SDD · AC-161

- **TC-161-A.** Dadas las mismas pantallas en ambas carpetas, si se cambia un color en una sola captura, se marca solo esa pantalla, con píxeles destacados y las dos capturas al lado. La igualdad se mide sobre los píxeles RGBA decodificados en el navegador, no sobre los bytes comprimidos del PNG.
- **TC-161-B.** Si falta un momento, aparece uno nuevo, cambia el tamaño o una captura no abre, se informa de ese estado concreto. Ninguno se declara igual, ni se intenta reescalar para ocultar la diferencia.
- Las dos carpetas usan el mismo nombre de fichero para el mismo tamaño y momento. No se elige la referencia automáticamente. G5 o Dirección eligen la última tanda aprobada. El resultado no aprueba una tanda ni sustituye a QA o iPad.

## Uso

Con `corepack pnpm install --frozen-lockfile`, desde la raíz:

```sh
corepack pnpm --filter @sylzei/web dev --host 127.0.0.1 --port 5173 --strictPort
```

1. Abre `http://127.0.0.1:5173/tools/screen-compare/index.html` en Chrome local.
2. Selecciona la carpeta aprobada y la candidata (los PNG van en el primer nivel; se ignoran HTML y otros archivos).
3. Pulsa **Comparar pantallas**. Para cada cambio de color, mira las dos capturas y la máscara: el rosa marca los píxeles que cambiaron.

Para reducir ruido, genera ambas tandas con el mismo Chrome, sistema, escala y ajustes de captura. Las capturas candidatas y aprobadas quedan en el equipo; la página no forma parte del build de producción.
