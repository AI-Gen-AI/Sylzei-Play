# Encargo de Desarrollo · cortes A, B y C

> **Desde el 30/12/2026 el orden de trabajo es el de [Encargo grande: cuatro carriles a la vez](encargo-cuatro-carriles.md).** Aquí quedan las reglas y el detalle de cada tarea.

Dirección, 26/12/2026. Todo lo que queda de Desarrollo hasta la prueba con niños, listo para hacerse seguido. El contrato común está en [README.md](README.md); aquí va lo que falta para empezar cada tarea sin preguntar.

## La base ya está unida

`claude/friendly-goldberg-svinlp` (**rama base**) contiene el #44 (`c642c0e`), el #45 y todo el cimiento v0.7. Por eso 1.1.4.05 queda aceptada y **las pantallas no esperan a 1.1.4.03**.

- Las ramas nuevas salen de la rama base y sus PR apuntan a ella.
- **No esperes a que se fusione un PR para seguir.** Si la tarea siguiente depende de él, sácala de su rama y dilo en el PR.
- Dirección fusiona en la rama base los PR revisados y en verde (autorizado por Presidencia el 26/12). `integration/v0.1-alpha` y `main` los decide Presidencia.
- **Una revisión pendiente tampoco para el carril.** Sigue con la tarea siguiente encima; las correcciones se hacen en la rama revisada y se traen con una fusión.
- Máximo cuatro PR encadenados sin revisar **por carril**. Al llegar ahí, cambia de carril.
- Las revisiones de Dirección están en cada PR y se avisan en #22.

## Cuatro carriles a la vez

Cada carril tiene sus archivos, para no pisarse. Dentro de un carril, el orden es el de la tabla.

| Carril | Tareas, en orden | Archivos |
|---|---|---|
| **1 · Plataforma** | 1.1.4.02 → 1.1.4.03 → 1.1.4.04 → 3.4.6.02 → 3.4.6.01 | `.github`, configuración, ayudas de prueba |
| **2 · Partida** | 3.2.5.01 → 2.3.1.03 → 3.4.4.02 → 3.2.5.02 → 5.2.1.06 | `apps/web/src/storage`, `packages/core/src/progression`, pantallas actuales |
| **3 · Juego** | 3.4.2.01 → 3.4.2.02 → 3.4.2.03 → 3.4.3.01 → 3.4.3.02 → 3.4.3.03 → 3.4.3.04 → 3.4.4.01 → 3.4.1.01 → 3.4.1.02 → 3.4.5.01 → 3.4.5.02 → 3.4.5.05 | `apps/web/src/adventure/` (carpeta nueva) |
| **4 · Independientes** | 3.2.5.03 → 2.2.3.05 → 3.4.5.03 → 3.4.5.04 → 3.4.5.02 (a) | `max-story.ts`, `eligibility.ts`, `competency-engine.ts`; `apps/web/src/adventure/map/` y `apps/web/src/adventure/album/` |

**Cómo no se esperan el 2 y el 3.** Lo primero de 3.2.5.01 es un PR pequeño solo con este puerto y una versión en memoria. El carril 3 trabaja contra ella y no toca Dexie. Los nombres son una propuesta; si encuentras algo mejor, cámbialo en ese primer PR.

```ts
export interface AdventureSave {
  story: StoryState | null;
  trial: TrialState | null;
  events: readonly JourneyEvent[];
  grantedFormTier: FormTier;
  revision: string;
}
export interface AdventureStore {
  load(slotId: SlotId, hero: Hero): Promise<AdventureSave>;
  /** Todo o nada. STALE: otra pestaña escribió antes; se recarga y el gesto se descarta. */
  commit(slotId: SlotId, hero: Hero, from: string, change: { story?: StoryState; trial?: TrialState; moments?: readonly JourneyEvent[] }):
    Promise<{ status: "SAVED"; save: AdventureSave } | { status: "STALE"; save: AdventureSave }>;
}
```

**Dónde se ve mientras se construye.** En `/jugar/torre`. La entrada actual no cambia hasta 3.4.1.01.

## Reglas de cada PR

1. Un ID del WBS por PR. Si pasa de unas 600 líneas sin contar pruebas ni datos, pártelo.
2. Prueba que falla, código, prueba que pasa. Pega los dos resultados y el SHA.
3. En pantallas, captura a 1180×820, 820×1180, 390×844 y 320×568. **Ninguna pantalla se acepta ni se enseña a Presidencia sin ponerla al lado de la maqueta aprobada, momento a momento.** Pasar las pruebas no basta (decisión del 27/12, tras rechazarse la Torre y los Jardines).
4. No cambies `packages/content-schemas`, `packages/core/src/{journey,songs,story,trial}` ni `apps/web/src/content/torre`. Si algo no encaja, escribe en #22 una prueba que lo demuestre y sigue con otra cosa.
5. Ningún texto nuevo para el niño sin apuntarlo en el PR: hay que revisarlo y grabarlo.
6. Una duda no para el carril: elige la opción más fácil de deshacer, anótala en el PR y continúa.

Estos no paran nada, pero un PR con uno de ellos no se acepta: pierde una partida, acredita algo no aprendido, deja al niño sin salida o expone datos.

---

## Carril 1 · Plataforma

### 1.1.4.02 Comprobaciones en cada PR
- **Trabajos:** tipos; unitarias; compilación y control de depuración; navegador en dos bloques. Añade los dos validadores del WBS.
- **Cuándo:** en todos los PR, también los encadenados sobre otra rama de trabajo. Un empuje nuevo cancela el anterior.
- **0 EUR:** el repositorio pasará a privado, y entonces los minutos gratuitos tienen tope mensual. Calcula los minutos por PR y ponlos en la descripción. Caché de pnpm y del navegador. Un cambio solo de documentos no lanza el navegador.
- **Permisos:** solo lectura, sin secretos y sin `pull_request_target`.
- **AC-122:** un fallo puesto a propósito deja el PR en rojo; al quitarlo, verde. **AC-123:** menos de 10 minutos.

### 1.1.4.03 Unir la pila
- Como la rama base ya lo contiene todo, el PR final puede ser **rama base → `integration/v0.1-alpha`**. Prepáralo y déjalo verde; fusiona Presidencia.
- Etiqueta antes las ramas de #10, #31 y las de evidencias. Después cierra los intermedios y el #28, cada uno con un enlace al commit que contiene su trabajo.
- **AC-124:** todo PR cerrado cita un commit alcanzable desde la rama base, o explica por qué se descarta.

