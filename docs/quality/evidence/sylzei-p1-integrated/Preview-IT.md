# IT · Preview privado del integrado Sylzei P1

Usar los mismos parámetros operativos de la guía DP-06 en `docs/inst-syl-p0-02-g5`: servidor en `127.0.0.1:4173`, puerto estricto, allowlist del hostname de la tailnet, sin Funnel, sin exponer a Internet y sin cambios en Tailscale, ACL o cortafuegos. Estos pasos no autorizan parar, sustituir o reutilizar el preview de #30 durante su revisión. Dirección decide la ventana; IT conserva el build y la configuración anterior para revertir. No tocar producción.

## Preparar

1. Obtener el bundle y ZIP de **P1 integrado** por el canal privado, junto a `SHA256SUMS.txt`, `CANDIDATE_SHA.txt`, `FILES-SHA256.txt` y `CODE_SHA.txt`. Desde el directorio de descarga, ejecutar `sha256sum -c SHA256SUMS.txt`. Confirmar que `CANDIDATE_SHA.txt` coincide exactamente con el entregado por Dirección. El bundle incremental requiere como base el commit de la [PR #30](https://github.com/AI-Gen-AI/Sylzei-Play/pull/30) en `BASE_SHA.txt`. El bundle transporta el padre exacto de OpenCode aunque #31 no esté fusionada.
2. Preparar checkout separado a ese SHA y confirmar `git rev-parse HEAD`. Con Node `22.24.0` y pnpm `9.15.0`, ejecutar `pnpm install --frozen-lockfile`. No reconstruir el ZIP. Extraer el ZIP del integrado a un `apps/web/dist` vacío. Desde `apps/web/dist`, ejecutar `sha256sum -c /ruta/privada/FILES-SHA256.txt`.
3. Usar la cuenta de servicio y supervisor existentes. Antes de usar el puerto, comprobar que está libre o reservado para el preview anterior en la ventana confirmada. Iniciar desde la raíz del checkout, con los parámetros ya verificados:

   ```sh
   __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS=vmi3226522.tail7113a4.ts.net \
     ./apps/web/node_modules/.bin/vite preview --host 127.0.0.1 --port 4173 --strictPort apps/web
   ```

## Validar

- Con `Host: vmi3226522.tail7113a4.ts.net:8447`, `/` y `/jugar` deben devolver el `index.html` exacto. Comprobar los hashes de HTML, JS y CSS de `FILES-SHA256.txt`, y que el JS y CSS tienen su MIME, no el HTML del fallback. Otro Host debe recibir 403. Esas comprobaciones pasaron localmente sobre este build.
- En el VPS y luego desde un dispositivo autorizado, abrir la URL de Dirección con TLS normal y volver a cotejar los hashes de HTML, JS y CSS. En el iPad físico de G5 confirmar que abre `/jugar`, que se ven los controles y que el SHA es el correcto; aplicar el guion de QA en `README.md`.
- Registrar SHA, URL, hora, hashes y confirmación de acceso de G5. Si no se puede, mantener/restaurar el preview previo según la ventana acordada y reportar el motivo. No declarar el integrado accesible antes de comprobarlo.
