# IT · Preview privado GX04 P1e Reanudar el rejugado

Candidato `74ba3120915549fa4f63e1877393f518e2764f58`. Sobre P1d #41 exacto. ZIP listo, servidor remoto no comprobado ni modificado. Separar de los orígenes de #30, #35, #36, #37, #38, #39, #40 y #41 para no mezclar las partidas locales.

1. Descargar el [ZIP](SYLZEI-GX04-P1E-QA-74ba312.zip), comprobar su [suma](SHA256SUMS.txt) y desplegar el contenido en `apps/web/dist` vacío de un checkout independiente del [SHA exacto](CANDIDATE_SHA.txt), con Node 22.24.0, pnpm 9.15.0 y lockfile congelado. Verificar cada archivo desde `dist` con `sha256sum -c /ruta/privada/FILES-SHA256.txt`. No reconstruir ni sustituir el ZIP.
2. Identificar un puerto loopback libre y un nuevo origen TLS privado, exclusivo para este candidato, sin Funnel, bind externo, gasto ni cambios globales. Desde el checkout:

   ```sh
   __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS="$HOST_PRIVADO_VALIDADO" \
     ./apps/web/node_modules/.bin/vite preview --host 127.0.0.1 --port "$PUERTO_LOOPBACK_LIBRE" --strictPort apps/web
   ```

3. Verificar `/`, `/jugar`, JS y CSS por hash y MIME. El Host ajeno debe recibir 403 en loopback. Comprobar que solo entra el equipo autorizado, con TLS y SHA correctos desde PC y dispositivos físicos. No cambiar ni detener otros orígenes. Devolver a Dirección URL exacta, hora, SHA y acceso comprobado; para revertir, retirar solo el nuevo servicio.
