# IT · Preview privado GX03

**Candidato:** `e4e8cadcdded017171815511ece5cc91d72cb267`. Instancia independiente de #30 y #35. Se preparó este ZIP; no se reservó puerto ni se entró al VPS. Para #35, el [relevo separado](Preview-IT-GX02.md) usa solo su ZIP y su propio servicio/origen. No detener ni sustituir los otros candidatos.

1. Descargar ZIP, `SHA256SUMS.txt`, `FILES-SHA256.txt` y `CANDIDATE_SHA.txt` del mismo directorio. Validar el hash y extraer en `apps/web/dist` vacío en un checkout independiente del SHA. Comprobar `sha256sum -c /ruta/privada/FILES-SHA256.txt` desde `dist`. Usar Node 22.24.0 y pnpm 9.15.0 con lockfile congelado. No reemplazar el ZIP por un rebuild.
2. IT escoge un nuevo puerto libre y una nueva salida TLS de la Tailnet, con origen distinto para aislar IndexedDB. Como ejemplo de reserva **no ejecutada**, `127.0.0.1:4176` con TLS privado en `8450`, únicamente si IT confirma que ambos están libres. De lo contrario, escoger otros puertos; actualizar únicamente el nuevo servicio. No usar Funnel, bind externo ni cambios globales de acceso. Desde el checkout exacto:

   ```sh
   __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS="$HOST_PRIVADO_VALIDADO" \
     ./apps/web/node_modules/.bin/vite preview --host 127.0.0.1 --port "$PUERTO_LOOPBACK_LIBRE" --strictPort apps/web
   ```

3. Confirmar `/`, `/jugar`, JS y CSS con MIME y hashes del log. Probar 403 para un Host ajeno en loopback. Validar TLS/acceso desde PC e iPad físicos autorizados, y comprobar antes y después que #30 y #35 conservan sus servicios/orígenes si están habilitados. Devolver a Dirección y Elena URL privada, SHA, hora y evidencia. No usar producción, datos reales ni una ruta bajo el mismo origen de otro candidato. Revertir quitando solo el nuevo servicio.
