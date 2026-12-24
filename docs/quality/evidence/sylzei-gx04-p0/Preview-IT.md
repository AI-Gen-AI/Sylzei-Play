# IT · Preview privado GX04 P0

**Candidato:** `9e3bb2ecfed800f891058d6f17e0de79657b2913`, sobre la rama de #36 exacta. ZIP listo; no se ha reservado puerto, accedido al VPS ni alterado otro candidato. La prueba de este ZIP se hizo en loopback aislado, no en la Tailnet.

1. Descargar [ZIP](SYLZEI-GX04-P0-QA-9e3bb2ec.zip), [SHA256SUMS](SHA256SUMS.txt), [manifiesto](FILES-SHA256.txt) y [SHA](CANDIDATE_SHA.txt). Validar la suma del ZIP. Extraer en `apps/web/dist` vacío en un checkout separado del SHA indicado. Desde ese `dist`, ejecutar `sha256sum -c /ruta/privada/FILES-SHA256.txt`. Usar Node 22.24.0, pnpm 9.15.0 y lockfile congelado. No sustituir este ZIP por un rebuild.
2. Escoger puerto loopback y origen TLS privado nuevos y libres. Un origen distinto aísla IndexedDB de #30, GX02 y GX03. Mantener intactos esos servicios, sin Funnel, sin bind externo, sin cambios de ACL y sin gasto. Desde el checkout exacto:

   ```sh
   __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS="$HOST_PRIVADO_VALIDADO" \
     ./apps/web/node_modules/.bin/vite preview --host 127.0.0.1 --port "$PUERTO_LOOPBACK_LIBRE" --strictPort apps/web
   ```

3. Verificar `/`, `/jugar`, JS/CSS, MIME y hashes contra `logs/preview-loopback.txt`; un Host ajeno debe recibir 403 en loopback. Verificar acceso TLS privado desde PC, iPhone e iPad autorizados. Confirmar antes y después que los otros orígenes de QA, si están activos, siguen disponibles. Devolver a Dirección la URL privada exacta, SHA, hora y comprobaciones. Para revertir, retirar solo el nuevo servicio.
