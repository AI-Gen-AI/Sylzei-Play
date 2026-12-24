# IT · Vista previa privada GX04 P1e2

1. Publicar el contenido de `SYLZEI-GX04-P1E2-QA-892dfa4.zip` en un origen **TLS privado** con acceso restringido, sin indexación pública. Comprobar que el SHA del árbol servido coincide con [FILES-SHA256.txt](FILES-SHA256.txt) y que el `index.html` carga `assets/index-kvUiBDX_.js`.
2. Servir el `index.html` para `/jugar` (SPA). No hace falta backend: toda la persistencia es local del navegador.
3. Entregar a G5 la URL privada y el SHA de candidata `892dfa4b6696c044dd9814835a681216fc42680c`. Indicar que las copias de seguridad de QA se generan y restauran dentro de ese origen privado.
4. El ZIP y sus sumas se comprobaron solo en local: una URL TLS correcta no queda demostrada por este paquete. Mantener el acceso privado y no publicar en un dominio abierto.
