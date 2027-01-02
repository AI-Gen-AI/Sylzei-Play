// Datos de la maqueta. Los poderes salen del Libro I (cap. 6); los verbos y aprendizajes son propuesta de producto.
const CLIPS={
 nova:{quieto:{img:'nova-idle',w:320,h:256,c:8,n:48,fps:12,ax:175,ay:244,alto:232,mira:1},
       anda:{img:'nova-walk',w:320,h:256,c:8,n:23,fps:17,ax:175,ay:244,alto:232,mira:1},
       celebra:{img:'nova-celebra',w:192,h:154,c:8,n:48,fps:14,ax:105,ay:147,alto:139,mira:1}},
 max:{quieto:{img:'max-quieto',w:312,h:282,c:8,n:72,fps:12,ax:176,ay:274,alto:270,mira:1},
      habla:{img:'max-habla',w:312,h:314,c:8,n:23,vaiven:1,fps:12,ax:160,ay:306,alto:270,mira:1},
      celebra:{img:'max-celebra',w:328,h:362,c:8,n:41,fps:12,ax:165,ay:354,alto:270,mira:1},
      piensa:{img:'max-piensa',w:384,h:282,c:8,n:48,fps:12,ax:160,ay:274,alto:270,mira:1},
      anda:{img:'max-anda',w:312,h:282,c:8,n:30,fps:24,ax:160,ay:274,alto:270,mira:1}},
 pixel:{quieto:{img:'pixel',w:453,h:381,c:5,n:20,fps:10,ax:190,ay:360,alto:335,mira:-1}}
};
const NOMBRE={nova:'Nova',max:'Max',pixel:'Pixel'};
// [especialidad, color, poder, se juega a, aprendes, pista de dónde está]
const TIPOS=[
 ['Techzei','#7cc7ff','Ve por dentro cómo funciona cada aparato','Conectar','Qué necesita un sistema para funcionar','Techdomo'],
 ['Logizei','#ffb84d','Ve los patrones escondidos en el aire','Reflejar y predecir','Simetría, patrones y comprobar ideas','Torre Logizei'],
 ['Artzei','#ff8fc7','Teje colores que se quedan flotando un rato','Componer','Color, contraste y composición','Alguien ha pintado una puerta que no existía…'],
 ['Naturzei','#8fdc7a','Siente lo que pasa dentro de un ser vivo','Cultivar y observar','Cambiar una sola cosa cada vez','Una planta de los Jardines mira hacia otro lado…'],
 ['Codizei','#6be0c5','Encuentra con el dedo la orden equivocada','Programar','Secuencias, bucles y arreglar fallos','Un carrito gira cuando no debe…'],
 ['Mecanzei','#c9a27a','Ve cada pieza de una máquina por separado','Equilibrar','Fuerzas, palancas y estructuras','Se oye un engranaje bajo el puente…'],
 ['Musizei','#b69cff','Hace visible el sonido','Marcar el ritmo','Pulso, ritmo y altura','Las baldosas suenan cuando nadie las pisa…'],
 ['Mythozei','#f2a65a','Convierte un relato en una escena de luz','Tejer historias','Cómo se construye un relato','Hay un cuento sin final en los Refugios…'],
 ['Chronozei','#8ab6d6','Oye un trocito del pasado','Ordenar','Orden, duración y ciclos','Un reloj marca ayer…'],
 ['Historzei','#d8b98a','Ve cómo era un objeto antiguo','Excavar pistas','Distinguir prueba de suposición','Una vasija rota recuerda algo…'],
 ['Verbzei','#ff9e8a','Aclara los malentendidos','Elegir la palabra justa','Precisión y sentido','Dos amigos dicen lo mismo y no se entienden…'],
 ['Astrozei','#9fa8ff','Dibuja el mapa del cielo','Girar los astros','Día y noche, fases y órbitas','Falta una estrella en el mirador…'],
 ['Medizei','#ff9aa8','Escucha y encuentra qué se ha desequilibrado','Explorar por dentro','Cómo funciona el cuerpo','Alguien necesita descansar…'],
 ['Civizei','#7fd1ae','Muestra cómo lo ven otras culturas','Acordar','Mapas, normas y bien común','Dos pueblos, un solo puente…'],
 ['Ethozei','#e6d27a','Enseña qué puede pasar después, sin decidir por ti','Sopesar','Consecuencias y buenas razones','Una decisión difícil espera en los Cañones…'],
 ['Emozei','#ffa3d1','Ve las emociones como colores','Sintonizar','Reconocer emociones y responder','Una luz cambia de color cuando te acercas…'],
 ['Sportzei','#ffd166','Ve el recorrido de cada movimiento','Trazar','Movimiento, estrategia y esfuerzo','Hay huellas muy separadas en las Llanuras…'],
 ['Finanzei','#a5d46a','Ve cuánto cuesta y cuánto vale','Repartir','Presupuesto, necesidad y deseo','No hay cristales para todos…'],
 ['Gastrozei','#ff9f68','Convierte sabores en armonías de color','Mezclar','Proporciones y variedad','Huele a algo que cambia de color…']
];
const SYLZEI={nova:{tipo:0,frase:'¿Por qué? ¿Y si lo probamos?'},max:{tipo:1,frase:'Primero averigüemos qué sabemos.'},pixel:{tipo:2,frase:'¿Una respuesta sin pregunta?',extra:'También es Techzei: es un Sylzei híbrido.'}};
// Sitios del mapa. Las posiciones de Techdomo, Torre y Jardines son provisionales: el Atlas no las fija.
const SITIOS={
 ciudadela:{x:50,y:48,n:'Ciudadela'},techdomo:{x:64,y:49.5,n:'Techdomo'},torre:{x:56,y:70.5,n:'Torre Logizei'},jardines:{x:32.5,y:56,n:'Jardines Naturzei',p:'Huele a hoja mojada. Pero nadie contesta a los mensajes.'},
 montanas:{x:40,y:15,n:'Montañas del revés',p:'Arriba también hay suelo. ¿Cómo se sube a una montaña que cuelga?'},
 canones:{x:17,y:36,n:'Cañones',p:'Se oyen dos voces que no se ponen de acuerdo.'},
 bosques:{x:23,y:48,n:'Bosques de Conexión',p:'Los árboles se pasan mensajes por las raíces.'},
 llanuras:{x:20,y:82,n:'Llanuras de la Práctica',p:'Lo que practicas aquí hace crecer el suelo.'},
 mar:{x:55,y:88,n:'Mar de las Ideas',p:'Algunas olas son ideas que aún no son de nadie.'},
 islas:{x:86,y:80,n:'Islas Emergentes',p:'Está naciendo algo que todavía no tiene nombre.'},
 refugios:{x:81,y:38,n:'Refugios Ancestrales',p:'Una luz guarda recuerdos muy antiguos.'},
 abismo:{x:80,y:14,n:'Abismo del Olvido',p:'Aquí va lo que nadie recuerda. Se mira de lejos.'}
};
