# IT · Instancia privada independiente de GX02 (#35)

**Candidato:** `3332fef7948a1f51810e52588b5ea58d181b6235`. #30 sigue en su servicio actual. No reutilizar sus procesos, puertos, carpeta, hostname de origen en el navegador ni reglas de acceso. Evitar compartir origen con otros previews: IndexedDB y `localStorage` se aíslan por esquema, hostname y puerto. No copiar partidas entre instancias.

1. Descargar el ZIP de #35 y sus dos manifiestos de la rama privada de evidencias. Verificar `SHA256SUMS.txt` (`df4cdd9a61bd5563fd25c8b2ad59121bbb19328146421fa64df57d7dc96ed860` para el ZIP); preparar checkout separado del SHA exacto y verificar `FILES-SHA256.txt` dentro del `dist` nuevo. No sustituir el ZIP por otro build. Node 22.24.0 / pnpm 9.15.0; instalar con lockfile congelado.
2. IT verifica puertos y rutas activas antes de escoger dos libres. Ejemplo **propuesto, no reservado ni validado en VPS**: `127.0.0.1:4175` para Vite y `8449/TLS` accesible solo en la Tailnet existente. Si alguno está ocupado, escoger otros libres sin tocar #30. Usar servicio, directorio y logs nuevos. Registrar configuración actual antes de aplicar ningún cambio y conservar reversión exclusiva del servicio GX02. Lanzar desde el checkout exacto:

   ```sh
   __VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS="$HOST_PRIVADO_VALIDADO" \
     ./apps/web/node_modules/.bin/vite preview --host 127.0.0.1 --port "$PUERTO_LOOPBACK_LIBRE" --strictPort apps/web
   ```

3. Enlazar la salida TLS privada únicamente con ese puerto loopback, a través del mecanismo Tailnet existente y con su política vigente. Una ruta nueva sobre el mismo origen de #30 no aísla almacenamiento y no sirve. No usar Funnel, bind público, cambios globales de acceso ni producción. Si no existe una vía privada aprobada con origen distinto, elevarlo a Dirección en vez de ampliar permisos.
4. Verificar `/`, `/jugar`, JS y CSS con SHA y MIME; probar que un `Host` ajeno recibe 403 al consultar Vite de forma local y que la ruta Tailnet no está expuesta a Internet. Medir respuesta de #30 antes/después sin detenerla. Desde PC e iPad autorizados, verificar TLS y crear partidas sintéticas independientes. Devolver a Dirección y Elena: URL privada real, SHA, hashes y MIME, hora, resultado #30 y confirmación de aislamiento. Si hay que revertir, retirar solo el endpoint y proceso GX02.

Esto prepara la instancia. No acredita reserva, cambios de VPS, URL ni pruebas remotas.
