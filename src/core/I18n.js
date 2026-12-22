// src/core/I18n.js
// The interface is written in English; this file holds the Spanish.
// Any visible text or tooltip that matches the table is translated when it
// enters the page, so UI code just writes English. Switching never reloads.
//
//   AGI18n.t('Loading...')   for text painted on the canvas
//   ?lang=es                 opens the app in Spanish
//
// To add a text: add its English original and the Spanish to TEXTS. Texts with
// numbers or names inside go in RULES.

const AGI18n = (function () {
    'use strict';

    const TEXTS = {
        // Front page, maps and places
        'Shops, homes and a big fountain. The flag is across town.': 'Tiendas, casas y una gran fuente. La bandera está al otro lado de la ciudad.', 'A lake in the middle and two flags at opposite ends.': 'Un lago en medio y dos banderas en extremos opuestos.', 'Port Town': 'Pueblo del puerto',
        'Cranes of containers on one side, wooden piers on the other.': 'Torres de contenedores de un lado, muelles de madera del otro.', 'High walls and only one way through.': 'Muros altos y un solo camino.', 'A wall between the forest and the city. Find the opening.': 'Un muro entre el bosque y la ciudad. Encuentra el paso.',
        'Desert Oasis': 'Oasis del desierto', 'Cross the dunes, rest by the water, find the ruins.': 'Cruza las dunas, descansa junto al agua y encuentra las ruinas.', 'Island': 'Isla',
        'A beach all around and a village in the middle.': 'Playa por todos lados y un pueblo en medio.', 'Giant House': 'Casa gigante', 'Eight rooms and a game room. Who left the lamp on?': 'Ocho cuartos y una sala de juegos. ¿Quién dejó la lámpara prendida?',
        'A wide oval around the garages. Learn to slide here.': 'Un óvalo amplio alrededor de los garajes. Aprende a derrapar aquí.', 'One long loop between dunes and an oasis.': 'Una vuelta larga entre dunas y un oasis.', 'A tiny city, all yours': 'Una mini ciudad, toda tuya',
        'Grab the gems. Reach the flag.': 'Junta las gemas. Llega a la bandera.', 'Drift at midnight': 'Derrapes a medianoche', 'Slide, boost, win.': 'Derrapa, acelera, gana.',
        'Be anyone': 'Sé quien quieras', 'Your face, your colors, your dance.': 'Tu cara, tus colores, tu baile.', 'Make my character': 'Crear mi personaje',
        'Last one standing': 'Que no te tiren', 'Push them off the ring.': 'Sácalos del ring.', 'Build your own city': 'Arma tu propia ciudad',
        'Tap a square. Get a whole block.': 'Toca un cuadro. Aparece una cuadra entera.', 'Make a map': 'Crear un mapa', 'Do not stop': 'No te detengas',
        'Dodge, jump, slide.': 'Esquiva, salta, deslízate.', 'Shoot a movie': 'Filma una peli', 'You act. You film. You post it.': 'Tú actúas. Tú filmas. Tú la subes.',
        'Make a movie': 'Hacer una peli', 'Do not look down': 'No mires abajo', 'Jump all the way to the flag.': 'Salta hasta llegar a la bandera.',
        'Invent a dance': 'Inventa un baile', 'Pose it. Play it. Use it in the games.': 'Ponle poses. Dale play. Úsalo en los juegos.', 'Make a move': 'Crear un movimiento',
        'Pocket golf': 'Golf de bolsillo', 'Drag, aim, sink it.': 'Arrastra, apunta y adentro.', 'Make any thing': 'Crea lo que sea',
        'Stack shapes. Paint them. Put them in your map.': 'Junta formas. Píntalas. Ponlas en tu mapa.', 'Make a thing': 'Crear un objeto', 'Nobody saw you': 'Nadie te vio',
        'Stay out of the light.': 'No pises la luz.', 'Just one more box': 'Una caja más y ya', 'Swipe up': 'Desliza hacia arriba',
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
        'Collect every gem, then reach the flag.': 'Junta todas las gemas y llega a la bandera.', 'Doors': 'Puertas', 'Your move': 'Tu movimiento', 'Three laps. Slide in the corners to fill the boost.': 'Tres vueltas. Derrapa en las curvas para llenar el turbo.',
        'Drive': 'Conducir', 'Handbrake': 'Freno de mano', 'Get to the flag without falling.': 'Llega a la bandera sin caerte.', 'Jump; hold for higher': 'Saltar; mantén para subir más',
        'Reach the exit. Stay out of the light.': 'Llega a la salida. Evita la luz.', 'Crouch behind crates': 'Agáchate tras las cajas', 'Run, but they hear you': 'Corre, pero te oyen', 'Get as far as you can.': 'Llega lo más lejos que puedas.',
        'Change lane': 'Cambiar de carril', 'Get the ball in the hole in few shots.': 'Mete la bola en pocos golpes.', 'Drag the ball': 'Arrastra la bola', 'Aim and shoot': 'Apuntar y tirar',
        'Hold for power': 'Mantén para dar fuerza', 'Push every box onto a mark.': 'Empuja cada caja a una marca.', 'Move and push': 'Mover y empujar', 'Start over': 'Empezar de nuevo',
        'Knock them off the ring before they get you.': 'Sácalos del ring antes de que te saquen.', 'Dash into them': 'Embístelos', 'Act, film and cut your own short movie.': 'Actúa, filma y edita tu propio corto.', 'Act a take, film it, and make your movie.': 'Actúa una toma, fílmala y haz tu película.',
        'Act a take': 'Actúa una toma', 'Move the camera, people and things': 'Mover la cámara, la gente y las cosas', 'Movies': 'Películas', 'Waves': 'Oleada', 'moves': 'movimientos', 'strokes': 'golpes', 'Levels': 'Niveles',
        'Shops, trees and a fountain. The flag waits by the north side.': 'Tiendas, árboles y una fuente. La bandera espera al norte.', 'A pond, a bridge and two flags in opposite corners.': 'Un estanque, un puente y dos banderas en esquinas opuestas.', 'Dracula': 'Drácula', 'Crown': 'Corona',
        'Level complete': 'Nivel completado', 'Try again': 'Otra vez', 'New record': 'Nuevo récord', 'Other games': 'Otros juegos',
        'Play again': 'Jugar de nuevo', 'Main': 'Principal', 'Detail': 'Detalle', 'Classic': 'Clásica',
        'Top': 'Torso', 'Limbs': 'Extremidades', 'Shoes': 'Zapatos', 'Emoji': 'Emoji',
        'Blank': 'Sin cara', 'Happy': 'Feliz', 'Wink': 'Guiño', 'Visor': 'Visor',
        'Wow': 'Sorpresa', 'Angry': 'Enojo', 'Sleepy': 'Sueño', 'Hair': 'Cabello',
        'Beanie': 'Gorro', 'Headphones': 'Audífonos', 'Fall': 'Caer', '1/3 · Act a take: tap Act': '1/3 · Actúa: toca Actuar',
        '1/3 · Act a take: press T': '1/3 · Actúa una toma: pulsa T', '2/3 · Drag the picture to place the camera': '2/3 · Arrastra la imagen para mover la cámara', '3/3 · Tap ▶ and watch your movie': '3/3 · Toca ▶ y mira tu película', '3/3 · Press Space and watch your movie': '3/3 · Pulsa Espacio y mira tu película',
        'That’s a wrap!': '¡Corte y queda!', 'Seconds': 'Segundos', 'Place the camera yourself': 'Coloca tú la cámara', 'Use 3 shots or more': 'Usa 3 tomas o más',
        'Keep editing': 'Seguir editando', 'Save the video': 'Guardar el video', 'Good take!': '¡Buena toma!', 'From video': 'Desde video',
        'From a video': 'Desde un video', 'Act': 'Actuar', 'Act a take (T)': 'Actuar una toma (T)', 'Act it again': 'Actuar otra vez',
        'Act it yourself': 'Actúala tú', 'Knocked out': 'Fuera', 'Mega dash': 'Megaembestida', 'Mega dash!': '¡Megaembestida!',
        'Out!': '¡Fuera!', 'Returned!': '¡Devuelta!', 'Good fight': 'Buena pelea', 'Warm up': 'Calentamiento',
        'The corner': 'La esquina', 'The pond': 'El estanque', 'Windmill': 'El molino', 'Pinball': 'Pinball',
        'Grand tour': 'Gran recorrido', 'Par': 'Par', '+1 stroke': '+1 golpe', 'Hole in one!': '¡Hoyo en uno!',
        'Under par!': '¡Bajo par!', 'In the hole': '¡Adentro!', 'Get it in the hole': 'Mete la bola', 'Lap': 'Vuelta',
        'Boost!': '¡Turbo!', 'Last lap!': '¡Última vuelta!', 'Finish the race': 'Termina la carrera', 'Pass every checkpoint': 'Pasa todos los puntos',
        'Score 800 sliding': 'Suma 800 derrapando', 'Best lap': 'Mejor vuelta', 'First steps': 'Primeros pasos', 'Moving on': 'En movimiento',
        'Loose tiles': 'Losetas sueltas', 'Sky tower': 'Torre del cielo', 'Falls': 'Caídas', 'To the flag': 'A la bandera',
        'Checkpoint': 'Punto de control', 'Reach the flag': 'Llega a la bandera', 'Collect every gem': 'Junta todas las gemas', 'One push': 'Un empujón',
        'Two of them': 'Dos cajas', 'Opposite ways': 'Sentidos opuestos', 'Go around': 'Da la vuelta', 'Three corners': 'Tres esquinas',
        'Tight group': 'Grupo apretado', 'The columns': 'Las columnas', 'Long way home': 'El camino largo', 'In place': 'En su sitio',
        'Solved': '¡Resuelto!', 'Put every box in place': 'Pon cada caja en su sitio', 'Metres': 'Metros', 'Great run': 'Gran carrera',
        'Best streak': 'Mejor racha', 'Night shift': 'Turno de noche', 'Storage': 'El almacén', 'The gallery': 'La galería',
        'The vault': 'La bóveda', 'They see you!': '¡Te ven!', 'Hidden low': 'Escondido', 'Out of sight': 'Fuera de vista',
        'Caught!': '¡Te atraparon!', 'Walk behind them, or crouch behind a crate.': 'Camina detrás de ellos o agáchate tras una caja.', 'Reach the exit': 'Llega a la salida', 'Never be noticed': 'Que nadie te note',
        'E: go out': 'E: salir', 'E: go in': 'E: entrar', 'Flags': 'Banderas', 'The flag is open!': '¡La bandera está abierta!',
        'Nine small games in 3D, from racing to directing a movie, and the tools they are made with. All in your browser.': 'Nueve juegos pequeños en 3D, desde carreras hasta dirigir una película, y las herramientas con que están hechos. Todo en tu navegador.',
        // Navigation
        'Play': 'Jugar', 'Maps': 'Mapas', 'Models': 'Modelos', 'Moves': 'Movimientos', 'Me': 'Yo',
        'Info': 'Info', 'Settings': 'Ajustes', 'Full screen': 'Pantalla completa', 'Close': 'Cerrar', 'Language': 'Idioma',
        // Me
        'On foot': 'A pie', 'Driving': 'Al volante', 'Colors': 'Colores', 'Body': 'Cuerpo', 'Cabin': 'Cabina', 'Arms, legs': 'Brazos, piernas',
        'Everything unlocked': 'Todo desbloqueado', 'Height': 'Altura', 'Build': 'Complexión', 'Face': 'Cara', 'Drawn': 'Dibujada',
        'Eyes': 'Ojos', 'Spacing': 'Separación', 'Mood': 'Ánimo', 'Mouth': 'Boca', 'Hat': 'Sombrero', 'Cap': 'Gorra', 'Wizard': 'Mago', 'Top hat': 'Copa',
        'None': 'Ninguno', 'Signature move': 'Movimiento propio', 'Hold F in the game. Create your own in MOVES.': 'Mantén F en el juego. Crea los tuyos en MOVES.',
        'App color': 'Color de la app', 'Reset': 'Restablecer', 'Surprise me': 'Sorpréndeme', 'Play as me': 'Jugar así',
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
        '+ Add key at playhead': '+ Añadir clave en el cabezal', 'Add key at playhead': 'Añadir clave en el cabezal',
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
        'Wave Amp': 'Amplitud saludo', 'Arm Height': 'Altura brazo', 'Duration (sec.)': 'Duración (s)', 'Hop Height': 'Altura de brinco', 'Hop Count': 'Brincos', 'Crouch Depth': 'Agachado',
        'Tempo': 'Tempo', 'Bounce': 'Rebote', 'Hip Swing': 'Balanceo cadera', 'Hip Roll': 'Giro cadera', 'Heel Lift': 'Alzar talón', 'Bend Angle (rad)': 'Ángulo (rad)', 'Drop Depth': 'Descenso',
        // Models
        'Add': 'Añadir', 'Shapes': 'Formas', 'Ready-made': 'Prefabricados', 'Buildings': 'Construcciones', 'Nature': 'Naturaleza', 'Props': 'Objetos', 'Vehicles': 'Vehículos', 'Structures': 'Estructuras',
        'Empty group': 'Grupo vacío', 'Plane': 'Plano', 'Cube': 'Cubo', 'Cylinder': 'Cilindro', 'Sphere': 'Esfera', 'Ellipsoid': 'Elipsoide', 'Torus': 'Toro',
        'Select': 'Elegir', 'Move': 'Mover', 'Rotate': 'Girar', 'Scale': 'Escala', 'Paint': 'Pintar', 'Snap': 'Imán', 'Center': 'Centrar', 'Save': 'Guardar', 'File': 'Archivo',
        'Toggle grid snap': 'Ajustar a la cuadrícula', 'Reset camera to default framing (F)': 'Volver a encuadrar (F)', 'Save as…': 'Guardar como…', 'Open…': 'Abrir…', 'Library…': 'Biblioteca…', 'Clear all': 'Borrar todo',
        'Your models': 'Tus modelos', 'Select an object…': 'Elige un objeto…', 'Scene is empty': 'La escena está vacía', 'Saved models appear in MAPS. Drag to turn, scroll to zoom.': 'Los modelos guardados aparecen en MAPS. Arrastra para girar, rueda para acercar.',
        'Appearance': 'Apariencia', 'Color': 'Color', 'Transform': 'Transformar', 'Position': 'Posición', 'Rotation': 'Rotación', 'Pos': 'Pos.', 'Rot': 'Giro', 'Emoji icon': 'Icono emoji',
                'Duplicate (Ctrl+D)': 'Duplicar (Ctrl+D)', 'Delete (Del)': 'Borrar (Supr)', '[ Drop here to move to Root ]': '[ Suelta aquí para sacar del grupo ]',
        'Asset Library': 'Biblioteca de modelos', 'These assets appear in the MAPS palette.': 'Estos modelos aparecen en la paleta de MAPS.', 'Export All': 'Exportar todo', 'Export all': 'Exportar todo',
        'No assets yet. Build a model in MODELS — top-level objects are published here automatically.': 'Aún no hay modelos. Crea uno en MODELS y aparecerá aquí.',
        'Save Scene As:': 'Guardar escena como:', 'Clear all objects?': '¿Borrar todos los objetos?', 'No saved scenes found.': 'No hay escenas guardadas.', 'Open Scene': 'Abrir escena', 'Cancel': 'Cancelar',
        'Door': 'Puerta', 'House': 'Casa', 'Building': 'Edificio', 'Bldg': 'Edificio', 'Temple': 'Templo', 'Ramp': 'Rampa', 'Tree': 'Árbol', 'Pine': 'Pino', 'Palm': 'Palmera', 'Rock': 'Roca', 'Boulder': 'Roca grande',
        'Flag': 'Bandera', 'Barrier': 'Barrera', 'Barrel': 'Barril', 'Cone': 'Cono', 'Gas Pump': 'Gasolinera', 'GasPump': 'Gasolinera', 'Traffic Light': 'Semáforo', 'TrafficLight': 'Semáforo', 'Bus Stop': 'Parada', 'BusStop': 'Parada',
        'Sign': 'Letrero', 'Trash Can': 'Basurero', 'TrashCan': 'Basurero', 'Trashcan': 'Basurero', 'Bike': 'Bici', 'Chair': 'Silla', 'Grin': 'Sonrisa', 'Neutral': 'Neutral', 'Sad': 'Triste', 'Love': 'Amor', 'Surprised': 'Sorpresa',
        'Robot': 'Robot', 'Ghost': 'Fantasma', 'Alien': 'Alien', 'Skull': 'Calavera', 'Crystal': 'Cristal', 'Group': 'Grupo', 'Car': 'Auto', 'Gift': 'Regalo', 'Balloon': 'Globo', 'Star': 'Estrella', 'Heart': 'Corazón',
        'Mushroom': 'Hongo', 'Cactus': 'Cactus', 'Flower': 'Flor', 'Bench': 'Banca', 'Lamp': 'Farol', 'Fountain': 'Fuente', 'Tent': 'Carpa', 'Rocket': 'Cohete', 'Crate': 'Caja', 'Trophy': 'Trofeo', 'Cloud': 'Nube', 'Bush': 'Arbusto', 'StreetLamp': 'Farola', 'Hydrant': 'Hidrante', 'Lantern': 'Linterna', 'Torch': 'Antorcha',
        // Maps
        'Build with': 'Construye con', 'Basics': 'Básicos', 'Faces': 'Caras', 'Urban': 'Urbano', 'Transit': 'Tránsito', 'Objects': 'Objetos', 'Fun': 'Diversión', 'Your own': 'Propios',
        'Floor': 'Piso', 'Wall': 'Muro', 'Spawn': 'Inicio', 'Start': 'Inicio', 'Objective': 'Objetivo', 'Goal': 'Meta', 'Collectible': 'Gema', 'Gem': 'Gema', 'NPC': 'Personaje', 'Person': 'Personaje', 'InteriorDoor': 'Puerta', 'Erase': 'Borrar',
        'Your map': 'Tu mapa', 'Rectangle': 'Rectángulo', 'Line': 'Línea', 'Undo': 'Deshacer', 'Redo': 'Rehacer', 'Delete': 'Borrar', 'Start from…': 'Partir de…', 'Paste a map…': 'Pegar un mapa…', 'Random city': 'Ciudad al azar', 'Clear map': 'Vaciar mapa',
        'Pass through': 'Atravesable', 'Solid': 'Sólido', 'Trigger': 'Activador', 'Click or drag to paint. Right-click erases.': 'Clic o arrastra para pintar. Clic derecho borra.',
        'Choose a tile to rotate it, delete it or change its collision.': 'Elige una pieza para girarla, borrarla o cambiar su colisión.',
        'Edit': 'Editar', '3D view': 'Vista 3D', 'Collisions': 'Colisiones', 'Play this map': 'Jugar este mapa', 'Ready to play': 'Listo para jugar', 'Drag to turn · scroll to zoom': 'Arrastra para girar · rueda para acercar',
        'Add a start and a goal to play': 'Falta un inicio y una meta', 'Add a start to play': 'Falta un inicio', 'Add a goal to play': 'Falta una meta', 'Clear the whole map?': '¿Vaciar todo el mapa?',
        'No models yet. Build some in MODELS.': 'Aún no hay modelos. Crea algunos en MODELS.', 'Map as emojis': 'Mapa en emojis', 'Build map': 'Construir mapa', 'Paste a grid of emojis, up to 8 × 8. A title line is optional.': 'Pega una cuadrícula de emojis de hasta 8 × 8. El título es opcional.',
        'Labyrinth': 'Laberinto', 'Two Worlds': 'Dos mundos', 'Sunset Plaza': 'Plaza del ocaso', 'Park Path': 'Sendero del parque', 'Rooftop': 'Azotea', 'Neon Speedway': 'Pista neón', 'City Sprint': 'Sprint urbano',
        'A walled plaza with three lanes that lead to the north garden.': 'Una plaza amurallada con tres pasillos que llevan al jardín norte.',
        'A walled oval with a garage in the middle and cones on the corners.': 'Un óvalo amurallado con garaje al centro y conos en las curvas.',
        'Three clearings among the trees. Two goals in opposite corners.': 'Tres claros entre árboles. Dos metas en esquinas opuestas.',
        'Two terraces and one narrow bridge over the gap.': 'Dos terrazas y un puente estrecho sobre el vacío.',
        'An S-shaped street circuit with tight corners.': 'Un circuito urbano en S con curvas cerradas.',
        'Two barriers force a zigzag from north to south.': 'Dos barreras obligan a zigzaguear de norte a sur.',
        'One wall, two very different plazas. Find the way through.': 'Un muro, dos plazas muy distintas. Encuentra el paso.',
        // Play
        'Explorer': 'Explorador', 'Drift': 'Derrape', 'Platform': 'Plataformas', 'Stealth': 'Sigilo', 'Runner': 'Corredor', 'Golf': 'Golf', 'Puzzle': 'Puzle', 'Arena': 'Arena',
        'Roam the city, reach the goals, collect gems.': 'Recorre la ciudad, llega a las metas y junta gemas.', 'Drive, slide and chain a score.': 'Conduce, derrapa y encadena puntos.',
        'Jump between floating platforms. Do not fall.': 'Salta entre plataformas flotantes. No caigas.', 'Slip past the guards without being seen.': 'Pasa entre los guardias sin que te vean.',
        'Run, dodge, get as far as you can.': 'Corre, esquiva y llega lo más lejos posible.', 'Sink the ball in as few shots as you can.': 'Emboca la bola con los menos tiros posibles.',
        'Push every box onto its mark.': 'Empuja cada caja a su marca.', 'Survive the waves. Grab power-ups.': 'Sobrevive a las oleadas. Toma mejoras.',
        'Game': 'Juego', 'Restart': 'Reiniciar', 'Edit this map': 'Editar este mapa', 'This mode builds its own levels.': 'Este modo crea sus propios niveles.',
        'Change game': 'Cambiar juego', 'Objectives': 'Objetivos', 'All objectives complete!': '¡Objetivos completos!', 'Controls': 'Controles', 'Hide': 'Ocultar', 'Show': 'Mostrar', 'Saved': 'Guardado',
        'Look around': 'Mirar', 'Drag': 'Arrastrar', 'Interact': 'Interactuar', 'Accelerate': 'Acelerar', 'Brake / Reverse': 'Frenar / reversa', 'Steer': 'Girar', 'Space': 'Espacio', 'Use': 'Usar', 'Boost': 'Turbo', 'Crouch': 'Agacharse', 'Sneak': 'Sigilo', 'Shoot': 'Tirar', 'Aim': 'Apuntar', 'Power': 'Potencia', 'Slide': 'Deslizar', 'Push': 'Empujar', 'Dash': 'Impulso',
        'Loading...': 'Cargando…', 'Press E to enter interior': 'Pulsa E para entrar', 'Press E to exit interior': 'Pulsa E para salir',
        'Lives': 'Vidas', 'Speed boost': 'Velocidad', 'Repel': 'Repulsión', 'Shots': 'Tiros', 'Best: --': 'Récord: --', '←→ Aim · Shift = Power · Space = Shoot · R = Restart': '←→ Apuntar · Shift = Potencia · Espacio = Tirar · R = Reiniciar',
        'Level': 'Nivel', 'Boxes': 'Cajas', 'Steps:': 'Pasos:', '· R = Restart': '· R = Reiniciar', 'SAFE': 'A SALVO', 'ALERT': 'ALERTA', 'DETECTED': 'DETECTADO', 'Drift Score': 'Puntos de derrape', 'BOOST': 'TURBO',
        'Time Attack': 'Contrarreloj', 'Stop': 'Parar', 'New record:': 'Nuevo récord:', 'Level Complete!': '¡Nivel completo!', 'Gems': 'Gemas', 'Best': 'Récord', 'Time': 'Tiempo', 'Replay': 'Repetir', 'Edit Map': 'Editar mapa', 'Strokes': 'Golpes', 'Next Map': 'Siguiente mapa', 'Next Map →': 'Siguiente mapa →',
        'You cleared the circuit objectives.': 'Completaste los objetivos del circuito.', 'You reached every objective.': 'Llegaste a todos los objetivos.',
        // Welcome
        'Play it. Then build it.': 'Juégalo. Luego constrúyelo.', 'Eight small 3D games, and the tools they are made with. All in your browser.': 'Ocho juegos 3D pequeños y las herramientas con que están hechos. Todo en tu navegador.',
        'to move': 'para moverte', 'to run': 'para correr', 'to jump': 'para saltar', 'Drag to look around': 'Arrastra para mirar', 'On a phone, use the stick and buttons on screen.': 'En el celular usa la palanca y los botones en pantalla.',
        'Start playing': 'Empezar a jugar', 'Create my character': 'Crear mi personaje',
        // Settings
        'Control hints': 'Ayuda de controles', 'Show the keys on screen': 'Muestra las teclas en pantalla', 'Frame rate': 'Cuadros por segundo', 'Show live performance': 'Muestra el rendimiento en vivo',
        'Reduce motion': 'Reducir movimiento', 'Calmer transitions and effects': 'Transiciones y efectos más suaves', 'Mute sound': 'Silenciar sonido', 'Turn off all sound effects': 'Apaga todos los efectos', 'Screen shape': 'Forma de pantalla', 'Proportions of the 3D view': 'Proporción de la vista 3D',
        'Full': 'Completa', 'Square': 'Cuadrada', 'Vertical': 'Vertical', 'Horizontal': 'Horizontal', 'Exit full screen': 'Salir de pantalla completa',
        // Info
        'A 3D world-builder that lives in your browser': 'Un creador de mundos 3D que vive en tu navegador',
        'ProceduralEngine is a sub-project of': 'ProceduralEngine es un subproyecto de', '. Five connected modules: what you make in one appears in the others, and all of it ends up in the game.': '. Cinco módulos conectados: lo que creas en uno aparece en los demás, y todo termina en el juego.',
        'Who you are': 'Quién eres', 'How you move': 'Cómo te mueves', 'What the world is made of': 'De qué está hecho el mundo', 'Where it happens': 'Dónde sucede', 'Where it all comes alive': 'Donde todo cobra vida',
        'Roadmap': 'Hoja de ruta', 'Ready': 'Listo', 'Now': 'Ahora', 'Next': 'Después', 'Later': 'Más adelante',
        'Eight games and five modules, with shared light and shadows': 'Ocho juegos y cinco módulos, con luz y sombras compartidas', 'Your character and saved moves come with you into the game': 'Tu personaje y tus movimientos guardados te acompañan al juego', 'English and Spanish': 'Inglés y español',
        'One set of controls across every module': 'Los mismos controles en todos los módulos', 'A five-minute guided tutorial': 'Un tutorial guiado de cinco minutos',
        'Variation per model: one tree, a whole forest': 'Variación por modelo: un árbol, un bosque entero', 'Bigger worlds that stay smooth on phones': 'Mundos más grandes y fluidos en el celular',
        'Plug in your own games, moves and models': 'Conecta tus propios juegos, movimientos y modelos', 'Reference and examples for developers': 'Referencia y ejemplos para desarrolladores',
        'Open source': 'Código abierto', 'Free to use, change and share, also commercially, under the MIT license. Ideas, bug reports and code are welcome.': 'Libre de usar, modificar y compartir, también con fines comerciales, bajo la licencia MIT. Ideas, errores y código son bienvenidos.',
        'View the code': 'Ver el código', 'Suggest an idea': 'Proponer una idea', 'Read the license': 'Leer la licencia',
        // Scenes, grounds and new models
        'Grass': 'Césped', 'Sand': 'Arena', 'Road': 'Calle', 'Water': 'Agua',
        'Wood': 'Madera', 'Street': 'Calle', 'Home': 'Casa', 'Scenes': 'Escenas',
        'Shop': 'Tienda', 'Shutter': 'Cortina metálica', 'Arch': 'Arco', 'Stairs': 'Escalera',
        'Railing': 'Barandal', 'Bridge': 'Puente', 'Birch': 'Abedul', 'Log': 'Tronco',
        'Street Lamp': 'Farola', 'Vending': 'Máquina de bebidas', 'Mailbox': 'Buzón', 'Kiosk': 'Puesto',
        'Tires': 'Llantas', 'Table': 'Mesa', 'Sofa': 'Sofá', 'Bed': 'Cama',
        'Shelf': 'Estante', 'Desk': 'Escritorio', 'Plant': 'Planta', 'Floor Lamp': 'Lámpara de pie',
        'TV': 'TV', 'Tank': 'Tanque', 'Container': 'Contenedor', 'Pallet': 'Tarima',
        'Pipes': 'Tuberías', 'Ladder': 'Escalera de mano', 'Campfire': 'Fogata', 'Arcade': 'Maquinita',
        'Film Light': 'Luz de cine', 'Film Camera': 'Cámara de cine', 'Desert Camp': 'Campamento en el desierto', 'Harbor': 'Puerto',
        'Loft': 'Loft', 'Desert Rally': 'Rally del desierto', 'Shops, trees and a fountain. The goal waits by the north side.': 'Tiendas, árboles y una fuente. La meta espera al norte.', 'A pond, a bridge and two goals in opposite corners.': 'Un estanque, un puente y dos metas en esquinas opuestas.',
        'Two terraces and one narrow bridge over the pool.': 'Dos terrazas y un puente estrecho sobre la alberca.', 'One wall between the forest and the city. Find the way through.': 'Un muro entre el bosque y la ciudad. Encuentra el paso.', 'Cross the oasis and warm up by the fire.': 'Cruza el oasis y caliéntate junto al fuego.', 'Containers on one side, water on the other. Walk out on the pier.': 'Contenedores de un lado, agua del otro. Camina por el muelle.',
        'Two rooms, one doorway. Who left the lamp on?': 'Dos cuartos y un solo paso. ¿Quién dejó la lámpara encendida?', 'A street circuit between towers, with tight corners.': 'Un circuito urbano entre torres, con curvas cerradas.', 'Loose sand, tall rocks and one long loop.': 'Arena suelta, rocas altas y una vuelta larga.', 'Scene creator': 'Creador de escenas',
        'Direct mannequins, shots and video': 'Dirige maniquíes, tomas y video', 'Where you direct: mannequins, shots and video': 'Donde diriges: maniquíes, tomas y video', 'Nine games, one of them a movie set, and four studios': 'Nueve juegos, uno de ellos un set de cine, y cuatro estudios', 'Scenes from a video: people become mannequins, cuts become shots': 'Escenas desde un video: las personas pasan a maniquíes y los cortes a tomas',
        'Scenes that follow a moving camera, and hands and faces': 'Escenas que siguen una cámara en movimiento, y manos y caras', '. Six connected modules: what you make in one appears in the others, and all of it ends up in the game.': '. Seis módulos conectados: lo que creas en uno aparece en los demás, y todo termina en el juego.', 'Meeting on the stairs': 'Encuentro en la escalera', 'Street chase': 'Persecución en la calle',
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

    const KEY = 'ag_lang';
    let lang = 'en';
    try {
        const asked = new URLSearchParams(location.search).get('lang') || localStorage.getItem(KEY);
        if (asked === 'es') lang = 'es';
    } catch (e) { /* storage blocked: stay in English */ }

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
        const next = t(english);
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
