# IT · Preview privado del integrado Sylzei P1

**Build:** `5f30d4d5db0c41b28276bf79543b737942c0d6fb`. **Acceso indicado por Dirección:** `https://vmi3226522.tail7113a4.ts.net:8447/`; Tailscale Serve apunta a `127.0.0.1:4173`. La disponibilidad del VPS y el acceso de G5 no se dan por verificados.

Usar cuenta no privilegiada y el supervisor de IT existente. No cambiar Tailscale, ACL ni cortafuegos; no habilitar Funnel ni escuchar en `0.0.0.0`. No sustituir #30 si todavía lo necesita G5. Dirección fija ventana; IT verifica quién ocupa el puerto, conserva el directorio y unidad anteriores y puede restaurar el preview anterior. No tocar producción.

## Descargar, comprobar y servir

1. Descargar de esta rama [el ZIP](SYLZEI-P1-INTEGRADO-QA-5f30d4d5.zip), [SHA256SUMS.txt](SHA256SUMS.txt), [FILES-SHA256.txt](FILES-SHA256.txt) y [CANDIDATE_SHA.txt](CANDIDATE_SHA.txt) conservando sus nombres. Confirmar el SHA de destino con Dirección. Verificar el ZIP antes de abrirlo:

   ```sh
   set -eu
   QA_DIR=/ruta/privada/a/la/descarga
   cd "$QA_DIR"
   sha256sum -c SHA256SUMS.txt
   test "$(cat CANDIDATE_SHA.txt)" = 5f30d4d5db0c41b28276bf79543b737942c0d6fb
   ```

2. El fuente integrado no se publica en esta rama. Como lanzador de Vite, usar un **checkout nuevo** de #30, con configuración Vite y lockfile idénticos a los del integrado. No usar el checkout de la preview actual. **No compilar #30**: el build a servir es el ZIP del integrado.

   ```sh
   git clone --single-branch --branch feat/sylzei-p0-02-ux-direct-manipulation \
     https://github.com/AI-Gen-AI/Sylzei-Play.git sylzei-preview-p1-5f30d4d5
   cd sylzei-preview-p1-5f30d4d5
   git checkout --detach 5db6bd540c354534b03045dbe99c8e47c6f10f8c
   test "$(git rev-parse HEAD)" = 5db6bd540c354534b03045dbe99c8e47c6f10f8c
   # Node 22.24.0, pnpm 9.15.0
   pnpm install --frozen-lockfile
   test ! -e apps/web/dist
   unzip -q "$QA_DIR/SYLZEI-P1-INTEGRADO-QA-5f30d4d5.zip" -d apps/web/dist
   (cd apps/web/dist && sha256sum -c "$QA_DIR/FILES-SHA256.txt")
   ```

3. Tras confirmar el puerto y la ventana con IT, arrancar desde el checkout nuevo:

   ```sh
   __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS=vmi3226522.tail7113a4.ts.net \
     ./apps/web/node_modules/.bin/vite preview --host 127.0.0.1 --port 4173 --strictPort apps/web
   ```

## Validar y registrar

- Con `Host: vmi3226522.tail7113a4.ts.net:8447`, comprobar `/` y `/jugar`: deben devolver el `index.html` exacto. Comparar el SHA del JS y CSS enlazados y comprobar su MIME, no el HTML del fallback. Otro Host debe recibir 403. [Prueba local del lanzador #30 con el ZIP integrado](logs/preview-it-launcher-p0.log).
- En equipo autorizado, abrir `/jugar` por la URL privada indicada con TLS activo, recargar y cotejar HTML, JS y CSS servidos con [FILES-SHA256.txt](FILES-SHA256.txt). G5 confirma acceso desde iPad físico y ejecuta el [guion](Guion-QA-G5.md). Registrar en GitHub URL, hora, SHA, resultado y acceso. Si falla, comunicar la causa y restaurar la preview anterior según la ventana acordada. No declarar disponible hasta verificar el acceso remoto.
