# Vista previa privada en el iPad (1.1.4.04)

## Camino recomendado: Vercel protegido, 0 EUR

- Desarrollo trabaja en `feat/*` con la identidad de commit aprobada. No se reescriben commits ni se despliega desde ramas protegidas.
- Presidencia comprueba en el proyecto cuál es la rama de producción y usa su acceso existente al equipo; no crea otra cuenta ni cambia permisos.
- Desarrollo comprueba que el despliegue corresponde al SHA del PR y es de tipo Preview. Abre `/`, `/jugar` y `/jugar/torre` sin sesión y exige que las tres rutas pidan acceso. Si alguna se abre sin sesión, se detiene. `noindex` no sustituye a la protección.
- Presidencia abre la vista previa en Safari con su acceso habitual. En el pie de la portada, abre «Información de la vista previa para adultos» y compara los 40 caracteres del SHA con los del PR. Si dice «No disponible» o no coinciden, no usar la vista previa como evidencia.
- Revisar el HTML servido tras iniciar sesión: debe incluir `robots: noindex, nofollow`. Conservar el SHA y la prueba de acceso, sin guardar identificadores ni datos de menores.

## Alternativa: compilación local, 0 EUR

- En un equipo de confianza, partir de una copia limpia del commit que se va a probar: `git status --short` debe estar vacío.
- Instalar con `corepack pnpm install --frozen-lockfile`. Desde la raíz del repo: `SYLZEI_BUILD_SHA="$(git rev-parse HEAD)" corepack pnpm --filter @sylzei/web build`.
- Probar primero en el propio equipo con `corepack pnpm --filter @sylzei/web preview --host 127.0.0.1 --port 4173 --strictPort`. Este servidor es solo de prueba.
- Para usar un iPad, Presidencia debe tener un equipo y una red privada de confianza. Usar un servidor local con acceso restringido aprobado antes de abrirlo a la red; no abrir un puerto del router ni usar túneles públicos. El simple servidor de Vite en la red no autentica y no cumple por sí solo AC-125.
- Comparar el SHA en Safari y apagar el servidor al terminar. Si no hay una red y un servidor privado disponibles, usar la opción de Vercel o parar.

## Evidencia del dispositivo

En iPad real: grabación continua con tacto y giro, con cambio de destino en marcha y sin cortes. Hacer una pasada separada con VoiceOver y anotar el foco anunciado. Repetir cuando cambie el SHA. Las capturas de Chromium no sustituyen ninguna de esas dos pasadas.