### 1.1.4.04 Vista previa privada en el iPad
- Prepara dos caminos a 0 EUR y recomienda uno: arreglar el autor de los commits en Vercel, o servir el paquete compilado en la red local.
- No crees cuentas ni cambies permisos. Lo que solo pueda hacer Presidencia, escríbelo en pasos de una línea.
- **AC-125:** pide acceso, lleva `noindex` y enseña el SHA en la zona de adultos.

### 3.4.6.02 Accesibilidad del recorrido
- Empieza ya por lo reutilizable: una prueba que recorra la pantalla y falle si hay texto de menos de 14 px, blancos de menos de 44 px, contraste por debajo de AA, foco perdido o deslizamiento lateral. El carril 3 la usa en cada pantalla.
- **AC-126:** se termina la aventura entera solo con teclado.

### 3.4.6.01 Carga y fluidez
- Presupuesto automático: la primera escena, con código, imágenes y su primera voz, pesa menos de 2,5 MB. Las voces se cargan por momento, nunca las 288 juntas.
- **AC-127:** abrir el inicio no descarga ningún audio de la aventura. La medida en iPad real es aparte y no se sustituye.

---

## Carril 2 · Partida

### 3.2.5.01 Guardar el recorrido
- **Trozos:** (a) puerto y versión en memoria; (b) versión 3 de la base con `journeyEvents`, `storyRuns` y `trialRuns`, y migración; (c) revisión y dos pestañas.
- Los eventos solo se crean con `newMoment` o `greatTrialMoment`. Al leer, `journeyFromEvidence` añade los méritos antiguos sin escribirlos.
- Un premio y el paso de historia que lo produce van en la misma transacción.
- **Casos:** TC-078, TC-079 y TC-080. **AC-128:** una partida de la versión 2 se abre con los mismos méritos y formas, y se puede volver a abrir.

### 2.3.1.03 La forma sale solo del recorrido
- Todas las pantallas preguntan a `journeyStatus`. La evolución antigua deja de conceder formas; las ya concedidas se leen como `grantedFormTier`.
- **Casos:** TC-082 y TC-083. **AC-129:** ningún archivo de `apps/web` decide una forma por su cuenta. Compruébalo con una prueba que busque las llamadas antiguas.

### 3.4.4.02 Medidor y próxima forma
- Tres puntos con forma y nombre distintos, no solo color. El medidor sale de `journeyStatus`; cuando la gran prueba está abierta, está lleno y la meta escrita es `door.goal`.
- No enseña cuánto falta con números: enseña qué se puede hacer ahora.
- **Caso:** TC-092 en pantalla.

### 3.2.5.02 Copia de seguridad
- Usa lo que ya hay en `db.ts` y añade las tablas nuevas. Una copia antigua se importa igual.
- **Caso:** TC-081. **AC-130:** una fila dañada se aparta y se cuenta; el resto se importa.

### 5.2.1.06 Partida de cada niño
- Pantalla en la zona de adultos: «Guardar como N1» y «Recuperar N1». Códigos de N1 a N12, sin campo para escribir un nombre. Todo se queda en el iPad.
- **AC-131:** dos partidas alternadas en el mismo iPad conservan momento, puntos y forma. Sobrescribir un código pide confirmación.

### 3.2.5.03 No pisar una práctica a medias
- `recoverReplay` ya dice si hay otra (`status: "other"`). Falta avisar y dejar elegir: seguir con ella o empezar esta.
- **AC-132:** cerrar el aviso sin elegir conserva la práctica guardada.

### 2.2.3.05 Registro de comprensión y cinco reparaciones
- `max-story.ts`, `eligibility.ts` y `competency-engine.ts`. La explicación de N2 deja constancia. Quien haya visto las cinco soluciones recibe un caso nuevo generado.
- **AC-133:** desde cualquier partida existe al menos un camino para demostrar cada competencia. Compruébalo recorriendo estados, no con un ejemplo.

### 3.4.5.04 Mis Sylzei
- Dos grupos que se entienden sin leer: los que conoce y los que faltan. El que falta es una silueta con una pregunta, nunca un candado. Sin porcentajes ni «0 de 1.000».
- **AC-134:** solo se dibuja un Sylzei si está en la lista de diseños aprobados; cualquier otro sale en silueta.

---

## Carril 3 · Juego

Referencia: [maqueta 3](maqueta-3/README.md), con sus cuatro defectos que no hay que copiar.

### 3.4.2.01 Escena que se camina
- **Trozos:** (a) pintar capas y héroe con `SCENES`, `stackOrder` y `heroHeight`; (b) caminar por `walk`, con camino que rodea; (c) cámara, rastro de luz y destino con `guideSpot`.
- `ARRIVE` se envía al llegar. Tocar otro sitio a mitad de camino cambia el destino.
- El dibujo de cada personaje entra por un único componente `Actor` (`quieto`, `anda`, `habla`, `piensa`, `celebra`). Si falta un movimiento usa `quieto`, y si falta el personaje, su imagen fija actual. Así las animaciones buenas entran después sin tocar escenas.
- **Casos:** TC-085 y TC-086. **AC-135:** el héroe nunca pisa fuera de `walk`, tampoco al cambiar de destino. Compruébalo con cien pares de puntos al azar.

### 3.4.2.02 Diálogos
- Quién habla sale de `castLine`; `null` no se enseña. El globo de Static se rotula «…» (AC-107). Nunca más de dos personajes hablando en un momento.
- Avanza el niño, no el reloj. El altavoz repite la frase. El bocadillo va sobre la cabeza de quien habla, dentro de la pantalla y sin taparle la cara; en los tableros va debajo de las piedras.
- **Caso:** TC-087.

### 3.4.2.03 Voz
- Un solo reproductor. Avanzar corta la frase anterior. El primer toque del niño despierta el sonido en Safari.
- Precarga solo las frases del momento actual y del siguiente. Los audios pueden cambiar con el mismo nombre: añade su huella a la dirección.
- **Caso:** TC-088. **AC-136:** en cien avances rápidos nunca suenan dos frases a la vez.

### 3.4.3.01 Retos sobre la piedra
- **Trozos:** (a) la fila de piedras, compartida por retos, canciones y gran prueba; (b) `IDEAS`; (c) `BUILD`.
- Los números se dibujan como ramas y también se dicen. Al fallar se queda lo acertado. A 320 px, seis piedras en dos filas de tres si hace falta.
- La respuesta lista de Static sigue puesta hasta destapar la piedra que la desmiente (AC-106).
- **Casos:** TC-089, TC-090 y TC-106 en pantalla.

### 3.4.3.02 Ejemplo guiado
- Se ofrece una vez. Saltar y aprender pesan lo mismo a la vista. El niño pone la última piedra.
- **AC-137:** el ejemplo no crea ningún `JourneyEvent`, ni entero ni repetido.

