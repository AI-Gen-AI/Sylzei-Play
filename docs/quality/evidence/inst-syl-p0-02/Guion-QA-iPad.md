# Sylzei Play · QA independiente en iPad

**Candidato:** `5db6bd540c354534b03045dbe99c8e47c6f10f8c`
**PR privada:** [#30](https://github.com/AI-Gen-AI/Sylzei-Play/pull/30) · [Evidencia de autor](https://github.com/AI-Gen-AI/Sylzei-Play/blob/5db6bd540c354534b03045dbe99c8e47c6f10f8c/docs/quality/evidence/inst-syl-p0-02/README.md) · [Criterios P01–P15](https://github.com/AI-Gen-AI/Sylzei-Play/blob/5db6bd540c354534b03045dbe99c8e47c6f10f8c/docs/quality/ACCEPTANCE.md)

**Estado de la entrega:** Dirección identificó el servicio privado; falta que IT sirva el build exacto y G5 verifique la apertura. No dar por iniciado ni aprobado QA. El ZIP de build es para IT; no es un enlace jugable.

## Preparación

1. En un iPad físico, abrir en Safari `https://vmi3226522.tail7113a4.ts.net:8447/`, una vez que IT confirme el arranque, con Tailscale conectado. Abrir `/jugar` directamente y recargar. Confirmar que IT ha cotejado los archivos servidos con `FILES-SHA256.txt` del paquete. Si la URL no abre o el SHA no está constatado, poner **BLOQUEADO**; no usar otro entorno ni el candidato anterior.
2. Registrar fecha/hora y zona, modelo, versión de iPadOS, navegador, URL privada, orientaciones y SHA. Usar partidas de prueba con datos ficticios. No borrar datos de una partida real; registrar si la sesión parte de datos nuevos o de una retoma.

## Pasos y resultados esperados

| Caso | Pasos en el dispositivo | Resultado exigido |
| --- | --- | --- |
| AC-03 · Lienzo | Abrir Max y después Nova en vertical y horizontal, incluidos Max Construir/Reparar y el tablero de Nova. Repetir con una pieza seleccionada y justo después de rotar. | Tablero completo, personaje, paleta/controles del recorrido y acciones principales sin scroll de página ni corte. Barra inferior no cubre los controles. Guardar una captura por orientación, con la barra incluida. |
| AC-01 · Max | Elegir Cristal, Filamento y Anclaje. Colocar con toque y con arrastre. Tocar una pieza ya colocada cuatro veces; probar `↻`, `×`, arrastrar fuera y Deshacer. Abrir «Control con flechas»; si hay teclado, probar `R` y `Delete`. | Cada toque gira 90° en sentido horario; cuatro giros vuelven a la orientación inicial. Retirar y deshacer afectan solo a la pieza/acción prevista. El D-pad está plegado al entrar y funciona al abrirlo. |
| AC-02 · Rejugar | Completar una aventura en la partida A; anotar méritos, recuerdos y progreso. Ir a «Mis aventuras», abrir «Ver el cierre» y «Volver a jugar». Completar de nuevo Max y Nova y practicar un reto completado desde Retos. Recargar y comparar con las partidas B/C. | Ambas tarjetas muestran «Completada» y permiten abrir el cierre y rejugar. No aumenta ningún mérito, recuerdo ni progreso original; B/C no cambian. Con Web Inspector de Safari autorizado, comparar también las entradas de IndexedDB antes/después; si no está disponible, indicar que la comprobación interna del ledger no se ejecutó en el dispositivo, sin inferirla a partir de la UI. |
| R2 · Nova | Elegir un destino, intentar activar antes de llegar; cancelar el desplazamiento. Repetir hasta llegar a los cuatro destinos y resolver. | No activa ni evoluciona antes de llegada/resolución; cancelar vuelve al punto de partida sin activar. El feedback de resolución no sustituye la retoma: comprobar que persiste tras recargar. |
| Respuesta | Con sonido activado después del primer toque, probar colocar, girar, fallo y acierto; silenciar, recargar y volver a probar. Activar «Reducir movimiento» en iPadOS y repetir. | Cuatro avisos suaves con sonido activo, silencio persistente cuando está apagado y sin animación molesta con movimiento reducido. El fallo orienta sin revelar la respuesta. |
| P15 · Retoma física | Con el fixture aprobado, reproducir la secuencia gesto → vídeo A → glifo con estado → vídeo B → suspender o bloquear 30 s → volver. | Reanuda sin pérdida ni pantalla negra. Si no están disponibles los dos vídeos o el fixture, registrar P15 como **BLOQUEADO** con la causa, no como PASS por una prueba distinta de retoma. |

## Acta de G5

Por caso: **PASS / FAIL / BLOQUEADO / NO EJECUTADO**, pasos, resultado real y captura o vídeo breve (sin datos reales). En defectos, anotar frecuencia y gravedad; no reemplazar un FAIL por un PASS tras recargar sin dejar constancia. Registrar el acta por GitHub, en la PR #30 o en el issue #22, según indique Dirección. La decisión de aceptación de Producto y el cierre de DP-06 son posteriores al acta.
