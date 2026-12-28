/* NAVEGANTE — idioma. La app está escrita en castellano; en inglés se traduce en pantalla. */
(function () {
  'use strict';
  let cfg = {}; try { cfg = JSON.parse(localStorage.getItem('nav-cfg') || '{}'); } catch (e) {}
  const LANG = cfg.lang || ((navigator.language || 'es').toLowerCase().startsWith('es') ? 'es' : 'en');
  window.NAV_LANG = LANG;
  document.documentElement.lang = LANG;
  if (LANG !== 'en') return;

  // Frases completas
  const D = {
    // Modos y barra
    'Recce': 'Recce', 'Enlace': 'Liaison', 'Stage': 'Stage', 'Navegante': 'Navegante', 'Simulación': 'Simulation', 'Salir': 'Exit',
    'Sin GPS': 'No GPS', 'Simulado': 'Simulated', 'tocá': 'tap', 'Sin horarios': 'No times',
    // Pantallas y pestañas
    'Libro': 'Roadbook', 'Mapa': 'Map', 'Parciales': 'Splits', 'Horario': 'Time', 'Horarios': 'Times', 'Promedio': 'Average', 'Delta': 'Delta', 'Cuenta': 'Countdown',
    'Velocidad': 'Speed', 'Faltan': 'Time left', 'Km': 'Km', 'Reloj': 'Clock', 'Trip': 'Trip', 'Vacía': 'Empty', 'Libro y mapa': 'Roadbook and map',
    // Recce
    'Total km': 'Total km', 'Parcial km': 'Split km', 'Parcial detenido': 'Split stopped', 'Parcial': 'Split', 'Cronómetro': 'Stopwatch', 'Cronómetro · tocá': 'Stopwatch · tap',
    'Tocá para parar': 'Tap to stop', 'Mantené para poner en 0': 'Hold to reset', 'Grabar camino': 'Record road', 'Terminar': 'Finish',
    'Seguir': 'Follow', 'Invertir': 'Invert', 'Todavía no cargaste el libro de ruta.': "You haven't loaded the roadbook yet.", 'Elegir el PDF': 'Choose the PDF',
    'Marcar largada': 'Mark start', 'Marcar parcial': 'Mark split', 'Marcar llegada': 'Mark finish',
    'Marcada · mantené para borrar': 'Marked · hold to delete', 'Sin marcar · se usa la del KMZ': 'Not marked · using the KMZ one', 'Ninguno todavía': 'None yet',
    'Esperando estar sobre el tramo (GPS)': 'Waiting to be on the stage (GPS)', 'Esperando estar sobre el tramo': 'Waiting to be on the stage',
    'Elegí un tramo (PE) con las flechas de arriba': 'Choose a stage (SS) with the arrows above', 'Este tramo no tiene trazado en el KMZ': 'This stage has no track in the KMZ',
    'La largada, unos metros después del cartel. La llegada, unos metros antes. También podés mantener apretado el mapa sobre el tramo.': 'Start: a few metres after the sign. Finish: a few metres before it. You can also press and hold the map on the stage.',
    'En este punto del tramo': 'At this point of the stage', 'Largada acá': 'Start here', 'Llegada acá': 'Finish here', 'Parcial acá': 'Split here', 'Cancelar': 'Cancel',
    'Desde acá corre el reloj': 'The clock starts here', 'Acá se para el reloj': 'The clock stops here', 'Referencia para comparar': 'Reference to compare', 'No marcar nada': "Don't mark anything",
    'Acá': 'Here', 'Largada': 'Start', 'Llegada': 'Finish', 'Fin': 'End', 'Norte': 'North', 'Satélite': 'Satellite', 'Caminos': 'Roads', 'Ver todo': 'Show all',
    // Enlace
    'Hora de carrera': 'Race time', 'Entrar a las': 'Check in at', 'Tocá para cargar un horario': 'Tap to add a time', 'Cargá un horario': 'Add a time', 'Tocá Horarios abajo': 'Tap Times below',
    'Último minuto': 'Last minute', '¡Tu minuto!': 'Your minute!', 'Pasó tu minuto': 'Your minute has passed', 'Hora': 'Time', 'Llegás': 'Arrival', 'En promedio': 'On average',
    'Adelantado': 'Early', 'Atrasado': 'Late', 'Adelantado · aflojá': 'Early · slow down', 'Atrasado · apurá': 'Late · speed up', 'Recorrido': 'Covered', 'Necesario': 'Needed',
    'Llegaste': 'Arrived', 'En el CH': 'At the TC', 'Salís en': 'Out in', 'Esperá tu minuto en el horario': 'Wait for your minute', 'El promedio arranca a la hora de salida': 'The average starts at the out time',
    'Cargá la salida y el promedio en este horario (Horarios → Editar)': 'Add the out time and average to this time (Times → Edit)', 'Cargá un horario con salida y promedio': 'Add a time with out time and average',
    'Todavía no saliste': "You haven't left yet", 'Mantené apretado para corregir los km recorridos': 'Press and hold to correct the km covered', 'Km recorridos desde la salida': 'Km covered since the out time',
    'Nombre': 'Name', 'Salida': 'Out time', 'Otorgado': 'Target time', 'Promedio km/h': 'Average km/h', 'Mostrarlo en pantalla al cargarlo': 'Show it on screen when added',
    'Cargar horario': 'Add time', 'Guardar cambios': 'Save changes', 'Cerrar': 'Close', 'Editar': 'Edit', 'Quitar': 'Remove', 'en pantalla': 'on screen',
    'Todavía no cargaste horarios.': "You haven't added any times yet.", 'Con salida y otorgado, la hora de entrada se calcula sola': 'With out time and target time, the check-in time is calculated',
    'Poné la hora de entrada, por ejemplo 11:27': 'Enter the check-in time, for example 11:27', '¿Quitar este horario?': 'Remove this time?',
    'Trip 1 · tocá = 0': 'Trip 1 · tap = 0', 'Trip 2 · mantené': 'Trip 2 · hold', 'Mantené apretado para poner Trip 2 en cero': 'Press and hold to reset Trip 2', 'Trips en pausa': 'Trips paused', 'Trips andando': 'Trips running',
    'Hasta el horario cargado': 'Until the time you added', 'Hora con segundos, grande': 'Big time with seconds', 'El horario que cargaste': 'The time you added',
    'Adelantado o atrasado contra el promedio': 'Early or late against the average', 'El PDF de la organización': "The organiser's PDF", 'Libro de ruta': 'Roadbook',
    'Pie del mapa': 'Map footer', 'Hora, llegada estimada y promedio': 'Time, estimated arrival and average', 'Cuenta regresiva': 'Countdown',
    // Stage
    'Pasadas': 'Runs', 'Primera pasada': 'First run', 'Primera pasada guardada': 'First run saved', 'Se guarda como referencia': 'Saved as reference', 'Más rápido': 'Faster', 'Más lento': 'Slower',
    'Pasaste la largada marcada': 'You passed the marked start', 'Tiempo': 'Time', 'Dif.': 'Diff.', 'Pasada': 'Run', 'la mejor': 'the best', 'referencia': 'reference', 'ahora': 'now', 'recién': 'just now',
    'Lleg.': 'Fin.', 'Borrar': 'Delete', 'Todavía no hay pasadas en este tramo.': 'No runs on this stage yet.', 'Los parciales se marcan en el reconocimiento.': 'Splits are marked during the recce.',
    'La largada, la llegada y los parciales se marcan en Recce, en la pantalla Parciales.': 'Start, finish and splits are marked in Recce, on the Splits screen.',
    'Cancelar la pasada en curso': 'Cancel the current run', 'Largada donde estoy': 'Start where I am', 'Llegada donde estoy': 'Finish where I am', 'Borrar parciales': 'Delete splits',
    'Volver a largada y llegada del KMZ': 'Back to the KMZ start and finish', 'Verde o rojo contra la referencia': 'Green or red against the reference', 'Parciales del tramo': 'Stage splits',
    'Diferencia en cada punto': 'Difference at each point', 'Pasada cancelada': 'Run cancelled', 'Largada marcada': 'Start marked', 'Llegada marcada': 'Finish marked', 'Parcial borrado': 'Split deleted',
    'Parciales borrados': 'Splits deleted', 'Largada y llegada vuelven a las del KMZ': 'Start and finish go back to the KMZ ones', 'Largada borrada: vuelve a la del KMZ': 'Start deleted: back to the KMZ one',
    'Llegada borrada: vuelve a la del KMZ': 'Finish deleted: back to the KMZ one', '¿Borrar esta pasada? No se puede deshacer.': 'Delete this run? This cannot be undone.',
    '¿Borrar los parciales de este tramo?': 'Delete the splits of this stage?', 'Hasta 8 parciales por tramo': 'Up to 8 splits per stage', 'Elegí un tramo': 'Choose a stage',
    'Elegí un tramo con las flechas': 'Choose a stage with the arrows', 'Elegí un tramo con trazado': 'Choose a stage with a track', 'El KMZ no trae tramos con trazado': 'The KMZ has no stages with a track',
    'Mantené apretado más cerca de un tramo': 'Press and hold closer to a stage', 'Tenés que estar sobre el tramo, con GPS': 'You need to be on the stage, with GPS',
    'Tenés que estar sobre el trazado del tramo, con GPS': 'You need to be on the stage track, with GPS', 'La largada tiene que estar antes de la llegada': 'The start must be before the finish',
    'La llegada tiene que estar después de la largada': 'The finish must be after the start', 'El parcial tiene que estar entre la largada y la llegada': 'The split must be between the start and the finish',
    'Ojo: las pasadas guardadas se midieron con la largada y llegada anteriores': 'Careful: saved runs were timed with the previous start and finish', 'Parcial 1 marcado': 'Split 1 marked', 'Parciales en cero': 'Splits reset',
    'Stage: comparar contra': 'Stage: compare against', 'La mejor pasada': 'The best run', 'La primera pasada': 'The first run', 'Todavía no hay pasadas: la primera queda como referencia.': 'No runs yet: the first one becomes the reference.',
    // Dividir y personalizar
    'Dividir esta pantalla con…': 'Split this screen with…', 'Sin dividir': 'No split', 'Vuelve a ocupar toda la pantalla': 'Uses the whole screen again', 'Comparte la pantalla': 'Shares the screen',
    'Abajo, en la mitad de la pantalla': 'At the bottom, half the screen', 'Marcar largada, llegada y parciales': 'Mark start, finish and splits',
    'Personalizar': 'Customise', 'Personalizar la pantalla': 'Customise the screen', '+ Pantalla': '+ Screen', '− Pantalla': '− Screen', 'Original': 'Original', 'Listo': 'Done', 'Agregar dato': 'Add item',
    'Pantalla vacía. Tocá el lápiz para armarla.': 'Empty screen. Tap the pencil to set it up.', 'Hasta 5 pantallas por modo': 'Up to 5 screens per mode', 'Tiene que quedar al menos una pantalla': 'At least one screen must remain',
    '¿Quitar esta pantalla y sus datos?': 'Remove this screen and its items?', '¿Volver las pantallas de este modo al diseño original?': "Reset this mode's screens to the original layout?",
    'X saca · la letra cambia el tamaño · ≡ arrastra · deslizá para ver las otras pantallas': 'X removes · the letter changes the size · ≡ drags · swipe to see the other screens',
    'Todos los datos ya están en alguna pantalla. Sacá uno de otra pantalla para traerlo acá.': 'All items are already on a screen. Remove one from another screen to bring it here.',
    'Con tu posición': 'With your position', 'Tocá = 0': 'Tap = 0', 'Mantené = 0': 'Hold = 0', 'km/h del GPS': 'GPS km/h', 'Hora oficial grande': 'Big official time', 'Km del sector': 'Sector km',
    'Hasta el próximo CH': 'To the next TC', 'Tiempo para el sector': 'Time for the sector', 'Hora de presentación': 'Check-in time', 'Hora del último control': 'Time of the last control',
    'Por km, figura o a mano': 'By km, note or manual', 'Adelanto, atraso y promedios': 'Early, late and averages', 'Faltan km': 'Km to go', 'Recorridos': 'Covered', 'Último CH': 'Last TC', 'Próximo CH': 'Next TC',
    // Menú y ajustes
    'Ajustes': 'Settings', 'Archivos': 'Files', 'Carrera': 'Race', 'KMZ': 'KMZ', 'Cargar KMZ': 'Load KMZ', 'Cargar': 'Load', 'Sin cargar': 'Not loaded', 'Cargar el ejemplo': 'Load the example',
    'Probar con un ejemplo': 'Try an example', 'Ejemplo inventado': 'Made-up example', 'Mapa sin señal': 'Offline map', 'Bajar': 'Download', 'Bajá los caminos alrededor del recorrido, con wifi': 'Download the roads around the route, on wifi',
    'Caminos de los enlaces': 'Liaison roads', 'Buscar': 'Search', 'Aparecen al cargar la carrera': 'They appear when you load the race', 'Itinerario': 'Itinerary', 'Tiempos': 'Times',
    'Borrar tiempos': 'Delete times', 'Borrar la carrera': 'Delete the race', 'Ver el carnet': 'Time card', 'Carnet': 'Time card', 'Simular el sector actual': 'Simulate the current sector',
    'Reloj oficial': 'Official clock', 'Hora del teléfono': 'Phone time', 'Ahora son :00': "It's :00 now", 'Sin corrección': 'No correction',
    'Tocá el botón justo cuando el reloj de la carrera marca segundo 00.': 'Tap the button right when the race clock shows second 00.',
    'Avisos sonoros': 'Sound alerts', 'Avisos automáticos': 'Automatic alerts', 'Minutos antes de cada CH y de cada largada, separados por coma. Los últimos 5 segundos suenan siempre.': 'Minutes before each TC and each start, separated by commas. The last 5 seconds always beep.',
    'Calibración del odómetro': 'Odometer calibration', 'Máxima en recce (km/h)': 'Recce maximum (km/h)', 'Máxima en enlace (km/h)': 'Liaison maximum (km/h)', 'Parciales cada (km)': 'Splits every (km)',
    'Minutos entre el CH y la largada del tramo': 'Minutes between the TC and the stage start', 'Minutos que salís detrás del 1er auto': 'Minutes you start after the first car', 'Pasar solo al sector siguiente': 'Go to the next sector automatically',
    'Recce: cómo ver libro y mapa': 'Recce: how to see roadbook and map', 'Enlace: pantallas': 'Liaison: screens', 'Stage: pantallas': 'Stage: screens', 'Una por vez (deslizar)': 'One at a time (swipe)',
    'Alternar solo': 'Rotate automatically', 'Todas juntas': 'All together', 'Alternar cada': 'Rotate every', '3 segundos': '3 seconds', '5 segundos': '5 seconds', '8 segundos': '8 seconds', '12 segundos': '12 seconds',
    'Idioma': 'Language', 'Español': 'Español', 'English': 'English',
    'Si el libro de ruta se puede leer, se arma solo. Poné la hora de salida en el primer sector de cada sección; el resto se calcula. Tocá un sector para corregirlo.': 'If the roadbook can be read, it is built automatically. Enter the out time of the first sector of each section; the rest is calculated. Tap a sector to correct it.',
    'Cargá el KMZ de la carrera y el libro de ruta. Quedan guardados en este dispositivo.': 'Load the race KMZ and the roadbook. They stay saved on this device.',
    'Otros trazados del KMZ, fuera del itinerario:': 'Other KMZ tracks, outside the itinerary:', 'Tipo': 'Type', 'Tramo': 'Stage', 'No usar': "Don't use", 'Km oficiales': 'Official km',
    'Página del libro': 'Roadbook page', 'Ir a este sector': 'Go to this sector', 'Subir': 'Move up', 'Invertir sentido': 'Reverse direction', 'Duplicar': 'Duplicate', 'Borrar sus tiempos': 'Delete its times',
    'Se puede presentar antes sin penalizar': 'Early check-in allowed without penalty', 'Tiempo otorgado (min o h:mm)': 'Target time (min or h:mm)',
    // Calculadora, alarmas y carnet
    'Alarmas': 'Alarms', 'Agregar alarma': 'Add alarm', 'Alarma a esa hora': 'Alarm at that time', 'Alarma dentro de ese tiempo': 'Alarm after that time', 'Aviso previo': 'Advance warning',
    'Sin aviso previo': 'No advance warning', '1 min antes': '1 min before', '2 min antes': '2 min before', '5 min antes': '5 min before', '10 min antes': '10 min before', '15 min antes': '15 min before',
    'Las alarmas suenan con la app abierta y la pantalla encendida.': 'Alarms ring with the app open and the screen on.', 'No hay alarmas.': 'No alarms.', 'Ya sonó': 'Already rang', 'Es la hora': "It's time",
    'Apagar': 'Turn off', 'Repetir en 1 minuto': 'Repeat in 1 minute', 'Falta la hora de la alarma': 'The alarm time is missing', 'Primero escribí un tiempo': 'Enter a time first',
    'Usar hora actual': 'Use current time', 'Usar el sector actual': 'Use the current sector', 'Anotar hora': 'Note time', 'Copiar': 'Copy', 'Probar y limpiar': 'Test and clear',
    'Km, tiempo y promedio': 'Km, time and average', 'Completá dos y sale el tercero.': 'Fill in two and the third is calculated.', 'horas': 'hours', 'min': 'min', 'seg': 'sec',
    'Tiempo: 35 = minutos, 1:10 = horas y minutos, 0:35:20 con segundos.': 'Time: 35 = minutes, 1:10 = hours and minutes, 0:35:20 with seconds.',
    'Penalización en controles': 'Control penalties', 'Sin penalización': 'No penalty', 'Copiado: pegalo en WhatsApp o en una planilla': 'Copied: paste it into WhatsApp or a spreadsheet', 'No se pudo copiar': "Couldn't copy",
    'Penalización según el Reglamento Deportivo del Rally Argentino 2026, art. 44.2.10: tarde, 10 segundos por minuto; antes, 1 minuto por minuto. Más de 30 minutos de atraso entre dos controles o acumulados en la sección es abandono (art. 45.1). Vale siempre lo que escribe el oficial en tu carnet.': 'Penalties under the 2026 Rally Argentino Sporting Regulations, art. 44.2.10: late, 10 seconds per minute; early, 1 minute per minute. More than 30 minutes late between two controls or accumulated in the section is retirement (art. 45.1). What the marshal writes on your time card always prevails.',
    'Demora': 'Delay', '+1 min': '+1 min', '+5 min': '+5 min', 'Hace falta el libro de ruta.': 'The roadbook is needed.', 'Tocá Parcial abajo para marcar el primero.': 'Tap Split below to mark the first one.',
    'Por km': 'By km', 'Por figura': 'By note', 'A mano': 'Manual', 'Ideal': 'Ideal', 'Real': 'Actual', 'Sin datos': 'No data', 'Reagrupamiento': 'Regroup',
    // Avisos y preguntas
    'Esperando el GPS': 'Waiting for GPS', 'Falta permiso de ubicación: tocá "Sin GPS" arriba para pedirlo otra vez': 'Location permission missing: tap "No GPS" above to ask again',
    'Abriendo el PDF…': 'Opening the PDF…', 'No encontré ningún trazado en el archivo': "I didn't find any track in the file", 'El KMZ no trae un KML adentro': 'The KMZ has no KML inside',
    'No pude abrir el ejemplo': "Couldn't open the example", 'Ejemplo cargado. Tocá Menú → Simular para verlo andar.': 'Example loaded. Tap Menu → Simulate to see it run.',
    'El ejemplo reemplaza la carrera cargada. ¿Seguir?': 'The example replaces the loaded race. Continue?', 'El libro se puede ver, pero no pude leer el itinerario. Cargá los tiempos a mano.': "The roadbook can be viewed, but I couldn't read the itinerary. Enter the times by hand.",
    'Ya hay tiempos tomados. Al cargar otro KMZ se borran. ¿Seguir?': 'There are times recorded. Loading another KMZ deletes them. Continue?', 'Ya hay tiempos tomados. Si armo el itinerario desde el libro se borran. ¿Seguir?': 'There are times recorded. Building the itinerary from the roadbook deletes them. Continue?',
    '¿Borrar todos los tiempos tomados? No se puede deshacer.': 'Delete all recorded times? This cannot be undone.', '¿Borrar la carrera, el libro de ruta y los tiempos? No se puede deshacer.': 'Delete the race, the roadbook and the times? This cannot be undone.',
    'Necesitás internet para bajar el mapa': 'You need internet to download the map', 'Listo: el mapa de caminos funciona sin señal (satélite no)': 'Done: the road map works offline (satellite does not)', 'Quedó incompleto, probá de nuevo con mejor señal': 'Incomplete, try again with a better signal',
    'Grabación muy corta, no se guardó': 'Recording too short, not saved', 'Camino guardado para la carrera': 'Road saved for the race', 'Elegí un enlace: el tramo ya viene en el KMZ': 'Choose a liaison: the stage is already in the KMZ',
    'Primero terminá la grabación del camino': 'Finish recording the road first', 'Ya está tomado. Mantené apretado para borrarlo': 'Already taken. Press and hold to delete it', 'No hay una figura cerca. Mantené apretado para escribir el km': 'No note nearby. Press and hold to type the km',
    'Km del libro de ruta en el lugar donde estás ahora': 'Roadbook km where you are now', 'Ir a la página del PDF': 'Go to PDF page', 'Escribí 35 o 1:10': 'Type 35 or 1:10', 'Escribí la hora así: 09:53': 'Type the time like this: 09:53',
    'Escribí minutos (35) u horas (1:10)': 'Type minutes (35) or hours (1:10)', 'Tiempo otorgado (35 = minutos, 1:10 = horas)': 'Target time (35 = minutes, 1:10 = hours)', 'Hora de largada (hh:mm)': 'Start time (hh:mm)',
    'Hora del último control (hh:mm)': 'Time of the last control (hh:mm)', 'Hora del próximo control (hh:mm)': 'Time of the next control (hh:mm)',
    'Modo carrera: el reloj corre al cruzar la largada': 'Race mode: the clock runs when you cross the start', 'Reconocimiento: marcá largada, parciales y llegada': 'Recce: mark start, splits and finish',
    'Andá al tramo: con GPS sobre el trazado se habilitan los botones': 'Go to the stage: with GPS on the track the buttons are enabled', 'Marcá la largada unos metros después del cartel': 'Mark the start a few metres after the sign',
    'Marcá los parciales y la llegada unos metros antes del cartel': 'Mark the splits and the finish a few metres before the sign', 'Listo. Podés corregir cualquier punto': 'Done. You can correct any point',
    'Este dispositivo no puede mostrar el mapa.': 'This device cannot show the map.', 'Falta': 'Missing', 'Marcada': 'Marked', 'Mañana': 'Tomorrow',
    // Atributos
    'Abrir carrera y ajustes': 'Open race and settings', 'Achicar': 'Zoom out', 'Agrandar': 'Zoom in', 'Borrar un número': 'Delete a digit', 'Calculadora de tiempos y alarmas': 'Time calculator and alarms',
    'Cambiar entre pantalla de noche y de sol': 'Switch between night and day screen', 'Minutos de aviso antes de cada control': 'Warning minutes before each control', 'Modo': 'Mode', 'Mover la división': 'Move the divider',
    'Pantallas': 'Screens', 'Pausar los trips': 'Pause the trips', 'Personalizar esta pantalla': 'Customise this screen', 'Página anterior': 'Previous page', 'Página siguiente': 'Next page', 'Restar': 'Subtract',
    'Restar 10 metros': 'Subtract 10 metres', 'Restar un minuto': 'Subtract one minute', 'Resultado': 'Result', 'Sector anterior': 'Previous sector', 'Sector siguiente': 'Next sector', 'Seguir mi posición': 'Follow my position',
    'Sumar': 'Add', 'Sumar 10 metros': 'Add 10 metres', 'Dividir esta pantalla': 'Split this screen', '25 o 1:10': '25 or 1:10', 'Sumar un minuto': 'Add one minute'
  };
  // Frases con datos adentro
  const R = [
    [/^Entrar a (.+) a las$/, 'Check in at $1 at'],
    [/^Pantalla (\d+) de (\d+)$/, 'Screen $1 of $2'],
    [/^Leyendo el libro de ruta: (\d+) de (\d+)$/, 'Reading the roadbook: $1 of $2'],
    [/^en (\d[\d.,]* ?k?m)$/, 'in $1'],
    [/^(\d+) parciales?$/, (m, n) => n + (n === '1' ? ' split' : ' splits')],
    [/^Faltan (.+) para tu minuto\. Presentarte ahora penaliza\. ¿Hacer check-in igual\?$/, '$1 until your minute. Checking in now is penalised. Check in anyway?'],
    [/^Grabaste (.+) km y el oficial es (.+) km\. ¿Guardarlo igual\?$/, 'You recorded $1 km and the official is $2 km. Save it anyway?'],
    [/^(\d+) de (\d+) coinciden con el km oficial(.*)$/, '$1 of $2 match the official km$3']
  ];
  // Pedazos
  const F = [
    [' · queda sobre el camino, a ', ' · snapped to the road, '], [' de donde tocaste', ' from where you tapped'], [' desde la largada del KMZ', ' from the KMZ start'], [' desde la largada', ' from the start'],
    [' · mantené para borrar el más cercano', ' · hold to delete the nearest'], ['El reloj arranca al cruzar la largada · a ', 'The clock starts when you cross the start · '],
    ['Reconocimiento · ', 'Recce · '], [' · Pasada ', ' · Run '], ['Pasada ', 'Run '], [' · Llegada', ' · Finish'], [' · en este punto', ' · at this point'], [' · salís en', ' · out in'],
    [' en km ', ' at km '], [' parciales · ', ' splits · '], [' parcial · ', ' split · '], [' · la mejor', ' · best'], [' · recién', ' · just now'], [' · ahora', ' · now'], [' · referencia', ' · reference'],
    ['PARCIAL ', 'SPLIT '], ['Parcial ', 'Split '], ['Pasadas · ', 'Runs · '], ['vs mejor', 'vs best'], ['vs 1ª pasada', 'vs 1st run'], [' · primera pasada', ' · first run'], ['  (no oficial)', '  (unofficial)'],
    ['Largó ', 'Started '], ['Largada ', 'Start '], ['Salida ', 'Out '], ['Sale ', 'Out '], ['Guardado ', 'Saved '], ['Grabando el camino de ', 'Recording the road of '],
    ['Borrados los tiempos de ', 'Times deleted for '], ['Leyendo el libro de ruta: ', 'Reading the roadbook: '], ['Itinerario armado desde el libro: ', 'Itinerary built from the roadbook: '],
    [' tramos y ', ' stages and '], [' enlaces', ' liaisons'], [' sectores', ' sectors'], [' aproximados', ' approximate'], ['Alarma a las ', 'Alarm at '], ['Pasó la alarma de las ', 'Missed alarm at '],
    ['Figura ', 'Note '], ['Fuera del camino · ', 'Off the road · '], ['Presentado ', 'Checked in '], [' · penaliza ', ' · penalty '], [' · sin penalización', ' · no penalty'], ['Corrección: ', 'Correction: '],
    ['Bajando ', 'Downloading '], ['Buscando ', 'Searching '], ['No pude leer el archivo. ', "Couldn't read the file. "], ['No pude leer lo guardado: ', "Couldn't read saved data: "], ['No se pudo guardar: ', "Couldn't save: "],
    ['Hora que escribió el oficial en ', 'Time written by the marshal at '], [' (hh:mm). Vacío para borrar', ' (hh:mm). Empty to clear'], ['Mañana · ', 'Tomorrow · '], ['Avisa ', 'Warns '], [' min antes', ' min before'],
    ['Faltan ', 'Left '], [' en ', ' in '], ['Entrar a ', 'Check in at '], ['Navegante ', 'Navegante '], [' · camino aproximado', ' · approximate road'], [' · falta el tiempo otorgado', ' · target time missing'],
    [' · falta la hora de salida', ' · out time missing'], [' · sin camino, por odómetro', ' · no road, by odometer'], ['sin mapa', 'no map'], ['mapa ', 'map '], ['Marcada · ', 'Marked · '], ['Sin marcar · ', 'Not marked · '],
    ['Más rápido', 'Faster'], ['Más lento', 'Slower'], ['Último minuto', 'Last minute'], ['Llegaste', 'Arrived']
  ];
  const tr = t => {
    const a = t.trim(); if (!a || !/[A-Za-zÁÉÍÓÚáéíóúñÑ¿¡]/.test(a)) return t;
    let o = D[a];
    if (o == null) for (const [re, rep] of R) if (re.test(a)) { o = a.replace(re, rep); break; }
    if (o == null) { let x = a; for (const [es, en] of F) if (x.includes(es)) x = x.split(es).join(en); if (x !== a) o = x; }
    return o == null ? t : t.replace(a, o);
  };
  window.T = tr;
  const ATR = ['aria-label', 'placeholder', 'title'];
  const nodo = n => {
    if (n.nodeType === 3) { const v = tr(n.data); if (v !== n.data) n.data = v; return; }
    if (n.nodeType !== 1 || n.tagName === 'SCRIPT' || n.tagName === 'STYLE' || n.tagName === 'CANVAS') return;
    for (const k of ATR) { const v = n.getAttribute(k); if (v) { const w = tr(v); if (w !== v) n.setAttribute(k, w); } }
    if (n.tagName === 'INPUT' && (n.type === 'button' || n.type === 'submit') && n.value) n.value = tr(n.value);
    for (const c of n.childNodes) nodo(c);
  };
  for (const f of ['alert', 'confirm', 'prompt']) { const o = window[f].bind(window); window[f] = (m, ...r) => o(typeof m === 'string' ? tr(m) : m, ...r); }
  const ini = () => {
    document.title = 'Navegante'; nodo(document.body);
    new MutationObserver(ms => { for (const m of ms) { if (m.type === 'characterData') nodo(m.target); else if (m.type === 'attributes') nodo(m.target); else m.addedNodes.forEach(nodo); } })
      .observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATR });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ini); else ini();
})();
