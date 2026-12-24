# IT · Preview privado del aventura de Max en el Campo de los Ensayos

**Candidato:** `a3475b4a6fc5c29516933cc2ea02137a9cf21f8d`. No se ha accedido al VPS ni modificado #30. Dirección asigna ventana o entorno aislado; IT protege los previews de #30 y #33 si están asignados a QA. No usar Funnel, producción, ACL nuevas ni exponer a Internet. El ZIP contiene el build exacto; no sustituirlo por una reconstrucción.

1. Descargar `SYLZEI-P1-MAX-QA-a3475b4a.zip`, `CANDIDATE_SHA.txt`, `SHA256SUMS.txt` y `FILES-SHA256.txt` desde esta rama privada. Validar el listado `SHA256SUMS.txt` con todos sus archivos. Preparar un checkout separado en el SHA indicado. Node 22.24.0, pnpm 9.15.0; `pnpm install --frozen-lockfile`. Extraer el ZIP al `apps/web/dist` vacío y verificar desde allí `sha256sum -c /ruta/privada/FILES-SHA256.txt`.
2. Reutilizar la cuenta de servicio y la allowlist del preview privado documentado. Si Dirección confirma que `4173` está libre, este es el comando previsto desde la raíz; si no, IT coordina otro puerto/servicio sin parar #30.

   ```sh
   __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS=vmi3226522.tail7113a4.ts.net \
     ./apps/web/node_modules/.bin/vite preview --host 127.0.0.1 --port 4173 --strictPort apps/web
   ```

3. Cotejar `/`, `/jugar`, JS y CSS con hashes y MIME del log `preview-loopback.log`; un Host no autorizado debe recibir 403. El ensayo local se hizo con puerto libre dinámico y la allowlist del host, no sobre el VPS. Luego abrir por Tailnet con TLS normal desde PC y iPad autorizado, registrar URL, hora y evidencia de revisión. Hasta esa confirmación, el acceso remoto queda pendiente.
