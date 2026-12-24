# IT · Vista previa privada GX04 P1f

1. Extraer `SYLZEI-GX04-P1F-QA-c642c0e.zip` en un origen TLS privado y restringido. Servir `/jugar` con el `index.html` de la SPA; no necesita backend. No abrir el acceso ni indexar el sitio.
2. Confirmar `FILES-SHA256.txt` para todo el árbol y que el `index.html` carga `assets/index-CjT5Z3dW.js` y `assets/index-DDbqnYWT.css` con tipos correctos. El ensayo en bucle local verifica ambos, la ruta `/jugar` y el rechazo ante un host ajeno; no confirma un TLS remoto.
3. Pasar a G5 la URL privada y el SHA `c642c0e98fedbef2c277df6682b068d32c34a4c9` cuando estén verificados. Mantener cero gasto adicional y no sustituir la candidata anterior ni desplegar en producción.