### 3.4.3.03 Enseñar y vínculo Syn
- Las razones se barajan una vez por visita y se envía la posición original. El hilo de luz une al niño con su Sylzei, no a dos Sylzei entre sí.
- **Caso:** TC-091.

### 3.4.3.04 Canción de las piedras
- `TORRE_SONGS`, `songHelp`, `freshSong` y `afterSong` lo deciden todo. Se entra en cualquier nivel. Al acabar se explica la regla.
- **AC-138:** rechazar «¿subimos?» o bajar de nivel no cambia puntos ni muestra un mensaje triste.

### 3.4.4.01 Final
- Primero cambia el mundo, luego llegan los puntos y después el texto. La última frase es el enganche del guion.
- **AC-139:** al terminar hay una acción clara para seguir y otra para parar, y parar no pierde nada.

### 3.4.1.01 Inicio con dos héroes
- Un toque y se está en la Torre. Quien vuelve ve primero a su héroe y «Seguir». Los dos héroes ocupan lo mismo.
- Aquí `/jugar` pasa a abrir la aventura nueva. La anterior sigue accesible para no perder prácticas.
- **Caso:** TC-084.

### 3.4.1.02 Zona de adultos
- **Decidido el 27/12:** se abre con un enlace a la vista, «Para adultos», al final del menú del Inicio actual. No espera a 3.4.1.01. Sin gesto escondido ni pulsación larga: entrar no cambia nada y un gesto oculto no lo encuentra quien lo necesita. Sin ruta propia por ahora.
- **AC-189:** el enlace no aparece durante una partida y, además, se comprueba al abrir y otra vez justo antes de restaurar o borrar. Restaurar o borrar enseña qué partida se va a perder y pide confirmarlo; el botón marcado por defecto es el de no hacerlo. Antes de restaurar se ofrece guardar una copia de lo que hay. Cancelar o fallar deja todo como estaba.
- No guarda nada del adulto. Dentro: copia de seguridad, sonido, movimiento, partidas de la prueba, créditos de voces y versión.
- **AC-140:** una búsqueda automática en las pantallas del niño no encuentra «guardado local», «acreditación», «provisional», «evidencia» ni códigos.

### 3.4.5.01 Gran prueba y transformación
- **Trozos:** (a) la puerta en el patio con `knockDoor`, `DOOR` y `doorLook`; (b) las dos hojas; (c) la sala y la forma nueva.
- En el plano cercano no se pinta la capa `carteles`.
- Mientras no exista el dibujo grande de Nova Aprendiz, (c) usa la imagen fija disponible de cada forma, detrás del mismo `Actor`.
- **Casos:** TC-116 en pantalla, TC-119 y TC-120. **AC-141:** cerrar en cada paso de la sala y volver enseña la transformación una vez y no la pierde.

### 3.4.5.03 Mapa
- `WORLD`, `routeBetween` y `curveTo`. No repitas posiciones en el código: salen de `mapa.json`.
- **Casos:** TC-109 y TC-110 en pantalla.

### 3.4.5.02 Usar la habilidad
- Quita la niebla según `abilityOf`. La actividad del Techdomo (2.3.3.05) la entrega Dirección; hasta entonces, el sitio abre el relé de Nova que ya existe.
- **Trozo (a), se puede hacer ya:** una ficha de decisión (ADR) y un contenedor vacío para retos con piezas en 3D. Compara `three` cargado aparte, solo al entrar en ese reto, con no usarlo. Mide el peso y los fotogramas con unas 12 piezas. Debe liberar la memoria al salir y enseñar una imagen fija y botones si no hay WebGL. No añade nada a la primera escena. El aspecto del reto lo decide Presidencia y llega después.
- **AC-142:** desde el final de la transformación se llega a usar la habilidad en tres toques o menos.

### 3.4.5.05 Canción de cada día
- Se elige con `localDay` como semilla sobre `FRESH_LEVELS`. Ya hecha, se puede repetir sin puntos.
- **AC-143:** saltarse días no cambia nada visible. No hay racha, aviso ni contador.

---

## Tanda del 27/12/2026 · Techdomo aprobado

Presidencia aprobó los niveles del Techdomo y pidió pasar a Desarrollo todo lo posible. Cinco carriles a la vez, un PR en borrador por trozo. Si uno se para, se sigue por otro: no hace falta esperar fusiones.

**T1 · Techdomo en la web (3.6.7.04), primero.** Referencia: [maqueta-techdomo](maqueta-techdomo/README.md).
- (a) Sesión de juego sin pantalla: `teachFamily`, frases y ayudas en orden, tal como las da la maqueta. Los 30 niveles se terminan en una prueba, acertando y fallando.
- (b) La ficha de decisión de 3D pendiente de 3.4.5.02 (a) y la pantalla en `apps/web/src/challenges/techdomo/`, con `three` cargado aparte. La escena va detrás de una interfaz pequeña (enseñar caso, mover pieza, reaccionar) para que Dirección ponga después el modelo y los personajes. Mientras tanto, formas simples con `medidas.json`; nada de arte inventado.
- (c) El dedo (3.6.7.03) y la pantalla de niveles (3.6.7.02) conectados aquí. Se aceptan con esta familia.
- **Casos:** AC-168, AC-170, AC-172 y AC-177, a 1180×820, 820×1180, 390×844 y 844×390.

**T2 · Que nada se pierda.** 3.2.5.01 (c): la aventura de la Torre se guarda y se retoma donde estaba. Aquí sí puedes tocar `DialogueWalkPreview.tsx`, solo para recibir el estado guardado y avisar de cada cambio; ni aspecto ni textos. Entonces la frase de «Volver» que avisa de empezar desde el principio deja de ser cierta y se quita. Después 3.6.7.01 (avance por niveles), 3.2.5.02 y 3.6.4.02.

**T3 · Familias de retos, sin pantalla.** En este orden: 3.6.2.02 y 3.6.7.06, 3.6.2.03 y 3.6.7.07, 3.6.2.04 y 3.6.7.08, y después 3.6.2.05 a 3.6.2.09. Cada una llega a 30 niveles, con una forma nueva de pensar por decena y AC-179 medido. Antes de programar una familia, sube su tabla de 30 niveles en una página: Dirección la revisa y tú sigues con otra.

**T4 · Fábrica de zonas.** 3.6.1.01, 3.6.1.02, 3.6.1.03 y 3.6.1.04. Con ellas, un guion nuevo se juega el mismo día.

**T5 · Calidad.** 3.6.7.05 (medidor de dificultad), 3.6.4.01 con diálogos y retos, y 3.4.6.02.

