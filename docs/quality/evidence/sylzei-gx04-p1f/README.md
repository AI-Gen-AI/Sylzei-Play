# GX04 P1f · Cierre, ayuda y recuperación de práctica

Candidata `787d8b32c2c07ba1a0af3f48ef7e9fcc08e040cc` sobre [P1e2 #43](https://github.com/AI-Gen-AI/Sylzei-Play/pull/43), `892dfa4b6696c044dd9814835a681216fc42680c`. [GX03 #36](https://github.com/AI-Gen-AI/Sylzei-Play/pull/36) conserva su candidata `e4e8cadcdded017171815511ece5cc91d72cb267`.

## Qué cambia para el jugador

- El cierre separa qué cambió en el mundo, qué se practicó y acreditó en la partida, y qué puede hacerse a continuación. En la ruta nueva de Max, tres respuestas C03 comprobadas no equivalen a tres etapas acreditadas: el cierre muestra el estado real, «Comprender». En Nova, las conexiones se restauran en la historia y la práctica narrativa no acredita etapas.
- «Ver el cierre» vuelve al relato guardado. «Practicar de nuevo» abre el rejugado independiente sin repetir mérito. «Probar otro reto» abre el selector existente de Max únicamente cuando devuelve un reto disponible para esa sesión; no se ofrece si no hay resultado, hay una presentación pendiente o el selector no aplica. No crea otro banco.
- Nova muestra antes de «Ver conexiones» que se guardará como ayuda y que se puede seguir jugando. Si una entrada no recibe señal, la orientación explica qué comprobar sin dar un orden ni un dispositivo preciso. La guía se muestra después de que se confirma su escritura. Max en C03 usa la pista conceptual del paso; Max R1 reutiliza el diagnóstico real de su evaluador.
- Si otra pestaña o una importación cambia el punto guardado, abrirlo recupera el recorrido que realmente se guardó. «Empezar aquí» es una acción separada, cuando está disponible, y avisa si una nueva confirmación reemplazará un punto de otro recorrido. Si no hay punto, el mensaje no promete abrir uno. El foco pasa al inicio de la práctica recuperada.
- Tras «Investigar relé», el foco queda en «Abrir relé de Nova»; la ruta sugerida también se anuncia en la descripción accesible. Max indica cómo seleccionar una pieza, usar «Mover» y elegir una casilla en pantalla táctil.

No se cambian DP-06, motor, evaluadores, reglas de progresión, ledger ni política de Nova (`NARRATIVE_ONLY_PENDING_REVIEW`). Syn no tiene efecto. Sin pregunta de predicción, servidor, P2, gasto ni cambio de acceso.

## Verificación de autor

- 175/175 unitarias; 105/105 en Chrome sin directorio de evidencias (18+18+18+17+17+17); 25/25 rutas N3; typecheck; build sin depuración. En el build de producción exacto, 133 peticiones locales, 0 externas y 0 excepciones.
- AC-03 verifica PC, tableta y móvil, incluidos 320x844 y 1280x720. A 320 se ajustó la separación vertical y la fila de acciones, sin cambiar el tablero ni la leyenda. Se revisaron ambas capturas visualmente.
- Ciudadela libre: andar y examinar el relé no cambia ninguna de las ocho tablas. Tras recargar, sigue todo igual excepto la marca normal de última actividad de la ranura al abrirla. No se entró en la aventura durante esa comprobación.
- El arnés fija el viewport exterior sin depender del modo de captura, comprueba el punto de contacto exterior e interior y exige evento nativo en terreno y CTA. Las pruebas AC-01 y P1c pasan; no se cambió el motor de colisiones.
- Se conservan los fallos intermedios en [logs](logs/): el primer candidato 2349d2d excedió por 3 px la distancia al tablero a 320 px; se corrigió y volvió a construir. Dos particiones abortaron por timeout de DevTools al ejecutarse a la vez, y pasaron por separado en el mismo SHA.

[Vídeo MP4](SYLZEI-GX04-P1F-Cierre-y-practica.mp4) (35 s) · [Max cierre](gx04-p1f-max-closure.jpg) · [Nova 320](nova-320x844.webp) · [Nova 1280](nova-1280x720.webp) · [Ciudadela móvil](gx04-p1f-ciudadela-libre-390x844.webp) · [ZIP privado de QA](SYLZEI-GX04-P1F-QA-787d8b3.zip) · [sumas](SHA256SUMS.txt).

[Guion G5](Guion-QA-G5.md) y [pasos de IT](Preview-IT.md). El ZIP está verificado en bucle local. No hay evidencia de origen TLS remoto, Safari o dispositivos físicos; corresponden a IT y G5 por separado.
