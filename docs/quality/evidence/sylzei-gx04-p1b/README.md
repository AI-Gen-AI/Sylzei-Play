# Sylzei Play · GX04 P1b · Circuitos de Nova

Candidato `6595766ece07dfa1591f9dfc9db74d7e4985b182` sobre P1a Max `cbfd1c1a7b1d413c074618c2ec29ab0262104530` (#38). #36, #37 y #38 se conservan. No se cambia el evaluador R2, el contenido, los activos de DP-06, el guardado ni el progreso. Sin publicación de un servicio ni gasto.

- En N2 y N3, el objetivo incluye por qué se quiere llevar la señal al destino. Las rutas activas se distinguen con trazo luminoso, sin depender solo del color. En movimiento reducido el trazo permanece estático.
- La consola junto al dispositivo muestra su función o el fallo de señal. La pista identifica conexiones concretas tras la escritura A2 existente. Cerrar la pista oculta los trazos de guía de la visita, conserva las conexiones activas y no borra A2. La reentrada conserva la ayuda ya registrada como en DP-06.
- Deshacer desconecta el último paso y avisa qué cambió; reiniciar deja la red apagada. Tocar un dispositivo solo acerca a Nova. La escena conserva el encuadre al enfocar un dispositivo y protege de cortes sus rótulos.

## Comprobación del autor

175/175 unitarias; 93/93 navegador (16/16, 16/16, 16/16, 15/15, 15/15, 15/15 según logs); build, typecheck, sin debug. Geometría N3: 25/25 rutas. El build real recorrió Campo y Max, Nova N2 con toque, fallos, señal, deshacer, reinicio y guía, y N3 con reanudación al recargar. Dos ejecuciones: 58 y 57 peticiones locales, 0 externas, 0 errores no capturados. El ZIP se verificó en loopback por archivos, MIME, hash y rechazo de Host ajeno (403).

[Vídeo del build real, 59 s](SYLZEI-GX04-P1B-Nova.mp4) · [Captura táctil, 390 × 844](gx04-p1b-nova-touch.jpg) · [N2 bloqueado](gx04-p1b-nova-390-blocked.webp) · [N3 escritorio](dp06-nova-n3-confirmed.webp) · [ZIP de preview](SYLZEI-GX04-P1B-QA-6595766.zip) · [Sumas](SHA256SUMS.txt).

[Guía IT](Preview-IT.md) y [guion G5](Guion-QA-G5.md). Pendientes separados: IT debe devolver URL privada TLS exacta con el SHA comprobado; G5 debe validar en PC, iPhone y iPad físicos. Ni el navegador emulado ni loopback se cuentan como esos pasos.