**Se queda en Dirección:** el aspecto de `apps/web/src/adventure/`, los personajes (4.1.6.08), los guiones de zonas, los tramos 4 a 10 del Techdomo y todas las revisiones.

### Revisión de la noche del 27/12 y lo que sigue

La #59 está fusionada. Las otras tres vuelven con cambios; el detalle está en cada PR. En este orden, y sin parar un carril por otro:

1. **#57, Techdomo.** Dividirla en dos: la sesión con sus frases, que casi está, y el tablero.
   - **AC-184:** cuando la máquina ha aprendido otra cosa y acierta con todas las piezas que quedan, llega una pieza más que lo descubre, como en la maqueta. Pasa en la mitad de los fallos del nivel 1.
   - **AC-185:** el tablero enseña todo lo que hace falta para decidir: en el 7, las piezas ya puestas en sus bandejas; en 21 a 30, los ejemplos y lo que la máquina ya ha colocado. Tras cada intento se ve dónde pone la máquina cada pieza.
   - Dos piezas distintas nunca tienen el mismo nombre para el lector de pantalla.
2. **#58, guardado.** Los guardados se hacen en fila y ninguno se pierde por tocar deprisa.
   - **AC-183:** cada zona conserva su punto. Entrar en otra no borra el de la primera, ni en memoria, ni en la base de datos, ni en la copia. Trae primero una ficha corta con el cambio de la base de datos.
   - **Qué partida usa la Torre.** La que esté activa. Si no hay ninguna, se juega sin guardar y se avisa antes de salir, como ahora. La pantalla de la Torre no crea partidas por su cuenta.
3. **#60, Órdenes y caminos.** Los puntos de [niveles.md](niveles.md). Con ellos corregidos, empieza el motor de 30 niveles sin esperar otra vuelta: la tabla y el motor se revisan juntos.
4. **3.6.1.02, segundo trozo:** el momento `CHALLENGE` ([biblioteca.md](biblioteca.md), AC-182), con los seis tableros de Biblioteca jugables en gris.
5. **Tablas de las demás familias,** una por PR: Experimento justo, Enseñar con ejemplos para otros temas, Explicar a otro y las siguientes de T3. Con la regla nueva de «Familias con pocas respuestas».

### Segunda revisión de la noche del 27/12

La #62 está fusionada. El detalle de las demás está en cada PR y en [niveles.md](niveles.md). Orden de trabajo:

1. **#58, guardado.** La base de datos por zonas queda bien. Falta:
   - **AC-187:** un segundo toque sobre lo mismo no hace nada, con partida y sin ella: ni repite la jugada, ni gasta otra pista, ni borra lo que se estaba contando. Cada toque vale solo para la pantalla en la que se dio.
   - **AC-188:** si un guardado falla, lo ganado se conserva y entra en el siguiente. Mientras quede algo sin guardar, el aviso de salida lo dice. Si la partida no se puede leer, la pantalla lo explica y deja reintentar o jugar sin guardar; nunca se queda vacía.
   - Una fila antigua dañada no impide abrir el juego: se aparta sin borrarla y las demás pasan.
   - La versión en memoria comparte la energía entre zonas, como la base de datos.
2. **#57, Techdomo**, y **#60, Órdenes y caminos,** con lo ya pedido.
3. **#61, Experimento justo:** corregir y seguir con el motor, sin otra vuelta.
4. **#64, medidor:** dibujar las piezas de verdad, contar reparar como un gesto y añadir las canciones.
5. **#63, Ordenar las pruebas:** rehacer la tabla con AC-186 antes del motor.
6. **Zona de adultos (3.2.5.02),** cuando #58 esté cerrada, con AC-189.
7. **Explicar a otro (3.6.7.09):** la tabla puede empezar ya. El ayudante hace literalmente lo que se le dice, así que el programa ejecuta los pasos y mira el resultado.
8. **Jugador automático:** que toque dos veces cada botón y que juegue con partida guardada, cerrando a medias.

### Revisión del 28/12

Fusionadas: #65, #66, #67, #68, #70, #71 y #72. Vuelve la #69. Las respuestas de abajo valen como decisión: no hace falta esperar otra confirmación.

**Cómo se entrega desde hoy**

- **AC-190:** ninguna pantalla se da por lista sin haberla jugado de principio a fin en el navegador. La prueba automática recorre todos los niveles de la familia y, en cada modo de juego, gana, falla y vuelve a intentar, pide una pista y pasa al nivel siguiente. Si un paso no avanza, falla.
- El PR trae capturas de esos momentos en los cuatro tamaños. Si hay referencia aprobada, van a su lado. Quien entrega dice en qué queda por debajo.
- Las pruebas de navegador entran en el CI. Una que solo se lanza a mano no cuenta.
- **No se espera.** Lo escrito en una ficha está aprobado. Si falta un detalle, se elige lo más sencillo, se anota en el PR y se sigue. Una duda que de verdad pare el trabajo se escribe entera en el issue #22; una que no está allí no ha llegado.
- Se puede trabajar encima de una rama sin fusionar.

**#69, Techdomo: vuelve**

- **No se pasa del nivel 1.** Al ganar, «Siguiente» repite «¡A la primera!» sin fin y el botón de nivel sigue apagado. `advance` vuelve a la primera frase cuando la fase no es `intro` ni `failed`.
- **No se puede reintentar.** Tras fallar, la frase del segundo intento se repite igual y las piezas quedan apagadas.
- **«Una pista» no enseña nada:** la pantalla no atiende el efecto `lit`. Tampoco atiende `extra`, que es la pieza de justicia de AC-184, ni `crossed`: en predecir tacha todas las ideas en vez de las que no encajan. Desde el tercer intento brillan todas las piezas, no las que sirven.
- **Lo que coloca la máquina sale dos veces,** en la bandeja y en la caja.
- **El aspecto está muy por debajo de la maqueta aprobada:** cajas planas arriba y dos tercios de pantalla vacíos. Se hace ya la escena con `three` cargado aparte, solo al entrar en el Techdomo, y la ficha de 3D va en el mismo PR. Máquina, mesa, bandejas y piezas con volumen, luz y sombra, hechas con geometría propia y las medidas de `medidas.json`. Los personajes van como hueco: los pone Dirección cuando se cierre el repositorio.
- **Anillo o etiqueta:** el anillo y además un dibujo pequeño de la máquina, sin texto a la vista. El lector de pantalla dice «puesta por la máquina».

**Respuestas**

