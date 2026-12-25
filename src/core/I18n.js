// src/core/I18n.js
// The interface is written in English; this file holds the Spanish.
// Any visible text or tooltip that matches the table is translated when it
// enters the page, so UI code just writes English. Switching never reloads.
//
//   AGI18n.t('Loading...')   for text painted on the canvas
//   ?lang=es                 opens the app in Spanish (CABALLO MODE already does)
//
// To add a text: add its English original and the Spanish to TEXTS. Texts with
// numbers or names inside go in RULES.

const AGI18n = (function () {
    'use strict';

    const TEXTS = {
        // CABALLO MODE
        'Find everyone': 'Que no falte nadie', 'Take a car': 'Toma un carro', 'Never fall': 'Sin caer ni una vez',
        'An open world: work out, make money, find the beborrones and beat the two bosses.': 'Un mundo abierto: haz ejercicio, haz dinero, junta a los beborrones y vence a los dos bosses.', 'Three laps against three horses. First place takes the purse.': 'Tres vueltas contra tres caballos. El primer lugar se lleva la bolsa.',
        'A town in the desert of Baja California Sur: a dump, a plaza and wide open fields.': 'Un pueblo en el desierto de Baja California Sur: dompe, plaza y campo abierto.', 'Previous beat': 'Beat anterior', 'Next beat (T)': 'Siguiente beat (T)', 'Previous station': 'Estación anterior', 'Next station (T)': 'Siguiente estación (T)', Radio: 'Radio', 'Rhino': 'Rinoceronte', 'Possum': 'Tlacuache',
        'Twelve dimensions': 'Doce dimensiones', 'Open the map': 'Abrir el mapa', 'Work out': 'Hacer ejercicio', 'The town': 'La ciudad', 'Your crew': 'Tu banda', 'Record': 'Grabar', 'Choose': 'Elegir', 'The four pads': 'Los cuatro pads', 'Hit 80%': '🎯 80%', '30 in a row': '🔥 30', 'Fans': 'Fans', 'Make money': 'Hacer dinero', 'WIN THE GAME': 'GANAR EL JUEGO', 'Radio on': 'Radio prendida', 'Radio off': 'Radio apagada', 'Music': 'Música',
        'Run, jump and slide until you burn 100 kcal.': 'Corre, salta y deslízate hasta quemar 100 kcal.', 'Grab coins, smash things and knock out enemies until you make $1000.': 'Junta monedas, rompe cosas y tumba enemigos hasta hacer $1000.', 'Three laps against three horses. First place wins the game.': 'Tres vueltas contra tres caballos. El primer lugar gana el juego.',
        // The road to the crown, and the animation desk
        'Win the game': 'Gana el juego',
        'Win the crown': 'Gana la corona',
        'You won the game!': '¡Ganaste el juego!',
        'Now get every star': 'Ahora consigue todas las estrellas',
        'Next stop': 'Siguiente parada',
        'The road to the crown': 'El camino a la corona',
        '🔄 Play again': '🔄 Jugar otra vez', '👑 Wear it': '👑 Ponértela',
        '★ Get every star': '★ Conseguir todas',
        'Cross the city': 'Cruza la ciudad',
        'Choose who you are': 'Elige quién eres',
        'Jump to the flag': 'Salta hasta la bandera',
        'Finish a race': 'Termina una carrera',
        'Invent a move': 'Inventa un movimiento',
        'Solve a puzzle': 'Resuelve un puzle',
        'Find your friends': 'Encuentra a tus amigos',
        'Build something': 'Construye algo',
        'Shoot a scene': 'Graba una escena',
        'Reach the coast': 'Llega a la costa',
        'The crown': 'La corona',
        'Your moves': 'Tus movimientos',
        'Walks': 'Caminatas',
        'Actions': 'Acciones',
        'Learn': 'Aprender',
        'Joints': 'Articulaciones',
        'Natural': 'Natural',
        'Strut': 'Presumida',
        'Skip': 'A saltitos',
        'March': 'Marcha',
        'Heavy': 'Pesada',
        'Old': 'Mayor',
        'Zombie': 'Zombi',
        'Tiptoe': 'De puntitas',
        'Sprint': 'A toda velocidad',
        'Punch': 'Puñetazo',
        'Throw': 'Lanzar',
        'Surprise': 'Sorpresa',
        'Lift': 'Levantar',
        'Kick': 'Patada',
        'Look': 'Mirar',
        'Breathe': 'Respirar',
        'Bow': 'Reverencia',
        'Laugh': 'Reír',
        'Anticipation': 'Anticipación',
        'Overshoot and settle': 'Pasarse y asentarse',
        'Overlap': 'Arrastre',
        'Exaggerate': 'Exagerar',
        'Weight': 'Peso',
        'Moving hold': 'Pausa viva',
        'Break the symmetry': 'Romper la simetría',
        'Mirror': 'Espejo',
        'Close the loop': 'Cerrar el ciclo',
        'Keys on whole drawings': 'Claves en dibujos enteros',
        'Drawings per step': 'Dibujos por paso',
        'Stride': 'Zancada',
        'Arm swing': 'Balanceo de brazos',
        'Hip sway': 'Vaivén de cadera',
        'Knee lift': 'Altura de rodilla',
        'Lean': 'Inclinación',
        'Chest': 'Pecho',
        'Elbows': 'Codos',
        'Smooth': 'Suave',
        'Slow out': 'Sale lento',
        'Slow in': 'Llega lento',
        'Slow out and in': 'Sale y llega lento',
        'Even': 'Parejo',
        'Hold': 'Pausa',
        'Attitude': 'Actitud',
        'Principles': 'Principios',
        'In between': 'Intermedios',
        'Closer to the pose before': 'Más cerca de la pose anterior',
        'Halfway': 'A la mitad',
        'Closer to the next pose': 'Más cerca de la pose siguiente',
        'Onion skin': 'Papel cebolla',
        'Arcs': 'Arcos',
        'On twos': 'A doses',
        'Without it': 'Sin esto',
        'With it': 'Con esto',
        'Fix it': 'Arreglar',
        'Show me': 'Mostrar',
        'Not in this move': 'No aplica en este movimiento',
        'Both arms do the same': 'Los dos brazos hacen lo mismo',
        'It starts without getting ready': 'Empieza sin prepararse',
        'It stops dead': 'Se detiene en seco',
        'All the poses last the same': 'Todas las poses duran lo mismo',
        'Something jumps between two drawings': 'Algo salta entre dos dibujos',
        'The loop jumps at the end': 'El ciclo salta al final',
        'Contact': 'Contacto',
        'Down': 'Abajo',
        'Passing': 'Paso',
        'Up': 'Arriba',
        'Air': 'Aire',
        'Squash': 'Encoger',
        'Stretch': 'Estirar',
        'Settle': 'Asentar',
        'Rest': 'Reposo',
        'Guard': 'Guardia',
        'Hit': 'Golpe',
        'Follow through': 'Seguimiento',
        'Lag': 'Retraso',
        'Release': 'Soltar',
        'Sees it': 'Lo ve',
        'Strain': 'Esfuerzo',
        'Knees': 'Rodillas',
        'Dip': 'Bajada',
        'Past it': 'Se pasa',
        'Up first': 'Primero arriba',
        'Breath in': 'Toma aire',
        'Out': 'Exhala',
        'In': 'Inhala',
        'Breakdown': 'Intermedio',
        'Timing': 'Tiempo',
        'How many drawings a move takes. Fewer is light and angry, more is heavy or calm.': 'Cuántos dibujos dura un movimiento. Pocos: ligero o enojado. Muchos: pesado o tranquilo.',
        'Where those drawings fall. Close together is slow, far apart is fast.': 'Dónde caen esos dibujos. Juntos es lento, separados es rápido.',
        'Key poses': 'Poses clave',
        'Tell the story with a few strong poses. Then fill in between.': 'Cuenta la historia con pocas poses fuertes. Después rellena lo de en medio.',
        'Living things move in curves. A head that turns also dips.': 'Lo vivo se mueve en curvas. Una cabeza que gira también baja.',
        'Before going one way, go a little the other way. The eye gets ready.': 'Antes de ir hacia un lado, ve un poco hacia el otro. El ojo se prepara.',
        'Squash and stretch': 'Encoger y estirar',
        'Long when fast, short when it lands. A body does it by bending.': 'Largo cuando va rápido, corto cuando cae. Un cuerpo lo hace doblándose.',
        'Go past the pose, then come back to rest.': 'Pásate de la pose y luego regresa a descansar.',
        'Not everything arrives together. Hips lead, the chest follows, hands come last.': 'No todo llega junto. La cadera guía, el pecho la sigue y las manos llegan al final.',
        'The walk': 'La caminata',
        'Contact, down, passing, up. Four poses for each step.': 'Contacto, abajo, paso, arriba. Cuatro poses por cada paso.',
        'The run': 'La carrera',
        'A run flies: for a moment no foot touches the ground.': 'Correr es volar: por un momento ningún pie toca el suelo.',
        'Heavy things are slow to start, slow to stop, and sink more.': 'Lo pesado tarda en arrancar, tarda en parar y se hunde más.',
        'The same walk tells who it is. Change the chest and the head first.': 'La forma de caminar dice quién es. Cambia primero el pecho y la cabeza.',
        'A pose that stops completely dies. Let it keep drifting.': 'Una pose que se detiene por completo se muere. Deja que siga moviéndose un poco.',
        'Twinning': 'Gemelos',
        'Both arms doing the same looks stiff. Change one of them.': 'Los dos brazos iguales se ven tiesos. Cambia uno.',
        'Exaggeration': 'Exageración',
        'Find the idea of the pose and push it further.': 'Encuentra la idea de la pose y llévala más lejos.',
        'On ones, on twos': 'A unos, a doses',
        '24 drawings a second flow. 12, each held twice, have snap.': '24 dibujos por segundo fluyen. 12, cada uno repetido, tienen chispa.',
        'Classic animation craft, explained our way. To go deeper, read The Animator’s Survival Kit by Richard Williams and The Illusion of Life by Frank Thomas and Ollie Johnston.': 'Oficio clásico de la animación, explicado a nuestra manera. Para profundizar, lee The Animator’s Survival Kit, de Richard Williams, y The Illusion of Life, de Frank Thomas y Ollie Johnston.',
        'One goal: win the crown. Twelve short stops take you through every game and every tool, and the last level gives it to you.': 'Un objetivo: ganar la corona. Doce paradas cortas te llevan por cada juego y cada herramienta, y el último nivel te la da.',
        'Start from a walk or an action, change its attitude, and apply the principles of animation with one tap: anticipation, weight, overlap, arcs. Your moves work in the games.': 'Empieza con una caminata o una acción, cambia su actitud y aplica los principios de la animación con un toque: anticipación, peso, arrastre, arcos. Tus movimientos funcionan en los juegos.',
        'The goal': 'El objetivo',
        'A road through every game and tool, with a crown at the end': 'Un camino por cada juego y herramienta, con una corona al final',
        'An animation desk with walks, actions, principles and lessons': 'Una mesa de animación con caminatas, acciones, principios y lecciones',
        Games: 'Juegos', 'WASD: Move': 'WASD: Mover', 'Shift: Run': 'Shift: Correr', 'Space: Jump': 'Espacio: Saltar', 'Space: Play': 'Espacio: Reproducir', FloorLamp: 'Lámpara', FilmLight: 'Luz de cine', FilmCamera: 'Cámara de cine',
        "About this project": "Sobre este proyecto",
        "Snow Village": "Pueblo nevado",
        "Ghost Town": "Pueblo fantasma",
        "Harbor Loop": "Circuito del puerto",
        "Snow Pass": "Paso nevado",
        "Forest Rally": "Rally del bosque",
        "The post office is closed: every parcel is yours to carry.": "El correo está cerrado: te toca llevar todos los paquetes.",
        "Everyone left. Almost everyone.": "Todos se fueron. Casi todos.",
        "Between containers and the water. Do not look down.": "Entre contenedores y agua. No mires abajo.",
        "A mountain road under the pines.": "Un camino de montaña entre pinos.",
        "Fog, a lake and seven corners.": "Niebla, un lago y siete curvas.",
        "Collect every gem, then reach the flag. Run from them, or jump on their heads.": "Junta todas las gemas y llega a la bandera. Huye de ellos o salta sobre sus cabezas.",
        "Carry each box to the flag, one at a time.": "Lleva cada caja a la bandera, una por una.",
        "Find everyone and take them to the party.": "Encuentra a todos y llévalos a la fiesta.",
        "Green hills": "Colinas verdes",
        "Sunny coast": "Costa soleada",
        "Rooftops": "Azoteas",
        "Frozen lake": "Lago congelado",
        "Lost temple": "Templo perdido",
        "Volcano": "Volcán",
        "Candy clouds": "Nubes de dulce",
        "Moon walk": "Paseo lunar",
        "Tide": "Marea",
        "Two doors": "Dos puertas",
        "Canyon": "Cañón",
        "Ice rink": "Pista de hielo",
        "First slide": "Primer resbalón",
        "Two on ice": "Dos en el hielo",
        "Dark side": "El lado oscuro",
        "Three laps against three rivals. Slide in the corners to fill the boost.": "Tres vueltas contra tres rivales. Derrapa en las curvas para llenar el turbo.",
        "Place": "Lugar",
        "Win the race": "Gana la carrera",
        "Deliver every box": "Entrega todas las cajas",
        "Take everyone to the party": "Lleva a todos a la fiesta",
        "Keep all your hearts": "Conserva todos los corazones",
        "Do not fall": "No te caigas",
        "E: Doors": "E: Puertas",
        "F: Your move": "F: Tu movimiento",
        "Open": "Abrir",
        "Clay": "Barro",
        "Mint": "Menta",
        "Ink": "Tinta",
        "Signature move: hold F in the game": "Tu movimiento: mantén F en el juego",
        "T: Act a take": "T: Actuar una toma",
        "Sample this clip into an editable keyframe clip (body + arms)": "Convertir esta animación en una editable (cuerpo y brazos)",
        "A 3D engine you can play": "Un motor 3D que se juega",
        "Emoji Engine is a place to make small 3D worlds and play in them, all inside the browser. What you make in one module shows up in the others, and all of it ends up in the game. It is a sub-project of": "Emoji Engine es un lugar para crear pequeños mundos 3D y jugar en ellos, todo dentro del navegador. Lo que haces en un módulo aparece en los demás, y todo termina en el juego. Es un subproyecto de",
        "What you can do": "Qué puedes hacer",
        "Seven games, from exploring a city to shooting your own movie. Every map and level can be played right away.": "Siete juegos, desde explorar una ciudad hasta filmar tu propia película. Todos los mapas y niveles se pueden jugar desde el principio.",
        "Build a world on a grid of 8 × 8 plots. Open any plot and there are 8 × 8 squares more inside.": "Arma un mundo en una cuadrícula de 8 × 8 terrenos. Abre cualquiera y adentro hay otros 8 × 8 cuadros.",
        "Make anything out of simple shapes: move them, paint them, group them. It is saved to the library and ready for your maps.": "Crea lo que sea con formas simples: muévelas, píntalas, agrúpalas. Se guarda en la biblioteca, listo para tus mapas.",
        "Pose the skeleton, add keyframes, and your dance can be used in the games.": "Ponle poses al esqueleto, agrega fotogramas clave y usa tu baile en los juegos.",
        "Choose a body, a face, a hat, colors and a car. That is who you are in every game.": "Elige cuerpo, cara, gorra, colores y coche. Así te verás en todos los juegos.",
        "Everything is made of simple shapes": "Todo está hecho con formas simples",
        "No 3D files and no pictures are loaded. Every tree, building, character and emoji is made with code from basic shapes, drawn with WebGL, the part of the browser that talks to your graphics card.": "No se carga ningún archivo 3D ni ninguna imagen. Cada árbol, edificio, personaje y emoji se construye con código a partir de primitivos (formas básicas) y se dibuja con WebGL, la parte del navegador que habla con tu tarjeta gráfica.",
        "Boxes, spheres, tubes, and outlines that are turned or pulled into volume": "Cajas, esferas, tubos y siluetas que se giran o se estiran hasta tener volumen",
        "A tree, a taxi or an emoji: from a handful to a few dozen shapes, written as a short recipe": "Un árbol, un taxi o un emoji: de unas cuantas a varias decenas de formas, escritas como una receta corta",
        "Plots": "Terrenos",
        "A park, a street or a harbor: a set of models placed by simple rules": "Un parque, una calle o un puerto: un conjunto de modelos acomodados con reglas simples",
        "Worlds": "Mundos",
        "64 plots, plus the light, the sky and a mission": "64 terrenos, más la luz, el cielo y una misión",
        "How it works inside": "Cómo funciona por dentro",
        "Drawing": "Dibujo",
        "WebGL 2 through p5.js, with our own shader for sunlight, soft shadows, fog and sky": "WebGL 2 a través de p5.js, con un shader propio para el sol, las sombras suaves, la niebla y el cielo",
        "Each model is baked into one mesh that stays on the graphics card, and only what the camera sees is drawn": "Cada modelo se une en una sola malla que se queda en la tarjeta gráfica, y solo se dibuja lo que ve la cámara",
        "Code": "Código",
        "Plain JavaScript with no build step: open a file, change it, reload": "JavaScript puro, sin compilar nada: abre un archivo, cámbialo y recarga",
        "Data": "Datos",
        "The modules share one library. Everything you make is kept in this browser, with no account and no server": "Los módulos comparten una sola biblioteca. Lo que creas se guarda en este navegador, sin cuenta ni servidor",
        "Cinematic can read the people in a video with MediaPipe. It runs on your device: the video is never uploaded": "Cinematic puede leer a las personas de un video con MediaPipe. Corre en tu dispositivo: el video nunca se sube",
        "Hosting": "Alojamiento",
        "A static site on GitHub Pages. It runs on computers and phones, with nothing to install": "Un sitio estático en GitHub Pages. Funciona en computadora y celular, sin instalar nada",
        "Seven games, with worlds, missions, rivals and enemies": "Siete juegos, con mundos, misiones, rivales y enemigos",
        "Four editors that feed the games": "Cuatro editores que alimentan los juegos",
        "The same controls in every module": "Los mismos controles en todos los módulos",
        "Share a map, a model or a character with a link": "Compartir un mapa, un modelo o un personaje con un link",
        "One tree, a whole forest: variations of every model": "De un árbol, todo un bosque: variaciones de cada modelo",
        "Play with friends": "Jugar con amigos",
        "Plug in your own games": "Conectar tus propios juegos",
        // Front page, maps and places
        'Shops, homes and a big fountain. The flag is across town.': 'Tiendas, casas y una gran fuente. La bandera está al otro lado de la ciudad.', 'A lake in the middle and two flags at opposite ends.': 'Un lago en medio y dos banderas en extremos opuestos.', 'Port Town': 'Pueblo del puerto',
        'Cranes of containers on one side, wooden piers on the other.': 'Torres de contenedores de un lado, muelles de madera del otro.', 'High walls and only one way through.': 'Muros altos y un solo camino.', 'A wall between the forest and the city. Find the opening.': 'Un muro entre el bosque y la ciudad. Encuentra el paso.',
        'Desert Oasis': 'Oasis del desierto', 'Cross the dunes, rest by the water, find the ruins.': 'Cruza las dunas, descansa junto al agua y encuentra las ruinas.', 'Island': 'Isla',
        'A beach all around and a village in the middle.': 'Playa por todos lados y un pueblo en medio.', 'Giant House': 'Casa gigante', 'Eight rooms and a game room. Who left the lamp on?': 'Ocho cuartos y una sala de juegos. ¿Quién dejó la lámpara prendida?',
        'A wide oval around the garages. Learn to slide here.': 'Un óvalo amplio alrededor de los garajes. Aprende a derrapar aquí.', 'One long loop between dunes and an oasis.': 'Una vuelta larga entre dunas y un oasis.',
        'Be anyone': 'Sé quien quieras',
        'Shoot a movie': 'Filma una peli',
        'Do not look down': 'No mires abajo',
        'Invent a dance': 'Inventa un baile',
        'My map': 'Mi mapa', 'My city': 'Mi ciudad', 'My maps': 'Mis mapas',
        'Tower': 'Torre', 'Homes': 'Casas', 'Shops': 'Tiendas',
        'Plaza': 'Plaza', 'Park': 'Parque', 'Forest': 'Bosque',
        'Beach': 'Playa', 'Desert': 'Desierto', 'Camp': 'Campamento',
        'Ruins': 'Ruinas', 'Market': 'Mercado', 'Port': 'Puerto',
        'Parking': 'Estacionamiento', 'Garage': 'Garaje', 'Lake': 'Lago',
        'Living room': 'Sala', 'Bedroom': 'Recámara', 'Game room': 'Sala de juegos',
        'Choose something to turn it, delete it or make it solid.': 'Elige algo para girarlo, borrarlo o hacerlo sólido.', 'Click or drag to place. Right-click erases.': 'Haz clic o arrastra para poner. Clic derecho borra.', 'Click or drag to paint. ⤢ goes inside a square.': 'Haz clic o arrastra para pintar. ⤢ entra en un cuadro.',
        'Ready-made places': 'Lugares listos', 'A wall fills the whole square. Erase it first.': 'Un muro ocupa todo el cuadro. Bórralo primero.', 'No room left here': 'Ya no cabe nada aquí',
        'Go inside': 'Entrar', 'Name of the map': 'Nombre del mapa', 'Back to the map': 'Volver al mapa',
        'Map': 'Mapa', 'Open a map…': 'Abrir un mapa…', 'New map': 'Mapa nuevo',
        'Delete this map': 'Borrar este mapa', 'Delete this map? It cannot be undone.': '¿Borrar este mapa? No se puede deshacer.', 'Your world': 'Tu mundo',
        // Games: goals, results, levels
        'Collect every gem, then reach the flag.': 'Junta todas las gemas y llega a la bandera.', 'Doors': 'Puertas', 'Your move': 'Tu movimiento',
        'Drive': 'Conducir', 'Handbrake': 'Freno de mano', 'Get to the flag without falling.': 'Llega a la bandera sin caerte.', 'Jump; hold for higher': 'Saltar; mantén para subir más',
        'Get as far as you can.': 'Llega lo más lejos que puedas.',
        'Change lane': 'Cambiar de carril', 'Get the ball in the hole in few shots.': 'Mete la bola en pocos golpes.', 'Drag the ball': 'Arrastra la bola',
        'Hold for power': 'Mantén para dar fuerza', 'Push every box onto a mark.': 'Empuja cada caja a una marca.', 'Move and push': 'Mover y empujar', 'Start over': 'Empezar de nuevo',
        'Act, film and cut your own short movie.': 'Actúa, filma y edita tu propio corto.', 'Act a take, film it, and make your movie.': 'Actúa una toma, fílmala y haz tu película.',
        'Act a take': 'Actúa una toma', 'Move the camera, people and things': 'Mover la cámara, la gente y las cosas', 'Movies': 'Películas', 'moves': 'movimientos', 'strokes': 'golpes', 'Levels': 'Niveles',
        'Dracula': 'Drácula', 'Crown': 'Corona',
        'Try again': 'Otra vez',
        'Play again': 'Jugar de nuevo', 'Main': 'Principal', 'Detail': 'Detalle', 'Classic': 'Clásica',
        'Top': 'Torso', 'Limbs': 'Extremidades', 'Shoes': 'Zapatos', 'Emoji': 'Emoji',
        'Blank': 'Sin cara', 'Happy': 'Feliz', 'Wink': 'Guiño', 'Visor': 'Visor',
        'Wow': 'Sorpresa', 'Angry': 'Enojo', 'Sleepy': 'Sueño', 'Hair': 'Cabello',
        'Beanie': 'Gorro', 'Headphones': 'Audífonos', 'Fall': 'Caer',
        'Seconds': 'Segundos', 'Place the camera yourself': 'Coloca tú la cámara', 'Use 3 shots or more': 'Usa 3 tomas o más',
        'Keep editing': 'Seguir editando', 'Save the video': 'Guardar el video', 'Good take!': '¡Buena toma!', 'From video': 'Desde video',
        'From a video': 'Desde un video', 'Act': 'Actuar', 'Act a take (T)': 'Actuar una toma (T)', 'Act it again': 'Actuar otra vez',
        'Act it yourself': 'Actúala tú',
        'Warm up': 'Calentamiento',
        'The corner': 'La esquina', 'The pond': 'El estanque', 'Windmill': 'El molino', 'Pinball': 'Pinball',
        'Grand tour': 'Gran recorrido', 'Par': 'Par', '+1 stroke': '+1 golpe', 'Hole in one!': '¡Hoyo en uno!',
        'Under par!': '¡Bajo par!', 'In the hole': '¡Adentro!', 'Get it in the hole': 'Mete la bola', 'Lap': 'Vuelta',
        'Boost!': '¡Turbo!', 'Last lap!': '¡Última vuelta!', 'Finish the race': 'Termina la carrera', 'Pass every checkpoint': 'Pasa todos los puntos',
        'Score 800 sliding': 'Suma 800 derrapando', 'Best lap': 'Mejor vuelta',
        'Falls': 'Caídas', 'To the flag': 'A la bandera',
        'Checkpoint': 'Punto de control', 'Reach the flag': 'Llega a la bandera', 'Collect every gem': 'Junta todas las gemas', 'One push': 'Un empujón',
        'Two of them': 'Dos cajas', 'Opposite ways': 'Sentidos opuestos', 'Go around': 'Da la vuelta', 'Three corners': 'Tres esquinas',
        'Tight group': 'Grupo apretado', 'The columns': 'Las columnas', 'Long way home': 'El camino largo', 'In place': 'En su sitio',
        'People, eleven animals and cars to play as': 'Personas, once animales y autos para jugar', 'A Runner where you become whoever you meet': 'Un Corredor donde te conviertes en quien te encuentras', 'Your own moves for animals': 'Tus propios movimientos para animales',
        'Run, dodge, and borrow the body of whoever you meet.': 'Corre, esquiva y toma prestado el cuerpo de quien te encuentres.', 'Touch someone on the road to become them.': 'Toca a quien encuentres y toma su cuerpo.',
        'Bodies': 'Cuerpos', 'Be 4 different things': 'Sé 4 cosas distintas', 'Two legs': 'Dos patas', 'Four legs': 'Cuatro patas', 'Paws': 'Patitas', 'Animal': 'Animal', 'Lie down': 'Acostarse', 'Look around': 'Mirar alrededor',
        'Dog': 'Perro', 'Cat': 'Gato', 'Fox': 'Zorro', 'Bunny': 'Conejo', 'Pig': 'Cerdo', 'Cow': 'Vaca', 'Horse': 'Caballo', 'Lion': 'León', 'Panda': 'Panda', 'Elephant': 'Elefante', 'Giraffe': 'Jirafa',
        'Solved': '¡Resuelto!', 'Put every box in place': 'Pon cada caja en su sitio', 'Metres': 'Metros', 'Great run': 'Gran carrera',
        'Best streak': 'Mejor racha', 'Storage': 'El almacén',
        'E: go out': 'E: salir', 'E: go in': 'E: entrar', 'Flags': 'Banderas', 'The flag is open!': '¡La bandera está abierta!',
        // Navigation
        'Play': 'Jugar', 'Maps': 'Mapas', 'Models': 'Modelos', 'Moves': 'Movimientos', 'Me': 'Yo',
        'Info': 'Info', 'Settings': 'Ajustes', 'Full screen': 'Pantalla completa', 'Close': 'Cerrar', 'Language': 'Idioma',
        // Me
        'On foot': 'A pie', 'Driving': 'Al volante', 'Colors': 'Colores', 'Body': 'Cuerpo', 'Cabin': 'Cabina',
        'Height': 'Altura', 'Build': 'Complexión', 'Face': 'Cara',
        'Eyes': 'Ojos', 'Spacing': 'Separación', 'Mood': 'Ánimo', 'Mouth': 'Boca', 'Hat': 'Sombrero', 'Cap': 'Gorra', 'Wizard': 'Mago', 'Top hat': 'Copa',
        'None': 'Ninguno', 'Signature move': 'Movimiento propio',
        'Reset': 'Restablecer', 'Surprise me': 'Sorpréndeme', 'Play as me': 'Jugar así',
        'Mono': 'Mono', 'Neon': 'Neón', 'Warm': 'Cálido', 'Cool': 'Frío',
        'Idle': 'Reposo', 'Walk': 'Caminar', 'Run': 'Correr', 'Jump': 'Saltar', 'Wave': 'Saludar', 'Dance': 'Bailar', 'Celebrate': 'Celebrar', 'Pickup': 'Recoger', 'Save to library': 'Guardar en la biblioteca',
        // Moves
        'Move library': 'Biblioteca de movimientos', 'Search moves': 'Buscar movimientos', 'New': 'Nuevo', 'Import': 'Importar', 'Export': 'Exportar',
        'Save move': 'Guardar movimiento', 'Properties': 'Propiedades', 'Speed': 'Velocidad', 'Record': 'Grabar', 'Preview playback speed': 'Velocidad de reproducción',
        'To start': 'Al inicio', 'Previous frame': 'Cuadro anterior', 'Play / pause': 'Reproducir / pausar', 'Next frame': 'Cuadro siguiente',
        'Locomotion': 'Locomoción', 'Gestures': 'Gestos', 'Custom': 'Propios', 'Other': 'Otros', 'procedural': 'incluido',
        'Built-in move': 'Movimiento incluido', 'Built-in moves are generated by code. Make an editable copy to change this one, or start from a blank move.': 'Los movimientos incluidos se generan con código. Haz una copia editable para cambiar este, o empieza uno en blanco.',
        'Make an editable copy': 'Hacer copia editable', 'Blank move': 'Movimiento en blanco', 'Duration (sec)': 'Duración (s)', 'Loop': 'Repetir',
        'Pick a joint on the character or below. Turn on Record and every change is saved at the playhead.': 'Elige una articulación en el personaje o abajo. Activa Grabar y cada cambio se guarda en el cabezal.',
        'Add key at playhead': 'Añadir clave en el cabezal',
        'Interpolation (key @ playhead)': 'Interpolación (clave en el cabezal)', 'Interpolation — no key here': 'Interpolación: aquí no hay clave',
        'Delete the key at the playhead': 'Borrar la clave del cabezal', 'Key': 'Clave', 'Value (rad)': 'Valor (rad)', 'Clip name': 'Nombre',
        'Procedural clips cannot be renamed here.': 'Los movimientos incluidos no se renombran.', 'No clips yet.': 'Aún no hay movimientos.',
        'Head': 'Cabeza', 'Wireframe': 'Solo líneas', 'Core': 'Tronco', 'Arms': 'Brazos', 'Legs': 'Piernas', 'Feet': 'Pies',
        'Hips Rot': 'Giro cadera', 'Hips Pos': 'Pos. cadera', 'Hip Twist': 'Torsión cadera', 'Spine Rot': 'Giro espalda', 'Head Rot': 'Giro cabeza',
        'L Shoulder': 'Hombro I', 'L Elbow': 'Codo I', 'R Shoulder': 'Hombro D', 'R Elbow': 'Codo D', 'L Foot': 'Pie I', 'R Foot': 'Pie D',
        'Remove from library': 'Quitar de la biblioteca', 'Edit tags': 'Editar etiquetas', 'Duplicate': 'Duplicar',
        'Only editable clips can be saved. Bake a procedural clip or create a new one first.': 'Solo se guardan movimientos editables. Haz una copia editable o crea uno nuevo.',
        'This is a procedural code clip. Cannot export to JSON.': 'Es un movimiento incluido en el código. No se puede exportar a JSON.',
        'HEAD / NECK': 'CABEZA / CUELLO', 'CHEST / BODY': 'PECHO / CUERPO', 'LEGS / FEET': 'PIERNAS / PIES', 'Head Bob': 'Vaivén de cabeza', 'Breath Rate': 'Ritmo respiración',
        'Breath Depth': 'Profundidad respiración', 'Body Sway': 'Balanceo cuerpo', 'Hip Sway': 'Balanceo cadera', 'Stance Width': 'Apertura de pies', 'Look Up Angle': 'Mirar arriba',
        'Lean Forward': 'Inclinación', 'Arm Throw': 'Impulso brazos', 'Jump Height': 'Altura de salto', 'Knee Tuck': 'Flexión rodillas', 'Head Stabilize': 'Estabilizar cabeza',
        'Forward Lean': 'Inclinación', 'Torso Twist': 'Torsión torso', 'Arm Pump': 'Bombeo brazos', 'Elbow Bend': 'Flexión codos', 'Vertical Bounce': 'Rebote vertical',
        'Stride Length Mul': 'Largo de zancada', 'Step Height Mul': 'Alto de paso', 'Arm Swing': 'Balanceo brazos', 'Arm Offset': 'Separación brazos', 'Vertical Bob': 'Vaivén vertical',
        'Step Height': 'Alto de paso', 'Step Length': 'Largo de paso', 'Duration': 'Duración', 'Head Tilt': 'Ladeo cabeza', 'Torso Lean': 'Inclinación torso', 'Wave Speed': 'Velocidad saludo',
        'Wave Amp': 'Amplitud saludo', 'Arm Height': 'Altura brazo', 'Hop Height': 'Altura de brinco', 'Hop Count': 'Brincos', 'Crouch Depth': 'Agachado',
        'Tempo': 'Tempo', 'Bounce': 'Rebote', 'Hip Swing': 'Balanceo cadera', 'Hip Roll': 'Giro cadera', 'Heel Lift': 'Alzar talón', 'Bend Angle (rad)': 'Ángulo (rad)', 'Drop Depth': 'Descenso',
        // Models
        'Add': 'Añadir', 'Shapes': 'Formas', 'Ready-made': 'Prefabricados', 'Buildings': 'Construcciones', 'Nature': 'Naturaleza', 'Props': 'Objetos',
        'Empty group': 'Grupo vacío', 'Plane': 'Plano', 'Cube': 'Cubo', 'Cylinder': 'Cilindro', 'Sphere': 'Esfera', 'Ellipsoid': 'Elipsoide', 'Torus': 'Toro',
        'Select': 'Elegir', 'Move': 'Mover', 'Rotate': 'Girar', 'Scale': 'Escala', 'Paint': 'Pintar', 'Snap': 'Imán', 'Center': 'Centrar', 'Save': 'Guardar', 'File': 'Archivo',
        'Toggle grid snap': 'Ajustar a la cuadrícula', 'Reset camera to default framing (F)': 'Volver a encuadrar (F)', 'Save as…': 'Guardar como…', 'Open…': 'Abrir…', 'Library…': 'Biblioteca…', 'Clear all': 'Borrar todo',
        'Your models': 'Tus modelos', 'Select an object…': 'Elige un objeto…', 'Scene is empty': 'La escena está vacía', 'Saved models appear in MAP. Drag to turn, scroll to zoom.': 'Los modelos guardados aparecen en MAP. Arrastra para girar, rueda para acercar.',
        'Appearance': 'Apariencia', 'Color': 'Color', 'Transform': 'Transformar', 'Position': 'Posición', 'Rotation': 'Rotación', 'Pos': 'Pos.', 'Rot': 'Giro', 'Emoji icon': 'Icono emoji',
                'Duplicate (Ctrl+D)': 'Duplicar (Ctrl+D)', 'Delete (Del)': 'Borrar (Supr)', '[ Drop here to move to Root ]': '[ Suelta aquí para sacar del grupo ]',
        'Asset Library': 'Biblioteca de modelos', 'These assets appear in the MAP palette.': 'Estos modelos aparecen en la paleta de MAP.', 'Export All': 'Exportar todo',
        'No assets yet. Build a model in MODEL — top-level objects are published here automatically.': 'Aún no hay modelos. Crea uno en MODEL y aparecerá aquí.',
        'Save Scene As:': 'Guardar escena como:', 'Clear all objects?': '¿Borrar todos los objetos?', 'No saved scenes found.': 'No hay escenas guardadas.', 'Open Scene': 'Abrir escena', 'Cancel': 'Cancelar',
        'Door': 'Puerta', 'House': 'Casa', 'Building': 'Edificio', 'Bldg': 'Edificio', 'Temple': 'Templo', 'Ramp': 'Rampa', 'Tree': 'Árbol', 'Pine': 'Pino', 'Palm': 'Palmera', 'Rock': 'Roca', 'Boulder': 'Roca grande',
        'Flag': 'Bandera', 'Barrier': 'Barrera', 'Barrel': 'Barril', 'Cone': 'Cono', 'Gas Pump': 'Gasolinera', 'GasPump': 'Gasolinera', 'Traffic Light': 'Semáforo', 'TrafficLight': 'Semáforo', 'Bus Stop': 'Parada', 'BusStop': 'Parada',
        'Sign': 'Letrero', 'Trash Can': 'Basurero', 'TrashCan': 'Basurero', 'Bike': 'Bici', 'Chair': 'Silla', 'Grin': 'Sonrisa', 'Neutral': 'Neutral', 'Sad': 'Triste', 'Love': 'Amor', 'Surprised': 'Sorpresa',
        'Robot': 'Robot', 'Ghost': 'Fantasma', 'Alien': 'Alien', 'Skull': 'Calavera', 'Crystal': 'Cristal', 'Group': 'Grupo', 'Car': 'Auto', 'Balloon': 'Globo', 'Star': 'Estrella',
        'Mushroom': 'Hongo', 'Cactus': 'Cactus', 'Flower': 'Flor', 'Bench': 'Banca', 'Lamp': 'Farol', 'Fountain': 'Fuente', 'Tent': 'Carpa', 'Crate': 'Caja', 'Bush': 'Arbusto', 'StreetLamp': 'Farola', 'Hydrant': 'Hidrante', 'Lantern': 'Linterna', 'Torch': 'Antorcha',
        // Maps
        'Build with': 'Construye con', 'Basics': 'Básicos', 'Faces': 'Caras', 'Urban': 'Urbano', 'Transit': 'Tránsito', 'Objects': 'Objetos', 'Fun': 'Diversión', 'Your own': 'Propios',
        'Floor': 'Piso', 'Wall': 'Muro', 'Spawn': 'Inicio', 'Start': 'Inicio', 'Objective': 'Objetivo', 'Goal': 'Meta', 'Collectible': 'Gema', 'Gem': 'Gema', 'NPC': 'Personaje', 'Person': 'Personaje', 'InteriorDoor': 'Puerta', 'Erase': 'Borrar',
        'Rectangle': 'Rectángulo', 'Line': 'Línea', 'Undo': 'Deshacer', 'Redo': 'Rehacer', 'Delete': 'Borrar', 'Paste a map…': 'Pegar un mapa…', 'Random city': 'Ciudad al azar',
        'Pass through': 'Atravesable', 'Solid': 'Sólido', 'Trigger': 'Activador',
        'Edit': 'Editar', '3D view': 'Vista 3D', 'Collisions': 'Colisiones', 'Play this map': 'Jugar este mapa', 'Ready to play': 'Listo para jugar', 'Drag to turn · scroll to zoom': 'Arrastra para girar · rueda para acercar',
        'Add a start and a goal to play': 'Falta un inicio y una meta', 'Add a start to play': 'Falta un inicio', 'Add a goal to play': 'Falta una meta',
        'No models yet. Build some in MODEL.': 'Aún no hay modelos. Crea algunos en MODEL.', 'Map as emojis': 'Mapa en emojis', 'Build map': 'Construir mapa', 'Paste a grid of emojis, up to 8 × 8. A title line is optional.': 'Pega una cuadrícula de emojis de hasta 8 × 8. El título es opcional.',
        'Labyrinth': 'Laberinto', 'Two Worlds': 'Dos mundos', 'Sunset Plaza': 'Plaza del ocaso', 'Park Path': 'Sendero del parque', 'Rooftop': 'Azotea', 'Neon Speedway': 'Pista neón', 'City Sprint': 'Sprint urbano',
        // Play
        'Explorer': 'Explorador', 'Drift': 'Derrape', 'Platform': 'Plataformas', 'Stealth': 'Sigilo', 'Runner': 'Corredor', 'Golf': 'Golf', 'Puzzle': 'Puzle', 'Arena': 'Arena',
        'Roam the city, reach the goals, collect gems.': 'Recorre la ciudad, llega a las metas y junta gemas.', 'Drive, slide and chain a score.': 'Conduce, derrapa y encadena puntos.',
        'Jump between floating platforms. Do not fall.': 'Salta entre plataformas flotantes. No caigas.',
        'Run, dodge, get as far as you can.': 'Corre, esquiva y llega lo más lejos posible.', 'Sink the ball in as few shots as you can.': 'Emboca la bola con los menos tiros posibles.',
        'Push every box onto its mark.': 'Empuja cada caja a su marca.',
        'Game': 'Juego', 'Restart': 'Reiniciar', 'Edit this map': 'Editar este mapa',
        'Objectives': 'Objetivos', 'Controls': 'Controles', 'Show': 'Mostrar', 'Saved': 'Guardado',
        'Look around': 'Mirar', 'Drag': 'Arrastrar', 'Interact': 'Interactuar', 'Space': 'Espacio', 'Use': 'Usar', 'Boost': 'Turbo', 'Crouch': 'Agacharse', 'Sneak': 'Sigilo', 'Shoot': 'Tirar', 'Aim': 'Apuntar', 'Power': 'Potencia', 'Slide': 'Deslizar', 'Push': 'Empujar', 'Dash': 'Impulso',
        'Loading...': 'Cargando…',
        'Speed boost': 'Velocidad', 'Shots': 'Tiros',
        'Level': 'Nivel', 'Boxes': 'Cajas',
        'Powers': 'Poderes', 'Shield': 'Escudo', 'Freeze everyone': 'Congelar a todos', 'Push everything away': 'Empujar todo', 'Magnet': 'Imán', 'Float': 'Flotar', 'Turbo': 'Turbo', 'Doors and cars': 'Puertas y autos',
        'The flag is open!': '¡La bandera está abierta!', 'Open the map': 'Abrir el mapa',
        'Stop': 'Parar', 'Gems': 'Gemas', 'Best': 'Récord', 'Time': 'Tiempo', 'Strokes': 'Golpes',
        // Welcome
        'to move': 'para moverte', 'to jump': 'para saltar',
        // Settings
        'Control hints': 'Ayuda de controles', 'Frame rate': 'Cuadros por segundo',
        'Reduce motion': 'Reducir movimiento', 'Mute sound': 'Silenciar sonido', 'Screen shape': 'Forma de pantalla',
        'Full': 'Completa', 'Square': 'Cuadrada', 'Vertical': 'Vertical', 'Horizontal': 'Horizontal', 'Exit full screen': 'Salir de pantalla completa',
        // Info
        'Who you are': 'Quién eres',
        'Roadmap': 'Hoja de ruta', 'Ready': 'Listo', 'Now': 'Ahora', 'Next': 'Después', 'Later': 'Más adelante',
        'English and Spanish': 'Inglés y español',
        'A five-minute guided tutorial': 'Un tutorial guiado de cinco minutos',
        'Bigger worlds that stay smooth on phones': 'Mundos más grandes y fluidos en el celular',
        'Reference and examples for developers': 'Referencia y ejemplos para desarrolladores',
        'Open source': 'Código abierto', 'Free to use, change and share, also commercially, under the MIT license. Ideas, bug reports and code are welcome.': 'Libre de usar, modificar y compartir, también con fines comerciales, bajo la licencia MIT. Ideas, errores y código son bienvenidos.',
        'View the code': 'Ver el código', 'Suggest an idea': 'Proponer una idea', 'Read the license': 'Leer la licencia',
        // Scenes, grounds and new models
        'Grass': 'Césped', 'Sand': 'Arena', 'Road': 'Calle', 'Water': 'Agua',
        'Wood': 'Madera', 'Street': 'Calle', 'Home': 'Casa', 'Cinematic': 'Cinematic',
        'Shop': 'Tienda', 'Shutter': 'Cortina metálica', 'Arch': 'Arco', 'Stairs': 'Escalera',
        'Railing': 'Barandal', 'Bridge': 'Puente', 'Birch': 'Abedul', 'Log': 'Tronco',
        'Street Lamp': 'Farola', 'Vending': 'Máquina de bebidas', 'Mailbox': 'Buzón', 'Kiosk': 'Puesto',
        'Tires': 'Llantas', 'Table': 'Mesa', 'Sofa': 'Sofá', 'Bed': 'Cama',
        'Shelf': 'Estante', 'Desk': 'Escritorio', 'Plant': 'Planta', 'Floor Lamp': 'Lámpara de pie',
        'TV': 'TV', 'Tank': 'Tanque', 'Container': 'Contenedor', 'Pallet': 'Tarima',
        'Pipes': 'Tuberías', 'Ladder': 'Escalera de mano', 'Campfire': 'Fogata', 'Arcade': 'Maquinita', 'Boombox': 'Grabadora', 'Speaker': 'Bocina', 'Horseshoe': 'Herradura',
        'Desert town': 'Pueblo del desierto', 'Casita': 'Casita', 'City Hall': 'Presidencia', 'Church': 'Iglesia', 'Silo': 'Harinera', 'City Sign': 'Letras de la ciudad', 'Statue': 'Estatua', 'Hot Dogs': 'Hot dogs', 'Power Pole': 'Poste de luz', 'Pickup': 'Pickup', 'Fence': 'Cerca', 'Hay Bale': 'Paca', 'Crops': 'Siembra', 'Median': 'Camellón', 'Fan Palm': 'Palma alta', 'Topiary': 'Arbolito podado', 'Cardon': 'Cardón', 'Agave': 'Agave', 'Orange Tree': 'Naranjo', 'Cowboy hat': 'Sombrero vaquero',
        'Taller': 'Taller', 'Taqueria': 'Taquería', 'Stage': 'Escenario', 'Water Tower': 'Tinaco', 'Greenhouse': 'Invernadero', 'Mezquite': 'Mezquite', 'Nopal': 'Nopal', 'Lowrider': 'Lowrider', 'Billboard': 'Espectacular', 'Bleachers': 'Gradas', 'Flood Light': 'Reflector', 'Cuatro': 'Letrero 4:20',
        'Garage shop': 'Taller', 'Taco stand': 'Taquería', 'Live stage': 'Foro', 'The 4:20 lot': 'Terreno 4:20', 'Ball park': 'Béisbol llanero', 'Prickly pears': 'Nopalera', 'Water tower': 'Tinaco', 'Lowriders': 'Lowriders',
        'Neighbourhood': 'Colonia', 'City hall': 'Presidencia', 'Flour mill': 'Harinera', 'Main square': 'Plaza', 'Big letters': 'Letras', 'Hot dogs': 'Hot dogs', 'Corral': 'Lienzo', 'Farm': 'Rancho', 'Giant cacti': 'Cardones',
        'Film Light': 'Luz de cine', 'Film Camera': 'Cámara de cine', 'Harbor': 'Puerto',
        'Desert Rally': 'Rally del desierto',
        'A street circuit between towers, with tight corners.': 'Un circuito urbano entre torres, con curvas cerradas.',
        'Movies from a video: people become mannequins, cuts become shots': 'Películas desde un video: las personas pasan a maniquíes y los cortes a tomas',
        'Cinematic that follows a moving camera, and hands and faces': 'Cinematic que sigue una cámara en movimiento, y manos y caras', 'Meeting on the stairs': 'Encuentro en la escalera', 'Street chase': 'Persecución en la calle',
        'Sofa conversation': 'Charla en el sofá', 'My character on stage': 'Mi personaje en escena', 'Empty set': 'Set vacío', 'Open a scene file…': 'Abrir archivo de escena…',
        'Use a video…': 'Usar un video…', 'As a reference, or to turn its people into mannequins. It never leaves your device.': 'Como referencia, o para convertir a sus personas en maniquíes. Nunca sale de tu dispositivo.', 'Copy the movement': 'Copiar el movimiento', 'Remove video': 'Quitar video',
        'People become mannequins and each cut becomes a shot. It works best with a still camera and whole bodies in view. Up to 30 seconds.': 'Las personas pasan a maniquíes y cada corte a una toma. Funciona mejor con cámara fija y cuerpos completos. Hasta 30 segundos.', 'People': 'Personas', 'Mannequin': 'Maniquí', 'Shot': 'Toma',
        '+ Shot': '+ Toma', 'Length': 'Duración', 'Camera': 'Cámara', 'Lens': 'Lente',
        'Still': 'Fija', 'Push in': 'Acercar', 'Pull back': 'Alejar', 'Slide left': 'Deslizar a la izq.',
        'Slide right': 'Deslizar a la der.', 'Orbit left': 'Orbitar a la izq.', 'Orbit right': 'Orbitar a la der.', 'Rise': 'Subir',
        'Wide · 24': 'Abierto · 24', 'Natural · 35': 'Natural · 35', 'Close · 50': 'Cerrado · 50', 'Portrait · 85': 'Retrato · 85',
        'Delete shot': 'Borrar toma', 'Drag the picture to move the camera, scroll to get closer. Drag people and objects to place them.': 'Arrastra la imagen para mover la cámara y usa la rueda para acercarte. Arrastra personas y objetos para colocarlos.', 'End': 'Final', 'From above': 'Desde arriba',
        'Background': 'Fondo', 'Green screen': 'Pantalla verde', 'Studio': 'Estudio', 'White': 'Blanco',
        'Day': 'Día', 'Sunset': 'Atardecer', 'Video': 'Video', 'Video with reference': 'Video con referencia',
        'Image': 'Imagen', 'Scene file': 'Archivo de escena', 'In this shot': 'En esta toma', 'Move in this shot': 'Movimiento en esta toma',
        'Moves as in the video. Pick a move below to replace it.': 'Se mueve como en el video. Elige un movimiento para reemplazarlo.', 'Stand': 'De pie', 'Sit': 'Sentarse', 'Talk': 'Hablar',
        'Listen': 'Escuchar', 'Phone': 'Teléfono', 'Point': 'Señalar', 'Cheer': 'Festejar',
        'Lie down': 'Acostarse', 'Drag the blue ring to choose where they go.': 'Arrastra el aro azul para elegir a dónde va.', 'Turn': 'Giro', 'Seat height': 'Alto del asiento',
        'Size': 'Tamaño', 'Walk somewhere': 'Caminar a un punto', 'Stay in place': 'Quedarse en su sitio', 'Getting the motion reader ready…': 'Preparando el lector de movimiento…',
        'Reading the movement…': 'Leyendo el movimiento…', 'Your video stays on this device.': 'Tu video no sale de este dispositivo.', 'No people found in this video': 'No se encontraron personas en este video', 'This video could not be read': 'No se pudo leer este video',
        'The first time needs a connection': 'La primera vez necesita conexión', 'This browser cannot open that video': 'Este navegador no puede abrir ese video', 'This browser cannot export video. Try Chrome.': 'Este navegador no puede exportar video. Prueba con Chrome.', 'Your scene is ready': 'Tu escena está lista',
        'That file is not a scene': 'Ese archivo no es una escena', 'Too big to save here. Export it before you close.': 'Es muy grande para guardarla aquí. Expórtala antes de cerrar.'
    };

    // [pattern, Spanish]; $1… are kept, and translated when the table has them.
    const RULES = [
        [/^Finish in ([\d.]+) seconds$/, 'Termina en $1 segundos'],
        [/^Use (\d+) (moves|strokes) or fewer$/, 'Usa $1 $2 o menos'],
        [/^Use (\d+) or fewer$/, 'Usa $1 o menos'],
        [/^Run (\d+) metres$/, 'Corre $1 metros'],
        [/^Reach wave (\d+)$/, 'Llega a la oleada $1'],
        [/^Lap (\d+): (.+)$/, 'Vuelta $1: $2'],
        [/^Level (\d+)$/, 'Nivel $1'],
        [/^(\d+) in a row(!?)$/, '$1 seguidos$2'],
        [/^(\d+) at once!$/, '¡$1 a la vez!'],
        [/^Collect (\d+) gems in PLAY to unlock it$/, 'Junta $1 gemas en PLAY para desbloquearlo'],
        [/^(\d+) more to unlock (.+)$/, '$1 más para desbloquear $2'],
        [/^Best: (.+)$/, 'Récord: $1'],
        [/^Wave (\d+)$/, 'Oleada $1'],
        [/^Objective (\d+)$/, 'Objetivo $1'],
        [/^(.+) loaded$/, '$1 cargado'],
        [/^(\d+)\/(\d+) reached$/, '$1/$2 alcanzados'],
        [/^Start from "(.+)"\? It replaces your current map\.$/, '¿Partir de "$1"? Reemplaza tu mapa actual.'],
        [/^No clips match “(.*)”\.$/, 'Nada coincide con “$1”.'],
        [/^⧉ Duplicated → "(.+)"$/, 'Duplicado como "$1"'],
        [/^⇪ Imported "(.+)"$/, 'Importado "$1"'],
        [/^Saved "(.+)"$/, 'Guardado "$1"'],
        [/^Saved “(.+)”$/, 'Guardado “$1”'],
        [/^Delete "(.+)"\?$/, '¿Borrar "$1"?'],
        [/^Remove "(.+)" from the shared library\?$/, '¿Quitar "$1" de la biblioteca?'],
        [/^Remove "(.+)" from the library\?\nThis deletes its scene object\.$/, '¿Quitar "$1" de la biblioteca?\nTambién borra su objeto de la escena.'],
        [/^Tags for "(.+)" \(comma-separated\):$/, 'Etiquetas de "$1" (separadas por comas):'],
        [/^(Locomotion|Idle|Gestures|Custom|Other) · (\d+)$/, '$1 · $2'],
        [/^Paint: (.+)$/, 'Pintar: $1'],
        [/^(\w+) · ([\d.]+)s$/, '$1 · $2s'],
        [/^([A-Z][A-Za-z ]+) (\d+)$/, '$1 $2'],         // second of its kind: Tree 2
        [/^(.+)_(\d+)$/, '$1 $2']           // default model ids: Tree_1
    ];

    // CABALLO MODE speaks Spanish until you say otherwise, and remembers it apart.
    const horse = typeof AGEdition !== 'undefined' && AGEdition.on, KEY = horse ? 'caballo_lang' : 'ag_lang';
    let lang = horse ? 'es' : 'en';
    try {
        const asked = new URLSearchParams(location.search).get('lang') || localStorage.getItem(KEY);
        if (/^(en|es)$/.test(asked)) localStorage.setItem(KEY, asked);      // so the next module opens the same
        if (/^(en|es)$/.test(asked)) lang = asked;
    } catch (e) { /* storage blocked: stay as it is */ }

    // An emoji instead of a word wherever one is enough. The word stays as the
    // tooltip and for screen readers. '' leaves the word out altogether.
    const ICONS = {
        // Everywhere
        Save: '💾', Undo: '↩️', Redo: '↪️', Edit: '✏️', Export: '📤', Import: '📥', New: '＋', Add: '＋', Cancel: '✖️', Delete: '🗑️', Duplicate: '👯', Close: '✕',
        // Map
        'Build with': '', 'Ready-made places': '', 'Ground and walls': '', Basics: '', Paint: '🖌️', Rectangle: '⬛', Line: '📏', '3D view': '👁️', Collisions: '🧱', 'Play this map': '▶',
        'Ready to play': '✅', 'Add a start and a goal to play': '❌ 🚩 🎯', 'Add a start to play': '❌ 🚩', 'Add a goal to play': '❌ 🎯', 'Drag to turn · scroll to zoom': '', 'Click or drag to paint. ⤢ goes inside a square.': '', 'Click or drag to paint. Right-click erases.': '',
        'Open a map…': '📂', 'New map': '✨', 'Random city': '🎲 🏙️',
        // Model
        'Your models': '', Properties: '', Appearance: '', Transform: '', Select: '👆', Move: '✋', Rotate: '🔄', Scale: '📐', Snap: '🧲', Center: '🎯', File: '📁', Color: '🎨', Position: '📍', Rotation: '🔄',
        Pos: '📍', Rot: '🔄', 'Saved models appear in MAP. Drag to turn, scroll to zoom.': '', 'Select an object…': '👆',
        // Move
        'Move library': '', 'Save move': '💾', 'Duration (sec)': '⏱️', Loop: '🔁', Speed: '🐇', Record: '', 'Make an editable copy': '✏️', 'Blank move': '📄',
        'Built-in moves are generated by code. Make an editable copy to change this one, or start from a blank move.': '', 'Pick a joint on the character or below. Turn on Record and every change is saved at the playhead.': '👆 🦾 → ⏺',
        // Scenes
        People: '', Objects: '', 'From a video': '', Camera: '🎥', Lens: '🔭', Length: '⏱️', Act: '🎭', Start: '⏮', End: '⏭', 'From above': '🦅', '+ Shot': '＋', 'Delete shot': '🗑️',
        'Use a video…': '📹', 'As a reference, or to turn its people into mannequins. It never leaves your device.': '',
        '⌀ Pos': '⌀ 📍', '⌀ Rot': '⌀ 🔄', '⌀ Scale': '⌀ 📐',
        Still: '⏸', 'Push in': '⏫', 'Pull back': '⏬', 'Slide left': '⬅️', 'Slide right': '➡️', 'Orbit left': '↪️', 'Orbit right': '↩️', Rise: '⬆️', 'Wide · 24': '24', 'Natural · 35': '35', 'Close · 50': '50', 'Portrait · 85': '85',
        'Drag the picture to move the camera, scroll to get closer. Drag people and objects to place them.': '', 'Drag the blue ring to choose where they go.': '🔵 → 🚶', Size: '📐', Turn: '🔄', 'Walk somewhere': '🚶', 'Stay in place': '🧍', 'Seat height': '🪑', 'Move in this shot': '🕺', 'In this shot': '',
        Stand: '🧍', Walk: '🚶', Run: '🏃', Sit: '🪑', Talk: '💬', Listen: '👂', Phone: '📱', Point: '👉', Cheer: '🎉', Wave: '👋', Dance: '🕺', Jump: '🦘', Crouch: '🧎', Sneak: '🥷', 'Look around': '👀', 'Lie down': '🛌', Slide: '🛝', Celebrate: '🎉', Idle: '🧍'
    };
    const WORDS = '[data-words], .clip-name, .lib-own, option';             // here words are the point

    const cache = new Map();
    const sources = new WeakMap();        // node → { attribute or '#': [English, shown] }

    function lookup(text) {
        if (Object.prototype.hasOwnProperty.call(TEXTS, text)) return TEXTS[text];
        for (const [pattern, out] of RULES) {
            const m = pattern.exec(text);
            if (!m) continue;
            if (pattern === RULES[RULES.length - 1][0] && !TEXTS[m[1]]) return null;
            return out.replace(/\$(\d)/g, (_, i) => TEXTS[m[i]] || m[i]);
        }
        return null;
    }

    function t(text) {
        if (lang === 'en' || !text || !/[A-Za-z]/.test(text)) return text;
        if (cache.has(text)) return cache.get(text);
        // Try the text as it is, then without the icon or arrow around it.
        const [, before, middle, after] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text);
        let out = lookup(middle);
        if (out === null) {
            const m = /^([^\p{L}\p{N}¿¡"“(\[]*)([\s\S]*?)([^\p{L}\p{N}"”)\]!?.…:]*)$/u.exec(middle);
            const core = m && (m[1] || m[3]) ? lookup(m[2]) : null;
            if (core !== null) out = m[1] + core + m[3];
        }
        out = out === null ? text : before + out + after;
        if (cache.size > 2000) cache.clear();
        cache.set(text, out);
        return out;
    }

    function show(node, slot, current, write) {
        let memory = sources.get(node);
        const known = memory && memory[slot];
        const english = known && known[1] === current ? known[0] : current;
        const word = slot === '#' ? english.trim() : '', host = node.parentElement;
        const short = word && Object.prototype.hasOwnProperty.call(ICONS, word) && !host.closest(WORDS) ? ICONS[word] : null;
        if (short !== null && !host.title) { host.title = word; if (short && !host.hasAttribute('aria-label')) host.setAttribute('aria-label', word); }
        const next = short !== null ? short : t(english);
        if (!memory) sources.set(node, memory = {});
        memory[slot] = [english, next];
        if (next !== current) write(next);
    }

    const SKIP = /^(SCRIPT|STYLE|TEXTAREA|CODE)$/;
    const ATTRIBUTES = ['title', 'placeholder', 'aria-label'];

    function visit(node) {
        if (node.nodeType === 3) {
            const parent = node.parentElement;
            if (parent && !SKIP.test(parent.tagName) && !parent.isContentEditable) show(node, '#', node.data, (v) => { node.data = v; });
            return;
        }
        if (node.nodeType !== 1 || SKIP.test(node.tagName)) return;
        ATTRIBUTES.forEach((name) => {
            if (node.hasAttribute(name)) show(node, name, node.getAttribute(name), (v) => node.setAttribute(name, v));
        });
        node.childNodes.forEach(visit);
    }

    function set(next) {
        lang = next === 'es' ? 'es' : 'en';
        cache.clear();
        try { localStorage.setItem(KEY, lang); } catch (e) { /* not remembered */ }
        document.documentElement.lang = lang;
        visit(document.body);
        window.dispatchEvent(new CustomEvent('ag-lang-change', { detail: { lang } }));
    }

    /** The EN | ES switch. */
    function createSwitch() {
        const el = document.createElement('div');
        el.className = 'ag-lang';
        el.setAttribute('role', 'group');
        el.setAttribute('aria-label', 'Language');
        [['en', 'EN', 'English'], ['es', 'ES', 'Español']].forEach(([id, label, name]) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = label;
            b.title = name;
            b.lang = id;
            const sync = () => b.setAttribute('aria-pressed', String(lang === id));
            b.addEventListener('click', () => set(id));
            window.addEventListener('ag-lang-change', sync);
            sync();
            el.appendChild(b);
        });
        return el;
    }

    ['alert', 'confirm', 'prompt'].forEach((name) => {
        const native = window[name].bind(window);
        window[name] = (message, ...rest) => native(t(String(message)), ...rest);
    });

    document.addEventListener('DOMContentLoaded', () => {
        document.documentElement.lang = lang;
        visit(document.body);
        new MutationObserver((list) => {
            list.forEach((m) => {
                if (m.type === 'childList') m.addedNodes.forEach(visit);
                else if (m.type === 'characterData') visit(m.target);
                else if (m.target.hasAttribute(m.attributeName)) {
                    show(m.target, m.attributeName, m.target.getAttribute(m.attributeName), (v) => m.target.setAttribute(m.attributeName, v));
                }
            });
        }).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });
    });

    return { t, set, createSwitch, get lang() { return lang; } };
})();

window.AGI18n = AGI18n;
