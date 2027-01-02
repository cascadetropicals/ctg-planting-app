// English / Spanish. Default Spanish. Only exact strings in ES are translated; everything else
// (tab names Incoming/Plugs/Finished/2in/Addition, view names, plant data, Forecast #, QCell, sizes...) stays as is.
let lang = 'es';
try { const v = localStorage.getItem('ctg_lang'); if (v === 'en' || v === 'es') lang = v; } catch (e) { /* ignore */ }
export const getLang = () => lang;
export function setLang(l) { lang = l === 'en' ? 'en' : 'es'; try { localStorage.setItem('ctg_lang', lang); } catch (e) { /* ignore */ } document.documentElement.lang = lang; }

const ES = {
  // chrome
  'Saved': 'Guardado', 'Saving…': 'Guardando…', 'Offline – will send later': 'Sin conexión – se enviará después', 'Problem – tap to retry': 'Problema – toca para reintentar',
  'Search': 'Buscar', 'Refresh': 'Actualizar', 'Clear': 'Borrar', 'Back': 'Atrás', 'Close': 'Cerrar', 'User menu': 'Menú de usuario', 'Views': 'Vistas',
  'Loading…': 'Cargando…', 'Loading data…': 'Cargando datos…', 'Sending…': 'Enviando…', 'Nothing here': 'No hay nada aquí', 'No items match this view right now.': 'Ahora no hay elementos en esta vista.',
  'Select an item': 'Selecciona un elemento', 'Details and actions appear here.': 'Aquí aparecen los detalles y las acciones.',
  'Select incoming vendor': 'Selecciona el proveedor de Incoming', 'Choose a vendor in the list above.': 'Elige un proveedor en la lista de arriba.',
  'Details': 'Detalles', 'What to plant': 'Qué plantar', 'Container': 'Contenedor', 'When': 'Cuándo', 'Source': 'Origen', 'Other': 'Otros', 'Goal (plants)': 'Meta (plantas)', 'Flats': 'Bandejas', 'Plant date': 'Fecha de siembra', 'Actual plant date': 'Fecha real de siembra', 'More actions': 'Más acciones', 'More fields': 'Más campos', 'Watch video': 'Ver video',
  'Add a finished planting record': 'Agregar un registro de Finished planting', 'New finished planting': 'Nuevo Finished planting',
  'Record plants you planted that are not on the list.': 'Registra plantas que plantaste y que no están en la lista.', 'Add record': 'Agregar registro',
  'Yes': 'Sí', 'No': 'No', 'Save': 'Guardar', 'Cancel': 'Cancelar',
  // row tags / actions
  'Planted': 'Plantado', 'Flagged': 'Bandera puesta', 'On planting tab': 'En la pestaña de plantar', 'Label added': 'Etiqueta agregada',
  'Planting': 'Plantar', 'Label printing': 'Imprimir etiqueta', 'Flag': 'Poner bandera', 'Add reason why not planted': 'Agregar motivo: no se plantó',
  'Add photo or screenshot': 'Añadir foto o captura de pantalla', 'Photos': 'Fotos', 'Photo': 'Foto', 'Remove photo': 'Quitar foto', 'You can also paste or drop a screenshot here.': 'También puedes pegar o soltar aquí una captura de pantalla.', 'Could not read this image.': 'No se pudo leer esta imagen.', 'Up to 3 photos.': 'Máximo 3 fotos.',
  'Labels': 'Etiquetas', 'More': 'Más', 'Flagging': 'Banderas', 'Flagging Plugs': 'Poner bandera: plugs', 'Flagging Finished': 'Poner bandera: Finished', 'All': 'Todas', 'Add Labels': 'Agregar etiquetas', 'Add labels': 'Agregar etiquetas', 'Labels added by': 'Etiquetas agregadas por',
  '+ Addition': '+ Adición', '✓ Saved. It shows on Planting Plugs within 30 minutes.': '✓ Guardado. Aparece en Planting Plugs en 30 minutos o menos.', '✓ Saved. It shows on Planting Finished within 15 minutes.': '✓ Guardado. Aparece en Planting Finished en 15 minutos o menos.', 'Add a planting record': 'Agregar un registro de plantado', 'For plants that are not in the list.': 'Para plantas que no están en la lista.',
  'Plugs Addition': 'Adición de plugs', 'Finished Addition': 'Adición de Finished',
  'Plug planting record': 'Registro de plantado de plugs', 'Plug label printing record': 'Registro de etiquetas de plugs', 'Finished planting record': 'Registro de Finished planting',
  'Finished label printing record': 'Registro de etiquetas de Finished', 'Plug planting start': 'Inicio de plantado de plugs', 'Finished planting start': 'Inicio de Finished planting',
  'Incoming audit reason': 'Motivo de auditoría de Incoming', 'Plugs audit reason': 'Motivo de auditoría de plugs', 'Finished audit reason': 'Motivo de auditoría de Finished', 'Label added by': 'Etiqueta agregada por',
  // detail columns
  'Goal': 'Meta', 'Vendor': 'Proveedor', 'Genus': 'Género', 'Variety': 'Variedad', 'Location': 'Ubicación', 'Plant Date': 'Fecha de plantado', 'Ready Date': 'Fecha lista',
  'Qty of flats': 'Cantidad de flats', 'From Contain': 'Contenedor de origen', 'ToContain': 'Contenedor destino', 'Incoming Week': 'Incoming de la semana', 'Plant Week': 'Semana de plantado',
  'Ready Week': 'Semana lista', 'Reason why not planted': 'Motivo por el que no se plantó', 'Reason why not flagged': 'Motivo por el que no se puso bandera', 'Reason why not checked': 'Motivo por el que no se revisó',
  'Assortment': 'Surtido', 'Plug Location': 'Ubicación del plug', 'Location planted': 'Ubicación plantada', 'Qty planted': 'Cantidad plantada', 'Actual Plant Date': 'Fecha real de plantado',
  'Labels inventory qty': 'Etiquetas en inventario', 'Qty not incoming': 'Cantidad sin Incoming', 'Inputs on Order': 'Pedido en camino', 'URC Priority': 'Prioridad URC',
  // forms
  'Plant': 'Planta', 'Size': 'Tamaño', 'Quantity (plugs, not flats)': 'Cantidad (plugs, no flats)', 'Employee': 'Empleado', 'Employee 2': 'Empleado 2',
  'Plant Date': 'Fecha de plantado', 'Ready Date': 'Fecha lista', 'Qty Projected': 'Cantidad proyectada', 'Plug Type': 'Tipo de plug',
  'Plugs used': 'Plugs usados', 'Choose plant': 'Elegir planta', 'Plug Location': 'Ubicación del plug', 'Item code': 'Código de artículo',
  'From': 'Origen', 'Finished size': 'Finished', 'Less': 'Menos', 'More': 'Más', 'Asst': 'Surtido', 'Vendor': 'Proveedor',
  'no Google account set': 'sin cuenta de Google', "What's new": 'Novedades', 'update': 'novedad', 'updates': 'novedades',
  'Please fill: ': 'Por favor completa: ',
  'Last week': 'Semana pasada',
  'Expensive': 'Caro',
  'URC are coming': 'Vienen URC', 'Do you still want to flag our own cuttings?': '¿Aún quieres poner bandera a nuestros propios cortes?', 'No, wait for the URC': 'No, esperar los URC', 'Yes, flag anyway': 'Sí, poner bandera de todos modos', 'Do you still want to plant our own cuttings?': '¿Aún quieres plantar nuestros propios cortes?', 'URC are here': 'Ya hay URC', 'Already planted from URC': 'Ya se plantó con URC', 'No, use the URC': 'No, usar los URC', 'No, go back': 'No, volver', 'Yes, plant anyway': 'Sí, plantar de todos modos',
  'About this list': 'Sobre esta lista',
  // packing slip
  'Packing slip photo': 'Foto de la hoja de empaque', 'since': 'desde', 'Choose vendor…': 'Elegir proveedor…', 'Save packing slip': 'Guardar hoja de empaque', 'Take photo': 'Tomar foto', 'Add another page': 'Agregar otra página', 'Page': 'Página',
  'Could not read the photo. Try again.': 'No se pudo leer la foto. Intenta otra vez.', 'Choose the vendor first.': 'Elige primero el proveedor.', 'Week must be 1 to 53.': 'La semana debe ser de 1 a 53.', 'Sending': 'Enviando', '✓ Packing slip saved': '✓ Hoja de empaque guardada', 'Pages already sent': 'Páginas ya enviadas',
  'Take a picture of every page of the packing slip when you open the boxes.': 'Toma una foto de cada página de la hoja de empaque al abrir las cajas.', 'Vendor': 'Proveedor', 'Arrival week': 'Incoming de la semana',
  // quality photos
  'Quality issue photo': 'Foto de problema de calidad', '📷 Quality issue photo': '📷 Foto de problema de calidad', 'Save photos': 'Guardar fotos', 'Photo': 'Foto', 'Add another photo': 'Agregar otra foto',
  'What is wrong? (optional)': '¿Qué pasa? (opcional)', 'Note': 'Nota', 'Vendor order #': 'Pedido del proveedor #', 'Order number (optional)': 'Número de pedido (opcional)', '✓ Quality photos saved': '✓ Fotos de calidad guardadas', 'Photos already sent': 'Fotos ya enviadas',
  // audit
  'Tap what your feedback is about': 'Toca lo que quieres comentar', 'Whole screen': 'Toda la pantalla', 'Taking a screenshot…': 'Tomando captura de pantalla…', 'Pick something else': 'Elegir otra cosa', 'What is it?': '¿Qué es?',
  'Problem': 'Problema', 'Idea': 'Idea', 'Confusing': 'Confuso', 'What went wrong?': '¿Qué salió mal?', 'What would make this better?': '¿Qué lo haría mejor?', 'What was unclear?': '¿Qué no quedó claro?', 'What happened, or what would you like?': '¿Qué pasó o qué te gustaría?',
  'Choose Problem, Idea or Confusing.': 'Elige Problema, Idea o Confuso.', 'Please write a few words.': 'Escribe unas palabras, por favor.', 'The screenshot is added. Tap ✕ to leave it out.': 'La captura de pantalla está incluida. Toca ✕ para quitarla.',
  'No screenshot this time. You can add a photo.': 'Esta vez no hay captura. Puedes añadir una foto.', 'Top bar': 'Barra de arriba', 'Bottom tabs': 'Pestañas de abajo',
  'Give feedback': 'Dar opinión', 'Open CTG Dash': 'Abrir CTG Dash', 'Quick question': 'Una pregunta rápida', 'Not now': 'Ahora no', 'Next': 'Siguiente', 'Skip': 'Omitir', 'Send': 'Enviar', 'Add a note': 'Agregar una nota', 'Question': 'Pregunta', 'of': 'de',
  'Thank you. This helps us improve the app.': 'Gracias. Esto nos ayuda a mejorar la app.', 'Could not send. Try again.': 'No se pudo enviar. Inténtalo de nuevo.', 'Could not load. Try again.': 'No se pudo cargar. Inténtalo de nuevo.',
  'Is this you?': '¿Eres tú?', 'Signed in as': 'Sesión iniciada como', 'Yes, I am': 'Sí, soy', 'No, switch user': 'No, cambiar de usuario', 'New day: please sign in again.': 'Nuevo día: inicia sesión otra vez.',
  'Devices and names': 'Dispositivos y nombres', 'Last 14 days. Each app open or sign-in is one session. Times are Pacific.': 'Últimos 14 días. Cada apertura de la app o inicio de sesión es una sesión. Horas del Pacífico.', 'More than one name today': 'Más de un nombre hoy',
  'A device used by 2 or more names today. This can be normal on a shared tablet. Check that records have the right name.': 'Un dispositivo usado por 2 o más nombres hoy. Puede ser normal en una tableta compartida. Revisa que los registros tengan el nombre correcto.',
  'No device had more than one name today.': 'Ningún dispositivo tuvo más de un nombre hoy.', 'Device': 'Dispositivo', 'names today': 'nombres hoy', 'Yesterday': 'Ayer', 'session': 'sesión', 'last': 'último', 'not today': 'no hoy', 'usual': 'habitual', 'Today': 'Hoy', '14 days': '14 días', 'sessions': 'sesiones', 'Other devices': 'Otros dispositivos',
  'Nothing here yet.': 'Aún no hay nada.', 'The report needs a connection.': 'El informe necesita conexión.',
  'Audit double submissions': 'Revisar registros dobles', 'Planting records': 'Registros de siembra', 'Plug planting records': 'Registros de siembra de plugs',
  'Exact copies': 'Copias exactas', 'Possible doubles (look only)': 'Posibles dobles (solo mirar)', 'Checking…': 'Revisando…',
  'Same second, plant, quantity and email. The first copy is always kept.': 'Mismo segundo, planta, cantidad y correo. La primera copia siempre se queda.',
  'Same plant and quantity within 30 minutes. These can be real, so they cannot be deleted here.': 'Misma planta y cantidad en 30 minutos. Pueden ser reales, por eso no se pueden borrar aquí.',
  'Keep': 'Se queda', 'Extra copy': 'Copia extra', 'Delete extra copy': 'Borrar copia extra', 'Yes, delete this copy': 'Sí, borrar esta copia', 'Cancel': 'Cancelar',
  'No exact copies found.': 'No hay copias exactas.', 'No possible doubles found.': 'No hay posibles dobles.', 'Row': 'Fila', 'Rescan': 'Revisar de nuevo',
  'Deleted. A copy was saved in the Audit_Deleted tab.': 'Borrado. Se guardó una copia en la pestaña Audit_Deleted.', 'Needs internet': 'Necesita internet',
  'The audit needs a connection.': 'La revisión necesita conexión.', 'minutes apart': 'minutos de diferencia', 'Scanned: last 1,500 rows of each tab': 'Revisado: últimas 1,500 filas de cada pestaña',
  // current users
  'Current users': 'Usuarios actuales', 'This account is already logged in': 'Esta cuenta ya está conectada', 'already logged in on another device today': 'ya conectada en otro dispositivo hoy', 'Continue anyway?': '¿Continuar de todos modos?', 'Yes, continue': 'Sí, continuar', 'No, sign out': 'No, cerrar sesión',
  'No one logged in yet today.': 'Nadie ha iniciado sesión hoy.', 'you': 'tú', 'Logged in': 'Conectado', 'last seen': 'visto', 'Same account logged in on more than one device': 'La misma cuenta está conectada en más de un dispositivo',
  '⚠ This account is logged in on more than one device': '⚠ Esta cuenta está conectada en más de un dispositivo', 'tap to see': 'toca para ver',
  // Empieza + alerts
  'not yet today': 'aún no hoy', 'Starting work?': '¿Empiezas a trabajar?', 'Back from lunch?': '¿Regresaste del almuerzo?',
  'Tap Empieza now to start your day, so your work time is recorded correctly.': 'Toca Empieza ahora para comenzar tu día y que tu tiempo de trabajo se registre bien.',
  'Tap Empieza now, so your work time is recorded correctly.': 'Toca Empieza ahora para que tu tiempo de trabajo se registre bien.',
  'Plugs – Empieza': 'Plugs – Empieza', 'Finished – Empieza': 'Finished – Empieza',
  'Not yet – remind me in 10 min': 'Todavía no – recuérdamelo en 10 min', 'Not back yet – remind me in 10 min': 'Aún no vuelvo – recuérdamelo en 10 min',
  'Empieza – start work': 'Empieza – empezar a trabajar', 'Tap this every time you start again: morning, after break, lunch, pulling or other work. It is saved right away with your name.': 'Toca esto cada vez que empieces de nuevo: mañana, después del descanso, almuerzo, sacar pedidos u otro trabajo. Se guarda al instante con tu nombre.',
  'Yes, submit again': 'Sí, enviar otra vez', 'Labels sent': 'Etiquetas enviadas', 'wk': 'sem', 'This week': 'Esta semana', 'Earlier': 'Anteriores', 'Labels already sent': 'Etiquetas ya enviadas', 'Yes, print again': 'Sí, imprimir otra vez', 'No, cancel': 'No, cancelar',
  // menu / login
  'Refresh now': 'Actualizar ahora', 'Switch user': 'Cambiar de usuario', 'Language': 'Idioma', 'not set': 'sin definir',
  'Which Google account is this tablet signed in to?': '¿Con qué cuenta de Google está esta tableta?', 'Pick it once. It is saved with every record as the Email Address (like AppSheet did).': 'Elígela una vez. Se guarda con cada registro como Email Address (como hacía AppSheet).',
  'Your name': 'Tu nombre', 'Google account of this tablet': 'Cuenta de Google de esta tableta', 'Access code': 'Código de acceso', 'Continue': 'Continuar',
  'Choose account…': 'Elegir cuenta…', 'No connection. Try again.': 'Sin conexión. Inténtalo de nuevo.', 'Could not sign in': 'No se pudo iniciar sesión',
  'Plant records for the greenhouse team': 'Registros de plantas del equipo del invernadero', 'Who is working?': '¿Quién está trabajando?', 'Other name…': 'Otro nombre…', 'Choose your name…': 'Elige tu nombre…',
  'Then sign in with Google': 'Ahora inicia sesión con Google', 'Sign in as': 'Entrar como',
  'Other vendor (not in list)…': 'Otro proveedor (no está en la lista)…', 'Vendor name': 'Nombre del proveedor', 'This week': 'Esta semana', 'the vendor': 'el proveedor', 'the week': 'la semana',
  'Are you sure you do not know': '¿Seguro que no sabes', 'and': 'y', 'Go back': 'Volver', 'Yes, upload anyway': 'Sí, subir de todos modos',
  'Enter your name, then sign in with the Google account of this tablet.': 'Escribe tu nombre y luego inicia sesión con la cuenta de Google de esta tableta.',
  'Please enter your name first, then sign in with Google.': 'Primero escribe tu nombre y luego inicia sesión con Google.', 'e.g. Maria': 'p. ej. María'
};
export function t(s) { return lang === 'es' && typeof s === 'string' && ES[s] !== undefined ? ES[s] : s; }
// helpers for composed texts
export const tItems = n => lang === 'es' ? (n === 1 ? 'elemento' : 'elementos') : (n === 1 ? 'item' : 'items');
export const tLoaded = tm => (lang === 'es' ? 'Datos cargados a las ' : 'Data loaded at ') + tm + (lang === 'es' ? ' · toca Actualizar ahora para ver cambios' : ' · tap Refresh now to see changes');
export const tSignedIn = n => (lang === 'es' ? 'Sesión de ' : 'Signed in as ') + n;
// '3,000 URC arriving week 1 Peperomia prostrata (100 not confirmed)' (sheet text, English) -> Spanish
export const tUrc = s => {
  const m = lang === 'es' && /^([\d,]+) URC arriving week (\d+(?:(?: \+ |, )\d+)*) (.*?)(?: \(([\d,]+) not confirmed\))?$/.exec(s || '');
  // '3,000 URC arrived week 53 + 9,000 arriving week 1, 5 Peperomia prostrata'
  const W = '(\\d+(?:, \\d+)*)', a = lang === 'es' && new RegExp('^([\\d,]+) URC arrived week ' + W + '(?: \\+ ([\\d,]+) arriving week ' + W + ')? (.*?)(?: \\(([\\d,]+) not confirmed\\))?$').exec(s || '');
  const wk = x => (/,/.test(x) ? 'semanas ' : 'semana ') + x;
  if (a) return 'Ya llegaron ' + a[1] + ' URC (' + wk(a[2]) + ')' + (a[3] ? ' y llegan ' + a[3] + ' más (' + wk(a[4]) + ')' : '') + ': ' + a[5] + (a[6] ? ' (' + a[6] + ' sin confirmar)' : '');
  return m ? 'Llegan ' + m[1] + ' URC en la' + (/\D/.test(m[2]) ? 's semanas ' : ' semana ') + m[2] + ': ' + m[3] + (m[4] ? ' (' + m[4] + ' sin confirmar)' : '') : (s || '');
};
export const tUrcDone = (n, goal) => lang === 'es' ? 'Ya se plantaron ' + n + ' de ' + goal + ' con URC' : n + ' of ' + goal + ' already planted from URC';
// reasons are written 'Spanish/English' in the sheet: show the half in the app's language (the whole text when there is only one)
export const isDelay = why => /delay|atrasad/i.test(why); // delayed plants can still be planted later: own label, not grey
export const tNotPlanting = why => { const i = why.indexOf('/'), es = lang === 'es'; if (isDelay(why)) return es ? 'Atrasada: la planta no está lista' : 'Delayed: plant not ready'; return (es ? 'No se planta: ' : 'Not planting: ') + (i < 0 ? why : (es ? why.slice(0, i) : why.slice(i + 1)).trim()); };
export const tGoogle = e => (lang === 'es' ? 'Cuenta de Google: ' : 'Google account: ') + e;
export const tTablet = e => (lang === 'es' ? 'Cuenta de la tableta: ' : 'Tablet account: ') + (e || t('not set'));
export const tTitle = (kind, ago, at) => lang === 'es' ? 'Empieza ' + kind + ' – ¿enviar otra vez?' : 'Empieza ' + kind + ' – submit again?';
export const tLabelAgain = (at, by) => lang === 'es' ? 'Ya enviaste las etiquetas de esta planta a las ' + at + (by ? ' (' + by + ')' : '') + '. ¿Seguro que quieres enviarlas otra vez?' : 'Labels for this plant were already sent at ' + at + (by ? ' (' + by + ')' : '') + '. Are you sure you want to send them again?';
export const tAgain = (kind, ago, at) => lang === 'es' ? 'Ya enviaste Empieza ' + kind + ' hace ' + ago + ' (a las ' + at + '). ¿Seguro que quieres enviarlo otra vez?' : 'You already submitted Empieza ' + kind + ' ' + ago + ' ago (at ' + at + '). Are you sure you want to submit again?';
export const tSaved = (kind, name, at) => lang === 'es' ? '✓ Empieza ' + kind + ' guardado – ' + name + ' ' + at : '✓ Empieza ' + kind + ' saved – ' + name + ' ' + at;