- **Experimento justo:** la respuesta cambia de un caso a otro del mismo nivel, y solo en 21 a 30 se responde antes de ver pasar los días. En 1 a 20 se construye, pasan los días y se ve.
- **Ordenar las pruebas:** el modelo de cartas que declaran hechos con un solo orden válido es AC-186, ya aprobado. Adelante con las seis historias.
- **Zona de adultos:** sonido, menos movimiento, créditos y versión, sí. Partidas de prueba, no: van en 5.2.1.06.
- **AC-130:** la fila dañada se aparta, se cuenta y se dice cuántas son; el resto se importa. Es lo que ya hace el panel.

**Orden de trabajo, en paralelo**

1. **Techdomo jugable (3.6.7.04):** lo de arriba, con el dedo (3.6.7.03) y la pantalla de niveles (3.6.7.02). Es lo primero que verá Presidencia.
2. **Motores de 30 niveles** de Órdenes y caminos (3.6.7.06) y de Experimento justo (3.6.7.07), con batería y hoja del medidor. En los dos, dos niveles seguidos no comparten respuesta: hoy coinciden 26 con 27 y 29 con 30 en Órdenes, y 24 con 25 y 29 con 30 en Experimento.
3. **Pantalla de las canciones 11 a 30 (3.6.7.14).**
4. **Inicio con dos héroes (3.4.1.01):** abierto al fusionar #67. Con el arte y el estilo que ya usa la Torre.
5. **Zona de adultos (3.2.5.02 y 3.4.1.02),** con AC-189 y las pruebas del panel dentro del CI.
6. **Avance por niveles (3.6.7.01).**
7. **Jugador automático (3.6.4.01) y guardado a prueba de golpes (3.6.4.02):** doble toque en todo, partida guardada, cerrar a medias y mil partidas con cortes. De paso, dos detalles del guardado: al terminar un guardado se borra toda la lista pendiente, aunque durante la espera se haya ganado algo más, y si otra pestaña escribió antes se pierde lo pendiente. Se borra solo lo que se envió y de verdad quedó guardado.
8. **Tablas** de Ordenar las pruebas (3.6.7.08) y de Explicar a otro (3.6.7.09).

### Respuestas y revisión, 28/12 por la mañana

**#74, motor de Experimento justo: vuelve.** Los 20 niveles de construir se abren ya resueltos: pulsar el botón sin tocar nada gana el 100 % de mil casos en cada uno. Además no sigue la tabla aprobada.

- **AC-191, para todas las familias:** pulsar el botón de comprobar sin haber tocado nada nunca gana. La batería común lo prueba en cada nivel, junto con las estrategias ciegas que convengan a esa familia. Una sola estrategia elegida a mano no mide nada.
- El motor sigue la tabla fila a fila: la misma palanca, el mismo encargo y el estado de «Al abrir». Hoy el 3 y el 6 no piden macetas iguales, el 16 no cambia dos cosas que no influyan y el 1, el 3 y el 17 son el mismo encargo.
- Dos casos seguidos pueden repetir respuesta: ocurre en la mitad de las partidas de casi todos los niveles 1 a 20. En 21 a 23, 26 a 28 y 30 pasa lo contrario: la segunda respuesta es siempre la otra, así que A y B a ciegas acierta la mitad. En predecir entran las cuatro respuestas y se pregunta también el porqué donde lo dice la tabla.

**#73, zona de adultos: vuelve con cambios pequeños.** El bloqueo con el juego abierto en otra pestaña funciona, y al cerrarlo se libera.

- El botón «Para adultos» sale gris y sin estilo: su diseño está en `adult-zone.css`, que solo se carga al abrir la zona.
- Al borrar también se ofrece la copia dentro de la confirmación, igual que al restaurar.
- La confirmación dice qué se pierde: héroe, energía y último día que se jugó, no solo «Partida 1».
- Faltan sonido, menos movimiento, créditos y versión. Pueden ir en otro PR.

**Preguntas 1 a 9**

