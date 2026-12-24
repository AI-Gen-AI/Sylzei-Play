# IT · Preview privado de Sylzei Play

**Candidato:** `5db6bd540c354534b03045dbe99c8e47c6f10f8c`, [PR #30](https://github.com/AI-Gen-AI/Sylzei-Play/pull/30).
**Ruta indicada por Dirección:** `https://vmi3226522.tail7113a4.ts.net:8447/`; Tailscale Serve ya configurado hacia `http://127.0.0.1:4173`.

Estos pasos son para el operador de IT. No cambian la configuración de Tailscale, la ACL ni el cortafuegos. No usar Funnel, no escuchar en `0.0.0.0` y no tocar producción. Verificar que el puerto 4173 está libre o que el proceso que lo ocupa es el preview anterior autorizado; no parar otros servicios. Conservar el directorio y la unidad anteriores para vuelta atrás. Ejecutar con la cuenta de servicio no privilegiada y el supervisor que IT ya usa para el preview.

## Preparar y arrancar

1. Descargar [el paquete QA](INST-SYL-P0-02-paquete-QA.zip) y [su suma](PAQUETE-QA-SHA256.txt) desde esta rama privada. Preparar un checkout nuevo de la rama de la PR en el VPS con el acceso GitHub corporativo existente, sin actualizar el checkout de producción:

   ```sh
   git clone --single-branch --branch feat/sylzei-p0-02-ux-direct-manipulation \
     https://github.com/AI-Gen-AI/Sylzei-Play.git sylzei-preview-5db6bd54
   cd sylzei-preview-5db6bd54
   git checkout --detach 5db6bd540c354534b03045dbe99c8e47c6f10f8c
   test "$(git rev-parse HEAD)" = 5db6bd540c354534b03045dbe99c8e47c6f10f8c
   ```

2. Con Node `22.24.0` y pnpm `9.15.0`, instalar las dependencias fijadas de ese checkout. Desde su raíz, apuntar `QA_DIR` al directorio que contiene el ZIP y su suma. Usar el build exacto adjunto en lugar de generar otro:

   ```sh
   set -eu
   pnpm install --frozen-lockfile
   QA_DIR=/ruta/local/a/la/descarga
   (cd "$QA_DIR" && sha256sum -c PAQUETE-QA-SHA256.txt)
   WORK=$(mktemp -d)
   unzip -q "$QA_DIR/INST-SYL-P0-02-paquete-QA.zip" -d "$WORK"
   (cd "$WORK" && sha256sum -c BUILD-SHA256.txt)
   test "$(cat "$WORK/CANDIDATE_SHA.txt")" = 5db6bd540c354534b03045dbe99c8e47c6f10f8c
   test ! -e apps/web/dist
   unzip -q "$WORK/INST-SYL-P0-02-QA-build.zip" -d apps/web/dist
   (cd apps/web/dist && sha256sum -c "$WORK/FILES-SHA256.txt")
   ```

3. Desde la raíz, ejecutar bajo el supervisor de IT, manteniendo exactamente el host de escucha y la lista de hosts. Vite sirve el build de `apps/web/dist` y su fallback SPA para `/jugar`. El puerto estricto evita arrancar en otro puerto si 4173 está ocupado.

   ```sh
   __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS=vmi3226522.tail7113a4.ts.net \
     ./apps/web/node_modules/.bin/vite preview --host 127.0.0.1 --port 4173 --strictPort apps/web
   ```

## Validar y registrar

- En el VPS, comprobar `/` y `/jugar` con la cabecera `Host: vmi3226522.tail7113a4.ts.net:8447`. Los dos deben devolver exactamente el `index.html` del [manifiesto](FILES-SHA256.txt); las rutas de los recursos del HTML deben devolver sus ficheros, no el fallback. La prueba local de ese comando confirmó `/jugar`, el JS exacto y rechazo de otro host con 403.
- Desde un equipo autorizado de la tailnet, abrir `https://vmi3226522.tail7113a4.ts.net:8447/jugar` en Safari sin desactivar TLS; recargar, cotejar el SHA-256 del HTML, JS y CSS servidos con [`FILES-SHA256.txt`](FILES-SHA256.txt) y confirmar la apertura desde el iPad de G5. Si hay proxy con caché, comprobar nuevamente los hashes con revalidación. No cambiar los miembros de Tailscale ni publicar credenciales.
- Registrar URL, `CANDIDATE_SHA`, hora, resultado del cotejo y si se confirmó acceso de G5 en la PR #30 o issue #22. Si falla, restaurar únicamente la versión anterior de la preview y registrar la causa. Dirección traslada el encargo de QA a G5. No afirmar que esté disponible hasta que IT verifique esa URL.
