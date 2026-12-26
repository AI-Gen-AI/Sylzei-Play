# 3.6.4.01 · Jugador automático, primer corte

[Contrato del Taller y AC-159](../../../../docs/specs/v0.7/universo.md#36401-jugador-automático). Prerrequisito: 3.4.2.01 (escenas a pie aceptadas en la rama de Dirección). Implementa Desarrollo; revisa G5. No cambia la aplicación ni el registro de zonas.

## Ficha SDD · AC-159

| Caso local | Dado | Cuando | Entonces |
|---|---|---|---|
| TC-159-A | Jugador aislado, Torre o Jardines, Max o Nova | Chrome toca el destino sugerido y luego el siguiente | El recorrido muestra los destinos en orden y la pantalla anuncia la llegada; se ofrece una captura por momento en 1180×820, 820×1180, 390×844 y 320×568. |
| TC-159-B | Página de prueba con el segundo destino visible y sin salida | Chrome toca el segundo destino | La espera termina desde la última acción y señala escena, héroe, tamaño, momento y señal esperada; no lo cuenta como una llegada. |

El primer corte cubre el tramo a pie de ambas zonas en la rama base. La llegada no equivale a terminar una aventura. Diálogos #56, fallos y ayuda en un reto, cierre y reanudación persistente aún no son parte de este tramo. La comparación con el último visto bueno corresponde a 3.6.4.03. Chrome local no sustituye al iPad físico.

## Ejecutar

Desde la raíz, con `corepack pnpm install --frozen-lockfile`, Node 22 y Chrome (o `CHROME_BIN`):

```sh
SYLZEI_ADVENTURE_PLAYER=1 node apps/web/scripts/test-storage-browser.mjs
```

Para guardar la hoja local y sus PNG de escala 1, usa además `SYLZEI_EVIDENCE_DIR` con un directorio nuevo. Abre `index.html` en ese directorio. Para una pasada focal usa `SYLZEI_TEST_FILTER`, por ejemplo `320x568.*nova`; la ejecución normal cubre las combinaciones completas. No uses otra instalación, servidor remoto, ni ningún perfil o partida real. El programa usa el perfil temporal y el servidor de bucle local de la suite ya existente. Las capturas usan movimiento reducido para fijar el momento, no cubren animación. Los PNG son evidencias, no arte nuevo ni referencias aprobadas. No incluyas los resultados generados en el bundle o el repo.