1. Álbum: al cerrar el encuentro, como provisional. Lo confirma Presidencia.
2. Gran prueba: sí, cada forma con su ficha.
3. Mapa: sí, por tramos.
4. Contrastes de las tres primeras familias: sí, revisar antes de medir y sin umbrales nuevos.
5. **Historia: decidido el 28/12.** Episodios paralelos en el mismo mundo: [universo.md](universo.md#la-historia-del-juego). El guion de Biblioteca, aprobado el 28/12, está en [biblioteca-guion.md](biblioteca-guion.md).
6. 2.6.1.01: PR propia.
8. Una tabla por revisión, sin esperar a la anterior para empezar la siguiente.
9. Ratificado el momento `CHALLENGE` con `familyId` y `caseId` estable. Autorizado a tocar la pantalla de la Torre solo para que lea el registro: las capturas de antes y después tienen que ser iguales.

### Revisión del 28/12 a mediodía

Fusionadas: #73, #77 y #79. Vuelven #75, #76, #78, #80 y #81. #69 y #74 quedan como historia.

**Dos reglas para todas las familias**

- **AC-192, toda respuesta correcta vale.** Si lo que ha montado el niño cumple la frase que se le pide, gana. El juego no exige además detalles que la frase no dice. La batería recorre todos los estados posibles de cada nivel y compara la frase con el juicio del motor: ni rechaza uno bueno ni acepta uno malo. Si de verdad se quiere un detalle más, se escribe en la frase.
- **AC-193, la pista solo toca lo que falta.** Desde cualquier estado, seguir las pistas gana con el menor número de gestos posible.

**#76, avance y guardado: vuelve con tres cambios**

- **El juego se queda mudo.** `primeGameAudio(evento, !muted)` está al revés: con el sonido activo no arranca el audio, y con el sonido quitado sí. Medido en la aventura de Max: antes se crea un motor de audio al tocar; con este PR, ninguno. Va `muted`, y una prueba de navegador para los dos casos.
- **La ayuda se guarda mal.** Quien falla sin ayuda y luego pasa con A2 queda como pasado con A0. La ayuda guardada es la del intento que pasa; un fallo no la fija.
- **El avance por niveles va en la copia de seguridad,** con su prueba de ida y vuelta. Hoy restaurar una copia borra el avance.

**#78, Inicio con dos héroes: vuelve; el dibujo va bien**

- **AC-084 no se cumple.** Una partida nueva que toca a Nova llega a «Elige tu partida», no a la Torre con ella. Sin partida guardada se usa la primera libre sin preguntar, y con partida se sigue en el punto guardado.
- A 390 y a 320 los dos héroes van uno al lado del otro: hoy a 320 Nova sale cortada.
- Quien vuelve ve primero a su héroe, con «Seguir».
- Debajo queda otra portada con «Jugar ahora». Solo hay una entrada al juego; el resto baja a información para familias, sin botón de jugar.
- Se hace encima de #76, que ya lee el héroe de la dirección: una sola lectura, no dos.

**#80, motor de Experimento justo: vuelve.** AC-191 ya se cumple: pulsar sin tocar nada no gana nunca.

- **Rechaza respuestas correctas (AC-192).** «Que solo cambie el agua» solo vale si crece la B. En el 14, cambiar la maceta también deja las plantas iguales y se rechaza. Pasa en 1, 2, 7, 12, 13, 14, 17, 18, 19 y 20; en 13, 17, 18 y 20 se rechazan tres de cada cuatro. En el 9 pasa al revés: vale un montaje con la A a la sombra.
- **La pista toca de más (AC-193)** en 13, 14, 15, 17, 18, 19 y 20, entre el 84 % y el 95 % de los casos.
- **21 a 30 son el mismo nivel diez veces.** Todos sacan los mismos cuatro casos con la misma frecuencia. La maceta y el sitio nunca son distintos, así que desaparece lo que enseñan 24, 25, 26 y 27. «Crecen igual» sale siempre con dos macetas idénticas.
- **La segunda respuesta se adivina con la primera:** tras A siempre va B, tras B iguales, tras iguales «no se sabe». El orden se sortea.
- **En 1 a 20 los tres casos piden lo mismo y se resuelven igual.** Cada caso abre con otra palanca u otra maceta mal puesta, de modo que repetir los gestos del anterior no gana. La batería lo prueba.

**#81, medidor:** va detrás de #80. Añade dos medidas: gestos de la pista contra el mínimo, y cuánto se parecen dos niveles seguidos.

**#75, Techdomo: vuelve.** Las reglas ya funcionan: se falla, se reintenta, se gana y se pasa de nivel. La pantalla no se puede enseñar.

- **El tablero y la escena son dos pantallas.** Se juega con cajas planas en el tercio de arriba y el resto queda vacío; el 3D está en otra dirección y no se toca. Tiene que ser una sola cosa: las piezas, las bandejas y el botón se tocan dentro de la escena.
- **La escena llena la pantalla** a 1180×820, 820×1180, 390×844 y 844×390. En vertical la cámara se acerca: ninguna pieza mide menos de 44 px.
- **Mesa de taller, no una tabla.** Máquina con cara en su pantalla y dos ruedas, bandeja redonda y bandeja cuadrada con borde y su dibujo en el fondo, estante con separadores para las piezas, botón grande en el centro y cajón delante. Madera, verde azulado y blanco roto. Luz de lado, sombra suave bajo cada pieza y fondo de taller desenfocado hecho con formas propias.
- **La máquina reacciona:** duerme, mira la pieza que se coge, se equivoca y se alegra.
- **Las piezas se cogen con el dedo** y vuelven solas si caen fuera; una pieza puesta se puede quitar. También valen dos toques y el teclado.
- **Fuera los botones grises y la cabecera de texto.** Nivel con diez puntos arriba, como la maqueta.
- Dos huecos encima de la máquina y del armario para los personajes, que pone Dirección.
- El PR trae las capturas al lado de las de la maqueta aprobada, que tiene Presidencia, y dice en qué queda por debajo. Si no hay forma de llegar, se dice antes de abrirlo.

**Una corrección de Dirección al fusionar #73:** si se pulsaba «Guardar copia» y enseguida «Cancelar», el foco se perdía. La prueba ya lo veía, pero solo con la máquina cargada. Las pruebas de navegador se lanzan también cinco a la vez antes de entregar.

**Orden de trabajo, en paralelo**

1. **#76** con sus tres cambios. Es lo más corto y #78 depende de él.
2. **Techdomo (3.6.7.04):** una sola escena, como arriba. Es lo principal.
3. **#80 y #81,** con AC-192 y AC-193. Las dos reglas se pasan también a Techdomo, canciones y Órdenes.
4. **#78** encima de #76.
5. **Motor de Órdenes y caminos, 30 niveles (3.6.7.06),** con AC-191, AC-192 y AC-193 desde la primera prueba.
6. **Pantalla de canciones 11 a 30 (3.6.7.14).**
7. **Guardado a prueba de golpes (3.6.4.02):** mil partidas con cortes.
8. **Biblioteca en gris (3.6.1.02 y 3.6.1.05):** el momento `CHALLENGE` y, con él, [el guion entero](biblioteca-guion.md) jugable con Max y con Nova. Textos como datos.
9. **Tablas** de Ordenar las pruebas (3.6.7.08) y Explicar a otro (3.6.7.09), con todas las respuestas válidas de cada nivel a la vista.

## Revisión del 28/12, noche

Dirección ha jugado las cuatro pantallas y ha leído y probado los motores.

**Dentro:** #76, #84, #85, #87, #88 y #89. #86 ya va entero en #88 y #78 queda sustituido por #84.

**Al fusionar, Dirección ha corregido el guion de la Biblioteca.** Sobraba una frase que nadie aprobó («Hay que traer las seis páginas.») y faltaba la última del cuento. Ahora una prueba compara los datos con [la tabla aprobada](biblioteca-guion.md), y cada voz lleva el número de su frase en esa tabla: `nova_n401` a `nova_n489` y `max_m402` a `max_m490`. Son las voces ya grabadas.

**Vuelven**

- **#75, Techdomo.**
  1. La escena solo recibe forma y color. Agujero, tamaño y dibujo no se ven: en el nivel 5 se pide separar por el agujero y ninguna pieza lo enseña.
  2. Las bandejas llevan siempre un cuadrado y un círculo, sea cual sea la regla.
  3. En 21 a 30 no se ven los ejemplos ni lo que ha puesto la máquina, y en 26 a 30 falta el estante de la interrogación, que no se puede tocar.
  4. En el 7, las piezas ya colocadas salen en la caja.
  5. Las piezas caen encima de los separadores y «Enseñar» se sale del botón en el móvil. En 21 a 30 el botón no es «Enseñar».
  6. Sigue sin arrastre con el dedo ni huecos para los personajes, y muy lejos de la maqueta aprobada.
- **#82, canciones.**
  1. La segunda pista dice «Aparta una tarjeta que no valga» y no señala ninguna. Pasa en los veinte niveles.
  2. En 21 a 30 la primera pista dice «una sobra» cuando lo que toca es destapar una piedra.
  3. Las notas blancas sobre piedra amarilla casi no se ven, y son lo que hay que comparar.
  4. Media pantalla vacía y un «Salir» que ocupa todo el ancho. Tiene que ser la Torre: su sala, sus piedras y su héroe a su tamaño.
- **#80 y #81, Experimento justo.**
  1. En 21 a 30, con una respuesta equivocada puesta, la pista dice «pasa los días» y se falla: 200 de 200 casos.
  2. Los diez niveles de 21 a 30 reparten igual cambios y respuestas. No hay escalera.
  3. La segunda pista dice el valor («poco») pero no en qué maceta.
- **#90, guardado.** Lo pendiente se apunta por hueco de partida y no se borra con ella. Si se borra una partida, o se restaura una copia en su hueco, los puntos de la anterior entran en la nueva. Falta también que un navegador que no deja usar `localStorage` no impida abrir la aventura.

**Decisiones**

1. **Experimento justo, 13 y 15.** La frase propuesta para el 13 no quita ningún caso: si se sabe que fue el agua, la luz ya es igual. Queda «Que crezca más la A, se sepa que fue el agua y el sitio sea distinto». La del 15 vale: «Que crezca más la A aunque cambies también la maceta, sin tocar la luz». Se miden las dos por debajo del 20 %.
2. **Voces de la Biblioteca:** las de arriba.
3. **Estados de Órdenes 7 a 20:** el tope de 50.000 no sube. Se recorren todas las filas de hasta dos órdenes más que la solución corta, y la hoja dice hasta dónde se ha mirado.
4. **Predecir en Órdenes:** tres tableros por nivel, con respuestas distintas. Al fallar sale otro. La tabla se sube antes de la pantalla. El sonido de acierto o fallo espera a que el carrito se pare; hoy lo cuenta antes.
5. **Canciones a 320 px:** sin desplazamiento horizontal. Por debajo de 360 px la canción se parte en dos filas de cinco, y cada tarjeta por el mismo sitio, con piedras de 44 px.
6. **AC-192:** la frase y su condición viven juntas en los datos de la familia. Se empieza por Experimento justo y por las familias nuevas; las tres actuales se pasan cuando se toquen.
7. **Entrada a la Biblioteca:** ruta `UX_BIBLIOTECA`, guardando como la Torre. El sitio en el mapa lo dibuja Dirección. No se enseña a nadie hasta tener sala y voces.
8. **`localStorage` lleno:** se deja como está. Lo guardado de verdad no se pierde.
9. **CI:** dos trabajos a la vez, Chrome por un lado y lo demás por otro, con tope de 12 minutos cada uno.

**AC-194: lo que se dice, se ve.** Todo rasgo que una frase o una regla nombra se distingue en la pantalla sin leer ni usar el lector. La prueba compara dos piezas que solo se diferencian en ese rasgo y exige dibujos distintos.

**Orden de trabajo**

1. **Techdomo (#75).** Es lo principal y no se pide otra revisión hasta haber jugado los treinta niveles, con una captura de cada uno.
2. **Canciones (#82)**, dentro de la Torre.
3. **#90, y #80 con #81.**
4. **Biblioteca:** al fallar y al pedir pista, el tablero dice las frases del guion; los puntos de la tabla; entrada y guardado.
5. **Órdenes 7 a 30:** tableros de predecir y pantalla.
6. **Inicio:** fuera la portada antigua que queda debajo de los héroes.
7. **Tablas** de Ordenar las pruebas y de Explicar a otro.

## Revisión del 30/12

Dirección ha jugado Techdomo, canciones, Órdenes y Biblioteca, y ha medido los motores.

**Dentro:** #90, #91, #92, #93 y #94. **Vuelven:** #75, #80, #95 y #96. #81 espera a #80. #82 queda sustituido por #96.

**Voces de la Biblioteca: puestas por Dirección.** Presidencia las aprobó el 30/12. Son 90 archivos en `apps/web/public/assets/voice/biblioteca`, y `BibliotecaScreen.tsx` ya las dice: cada momento, lo que se pide, el fallo y las pistas, una detrás de otra. El paseo dice además adónde ir, que antes no salía. Quien toque esa pantalla para los puntos y la ayuda parte de aquí.

**Voces nuevas:** de momento Presidencia no las revisa. Dirección las genera y las mide.

**Techdomo (#75): se reparte el trabajo.** Los cinco rasgos ya se ven, hay interrogación, ejemplos y arrastre. El aspecto no va a llegar a la maqueta con piezas hechas a mano: el modelo, el fondo y las imágenes aprobadas no están en el repositorio mientras sea público. **La escena final la monta Dirección** cuando se puedan subir. Desarrollo deja de pulir luces, mesa y cámara, y cierra lo que se juega:

1. **El botón tapa piezas.** A 390 px tapa el 34 % de una pieza en los niveles 5, 8, 12 y 13, y el 73 % en 16 y 20. A 320 px llega al 78 %.
2. **La bandeja cuadrada no enseña su dibujo.** Queda hundido en la madera: en el nivel 1 no se ve, y en 5 y 7 sale a trozos. La redonda, bien.
3. **Cuando la regla no es la forma,** las bandejas dibujan un cuadrado y un círculo, y no se entiende. Se dibuja solo el rasgo: un agujero, unas rayas, grande o pequeño, una mancha de color.
4. En tableta horizontal la máquina se corta por arriba y el título pasa por encima de su cara.
5. En el 7 queda un botón redondo sin palabra que no hace nada.
6. Los siete niveles que faltan, jugados.

La sesión, las reglas y los toques no dependen de la escena: quedan detrás de una interfaz, para cambiar el dibujo sin tocarlos.

**Experimento justo (#80).** La pista y la escalera están bien. Falta una cosa: 29 dice «hay más de un cambio» y solo hay uno en 74 de 600 pares; 30 dice «tres cosas cambian» y no son tres en 380 de 600. 29 lleva siempre dos o más; 30, tres exactas.

**Canciones (#96).** Está en la Torre, la pista señala y el sonido va. Faltan:

1. En las tarjetas solo se ven los puntos: la rama es oscura sobre oscuro. Arriba hay ramas y abajo puntos sueltos, y hay que compararlos (AC-194).
2. Cuando toca rellenar una piedra, la pista dice «Destapa esta piedra». Tiene que decir «Pon la nota que falta» y encender la de la canción que queda.
3. La tarjeta se ve como un solo objeto, no como ocho botones.

**Tablas (#95).** Los dos comprobadores valen y la regla de la carta repetida también. Las tablas no:

- **Ordenar las pruebas:** las seis historias son la misma cadena (atado, suelto, colgando, apagado, atado, suelto) con otros nombres. Quien aprende una sabe las treinta.
- **Explicar a otro:** del 8 al 20 la respuesta es siempre la misma: ve, coge la llave, ve, abre, coge, enciende.

Cada historia tiene su propia causa y sus propios rasgos: algo que se derrama y se seca, una vela que se acorta, huellas en la nieve, una planta que se riega, un hielo que se funde, un pastel que se reparte. Y cada decena cambia la forma de pensar, como en las demás familias. En Explicar, las casas cambian de verdad: dos llaves, dos puertas, un paso que deshace otro, un camino más corto. Se suben diez niveles primero, los del tramo 1, y se sigue cuando estén aprobados.

**Respuestas**

1. **Puntos de la Biblioteca:** la tabla ya está en [biblioteca-guion.md](biblioteca-guion.md), «Puntos». La página 4 es Construir. Pagan también la nota, seguir las flechas con el dedo y la pregunta, que hoy no se guardan. La ayuda cuenta: hoy todo se guarda como A0.
2. **Primera familia:** Techdomo.
3. **Portada antigua:** es `NexoBand`, «El Nexo del Saber», en `HomePage.tsx`. Fuera.
4. **Escalera de Experimento 21 a 30:** vale, y que 25 a 30 admitan las cuatro respuestas también.
5. **Botón en 21 a 30:** «Comprobar».
6. **Pista de Órdenes (AC-193):** cambia. La primera dice dónde mirar; la segunda dice qué orden poner ahí, y seguirla acerca siempre a la meta. Nadie se queda atascado.
7. **Predecir en Órdenes:** el botón tras fallar dice «Otro caso», y el texto no manda mirar otra vez una fila que ya no está.
8. **Palabras con dos sentidos:** «llave» (de puerta y de grifo), «hoja» (de árbol y de papel) y «banco» (de sentarse y de carpintero).

**Orden de trabajo**

1. #96 y #80. Son cortos.
2. #75: los seis puntos.
3. Biblioteca: puntos y ayuda.
4. Órdenes: segunda pista y «Otro caso». Después, su aspecto: sigue pareciendo un formulario.
5. Inicio: fuera `NexoBand`.
6. Tablas, diez niveles de cada una.
7. #81, en cuanto entre #80.

---

## Segunda revisión del 30/12

Dirección ha jugado los treinta niveles del Techdomo con toques de dedo a 390 px, las canciones 11 a 30 siguiendo la pista, y ha leído los motores.

**Dentro:** #80, #96 y #97. **Vuelve:** #75, por lo que se juega y se ve. **#81:** choca con la rama; se pone al día sobre ella y entra.

**Techdomo (#75).** Los seis puntos están atendidos, y el botón ya no tapa ninguna pieza en los niveles probados a 320, 390 y 1180. Quedan cuatro:

1. **No se puede poner una segunda pieza tocando el centro de la bandeja.** Con una pieza elegida, tocar otra ya puesta la devuelve a la caja, y la elegida no se coloca. Pasa en 8, 9, 10, 17 a 22 y 26 a 29. Regla (AC-195): con una pieza elegida, cualquier toque dentro de la bandeja la coloca ahí; sin ninguna elegida, tocar una puesta la recoge.
2. **El estante «?» desaparece debajo de su primera pieza** (26, 27 y 29). Tiene que caber lo que el nivel pide, verse lo puesto y seguir pudiéndose tocar.
3. **El dibujo de «con agujero» sale roto:** un aro con una cuña dentro (5, 7, 16, 30). Hay un hueco dentro de otro hueco al hacer la forma.
4. **«Con rayas» y «sin rayas» son un aro amarillo y otro blanco** (13): parece que manda el color. Se dibujan rayas de verdad (AC-194).

Y que el dibujo siga viéndose con piezas encima: hoy lo tapan. Va en el borde de la bandeja o en su placa.

La prueba que faltaba: jugar los treinta tocando **el centro de la bandeja con el dedo**, no llamando a `click()` sobre el botón. `click()` llega aunque haya otra cosa encima, y por eso QA no lo vio.

**Canciones (#96).** Siguiendo la pista se ganan los veinte niveles, y las ramas ya se ven. Queda un trozo de aspecto, y hasta entonces 3.6.7.14 no se acepta:

1. La tarjeta es **un** objeto: un solo botón con su marco y las notas dentro. Ahora son ocho botones con marco propio, lo contrario de lo pedido.
2. A 320×568 y a 844×390 «Probar» queda fuera de la pantalla. Todo a la vista, sin desplazar.

**Biblioteca (#97).** Los ocho pagos y la ayuda se guardan bien. Queda uno: tras una pista se guarda menos (A1 paga el 60 % y A2 el 20 %), pero la pantalla sigue diciendo «¡Has ganado 25 chispas!». Dice lo que de verdad se suma, sacado del motor.

**Respuestas**

1. **Sonido del Techdomo:** no bloquea. Las grabaciones entran cuando el repositorio sea privado, y Dirección hace la pasada con altavoces al montar la escena final.
2. **Experimento justo:** sí, se monta su pantalla, como 3.6.7.15. Va en Jardines de la Luz, con Nova: dos macetas de verdad, una al lado de la otra; se toca el agua, la luz, la maceta y el sitio, y se ve crecer. Primero la ficha con los niveles 1, 11 y 21 dibujados a 390 px. Se programa cuando Dirección la apruebe.
3. **Botones de 38 px:** se cierra. Todo lo que se toca mide 44×44 o más, en todas las pantallas. En el Techdomo: «‹» mide 21×32, «Una pista» 93×39 y el estante 52×42. «‹» y «Siguiente» siguen además con el gris del navegador.
4. **Experimento, nivel 30:** se queda con tres respuestas. «Iguales» no puede tener tres cambios con el mundo tal como está, y una condición más obliga a rehacer la tabla. Las cuatro respuestas siguen de 25 a 29.

**Orden de trabajo**

1. #75: los cuatro puntos.
2. #81 al día.
3. Canciones: la tarjeta y las pantallas bajas. Biblioteca: las chispas de verdad.
4. Botones de 44 px en todas las pantallas, con una prueba que los mida.
5. Órdenes: segunda pista, «Otro caso» y su aspecto.
6. Inicio: fuera `NexoBand`.
7. Ficha de la pantalla del Experimento justo.
8. Tablas de Ordenar y Explicar, diez niveles de cada una.

---

### Horas por trozo (1.2.5.02)

Al empezar cada tarea, la cola de este carril con su mínimo y su máximo:

- **AC-171, pagar por tramo y conectarlo a la primera familia:** 2-4 h. La regla y el almacenamiento, 1 h; la conexión con la pantalla de la familia, 1-2 h; las pruebas, 1 h.
- **Inicio: fuera la portada antigua que queda debajo de los héroes:** 0,5-1,5 h.
- **Tabla de Ordenar las pruebas (3.6.7.08):** 4-6 h.
- **Tabla de Explicar a otro (3.6.7.09):** 4-6 h.

## Antes de empezar cada carril

En 1.2.5.02, pon horas mínima y máxima a cada trozo de este documento. Hazlo al empezar cada tarea y no como un paso previo: la estimación no para el trabajo.
