# Sylzei Play · GX04 P1c · Exploración

Candidato `11ff8e96f47773c3fb8a3a4bc55e111521080faa` sobre `6595766ece07dfa1591f9dfc9db74d7e4985b182` (#39). #36, #37, #38 y #39 se conservan. No se cambia el motor, geometría, estado guardado, reglas de aprendizaje ni activos de DP-06. Sin gasto ni despliegue externo.

- Campo muestra la meta al entrar, señales de Sendero, Claro y Núcleo, y dirección cuando la siguiente referencia queda fuera de vista. La orientación no intercepta toque ni cambia la autoridad de llegada. Distingue la luz temporal de los cambios confirmados de restauración.
- Ciudadela muestra la meta de Nova, marca más de una ruta válida y ofrece una acción contextual solo al llegar. Investigar cambia el control a Abrir relé. Volver desde la aventura conserva el punto y la investigación.
- Se conservan los retos integrados en la escena, el retorno y las cinco etapas de restauración de Campo. No se ha sustituido arte provisional por un atlas sin aprobación; no hay atlas canónico aprobado en el manifiesto del candidato.

## Comprobación del autor

175/175 unitarias; 94/94 navegador. En una primera pasada, un toque de la prueba heredada de Nova no se registró; el bloque completo pasó al repetirlo sin cambios y el toque pasó en el build real. Build, typecheck, sin debug y geometría N3 25/25. El build real recorrió Campo, Max, retorno al mismo punto restaurado, Ciudadela con Nova, ida/vuelta por el relé, N2 y N3, y recuperación por recarga. La pasada del SHA exacto registró 61 peticiones locales, cero externas y cero errores no capturados. ZIP verificado en loopback por archivo, hash y MIME; Host ajeno rechazado (403).

[Vídeo del build real, 43 s](SYLZEI-GX04-P1C-Exploracion.mp4) · [Campo móvil](gx04-p1c-campo-orientation-390x844.webp) · [Campo en horizontal](gx04-p1c-campo-orientation-667x375.webp) · [Ciudadela móvil](gx04-p1c-nova-orientation-390x844.webp) · [ZIP de preview](SYLZEI-GX04-P1C-QA-11ff8e9.zip) · [Sumas](SHA256SUMS.txt).

[Guía IT](Preview-IT.md) y [guion G5](Guion-QA-G5.md). Pendientes separados: IT debe devolver URL privada TLS con el SHA correcto; G5 debe validar en PC, iPhone e iPad físicos. La emulación y loopback no sustituyen estas pruebas.
