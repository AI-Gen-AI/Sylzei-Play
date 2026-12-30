# 3.6.7.04(a) · Sesión de Techdomo sin pantalla

Base `claude/friendly-goldberg-svinlp` @ `69c560a5fe5fb916c58a3090abd8fce4de0805c1`. Encargo T1(a), AC-168 y parte sin pantalla de AC-177. Fuente de niveles 1–30: [escalera](../../../specs/v0.7/niveles.md), motor aceptado en 2.6.2.02 y [referencia 2.6.2.03](../../../specs/v0.7/maqueta-techdomo/README.md). La última registra que Presidencia jugó 1–19; las pruebas del 20 al 30 no sustituyen revisión de juego ni de voz. La comparación visual con la maqueta corresponde a Dirección antes de aceptar la pantalla.

- TC-36704-A1: el anfitrión abre un nivel por semilla. La sesión deja colocar y quitar; no prueba automáticamente al llenar las bandejas. Una comprobación incompleta no es fallo. El nivel 7 no muestra acción de comprobar: un toque identifica el ejemplo y un toque equivocado quita el mérito de primera, sin mover la pieza.
- TC-36704-A2: el motor sigue siendo autoridad de respuestas. En Enseñar, un fallo da el resultado para la pizarra y repite el mismo caso al continuar; en Predecir, el fallo mantiene el caso viejo solo para revisar la respuesta y el próximo intento usa otro caso. Al comenzar el tercer intento se marcan ideas descartadas en Predecir y un grupo válido en Enseñar. No rechazar «no se puede saber» cuando el motor lo propone.
- TC-36704-A3: señal de final y de primera sin escribir guardado ni puntos. Avance explícito desde victoria y cierre después del 30. Prueba de recorrido los 30, con éxito limpio y con recuperación de fallos representativos en los tres modos.

No incluye pantalla, assets, 3D, persistencia, audio ni frases nuevas. La sesión expone pasos de presentación y resultados, no decide la locución ni replica el código desechable del boceto. La correspondencia exhaustiva de locuciones, preludio y animación queda pendiente de revisión de Dirección; no presentar el corte como equivalente visual o como AC-177 completo.

## Evidencia de autor

- RED: cinco fallos de conducta con el esqueleto del puerto. GREEN: 6/6 pruebas de sesión, incluido un recorrido limpio y otro con un error recuperable en cada uno de los 30 niveles. En Enseñar, el recorrido de errores usa una colocación rechazada; otro caso comprueba específicamente dos evaluaciones completas erróneas y la ayuda al tercer intento.
- Suite core 318/318 en esta base; `corepack pnpm -r --workspace-concurrency=1 typecheck` y compilación de core correctos. No se ha modificado ni repetido la batería manual del generador de 10.000 semillas del 2.6.2.02.
- En Predecir, el siguiente caso de prueba sigue en el mismo nivel, y no cuenta como distinto un mero cambio de orden de piezas o ejemplos. Se prueban hasta 64 semillas consecutivas antes de devolver un error explícito, nunca un caso cuya respuesta ya se reveló. La recuperación ante ese error, los textos en orden y la comparación visual quedan para el anfitrión y la revisión de Dirección.
