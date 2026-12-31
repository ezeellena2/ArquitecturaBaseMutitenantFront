// Escenas de Diseño. Solo datos ficticios en la memoria del tablero.
function soporte(){
  const $=s=>document.querySelector(s), root=$('#dc-root .sc-host #so')
  if(!root||root.dataset.view.includes('{{')||root.dataset.language?.includes('{{'))return requestAnimationFrame(soporte)
  const dialog=$('#popup'),snack=$('#snack')
  // El idioma se elige en Estados. Los textos de la muestra son ficticios.
  const english=root.dataset.language==='English'
  document.documentElement.lang=english?'en-US':'es-AR'
  const copy=english?{
    "Organización": "Organization",
    "Inicio": "Home",
    "Gestión de formularios": "Manage forms",
    "Avisos": "Notifications",
    "Soporte": "Support",
    "Administración": "Administration",
    "Actualizar": "Refresh",
    "Nuevo pedido": "New request",
    "Míos": "Mine",
    "De todos": "Everyone’s",
    "Tipo": "Type",
    "Estado": "Status",
    "N.º": "No.",
    "Fecha": "Date",
    "Título": "Title",
    "Problema": "Problem",
    "No puedo guardar el formulario": "I can’t save the form",
    "En curso": "In progress",
    "Mejora": "Improvement",
    "Exportar el saldo por sucursal": "Export balances by branch",
    "Recibido": "Received",
    "El archivo adjunto no se abre": "The attachment won’t open",
    "Resuelto": "Resolved",
    "No llega el correo de invitación": "The invitation email hasn’t arrived",
    "Filtrar contactos por localidad": "Filter contacts by city",
    "La vista previa aparece en blanco": "The preview is blank",
    "Ordenar las respuestas por fecha": "Sort responses by date",
    "No se actualiza el saldo": "The balance isn’t updating",
    "Ver los envíos pendientes": "View pending submissions",
    "La descarga del informe se interrumpe": "The report download stops halfway",
    "Cargar más": "Load more",
    "Asistente": "Assistant",
    "Más": "More",
    "Contraer o expandir menú": "Collapse or expand menu",
    "Buscar": "Search",
    "Filtros": "Filters",
    "Acciones": "Actions",
    "Buscar pedidos": "Search requests",
    "Relación": "Relationship",
    "Novedades": "Updates",
    "Seguís este pedido": "You’re following this request",
    "Privado": "Private",
    "Página siguiente": "Next page",
    "Solicitante": "Requested by",
    "Sistema": "System",
    "No se pudo procesar la solicitud": "The request couldn’t be processed",
    "Todavía no tenés pedidos": "You don’t have any requests yet",
    "Cuando necesites ayuda, creá tu primer pedido.": "Create your first request when you need help.",
    "Tus pedidos y seguimientos de esta nueva membresía van a aparecer acá.": "Requests you create or follow during your new membership will appear here.",
    "Limpiar": "Clear",
    "No encontramos pedidos": "No matching requests",
    "Probá con otra búsqueda o cambiá los filtros.": "Try a different search or change the filters.",
    "Limpiar filtros": "Clear filters",
    "Inventario": "Inventory",
    "No se guardan los cambios del formulario de inscripción de nuevos proveedores de la sucursal de San Martín": "I can’t save changes to the new supplier registration form for the San Martín branch",
    "No se guarda la respuesta": "The response isn’t being saved",
    "Enviando": "Sending",
    "Mostramos los últimos datos guardados.": "Showing the last saved information.",
    "Reintentar": "Try again",
    "Cargando…": "Loading…",
    "No pudimos cargar la información": "We couldn’t load the information",
    "Conservamos tus cambios.": "We kept your changes.",
    "No tenés permiso para entrar": "You don’t have permission to access this page",
    "Revisá el acceso seleccionado o volvé al inicio.": "Check your current account or return home.",
    "Volver al inicio": "Back to home",
    "Organización no disponible": "Organization unavailable",
    "Este contenido no está disponible": "This content isn’t available",
    "Llegaste al límite de solicitudes": "You’ve reached the request limit",
    "Volvé a intentarlo en 2 minutos.": "Try again in 2 minutes.",
    "Cancelar": "Cancel",
    "Revisar envío": "Review request",
    "El pedido": "Request",
    "¿Qué pasó?": "What happened?",
    "Al guardar el formulario de inscripción, la pantalla queda cargando. Probé dos veces y no se guardaron los cambios.": "When I save the registration form, the page keeps loading. I tried twice and my changes weren’t saved.",
    "Privacidad": "Privacy",
    "En Grupo Delta, tus compañeros con permiso pueden abrir la conversación y los archivos mientras el pedido recibido esté abierto. Quienes tienen lectura total también pueden verlo después.": "Once we receive your request, authorized coworkers at Grupo Delta can view the conversation and files while the request is open. People with full read access can also view them after it closes.",
    "Capturas · 1 de 5": "Screenshots · 1 of 5",
    "Adjuntar": "Attach",
    "Adjuntar video": "Attach video",
    "Lo que recibe el proveedor": "What the provider receives",
    "Soporte recibe el pedido, los archivos que adjuntes y estos datos.": "Support receives your request, attachments and the following information.",
    "Correo": "Email",
    "Pantalla": "Screen",
    "Formularios": "Forms",
    "Ruta": "Path",
    "Versión": "Version",
    "Volver": "Back",
    "Ver captura": "View screenshot",
    "Quitar captura": "Remove screenshot",
    "En Grupo Delta solo vos y quienes tienen lectura total pueden ver este pedido y sus archivos.": "Only you and people with full read access at Grupo Delta can view this request and its files.",
    "Ya agregaste esta captura.": "You already added this screenshot.",
    "Los archivos no están disponibles. Podés enviar el texto del pedido.": "Attachments are unavailable. You can still send your request without them.",
    "Escribí un título.": "Enter a title.",
    "Enviando…": "Sending…",
    "Todavía no pudimos confirmar el envío.": "We couldn’t confirm whether your request was sent.",
    "Consultar estado": "Check status",
    "Pedido recibido": "Request received",
    "Lo guardamos en Grupo Delta. Podés seguir el envío desde Míos.": "We saved your request for Grupo Delta. Track its status under Mine.",
    "Volver a Míos": "Back to Mine",
    "Ver pedido": "View request",
    "Se perdió la conexión. Conservamos tu borrador.": "Connection lost. We kept your draft.",
    "¿Me ayudás a avisar que no puedo guardar el formulario?": "Can you help me report that I can’t save the form?",
    "Preparé un borrador para que lo revises antes de enviarlo.": "I prepared a draft for you to review before sending.",
    "Pedido de soporte": "Support request",
    "Detalle": "Details",
    "Revisar pedido": "Review request",
    "La propuesta ya no está disponible": "This proposal is no longer available",
    "Volvé a pedir ayuda desde el acceso actual.": "Ask for help again using your current account.",
    "Volver a Inicio": "Back to home",
    "Recibimos tu pedido y lo estamos revisando.": "We received your request and we’re looking into it.",
    "¿Te pasa también cuando usás la computadora?": "Does it also happen on your computer?",
    "Enviar": "Send",
    "Detalle del pedido": "Request details",
    "Anterior": "Previous",
    "Siguiente": "Next",
    "Cerrar detalle": "Close details",
    "Escribí una respuesta": "Write a reply",
    "Respuesta": "Reply",
    "Faltan mensajes por cargar. Las novedades siguen pendientes.": "Some messages haven’t loaded yet. Your updates are still unread.",
    "No pudimos verificar el acceso a Jira. Conservamos el pedido y los envíos pendientes hasta recuperar el acceso.": "We couldn’t verify access to Jira. Your request and pending messages are safe while we restore access.",
    "Eliminado": "Deleted",
    "Se confirmó la eliminación del pedido en Jira. La conversación se conserva acá.": "We’ve confirmed that the request was deleted in Jira. The conversation is still available here.",
    "Eliminar pedido": "Delete request",
    "Sí, también me pasa desde la computadora.": "Yes, it also happens on my computer.",
    "Envío pendiente": "Pending delivery",
    "No se envió · Reintentar": "Not sent · Try again",
    "¿Pueden revisar esta opción en la próxima versión?": "Could you look into this option for the next release?",
    "No pude cambiar los datos de un usuario.": "I couldn’t update a user’s details.",
    "Este pedido todavía no tiene número. Te avisaremos cuando se reciba.": "This request doesn’t have a number yet. We’ll let you know when it’s received.",
    "Preferencias de avisos": "Notification preferences",
    "Preferencias": "Preferences",
    "Una respuesta y una resolución": "One reply and one resolution",
    "Entrega": "Delivery",
    "Bandeja": "Inbox",
    "Número de Plataforma · 1 aviso": "Platform number · 1 notification",
    "Abrir pedido": "Open request",
    "Soporte · Una respuesta y una resolución": "Support · One reply and one resolution",
    "Ver avisos": "View notifications",
    "Se reabrió tu pedido": "Your request was reopened",
    "Recibiste otra respuesta": "You received another reply",
    "Se editó una respuesta": "A reply was edited",
    "Sin envío": "Not sent",
    "¿Cambiar de organización?": "Switch organizations?",
    "Estás en Bosque. Para continuar, cambiá a Grupo Delta.": "You’re in Bosque. Switch to Grupo Delta to continue.",
    "Cambiar a Grupo Delta": "Switch to Grupo Delta",
    "Guardar cambios": "Save changes",
    "Activa": "Active",
    "Emisor": "Sender",
    "Número de Plataforma": "Platform number",
    "Canal": "Channel",
    "Recibir por WhatsApp": "Receive via WhatsApp",
    "Nueva respuesta pública": "New public reply",
    "Resolución": "Resolution",
    "Reapertura": "Reopening",
    "Las ediciones y los cambios menores quedan en la app. Los cambios del mismo episodio se agrupan en un aviso.": "Edits and minor changes appear only in the app. Updates from the same episode are grouped into one notification.",
    "Falta autorizar WhatsApp. Seguís recibiendo los avisos en la bandeja.": "WhatsApp needs your permission. You’ll still get notifications in your inbox.",
    "Pasaron más de 24 horas. Plataforma usa una plantilla aprobada.": "More than 24 hours have passed. The platform uses an approved template.",
    "La plantilla aún no está disponible. El aviso queda en la bandeja.": "The template isn’t available yet. You can still find the notification in your inbox.",
    "Elegí tus preferencias para esta nueva membresía.": "Choose your preferences for this new membership.",
    "Las preferencias cambiaron en otra sesión.": "Your preferences changed in another session.",
    "Ver lo nuevo": "See changes",
    "Capturas": "Screenshots",
    "00:38 · 6,2 MB": "00:38 · 6.2 MB",
    "¿Cambiar a Bosque?": "Switch to Bosque?",
    "Se detendrá la grabación y se descartarán el video y el borrador de Grupo Delta.": "Recording will stop. Your video and draft for Grupo Delta will be discarded.",
    "Cambiar y descartar": "Switch and discard",
    "Quitar video": "Remove video",
    "Vista previa del video": "Preview video",
    "Reproducir": "Play",
    "Llegaste a los 5 minutos. Revisá la grabación antes de enviar.": "You’ve reached the 5-minute limit. Review your recording before sending.",
    "No diste permiso para grabar la pantalla. Podés adjuntar un video.": "You didn’t allow screen recording. You can attach a video instead.",
    "Este navegador no permite grabar. Adjuntá un video.": "This browser doesn’t support recording. Attach a video instead.",
    "Subiendo… 64 %": "Uploading… 64%",
    "Carga del video": "Video upload",
    "Carga interrumpida al 64 %.": "Upload interrupted at 64%.",
    "Reanudar": "Resume",
    "El permiso venció al 64 %.": "Upload permission expired at 64%.",
    "Renovar permiso": "Renew permission",
    "El video supera los 100 MB. Elegí uno más chico.": "The video exceeds 100 MB. Choose a smaller one.",
    "Elegir otro": "Choose another",
    "Cambió la carga.": "The upload has changed.",
    "Revisar avance": "Check progress",
    "Descargar": "Download",
    "Reproducir video": "Play video",
    "Reproducción": "Playback",
    "Plataforma": "Platform",
    "Operador": "Operator",
    "Organizaciones": "Organizations",
    "Configuración": "Settings",
    "Archivos": "Files",
    "Plataforma · Todas las organizaciones": "Platform · All organizations",
    "Descartar cambios": "Discard changes",
    "Tamaño máximo": "Maximum size",
    "Duración máxima": "Maximum duration",
    "minutos": "minutes",
    "Permisos de carga": "Upload permissions",
    "por hora": "per hour",
    "Cantidad por pedido": "Number per request",
    "archivos": "files",
    "Tamaño por captura": "Size per screenshot",
    "Pedidos": "Requests",
    "Altas por persona": "New requests per person",
    "Fallas automáticas por ámbito": "Automatic reports per scope",
    "por día": "per day",
    "Pedidos resueltos": "Resolved requests",
    "Esperar la confirmación": "Wait for confirmation",
    "días": "days",
    "Pedidos cerrados": "Closed requests",
    "Conservar durante": "Keep for",
    "Otra persona modificó estos valores.": "Someone else changed these settings.",
    "Tamaño del video": "Video size",
    "Tu edición": "Your changes",
    "Último cambio": "Latest change",
    "El tamaño debe estar entre 1 y 100 MB.": "Size must be between 1 and 100 MB.",
    "Se guardaron los cambios.": "Changes saved.",
    "El PDF aparece en blanco al abrirlo desde el teléfono.": "The PDF is blank when I open it on my phone.",
    "Ya corregimos el problema. ¿Podés volver a probar?": "We fixed the issue. Could you try again?",
    "¿Eliminar este pedido?": "Delete this request?",
    "Se eliminan de Grupo Delta la conversación y los archivos. El pedido en Jira se conserva.": "The conversation and files will be deleted from Grupo Delta. The request will remain in Jira.",
    "Pedido": "Request",
    "Agregar una columna de observaciones": "Add a notes column",
    "Se eliminó el pedido de la organización.": "The request was deleted from the organization.",
    "Pedidos parecidos": "Similar requests",
    "No se guardan los cambios en Formularios": "Changes aren’t saved in Forms",
    "Error al guardar una inscripción": "Error saving a registration",
    "Buscando…": "Searching…",
    "No se guardan las inscripciones. Al confirmar queda la pantalla en blanco.": "Registrations aren’t being saved. When I confirm, the screen goes blank.",
    "Volver al borrador": "Back to draft",
    "A mí también me pasa": "This happens to me too",
    "Se comparte": "Shared information",
    "Jira solo recibe un aviso de que alguien se sumó, sin identificarte. Si comentás, también recibe tu texto.": "Jira only receives a notice that someone joined, without identifying you. If you add a comment, Jira also receives your text.",
    "Soporte y quienes tienen acceso al pedido en tu organización pueden leer el comentario. Evitá incluir datos personales.": "Support and anyone in your organization with access to this request can read the comment. Avoid including personal information.",
    "Tu identidad queda en la app. La descripción y las capturas quedan en tu borrador.": "Your identity stays in the app. The description and screenshots stay in your draft.",
    "Comentario opcional": "Optional comment",
    "Sumarme": "Follow request",
    "Ya seguís el pedido. Lo vas a encontrar en Míos.": "You’re already following this request. Find it under Mine.",
    "El pedido se cerró antes de que pudieras sumarte.": "This request closed before you could follow it.",
    "Lo ordena": "Sorted by",
    "La IA de la app": "The app’s AI",
    "Diseñar formularios": "Design forms",
    "Inscripción al curso": "Course registration",
    "Borrador": "Draft",
    "Solicitud de reintegro": "Refund request",
    "Publicado": "Published",
    "Registro de proveedores": "Supplier registration",
    "Encuesta de atención": "Satisfaction survey",
    "Datos de contacto": "Contact information",
    "No pudimos guardar el formulario.": "We couldn’t save the form.",
    "Código E-73C8": "Code E-73C8",
    "Cerrar": "Close",
    "Reportar el problema": "Report the problem",
    "Tenés un pedido sin enviar": "You have an unsent request",
    "Podés volver al borrador sin perder tus cambios.": "You can return to your draft without losing your changes.",
    "Ver borrador": "View draft",
    "Código": "Code",
    "Este reporte se generó automáticamente. Solo está disponible el resumen de la organización.": "This report was generated automatically. Only the organization’s summary is available.",
    "Error al modificar un usuario": "Error updating a user",
    "¿Se arregló?": "Has this been fixed?",
    "Hasta el 21/12/2026": "By 12/21/2026",
    "Sigue pasando": "Still happening",
    "Se arregló": "It’s fixed",
    "¿Qué sigue pasando?": "What’s still happening?",
    "Reabrir": "Reopen",
    "Reabierto": "Reopened",
    "Sigue pasando. El PDF sigue en blanco.": "It’s still happening. The PDF is still blank.",
    "Soporte volvió a resolver el pedido.": "Support resolved the request again.",
    "Hasta el 26/12/2026": "By 12/26/2026",
    "Venció el plazo para confirmar la solución.": "The deadline to confirm the fix has passed.",
    "Se arregló.": "It’s fixed.",
    "Esta resolución ya se confirmó en otra sesión.": "This resolution was already confirmed in another session.",
    "Soporte · Plataforma": "Support · Platform",
    "Necesito ayuda con la aplicación": "I need help with the app",
    "¿En qué te puedo ayudar?": "How can I help you?",
    "¿Para qué organización querés hacer el pedido?": "Which organization is this request for?",
    "Hablar con alguien": "Talk to someone",
    "Verificá tu identidad para continuar.": "Verify your identity to continue.",
    "Verificar identidad": "Verify identity",
    "No puedo guardar el formulario. Te envío una captura.": "I can’t save the form. Here’s a screenshot.",
    "El proveedor recibe el pedido y los archivos. Si lo compartís, podrán verlos los compañeros con permiso mientras esté abierto. En privado, solo vos y quienes tienen lectura total en Grupo Delta.": "The provider receives the request and files. If you share it, authorized coworkers can view it while it’s open. If it’s private, only you and people with full read access at Grupo Delta can view it.",
    "Compartido": "Shared",
    "Revisá qué vas a enviar al proveedor.": "Review what you’re about to send to the provider.",
    "Fotos": "Photos",
    "Destinatario": "Recipient",
    "Proveedor de la app · Jira": "App provider · Jira",
    "Cambiar algo": "Make changes",
    "Crear pedido": "Create request",
    "Contenido": "Content",
    "Recibimos tu pedido para Grupo Delta. Todavía no tiene número.": "We received your request for Grupo Delta. It doesn’t have a number yet.",
    "Abrir en la app": "Open in app",
    "La propuesta ya no está disponible. Volvé a empezar.": "This proposal is no longer available. Start again.",
    "Hola, soy Florencia. Voy a continuar con tu consulta.": "Hi, I’m Florencia. I’ll take it from here.",
    "Podés continuar con el ingreso a la app.": "You can continue signing in to the app.",
    "No encontramos una organización disponible para este pedido.": "No organizations are available for this request.",
    "Tenés una respuesta y una resolución en Soporte. Abrí la app para revisarlas.": "You have a reply and a resolution in Support. Open the app to review them.",
    "Consultas": "Inquiries",
    "Casos del asistente": "Assistant cases",
    "Plataforma · Atención automática": "Platform · Automated assistance",
    "Probar": "Try it",
    "De los formularios": "From forms",
    "Recibir una respuesta": "Receive a response",
    "De Soporte · 1": "From Support · 1",
    "Cuando alguien pide ayuda con la app": "When someone asks for help with the app",
    "Pedir al soporte": "Contact support",
    "Siempre al final": "Always last",
    "Derivar a una persona": "Transfer to a person",
    "Caso propio": "Custom case",
    "Cuándo": "When",
    "Qué hacer": "Action",
    "Derivar a un operador": "Transfer to an operator",
    "Cuando falla el formulario": "When a form fails",
    "Florencia está atendiendo la conversación. El asistente no interviene.": "Florencia is handling the conversation. The assistant won’t intervene.",
    "Grabar pantalla": "Record screen",
    "Grabando · 00:38 / 05:00": "Recording · 00:38 / 05:00",
    "Detener": "Stop",
    "Cambiar organización": "Switch organization",
    "Página anterior": "Previous page",
    "Empresa": "Business",
    "Lo seguís": "Following",
    "Todos": "All",
    "¿Qué te gustaría mejorar?": "What would you like to improve?",
    "No se ve el logo en el PDF": "The logo is missing from the PDF",
    "No se pudo guardar el formulario.": "The form couldn’t be saved.",
    "Elegí la organización para tu pedido.": "Choose the organization for your request.",
    "Me pasa al trabajar desde el teléfono. ¿Podrían revisarlo?": "It happens on my phone. Could you look into it?",
    "Recibimos tu pedido de soporte.": "We received your support request.",
    "Se solicitó la actualización de los pedidos.": "We requested an update for your support requests.",
    "Adjuntar captura": "Attach screenshot",
    "Adjuntar un video": "Attach a video",
    "Cámara": "Camera",
    "Galería": "Gallery",
    "Elegir archivo": "Choose file",
    "Se completó la carga.": "Upload complete.",
    "Descarga simulada · formulario.webm": "Simulated download · formulario.webm",
    "Completá la descripción.": "Enter a description.",
    "Revisá el envío": "Review request",
    "Sin capturas": "No screenshots",
    "1 captura": "1 screenshot",
    "1 captura y 1 video": "1 screenshot and 1 video",
    "Sin capturas y 1 video": "1 video",
    "Escribí una respuesta para continuar.": "Write a reply to continue.",
    "Se guardaron tus preferencias en Grupo Delta.": "Your preferences for Grupo Delta were saved.",
    "Probar el asistente": "Try the assistant",
    "Vista previa · No se crea un pedido.": "Preview only. No request will be created.",
    "Acceso actual": "Current account",
    "Cambiar el pedido": "Edit request",
    "Revisar": "Review",
    "Llegaste al extremo de la lista.": "You’ve reached the end of the list.",
    "Grupo Delta · Lo seguís": "Grupo Delta · Following",
    "Sigue pasando.": "It’s still happening.",
    "Confirmar la solución": "Confirm resolution",
    "Sumarse a un pedido": "Follow a request",
    "Configuración de Soporte": "Support settings",
    "Reportar un problema": "Report a problem",
    "Soporte por WhatsApp": "Support via WhatsApp",
    "Grabación de pantalla": "Screen recording",
    "Video del pedido": "Request video",
    "Pedidos del sistema": "System requests",
    "Clasificación del pedido": "Request classification",
    "Falla del sistema": "System error",
    "Reporte automático": "Automatic report",
    "Referencia": "Reference",
    "Resumen": "Summary",
    "Cámara o galería": "Camera or gallery",
    "Elegí el video": "Choose a video"
  }:{}
  function tr(value){
    if(!english||!value)return value
    if(Object.hasOwn(copy,value))return copy[value]
    if(value.includes('Bosque')&&value!=='Bosque')return tr(value.replace('Bosque','Grupo Delta')).replace('Grupo Delta','Bosque')
    if(value.includes('　/'))return value.split('　/').map(t=>tr(t.trim())).join('　/　')
    if(value.includes(' · '))return value.split(' · ').map(tr).join(' · ')
    if(value.startsWith('Sigue pasando. '))return 'It’s still happening. '+value.slice('Sigue pasando. '.length)
    const date=value.match(/^(\d\d)\/(\d\d)\/(\d{4})(?:, (\d\d):(\d\d))?$/)
    if(date)return date[2]+'/'+date[1]+'/'+date[3]+(date[4]?', '+time(date[4],date[5]):'')
    if(/^\d+–\d+ de \d+$/.test(value))return value.replace(' de ',' of ')
    if(value.includes('por página'))return value.replace('por página','per page').replace('Página','Page').replace(' de ',' of ')
    return value
  }
  const time=(h,m)=>(Number(h)%12||12)+':'+m+(Number(h)<12?' AM':' PM')
  const shown=new WeakSet()
  function present(host){
    if(!english)return
    const walker=document.createTreeWalker(host,NodeFilter.SHOW_TEXT)
    while(walker.nextNode()){
      const node=walker.currentNode,el=node.parentElement
      if(shown.has(node)||el.closest('textarea,svg,.studio-logo,script,style'))continue
      shown.add(node)
      const value=node.data.trim()
      if(!value)continue
      const next=el.matches('.bubble time')&&/^\d\d:\d\d$/.test(value)?time(...value.split(':')):tr(value)
      if(next!==value)node.data=node.data.replace(value,()=>next)
    }
    for(const el of host.querySelectorAll('[aria-label],[title],[placeholder]')){
      for(const name of ['title','aria-label','placeholder']){
        const value=el.getAttribute(name)
        if(value&&value!==tr(value))el.setAttribute(name,tr(value))
      }
    }
  }
  function translateNewContent(){present(root);present(dialog);present(snack)}
  if(english)document.title=tr(document.title.replace(' · Escritorio','').replace(' · Teléfono',''))+' · '+(root.dataset.phone?'Phone':'Desktop')
  const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
  const icon=i=>i?'<svg aria-hidden="true" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"><use href="#i'+i+'"/></svg>':''
  const btn=(action,label,cls='btn',i='')=>'<button data-go="'+esc(action)+'" class="'+cls+'">'+icon(i)+label+'</button>'
  const ib=(action,i,label)=>'<button class="ib" title="'+label+'" aria-label="'+label+'" data-go="'+action+'">'+icon(i)+'</button>'
  const primary=(a,l,i)=>btn(a,l,'btn primary',i)
  const box=(title,body,extra='')=>'<section class="box"><div class="cap"><h2>'+title+'</h2>'+extra+'</div>'+body+'</section>'
  const pad=s=>'<div class="pad stack">'+s+'</div>'
  const stack=s=>'<div class="stack">'+s+'</div>'
  const row=s=>'<div class="row wrap">'+s+'</div>'
  const actions=s=>'<div class="actions">'+s+'</div>'
  const note=(s,w=false)=>'<div role="status" class="notice row '+(w?'warn':'')+'">'+icon(w?'CircleAlert':'Info')+'<div class="grow">'+s+'</div></div>'
  const grid=arr=>'<dl>'+arr.filter(Boolean).map(([k,x])=>'<dt>'+k+'</dt><dd>'+x+'</dd>').join('')+'</dl>'
  const empty=(i,h,p,a='')=>'<div class="empty">'+icon(i)+'<h2>'+h+'</h2><p>'+p+'</p>'+a+'</div>'
  const spin='<span class="spin"></span>'
  const check=(id,t,on=false)=>'<label class="check"><input type="checkbox" id="'+id+'" '+(on?'checked':'')+'>'+t+'</label>'
  const mobile=()=>innerWidth<768
  const tag=s=>'<span class="tag '+({'En curso':'active','Resuelto':'done','Enviando':'wait','Reabierto':'active'}[s]||'')+'">'+s+'</span>'
  const bubble=(name,text,time='10:42',mine=false)=>'<div class="bubble '+(mine?'mine':'')+'"><b>'+name+'</b>'+text+'<time>'+time+(mine?' '+icon('CheckCheck'):'')+'</time></div>'
  const field=(id,label,val,max=120,multi=false)=>'<label>'+label+(multi?'<textarea rows="4"':'<input')+' id="'+id+'" maxlength="'+max+'" '+(multi?'>'+esc(val)+'</textarea>':'value="'+esc(val)+'">')+'</label>'
  const pop=(h,body,buttons='',cls='')=>{
    dialog.className=cls
    dialog.innerHTML=stack('<h2 id="pop-title">'+h+'</h2>'+body+actions(btn('close','Cancelar')+buttons))
    dialog.setAttribute('aria-labelledby','pop-title')
    present(dialog)
    if(!dialog.open)dialog.showModal()
    dialog.querySelector('textarea,input,button')?.focus()
  }
  let timer,typing
  function toast(text){clearTimeout(timer);snack.hidden=false;snack.textContent=tr(text);timer=setTimeout(()=>snack.hidden=true,3600)}
  let page=root.dataset.page,state=root.dataset.view,origin='',org='Grupo Delta',kind='Problema',q='',filter='',type='',sort=1,asc=false,more=false
  let priv=['Privado','Borrador privado'].includes(state),photo=page==='Nuevo'||page==='Clasificacion',video=page==='Video',reply='',title='No puedo guardar el formulario',desc='Al guardar el formulario de inscripción, la pantalla queda cargando. Probé dos veces y no se guardaron los cambios.',channel='Compartido'
const initialPage=page,scenario=state
const modernLabel=(es,en)=>english?en:es
const L=modernLabel
const special=()=>page===initialPage&&state===startState?scenario:''
let startState=state,prefs=[true,true,true],muted=false,noBell=false,withdrawn=false
const extraCases={"0":["Sin automatizaciones","Solo seguimiento"],"1":["Sin Jira","Revisión de audiencia"],"2":["Permiso retirado","Propuesta revisada"],"3":["Silencio de WhatsApp","Sin novedades","Seguimiento vencido","Respuesta repetida","Participación revocada","Recurso privado","Enlace de aviso"],"4":["Nota interna","Entrega incierta","Aviso repetido","Canal desactivado","Silenciado por pedido","Permiso retirado","Sin automatizaciones","Cambio menor","Entrega demorada","Señal recuperada","Entrega confirmada","Baja y reingreso","Otra cuenta","Lectura incompleta","Mismo hecho","Nuevo episodio","Resumen desactivado"],"5":["Silencio de WhatsApp","Resumen desactivado","Canal desactivado","Fuera de ventana sin plantilla","Número no verificado","Preferencias guardadas","Otra organización activa","Versión anterior","Membresía suspendida","Solo bandeja","Sin automatizaciones","Sin WhatsApp"],"6":["Regreso al pedido"],"7":["Archivo vencido","Carga cancelada"],"8":["Verificación necesaria"],"9":["Novedades pendientes"],"10":["Privado de otra persona"],"11":["Respuesta del seguidor"],"12":["Clasificación manual"],"13":["Falla ya reportada"],"14":["Detalle reservado"],"15":["Confirmación repetida","Reapertura avisada","Solo seguidor","Aviso de resolución"],"16":["Aviso de reapertura","Enlace vencido","Membresía suspendida","Canal desactivado","Entrega incierta","Cambio de cuenta"],"17":["Atención manual"]},substitutes=[["Míos","Míos"],["Resultado incierto","Compartido"],["Otra organización","Propuesta"],["Conversación","Conversación","Seguido","Respuesta pendiente","Sin permiso","Conversación","Conversación"],["Solo en la app","Episodio agrupado","Episodio agrupado","Solo en la app","Solo en la app","Sin permiso","Episodio agrupado","Solo en la app","Episodio agrupado","Episodio agrupado","Episodio agrupado","Enlace vencido","Otra organización","Episodio agrupado","Episodio agrupado","Reapertura","Episodio agrupado"],["Canal activo","Canal activo","Sin autorización","Sin plantilla","Sin autorización","Canal activo","Canal activo","Conflicto","Sin permiso","Sin autorización","Canal activo","Sin autorización"],["Corte automático"],["Acceso revocado","Vista previa"],["Topes"],["Envío pendiente"],["Sin coincidencias"],["Ya seguido"],["Sin IA"],["Aviso con código"],["Sin lectura total"],["Confirmado","Reabierto","Confirmado","Pregunta"],["Aviso agrupado","Propuesta vencida","Sin organizaciones","Consultas apagadas","Aviso agrupado","Propuesta vencida"],["Operador"]]
let appIndex=["SO-Pedidos","SO-Nuevo","SO-Inicio","SO-Detalle","SO-Avisos","SO-Preferencias","SO-Grabacion","SO-Video","SO-Limites","SO-Borrar","SO-Similares","SO-Adhesion","SO-Clasificacion","SO-Falla","SO-Sistema","SO-Resolucion","SO-WhatsApp","SO-Agente"].indexOf('SO-'+page)
if(appIndex!==-1&&extraCases[appIndex].includes(scenario)){
 let orig=substitutes[appIndex][extraCases[appIndex].indexOf(scenario)];startState=state=orig
 if(['Otra organización activa'].includes(scenario))org='Bosque'
 if(scenario==='Baja y reingreso')startState=state='Sin avisos';if(scenario==='Otra cuenta')startState=state='Enlace vencido';if(scenario==='Solo seguidor')startState=state='Seguido';if(['Sin Jira'].includes(scenario))startState=state='Aceptado'
 if(scenario==='Respuesta del seguidor')startState=state='Ya seguido'
 if(scenario==='Carga cancelada')video=false
}
muted=['Silencio de WhatsApp','Silenciado por pedido'].includes(scenario)
noBell=scenario==='Resumen desactivado'
withdrawn=['Canal desactivado','Solo bandeja','Sin WhatsApp','Sin autorización','Número no verificado','Membresía suspendida'].includes(scenario)
if(withdrawn||state==='Reingreso')prefs.fill(false)
function effects(){
 const x=special()
 const skip=withdrawn||muted||(!is('Reapertura','Nueva respuesta')&&!prefs[0]&&!prefs[1])||(is('Reapertura')&&!prefs[2])||(is('Nueva respuesta')&&!prefs[0])||is('Solo en la app','Sin plantilla')||x==='Fuera de ventana sin plantilla'
 const title=is('Reapertura')?L('Se reabrió tu pedido','Your request was reopened'):is('Nueva respuesta')?L('Nueva respuesta','New reply'):is('Solo en la app')&&x!=='Silenciado por pedido'&&x!=='Canal desactivado'?L('Respuesta editada','Reply updated'):L('Una respuesta y una resolución','One reply and one resolution')
 const missing=['Nota interna','Baja y reingreso'].includes(x)
 const uncertain=x==='Entrega incierta',delayed=x==='Entrega demorada',verified=x==='Entrega confirmada'
 const current= x==='Nuevo episodio'||is('Reapertura')?2:1
 const channel=uncertain?L('Sin confirmar','Unconfirmed'):delayed?L('Pendiente','Pending'):verified?L('Entregado','Delivered'):skip?L('Sin envío','Not sent'):L('1 aviso','1 alert')
 const delivery=muted?L('Silenciado para SOP-279','Muted for SOP-279'):withdrawn?L('Canal desactivado para esta organización','Channel disabled for this organization'):skip&&!is('Solo en la app')?L('Según tus preferencias','Based on your preferences'):is('Solo en la app')?L('Las ediciones quedan en la app.','Edits stay in the app.'):uncertain?L('Esperamos la confirmación. No se volverá a enviar mientras tanto.','Waiting for confirmation. We won’t send again in the meantime.'):verified?L('El recibo confirma la entrega, no la lectura.','The receipt confirms delivery only.'):L('Número de Plataforma','Platform number')
 const timeline=(t,time,ico)=>'<div class="eventM">'+icon(ico)+'<b>'+t+'</b><small>'+time+'</small></div>'
 const channelRow=(ico,t,desc,val,color='')=>'<div class="deliveryM">'+icon(ico)+'<div class="grow"><b>'+t+'</b><small>'+desc+'</small></div><span class="tag '+color+'">'+val+'</span></div>'
 const panel={section:'Avisos',panel:'Novedades|Preferencias de avisos',back:at('Preferencias')?'Avisos':'Pedidos'}
 if(at('Preferencias')){
 const conflict=is('Conflicto'),no=withdrawn||is('Sin autorización')
 const msg=conflict?L('Otra sesión cambió estas preferencias.','Another session changed these preferences.'):x==='Número no verificado'?L('Falta verificar el número.','The number needs verification.'):x==='Sin WhatsApp'?L('WhatsApp no está disponible. Conservás la bandeja.','WhatsApp is unavailable. Your inbox stays active.'):is('Sin plantilla')?L('Falta una plantilla aprobada para enviar fuera de la ventana de 24 horas.','An approved template is required outside the 24-hour window.'):is('Fuera de ventana')?L('Pasaron más de 24 horas. Usaremos la plantilla de servicio aprobada.','It has been over 24 hours. We’ll use the approved service template.'):is('Reingreso')?L('Elegí tus avisos para este nuevo período.','Choose alerts for your new membership.'):no?L('WhatsApp no está autorizado en esta organización.','WhatsApp is not authorized for this organization.'):x==='Preferencias guardadas'?L('Se guardaron tus preferencias.','Preferences saved.'):x==='Otra organización activa'?L('Tus preferencias de Grupo Delta se mantienen separadas.','Your Grupo Delta preferences stay separate.'):''
 const groups=[[L('Nueva respuesta pública','New public reply'),L('Cuando Soporte responde a un pedido.','When Support replies to a request.')],[L('Resolución','Resolution'),L('Cuando hay una solución para revisar.','When a fix is ready for review.')],[L('Reapertura','Reopening'),L('Cuando el pedido vuelve a estar abierto.','When the request is open again.')]]
 const switches=groups.map(([t,d],n)=>'<label class="toggleM"><span class="grow"><b>'+t+'</b><small>'+d+'</small></span><input role="switch" type="checkbox" id="pref'+n+'" '+(prefs[n]?'checked ':'')+((no||conflict)?'disabled':'')+'></label>').join('')
 const follow=org==='Grupo Delta'&&!is('Reingreso')?box(L('Este pedido','This request'),pad(row('<b class="grow">SOP-279</b>'+btn('followEdit',muted?L('Restablecer','Reset'):L('Ajustar','Adjust'),'btn','SlidersHorizontal'))+ '<small>'+ (muted?L('WhatsApp silenciado solo para este pedido.','WhatsApp muted only for this request.'):L('Usa las preferencias de la organización.','Uses organization preferences.'))+'</small>')):''
 shell('Preferencias de avisos',stack((msg?note(msg+(conflict?btn('retry','Ver lo nuevo','link'):''),no||conflict||is('Sin plantilla')):'')+'<div class="columns">'+stack(box(L('Recibir por WhatsApp','Receive on WhatsApp'),pad(switches))+note(L('Agrupamos las novedades del mismo episodio. Las ediciones quedan en la app.','We group updates for each episode. Edits stay in the app.')))+stack(box(L('Dónde recibís avisos','Delivery channels'),pad(channelRow('Inbox','Bandeja',org,L('Activa','Active'),'done')+channelRow('Bell',L('Resumen','Summary'),L('Campana','Bell'),noBell?L('Oculto','Hidden'):L('Visible','Visible'),'active')+channelRow('MessageCircle','WhatsApp',L('Número de Plataforma','Platform number'),no?L('Inactivo','Inactive'):L('Activo','Active'),no?'':'done')))+follow)+'</div>'),btn('Avisos','Cancelar')+(conflict||no?'':primary('savePrefs','Guardar cambios')),panel)
 return
 }
 const banner={'Mismo hecho':L('El aviso ya estaba registrado. Conservamos una sola entrega.','Already recorded. Only one delivery is kept.'),'Aviso repetido':L('El aviso ya está en tu bandeja.','This alert is already in your inbox.'),'Señal recuperada':L('Conexión restablecida. Tu bandeja está al día.','Back online. Your inbox is up to date.'),'Lectura incompleta':L('Todavía faltan mensajes. La novedad sigue pendiente.','Some messages are missing. The alert remains unread.'),'Resumen desactivado':L('Ocultaste las novedades opcionales de la campana.','Optional updates are hidden from the bell.'),'Sin automatizaciones':L('Los avisos de Soporte siguen activos.','Support alerts remain active.'),'Entrega demorada':L('La entrega está demorada. Tu pedido sigue disponible.','Delivery is delayed. Your request is still available.')}[x]
 const item=box('Novedades',pad('<div class="subjectM">'+icon('Bell')+'<div class="grow"><small>SOP-279 · '+org+'</small>'+btn('noticeOpen',title,'link')+'<small>'+L('16/12/2026 · Episodio ','16/12/2026 · Episode ')+current+'</small></div>'+ib('noticeOpen','ChevronRight','Abrir pedido')+'</div>'+(is('Reapertura','Nueva respuesta')||is('Solo en la app')&&!muted&&!withdrawn?timeline(title,'11:12','MessageCircle'):timeline(L('Respuesta pública','Public reply'),'11:03','MessageCircle')+timeline(L('Pedido resuelto','Request resolved'),'11:08','CircleCheck'))+actions(primary('noticeOpen','Abrir pedido','ArrowLeft').replace('iArrowLeft','iChevronRight'))))
 const receipt=box('Entrega',pad(channelRow('Inbox','Bandeja',L('En la aplicación','In the app'),L('Recibido','Received'),'done')+channelRow('MessageCircle','WhatsApp',delivery,channel,skip||delayed||uncertain?'wait':'done')))
 shell('Avisos',missing?empty('Inbox',L('Sin novedades de Soporte','No support updates'),x==='Baja y reingreso'?L('Vas a ver las novedades de tu nueva membresía.','You’ll see updates for your new membership.'):L('Acá vas a ver las respuestas publicadas.','Published replies will appear here.')):stack((banner?note(banner):'')+'<div class="columns">'+item+stack(receipt+note(L('Abrir el pedido no confirma la solución.','Opening the request does not confirm the fix.')))+'</div>'),btn('Preferencias','Preferencias','btn','Settings'),panel)
 if(is('Campana'))bell()
}
function enhance(){
 root.dataset.current=page
 root.dataset.state=state
 const el=s=>root.querySelector(s),allEl=s=>Array.from(root.querySelectorAll(s)),x=special()
 let band=el('.w-bnd'),content=el('.content')
 if(!band)return
 let form=!!el('#title'),hasPane=!!el('.pane'),list=!!el('#results'),chat=!!el('.chat')
 let symbol=({Pedidos:'CircleHelp',Nuevo:'Pencil',Avisos:'Bell',Inicio:'Sparkles',Preferencias:'Settings',Limites:'SlidersHorizontal',Agente:'Sparkles',WhatsApp:'MessageCircle',Similares:'Search',Clasificacion:'Sparkles',Video:'Video',Falla:'Files',Grabacion:form?'Video':'Files'})[page]||'CircleHelp'
 root.classList.toggle('splitM',hasPane);root.classList.toggle('editM',form)
 const titleNode=band.querySelector('h1')
 if(list)titleNode.textContent=L('Pedidos de soporte','Support requests')
 if(at('Limites'))titleNode.textContent=L('Límites de Soporte','Support limits')
 if(at('Preferencias'))band.querySelector('small').textContent='Soporte · '+org
 if(at('Avisos'))titleNode.textContent=L('Avisos de Soporte','Support alerts')
 if(form&&at('Video'))titleNode.textContent=L('Video del pedido','Request video')
 if(form&&at('Clasificacion'))titleNode.textContent=L('Revisá tu pedido','Review your request')
 if(chat&&at('Inicio'))titleNode.textContent=L('Pedido de soporte','Support request')
 if(chat&&at('WhatsApp'))titleNode.textContent=L('Soporte por WhatsApp','WhatsApp support')
 band.insertAdjacentHTML('afterbegin','<span class="symbolM">'+icon(symbol)+'</span>')
 band.className='heroDesk'
 let bar=el('.ap-bar')
 if(bar&&!list&&!chat)bar.querySelector('h1').textContent=at('Avisos','Preferencias')?L('Centro de avisos','Notification center'):at('Limites','Agente')?L('Configuración','Settings'):titleNode.textContent
 const hero=band.cloneNode(true);hero.className='heroM'
 hero.querySelectorAll('button').forEach(o=>o.remove());hero.querySelector('.actions')?.remove()
 if(list)hero.insertAdjacentHTML('beforeend',primary('Nuevo','Nuevo pedido','Plus'))
 if(!chat&&(!form||at('Nuevo'))){
 if(form){hero.querySelector('h1').textContent=L('Pedido al proveedor','Request to provider');hero.querySelector('small').textContent=priv?L('Privado','Private'):L('Compartido','Shared')}
 if(list)hero.querySelector('small').textContent=all?L('Toda la organización','All requests'):L('Propios y seguidos','Created and followed')
 if(at('Falla','Grabacion'))hero.querySelector('h1').textContent=L('Formularios','Forms')
 content.prepend(hero)
 }
 if(list)el('.fab')?.remove()
 if(form||at('Agente','Limites')){
 const acts=band.querySelector('.actions');if(acts?.childElementCount){acts.classList.add('dockM');el('.work').appendChild(acts)}
 }
 const heads=allEl('.box>.cap')
 for(const [j,h] of heads.entries()){
 let name=h.querySelector('h2')?.textContent||''
 let glyph=['Pencil','Paperclip','Video','LockKeyhole','Send'][j]||'Files'
 for(let [rg,key] of [[/Capturas/,'Image'],[/Video/,'Video'],[/Privacidad/,'LockKeyhole'],[/pedido$/,'Pencil'],[/parecidos/,'Search'],[/proveedor/,'Send'],[/Entrega/,'Inbox'],[/Novedades|avisos/,'Bell'],[/Soporte|Reporte/,'CircleHelp'],[/WhatsApp/,'MessageCircle'],[/resueltos/,'CircleCheck'],[/cerrados/,'Clock'],[/final/,'UserRound'],[/formularios/i,'Files']])if(rg.test(name))glyph=key
 h.insertAdjacentHTML('afterbegin',icon(glyph))
 }
 for(const dl of allEl('dl')){
 for(const dt of [...dl.querySelectorAll('dt')]){let dd=dt.nextElementSibling,c=document.createElement('div');c.className='datumM';c.append(dt,dd);dl.appendChild(c)}
 }
 for(const d of allEl('.avatar'))d.textContent=at('Agente','Limites')?'MP':'LF'
 if(form){
 const privLabel=el('label:has(#priv)');if(privLabel)privLabel.classList.add('privacyM')
 if(at('Video')&&video){const v=el('.box:has([data-go="play"])');if(v){v.classList.add('clipM');v.parentNode.prepend(v)}}
 if(at('Clasificacion')){
 let target=heads.find(c=>c.textContent.includes('proveedor'))?.parentElement
 if(target){target.classList.add('classM')
 const owner=target.querySelector('.datumM:last-child')
 if(is('Con IA')&&owner)owner.classList.add('highlightM')
 target.parentElement.prepend(target)}
 }
 if(at('Similares')&&el('[data-go="similar0"]'))el('[data-go="similar0"]').closest('.box').classList.add('similarM')
 }
 if(el('.thread')&&chat){
  let head=el('.chat>.cap');if(head){head.classList.add('chatM');head.insertAdjacentHTML('beforeend','<small>'+ (at('WhatsApp')?L('Atención','Support'):org)+'</small>')}
 }
 if(hasPane){
  const ph=el('.panelhead'),th=el('.pane .thread')
  let own=!is('Sin número','Acceso sin verificar','Eliminación confirmada','Privado ajeno','Envío pendiente','Historial privado')&&selected&&!['old','system'].includes(selected[6])
  if(own&&at('Detalle','Resolucion')&&(!selected||selected[4]==='Lucía Fernández'||selected[6]==='follow'||is('Seguido'))){
  ph.insertAdjacentHTML('beforeend','<div class="followM">'+btn('followEdit',muted?L('WhatsApp silenciado','WhatsApp muted'):L('Avisos del pedido','Request alerts'),'link','Bell')+'</div>')}
  if(at('Sistema'))th.classList.add('systemM')
  if(at('Resolucion')&&el('.question'))el('.compose').classList.add('askM')
 }
 let reasons={'Revisión de audiencia':['Revisá quiénes pueden abrir el pedido y los archivos.','Review who can open the request and files.'],'Sin automatizaciones':['Soporte y tus avisos siguen disponibles.','Support and your alerts are still available.'],'Solo seguimiento':['Este pedido está en Míos porque lo seguís.','This request is in My requests because you follow it.'],'Propuesta revisada':['Revisá los cambios antes de enviar.','Review changes before sending.'],'Seguimiento vencido':['Terminó el silencio. Se aplican tus preferencias actuales.','Mute expired. Your current preferences apply.'],'Respuesta repetida':['La respuesta ya se registró.','Your reply was already recorded.'],'Recurso privado':['Solo el autor vigente recibe avisos de este pedido privado.','Only the current author receives alerts for this private request.'],'Sin novedades':['Estás al día.','You’re all caught up.'],'Enlace de aviso':['Abriste el pedido desde Avisos.','Opened from Alerts.'],'Regreso al pedido':['Grabación lista para revisar.','Recording ready for review.'],'Carga cancelada':['Se canceló la carga. Conservamos tu pedido.','Upload canceled. Your draft was kept.'],'Novedades pendientes':['El envío pendiente impide eliminar el pedido.','Deletion is blocked while delivery is pending.'],'Falla ya reportada':['El reporte ya está registrado.','The problem was already reported.'],'Confirmación repetida':['La solución ya estaba confirmada.','The fix was already confirmed.'],'Reapertura avisada':['Nuevo episodio. Revisaremos las preferencias de cada participante.','New episode. Each participant’s preferences will be checked.'],'Aviso de resolución':['Abriste una resolución desde Avisos.','Resolution opened from Alerts.'],'Respuesta del seguidor':['Podés responder. Solo quien creó el pedido puede confirmar la solución.','You can reply. Only the requester can confirm the fix.']}
 if(reasons[x]&&!at('Avisos','Preferencias'))(el('.pane .thread')||el('.chat .thread')||content).insertAdjacentHTML('afterbegin',note(L(...reasons[x])))
 if(x==='Solo seguidor'){el('.pane .panelhead .ib[data-go="delete"]')?.remove();el('.pane .thread')?.insertAdjacentHTML('beforeend',note(L('Solo el solicitante confirma la solución.','Only the requester can confirm the fix.')))}
 if(x==='Verificación necesaria'){allEl('[data-go="save"]').forEach(x=>x.disabled=true);content.insertAdjacentHTML('afterbegin',note(L('Verificá tu identidad antes de guardar.','Verify your identity before saving.'),true))}
 if(at('WhatsApp')&&x){
 const texts={'Entrega incierta':['No pudimos confirmar la entrega. Revisá la bandeja de la app.','Delivery is unconfirmed. Check the app inbox.'],'Enlace vencido':['El enlace venció. Abrí Soporte en la app.','Link expired. Open Support in the app.'],'Aviso de reapertura':['Se reabrió tu pedido. Abrí la app para revisarlo.','Your request was reopened. Open the app to review it.'],'Canal desactivado':['Tus avisos de Soporte están disponibles en la app.','Your support alerts are available in the app.'],'Cambio de cuenta':['Ingresá con la cuenta que recibió el enlace.','Sign in with the account that received the link.']}
 if(texts[x]&&el('.thread')){el('.thread').innerHTML=x==='Aviso de reapertura'?bubble('Soporte · Plataforma',L(...texts[x])):note(L(...texts[x]));if(x!=='Aviso de reapertura')el('.compose')?.remove()}
 }

 if(x==='Clasificación manual'&&el('.classM'))el('.classM').insertAdjacentHTML('beforeend',note(L('El equipo de Soporte revisa el pedido.','The support team reviews the request.')))
 if(at('Agente'))allEl('.content .box').forEach((el,j)=>el.querySelector('.cap').dataset.step=String(j+1).padStart(2,'0'))
 if(at('Video','Clasificacion','Similares')&&mobile()&&!dialog.open)requestAnimationFrame(()=>{let at=el('.clipM,.classM,.similarM');if(at)at.scrollIntoView({block:'start'})})
}
function configureFollow(){
 const code=at('Preferencias')?'SOP-279':selected?.[0],until=deadlines.get(muteKey())||'2026-12-18T09:00'
 pop(L('Avisos del pedido','Request alerts'),row(icon('Bell')+'<b>'+org+' · '+esc(code||'')+'</b>')+note(L('La bandeja sigue activa. Esta elección solo afecta a este pedido.','Your inbox stays active. This choice only affects this request.'))+check('muteM',L('Silenciar WhatsApp','Mute WhatsApp'),muted)+'<label>'+L('Silenciar hasta · Buenos Aires','Mute until · Buenos Aires')+'<input type="datetime-local" id="untilM" value="'+esc(until)+'"></label><span hidden role="alert" class="error" id="dateMsg">'+L('Elegí un momento posterior al 17/12/2026 a las 12:00.','Choose a time after December 17, 2026 at noon.')+'</span>'+note(L('Seguir un pedido no habilita un canal sin autorización.','Following a request does not authorize a channel.')),btn('restoreM',L('Restablecer','Reset'))+primary('saveM',L('Guardar','Save')))
}

  const is=(...ss)=>ss.includes(state),at=(...ps)=>ps.includes(page)
  const long='No se guardan los cambios del formulario de inscripción de nuevos proveedores de la sucursal de San Martín'
  const rows=[
    ['SOP-284','16/12/2026, 10:35','Problema','No puedo guardar el formulario','Lucía Fernández','En curso','new'],
    ['SOP-281','15/12/2026, 16:20','Mejora','Exportar el saldo por sucursal','Tomás Acosta','Recibido','follow'],
    ['SOP-279','14/12/2026, 09:12','Problema','El archivo adjunto no se abre','Lucía Fernández','Resuelto','new'],
    ['SOP-268','11/12/2026, 14:08','Problema','No llega el correo de invitación','Lucía Fernández','En curso','private'],
    ['SOP-265','10/12/2026, 11:40','Mejora','Filtrar contactos por localidad','Lucía Fernández','Recibido',''],
    ['SOP-259','09/12/2026, 12:00','Problema','La vista previa aparece en blanco','Tomás Acosta','Resuelto','follow'],
    ['SOP-254','08/12/2026, 16:14','Mejora','Ordenar las respuestas por fecha','Lucía Fernández','Resuelto',''],
    ['SOP-249','04/12/2026, 13:25','Problema','No se actualiza el saldo','Lucía Fernández','Resuelto',''],
    ['SOP-243','03/12/2026, 17:06','Mejora','Ver los envíos pendientes','Lucía Fernández','Resuelto',''],
    ['SOP-236','01/12/2026, 11:26','Problema','La descarga del informe se interrumpe','Lucía Fernández','Resuelto',''],
    ['SOP-227','26/11/2026, 10:12','Mejora','Agregar una columna de observaciones','Lucía Fernández','Resuelto',''],
    ['SOP-221','24/11/2026, 12:44','Problema','No se ve el logo en el PDF','Lucía Fernández','Resuelto','']
  ]
  title=tr(title);desc=tr(desc)
  if(is('Texto largo'))rows[0][3]=long
  if(is('Sin coincidencias')&&at('Pedidos'))q=tr('Inventario')
  if(is('Reingreso','Vacío inicial')||at('Borrar')&&is('Eliminado')){if(at('Borrar'))rows.splice(2,1);else rows.length=0}
  if(is('Envío incierto'))rows.unshift(['—','16/12/2026, 11:05','Problema','No se guarda la respuesta','Lucía Fernández','Enviando',''])
  const system=['F-8K2','16/12/2026, 11:02','Sistema','No se pudo procesar la solicitud','Sistema','Recibido','system']
  const old=['SOP-202','19/11/2026, 14:20','Problema','Error al modificar un usuario','Lucía Fernández','Resuelto','old']
  let hasReadAll=!is('Sin lectura total','Reingreso')
  const resolved=rows.find(r=>r[0]==='SOP-279')
  const guest=['SOP-275','12/12/2026, 10:30','Problema','Error al modificar un usuario','Julia Paz','En curso','old']
  let all=is('De todos','Resumen seguro','Historial privado','Privado ajeno')
  let selected=at('Sistema')?(is('Historial privado')?old:system):at('Resolucion','Borrar')?resolved:is('Seguido')?rows[1]:is('Privado ajeno')?guest:rows[0]
  if(selected&&is('Reabierto','Eliminación confirmada'))selected[5]=is('Reabierto')?'Reabierto':'Eliminado'
  if(scenario==='Recurso privado')selected[6]='private';if(scenario==='Solo seguidor'){selected[6]='follow';selected[4]='Tomás Acosta'};if(scenario==='Respuesta repetida')startState=state='Conversación';if(is('Sin número')){selected=['—','16/12/2026, 11:20',kind,title,'Lucía Fernández','Enviando',''];rows.unshift(selected)}
  const visible=()=>[...(all&&hasReadAll&&org==='Grupo Delta'?[system,guest,old]:[]),...rows].filter(r=>(special()!=='Solo seguimiento'||r[6]==='follow')&&(!filter||r[5]===filter)&&(!type||r[2]===type)&&tr(r[3]).toLowerCase().includes(q.toLowerCase())).sort((a,b)=>{
    const val=x=>sort===1?x[1].slice(0,10).split('/').reverse().join('')+x[1].slice(10):tr(x[sort])
    return val(a).localeCompare(val(b))*(asc?1:-1)
  })
  const thumb=()=>'<div class="thumb"><svg viewBox="0 0 240 135" aria-hidden="true"><rect width="240" height="135" fill="var(--fondo)"/><path fill="var(--lateral)" d="M0 0h43v135H0z"/><path fill="var(--superficie)" d="M43 0h197v25H43zM52 34h179v91H52z"/><rect x="179" y="7" width="48" height="11" rx="2" fill="var(--marca)"/><path stroke="var(--lateral-acento)" stroke-width="3" d="M6 12h26M6 28h18M6 42h24M6 56h27"/><path stroke="var(--borde)" stroke-width="8" d="M62 48h150M62 63h120M62 78h96M62 93h150M62 108h81"/><path stroke="var(--peligro)" stroke-width="2" fill="none" d="M156 73h56v10h-56z"/></svg></div>'
  function shell(h,body,tools='',opts={}){
    const {platform=false,section='Soporte',sub=org,back='',panel='',flush=false,noNav=false}=opts
    const person=platform?'Martín Paz':'Lucía Fernández',context=platform?'Plataforma':org
    const line=(t,i,a,on=false)=>'<'+(a?'button aria-label="'+t+'" data-go="'+a+'"':'div')+' class="w-ln '+(on?'on':'')+'">'+icon(i)+'<span>'+t+'</span></'+(a?'button':'div')+'>'
    const nav='<aside class="w-sb"><div class="w-mk">Portal</div><div class="org"><b>'+context+'</b><small>'+(platform?'Operador':'Organización')+'</small></div>'+'<div class="row rail">'+line('Inicio','House',platform?'':'Inicio',section==='Inicio')+ib('compact','ChevronsLeft','Contraer o expandir menú')+'</div>'+line('WhatsApp','MessageCircle',platform?'Agente':'',section==='WhatsApp')+(platform?line('Organizaciones','Building2',''):line('Gestión de formularios','Files','',section==='Formularios')+line('Avisos','Bell','Avisos',section==='Avisos'))+'<div class="grow"></div><div class="rule"></div>'+(platform?'':line('Soporte','CircleHelp','Pedidos',section==='Soporte'))+line(platform?'Configuración':'Administración','Settings',platform?'Limites':'',section==='Configuración')+'<div class="row who"><span class="avatar">'+person[0]+'</span><span>'+person+'<small>'+context+'</small></span></div></aside>'
    const top='<div class="w-tb"><span class="grow">Inicio '+(section==='Inicio'?'':'　/　'+section)+(section===h?'':'　/　<b>'+h+'</b>')+'</span>'+(platform?'':ib('bell','Bell','Avisos'))+'<span class="avatar">'+person[0]+'</span><div class="person">'+person+'<br><small>'+context+'</small></div></div>'
    const heading='<div class="grow"><h1>'+h+'</h1><small>'+sub+'</small></div>'
    const band='<header class="w-bnd">'+(back?ib(back,'ChevronLeft','Volver'):'')+heading+actions(tools)+'</header>'
    const list=at('Pedidos','Detalle','Sistema','Resolucion','Borrar')&&body.includes('id="results"')
    const bar='<header class="band ap-bar mobile">'+(back?ib(back,'ChevronLeft','Volver'):'')+heading+(list?ib('search','Search','Buscar')+ib('filters','SlidersHorizontal','Filtros'):'')+ib('menu','EllipsisVertical','Acciones')+'</header>'
    const navItem=(key,label,ico,active)=>btn(key,label,active?'on':'',ico)
    const bottom='<nav class="mobile nav ap-nav">'+(platform?navItem('Limites','Configuración','Settings',at('Limites'))+navItem('Agente','Asistente','MessageCircle',at('Agente')):navItem('Inicio','Inicio','House',false)+navItem('Inicio','Asistente','Sparkles',at('Inicio'))+navItem('Avisos','Avisos','Bell',section==='Avisos')+navItem('menu','Más','Menu',!at('Inicio')&&section!=='Avisos'))+'</nav>'
    root.innerHTML=nav+(panel?'<aside class="w-panel"><div class="pc">'+section+'</div>'+panel.split('|').map(t=>line(t,'',t==='Novedades'?'Avisos':t==='Preferencias de avisos'?'Preferencias':'',t===h||t==='Soporte'||t==='Novedades'&&h==='Avisos')).join('')+'</aside>':'')+'<div class="work">'+top+band+bar+'<main tabindex="-1" class="content '+(flush?'flush':'')+'">'+body+'</main>'+(list?btn('Nuevo','<span hidden>Nuevo pedido</span>','mobile fab','Plus').replace('<button','<button aria-label="Nuevo pedido"'):tools?'<div class="fixed mobile actions">'+tools+'</div>':'')+(noNav?'':bottom)+'</div>'
  }
  const find=(id='query')=>'<label class="row find">'+icon('Search')+'<input type="search" placeholder="Buscar pedidos" aria-label="Buscar pedidos" id="'+id+'" value="'+esc(q)+'"></label>'
  const chip=(a,t)=>btn(a,t+icon('ChevronDown'),'chip')
  function collection(){
    if(is('Reingreso','Vacío inicial')||!rows.length)return empty('Inbox','Todavía no tenés pedidos',is('Reingreso')?'Tus pedidos y seguimientos de esta nueva membresía van a aparecer acá.':'Cuando necesites ayuda, creá tu primer pedido.',primary('Nuevo','Nuevo pedido','Plus'))
    const list=visible(),start=more&&!mobile()?10:0,end=more?20:10
    if(!list.length)return empty('Search','No encontramos pedidos','Probá con otra búsqueda o cambiá los filtros.',btn('clear','Limpiar filtros'))
    const marker=r=>r[6]==='new'?'<span class="dot" role="img" aria-label="Novedades"></span>':r[6]==='follow'?'<span title="Seguís este pedido" aria-label="Seguís este pedido">'+icon('Users')+'</span>':['private','old'].includes(r[6])?'<span title="Privado" aria-label="Privado">'+icon('LockKeyhole')+'</span>':''
    const cells=list.slice(start,end).map((r,n)=>'<tr class="'+(r===selected&&!at('Pedidos')?'selected':'')+'"><td>'+marker(r)+'</td><td>'+r[0]+'</td><td>'+r[1]+'</td><td>'+r[2]+'</td><td class="subject">'+btn('open'+(n+start),esc(r[3]),r[6]==='new'?'link':'')+'</td>'+(all?'<td>'+r[4]+'</td>':'')+'<td>'+tag(r[5])+'</td></tr>').join('')
    const heads=['N.º','Fecha','Tipo','Título',all?'Solicitante':'','Estado'].map((t,i)=>t?'<th'+(sort===i?' aria-sort="'+(asc?'ascending':'descending')+'"':'')+'>'+btn('sort'+i,t,'',sort===i?asc?'ArrowUp':'ArrowDown':'')+'</th>':'').join('')
    return '<div class="box desk"><div class="scroll"><table><thead><tr><th aria-label="Relación"></th>'+heads+'</tr></thead><tbody>'+cells+'</tbody></table></div><div class="foot"><span class="grow">'+(start+1)+'–'+Math.min(end,list.length)+' de '+list.length+'</span>10 por página　 Página '+(more?2:1)+' de '+Math.ceil(list.length/10)+(more?ib('prev','ChevronLeft','Página anterior'):'')+(list.length>end?ib('next','ChevronRight','Página siguiente'):'')+'</div></div><div class="feed mobile">'+list.slice(0,end).map((r,n)=>btn('open'+n,'<div class="grow"><b>'+r[3]+'</b><small>'+r[0]+' · '+r[1].slice(0,10)+'</small>'+tag(r[5])+'</div>'+marker(r),'item')).join('')+(list.length>end?btn('next','Cargar más','link'):'')+'</div>'
  }
  function listPage(){
    const scope=!hasReadAll?'':'<div class="seg">'+btn('mine','Míos',all?'':'on')+btn('all','De todos',all?'on':'')+'</div>'
    shell('Soporte',stack((is('Actualización demorada')?note('Mostramos los últimos datos guardados. '+btn('refresh','Reintentar','link')):'')+'<div class="paper row wrap '+(!scope?'desk':'')+'">'+scope+'<div class="desk grow row wrap">'+find()+chip('type',type||'Tipo')+chip('status',filter||'Estado')+((filter||q||type)?btn('clear','Limpiar','link'):'')+'</div></div><div id="results">'+collection()+'</div>'),btn('refresh','Actualizar','btn','RefreshCw')+primary('Nuevo','Nuevo pedido','Plus'),{sub:org+' · '+(all?'Organización':'Empresa'),flush:true})
  }
  const privacy=()=>priv?'En '+org+' solo vos y quienes tienen lectura total pueden ver este pedido y sus archivos.':'En '+org+', tus compañeros con permiso pueden abrir la conversación y los archivos mientras el pedido recibido esté abierto. Quienes tienen lectura total también pueden verlo después.'
  const sent=()=>grid([['Organización',org],['Solicitante',is('Sin datos de contacto')?'—':'Lucía Fernández'],['Correo',is('Sin datos de contacto')?'—':'lucia@example.com'],['Pantalla','Formularios'],['Ruta','/formularios'],['Versión','16.12.2026'],(origin==='Falla'||is('Reporte preparado'))&&['Código','E-73C8'],is('Con IA')&&['Lo ordena','La IA de la app']])
  function editor(){
    const similar=at('Similares','Adhesion')&&!priv&&!is('Sin coincidencias')
    const matches=box('Pedidos parecidos',is('Buscando')?pad(row(spin+'Buscando…')):['No se guardan los cambios en Formularios','Error al guardar una inscripción'].map((t,n)=>'<div class="pad row"><small>SOP-'+(280-n*4)+'</small><div class="grow">'+btn('similar'+n,t,'link')+'</div>'+tag(n?'Recibido':'En curso')+'</div>').join(''))
    const invalid=is('Campo inválido')&&!title.trim()
    const form=box('El pedido',pad('<div><b>Tipo</b></div><div class="seg">'+['Problema','Mejora'].map(k=>btn(k,k,kind===k?'on':'')).join('')+'</div>'+field('title','Título',invalid?'':title)+(invalid?'<span role="alert" class="error">Escribí un título.</span>':'')+field('desc',kind==='Problema'?'¿Qué pasó?':'¿Qué te gustaría mejorar?',desc,4000,true)))
    const audience=box('Privacidad',pad(check('priv','Privado',priv)+'<div id="audience">'+privacy()+'</div>'))
    const files=is('Sin almacenamiento')?note('Los archivos no están disponibles. Podés enviar el texto del pedido.'):box('Capturas'+(photo?' · 1 de 5':''),(photo?pad(row(btn('preview',thumb(),'').replace('<button','<button aria-label="Ver captura"')+'<div class="grow">formulario.png<br><small>184 KB</small></div>'+ib('remove','Trash2','Quitar captura'))):'')+(is('Captura duplicada')?note('Ya agregaste esta captura.',true):''),btn('attach','Adjuntar','btn','Paperclip'))+box('Video',video?pad(videoCard()):'',video?ib('removeVideo','Trash2','Quitar video'):(mobile()?'':btn('record','Grabar pantalla','btn','Monitor'))+btn('attachVideo','Adjuntar video','btn','Video'))
    const provider=box('Lo que recibe el proveedor',pad('Soporte recibe el pedido, los archivos que adjuntes y estos datos.')+sent())
    const warning=is('Resultado incierto')?note('Todavía no pudimos confirmar el envío. '+btn('verify','Consultar estado','link'),true):is('Sin conexión')?note('Se perdió la conexión. Conservamos tu borrador. '+btn('retry','Reintentar','link'),true):is('Permiso denegado','Incompatible')?note(is('Incompatible')?'Este navegador no permite grabar. Adjuntá un video.':'No diste permiso para grabar la pantalla. Podés adjuntar un video.',true):is('Corte automático')?note('Llegaste a los 5 minutos. Revisá la grabación antes de enviar.'):''
    const tools=btn('cancel','Cancelar')+(is('Resultado incierto','Sin conexión','Permiso vencido','Interrumpido','Conflicto','Demasiado grande')?'':is('Enviando','Subiendo')?row(spin+'Enviando…'):primary('send',mobile()?'Revisar envío':'Enviar','Send'))
    shell('Nuevo pedido',stack(warning+'<div class="columns">'+stack(form+(mobile()?audience:'')+(similar?matches:'')+files)+stack((mobile()?'':audience)+provider)+'</div>'),tools,{sub:org+' · Soporte',back:'cancel',noNav:true})
    if(special()==='Sin Jira')pop(L('Pedido recibido','Request received'),note(L('Guardamos tu pedido. El proveedor todavía no confirmó el número. No hace falta repetirlo.','Your request is saved. The provider has not assigned a number yet. There is no need to resend it.')),primary('accepted','Ver pedido'));else if(is('Aceptado'))accepted()
    if(mobile()&&(at('Video','Clasificacion','Similares')||video||is('Captura duplicada','Reporte preparado','Sin datos de contacto'))){
      const boxes=root.querySelectorAll('.columns .box')
      const last=boxes[boxes.length-1]
      const target=at('Clasificacion')||is('Reporte preparado','Sin datos de contacto')?last:at('Similares')||is('Captura duplicada')?boxes[2]:boxes[boxes.length-2]
      target?.scrollIntoView({block:'center'})
    }
  }
  function accepted(){if(origin==='Falla'){go('Falla','Origen');toast('Recibimos tu pedido de soporte.');return}pop('Pedido recibido','<p>Lo guardamos en '+org+'. Podés seguir el envío desde Míos.</p>'+grid([['Título',esc(title)],['Estado',tag('Enviando')]]),primary('accepted','Ver pedido'));dialog.querySelector('[data-go=close]').textContent='Volver a Míos';dialog.querySelector('[data-go=close]').dataset.go='Pedidos'}
  function videoCard(){
    if(is('Demasiado grande'))return note('El video supera los 100 MB. Elegí uno más chico.',true)+btn('attachVideo','Elegir otro')
    if(is('Subiendo','Interrumpido','Permiso vencido','Conflicto'))return stack('<b>formulario.webm</b><progress value="64" max="100" aria-label="Carga del video"></progress>'+row(is('Subiendo')?spin+'Subiendo… 64 %':is('Conflicto')?'Cambió la carga. '+btn('resume','Revisar avance'):is('Permiso vencido')?'El permiso venció al 64 %. '+primary('resume','Renovar permiso'):'Carga interrumpida al 64 %. '+primary('resume','Reanudar')))
    return row(btn('play',thumb(),'').replace('<button','<button aria-label="Vista previa del video"')+'<div class="grow">formulario.webm<br><small>00:38 · 6,2 MB</small></div>'+ib('play','Play','Reproducir'))
  }
  const join=()=>pop('A mí también me pasa',grid([['Pedido',selected[0]],['Organización',org]])+
    stack('<b>Se comparte</b><p>Jira solo recibe un aviso de que alguien se sumó, sin identificarte. Si comentás, también recibe tu texto.</p>'+
      '<p>Soporte y quienes tienen acceso al pedido en tu organización pueden leer el comentario. Evitá incluir datos personales.</p>'+
      '<p>Tu identidad queda en la app. La descripción y las capturas quedan en tu borrador.</p>')+
    field('comment','Comentario opcional','',4000,true),primary('join','Sumarme'))
  function detail(){
    const sys=selected[6]==='system',oldCase=selected[6]==='old'||is('Privado ajeno'),deleted=is('Eliminación confirmada'),blocked=is('Acceso sin verificar','Envío pendiente'),follow=selected[6]==='follow'||is('Ya seguido'),colleague=at('Adhesion')&&!follow
    const res=at('Resolucion')||selected[5]==='Resuelto'
    const name=is('Sin autor')?'Solicitante':colleague||follow?'Tomás Acosta':is('Privado ajeno')?'Julia Paz':'Lucía Fernández'
    const titleText=selected[3]
    const status=deleted?'Eliminado':is('Reabierto')?'Reabierto':is('Sin número')?'Enviando':selected[5]
    const close=at('Adhesion')?'draft':'back'
    const head='<div class="panelhead"><div class="row"><div class="grow"><h2>'+(sys?'Falla del sistema':esc(titleText))+'</h2></div>'+(!sys&&!oldCase&&!blocked&&!follow&&!colleague&&(deleted||res&&(!at('Resolucion')||is('Plazo vencido','Confirmado')))?ib('delete','Trash2','Eliminar pedido'):'')+(!colleague&&!at('Adhesion')?ib('up','ArrowUp','Anterior')+ib('down','ArrowDown','Siguiente'):'')+ib(close,'X','Cerrar detalle')+'</div>'+(sys?'':row(tag(status)+(is('Sin número')?'':'<small>'+selected[0]+'</small>')+'<small>'+selected[1]+'</small>')+row('<small>'+org+(is('Desde WhatsApp')?' · WhatsApp':'')+(oldCase||selected[6]==='private'?' · Privado':follow?' · Lo seguís':'')+'</small>'))+'</div>'
    let msgs=note('Este pedido todavía no tiene número. Te avisaremos cuando se reciba.'),foot=''
    if(sys)msgs=box('Reporte automático · '+org,grid([['Referencia',selected[0]],['Fecha',selected[1]],['Estado',tag(status)],['Resumen',esc(titleText)]]))
    else if(!is('Sin número')){
      const example=oldCase?'No pude cambiar los datos de un usuario.':res?'El PDF aparece en blanco al abrirlo desde el teléfono.':colleague?'No se guardan las inscripciones. Al confirmar queda la pantalla en blanco.':follow?'¿Pueden revisar esta opción en la próxima versión?':selected===rows[0]?desc:'Me pasa al trabajar desde el teléfono. ¿Podrían revisarlo?'
      msgs='<div class="day">'+selected[1].slice(0,10)+'</div>'+bubble(name,esc(example)+(!oldCase&&!colleague&&!res&&selected===rows[0]?'<br>'+btn('play',icon('Play')+' Video · 00:38','link'):''),selected[1].slice(-5),!oldCase&&!colleague&&!follow)
      if(blocked)msgs+=note('No pudimos verificar el acceso a Jira. Conservamos el pedido y los envíos pendientes hasta recuperar el acceso.',true)
      else if(deleted)msgs+=note('Se confirmó la eliminación del pedido en Jira. La conversación se conserva acá.')
      else if(is('Lectura parcial'))msgs+=note('Faltan mensajes por cargar. Las novedades siguen pendientes. '+btn('retry','Reintentar','link'),true)
      else msgs+=bubble('Soporte',res?'Ya corregimos el problema. ¿Podés volver a probar?':'Recibimos tu pedido y lo estamos revisando.','11:03')
      if(!res&&!oldCase&&!colleague&&!blocked&&!deleted&&!is('Lectura parcial'))msgs+=bubble('Soporte','¿Te pasa también cuando usás la computadora?','11:08')
      if(is('Ya seguido'))msgs+=note('Ya seguís el pedido. Lo vas a encontrar en Míos.')
      if(is('Respuesta pendiente','Respuesta fallida'))msgs+=bubble('Lucía Fernández',esc(reply||'Sí, también me pasa desde la computadora.')+'<br>'+(is('Respuesta pendiente')?'Envío pendiente':btn('resend','No se envió · Reintentar','link')),'11:10',true)
      if(is('Reabierto','Confirmado'))msgs+=bubble('Lucía Fernández',is('Reabierto')?'Sigue pasando. '+esc(reply||'El PDF sigue en blanco.'):'Se arregló.','11:15',true)
      if(is('Conflicto','Plazo vencido','Nueva resolución'))msgs+=note(is('Conflicto')?'Esta resolución ya se confirmó en otra sesión.':is('Plazo vencido')?'Venció el plazo para confirmar la solución.':'Soporte volvió a resolver el pedido.')
      if(is('Cierre concurrente'))foot=note('El pedido se cerró antes de que pudieras sumarte.')+btn('draft','Volver al borrador')
      else if(colleague)foot=btn('draft','Volver al borrador')+primary('askjoin','A mí también me pasa')
      else if(at('Resolucion')&&is('Pregunta','Nueva resolución','Sigue pasando'))foot=is('Sigue pasando')?'<div class="grow">'+field('reply','¿Qué sigue pasando?',reply,3985,true)+'</div>'+actions(btn('question','Cancelar')+primary('reopen','Reabrir')):'<div class="grow question"><b>¿Se arregló?</b><br><small>Hasta el '+(is('Nueva resolución')?'26':'21')+'/12/2026</small></div>'+btn('problem','Sigue pasando')+primary('fixed','Se arregló')
      else if(!oldCase&&!deleted&&!blocked&&!at('Borrar')&&!is('Respuesta pendiente','Respuesta fallida','Lectura parcial'))foot='<input class="grow" id="reply" aria-label="Respuesta" placeholder="Escribí una respuesta" maxlength="4000">'+primary('reply','Enviar','Send')
    }
    root.querySelectorAll('.work,.w-sb').forEach(el=>el.inert=mobile())
    root.insertAdjacentHTML('beforeend','<aside class="pane" aria-label="Detalle del pedido" tabindex="-1">'+head+'<div class="thread">'+msgs+'</div>'+(foot?'<div class="compose">'+foot+'</div>':'')+'</aside>')
    $('.pane').focus({preventScroll:true})
    if(is('Confirmar adhesión'))join()
    if(is('Confirmación'))removeCase()
  }
  function removeCase(){pop('¿Eliminar este pedido?','<p>Se eliminan de '+org+' la conversación y los archivos. El pedido en Jira se conserva.</p>'+grid([['Pedido',selected[0]],['Título',esc(selected[3])]]),btn('removed','Eliminar pedido','btn dangerfill'))}
  function channels(){
    const wa=at('WhatsApp'),from=wa?'Soporte · Plataforma':'Asistente',say=t=>bubble(from,t,'10:4'+minute++),me=t=>bubble('Lucía Fernández',t,'10:4'+minute++,true)
    let chat='',tools='',minute=1
    if(!wa){
      chat=me('¿Me ayudás a avisar que no puedo guardar el formulario?')+say('Preparé un borrador para que lo revises antes de enviarlo.')+box('Pedido de soporte',grid([['Organización',org],['Tipo','Problema'],['Título',esc(title)],['Detalle',esc(desc)]]))
      tools=primary('review','Revisar pedido','Pencil')
    }else{
      chat=me('Necesito ayuda con la aplicación')+say('¿En qué te puedo ayudar?')
      tools=primary('identify','Soporte')+btn('operator','Hablar con alguien')
      if(!is('Entrada'))chat+=me('Soporte')
      if(is('Verificar identidad')){chat+=say('Verificá tu identidad para continuar.');tools=primary('org','Verificar identidad')}
      if(is('Elegir organización')){chat+=say('¿Para qué organización querés hacer el pedido?');tools=primary('delta','Grupo Delta')+btn('bosque','Bosque')}
      if(is('Privacidad')){
        chat+=me(org)+me('No puedo guardar el formulario. Te envío una captura.')+say('El proveedor recibe el pedido y los archivos. Si lo compartís, podrán verlos los compañeros con permiso mientras esté abierto. En privado, solo vos y quienes tienen lectura total en '+org+'.')
        tools=btn('share','Compartido')+btn('private','Privado','btn','LockKeyhole')
      }
      if(is('Revisar','Cambiar')){
        chat+=me(org+' · '+channel)+say('Revisá qué vas a enviar al proveedor.')+box('Pedido de soporte',grid([['Organización',org],['Privacidad',channel],['Tipo',kind],['Título',esc(title)],['Detalle',esc(desc)],['Fotos','1'],['Destinatario','Proveedor de la app · Jira']]))+say(privacy())
        tools=is('Cambiar')?btn('org','Organización')+btn('privacy','Privacidad')+btn('edit','Contenido'):btn('change','Cambiar algo')+primary('create','Crear pedido')
      }
      if(is('Aceptado','Aviso agrupado')){
        chat=is('Aceptado')?say('Recibimos tu pedido para '+org+'. Todavía no tiene número.'):say('Tenés una respuesta y una resolución en Soporte. Abrí la app para revisarlas.')
        tools=primary('waOpen','Abrir en la app','ExternalLink')
      }
      if(is('Operador','Consultas apagadas','Sin organizaciones','Propuesta vencida')){
        chat=say(is('Operador')?'Hola, soy Florencia. Voy a continuar con tu consulta.':is('Consultas apagadas')?'Podés continuar con el ingreso a la app.':is('Sin organizaciones')?'No encontramos una organización disponible para este pedido.':'La propuesta ya no está disponible. Volvé a empezar.')
        tools=is('Propuesta vencida')?btn('WhatsApp','Volver al inicio'):''
      }
    }
    shell(wa?'WhatsApp':'Inicio','<div class="chat"><div class="cap">'+icon(wa?'MessageCircle':'Sparkles')+'<h2>'+from+'</h2></div><div class="thread">'+chat+'</div>'+(tools?'<div class="compose">'+tools+'</div>':'')+'</div>', '',{section:wa?'WhatsApp':'Inicio',sub:wa?'Número de Plataforma':org,flush:true,noNav:wa})
    if(is('Propuesta vencida','Otra organización')&&!wa)root.querySelector('.chat').innerHTML=empty('LockKeyhole','La propuesta ya no está disponible','Volvé a pedir ayuda desde el acceso actual.',btn('Inicio','Volver a Inicio'))
    const thread=$('.thread');if(thread){present(thread);thread.scrollTop=thread.scrollHeight}
  }
  function notices(){
    const pref=at('Preferencias'),text=is('Reapertura')?'Se reabrió tu pedido':is('Nueva respuesta')?'Recibiste otra respuesta':is('Solo en la app')?'Se editó una respuesta':'Una respuesta y una resolución'
    const opts={section:'Avisos',panel:'Novedades|Preferencias de avisos',back:pref?'Avisos':'Pedidos'}
    if(pref){
      const info=is('Sin autorización')?'Falta autorizar WhatsApp. Seguís recibiendo los avisos en la bandeja.':is('Fuera de ventana')?'Pasaron más de 24 horas. Plataforma usa una plantilla aprobada.':is('Sin plantilla')?'La plantilla aún no está disponible. El aviso queda en la bandeja.':is('Reingreso')?'Elegí tus preferencias para esta nueva membresía.':is('Conflicto')?'Las preferencias cambiaron en otra sesión.':''
      shell('Preferencias de avisos',stack((info?note(info+(is('Conflicto')?btn('retry','Ver lo nuevo','link'):'')):'')+box('Soporte · '+org,grid([['Bandeja','Activa'],['Emisor','Número de Plataforma'],['Canal','WhatsApp']]))+box('Recibir por WhatsApp',pad(['Nueva respuesta pública','Resolución','Reapertura'].map((x,i)=>check('pref'+i,x,!is('Reingreso','Sin autorización'))).join('')))+note('Las ediciones y los cambios menores quedan en la app. Los cambios del mismo episodio se agrupan en un aviso.')),btn('Avisos','Cancelar')+(is('Conflicto','Sin autorización')?'':primary('savePrefs','Guardar cambios')),opts)
    }else{
      shell('Avisos',stack(box('Novedades',pad(row(icon('Bell')+'<div class="grow"><b>Soporte</b><br>'+btn('noticeOpen',text,'link')+'<br><small>16/12/2026, 11:08</small></div>'+ib('noticeOpen','ChevronRight','Abrir pedido'))))+box('Entrega',grid([['Bandeja','Recibido'],['WhatsApp',is('Solo en la app')?'Sin envío':'Número de Plataforma · 1 aviso']]))),btn('Preferencias','Preferencias','btn','Settings'),opts)
      if(is('Campana'))bell()
    }
  }
  function bell(){pop('Avisos',row(icon('Bell')+btn('noticeOpen','Soporte · Una respuesta y una resolución','link')),btn('Avisos','Ver avisos'))}
  function forms(){
    const rec=at('Grabacion')
    const f=box('Formularios', ['Inscripción al curso','Solicitud de reintegro','Registro de proveedores','Encuesta de atención','Datos de contacto'].map((x,n)=>'<div class="item row pad">'+icon('Files')+'<span class="grow">'+x+'</span>'+tag(n?'Publicado':'Borrador')+'</div>').join(''))
    shell('Diseñar formularios',f,'',{section:'Formularios'})
    if(rec){
      if(mobile()){editor();if(is('Cambio de organización'))switchOrg();else if(is('Cámara o galería','Grabando'))pop('Adjuntar un video',stack(btn('movie0','Cámara','btn','Camera')+btn('movie1','Galería','btn','Image')));return}
      root.insertAdjacentHTML('beforeend','<div class="record row wrap"><span class="dot"></span><b>Grabando · 00:38 / 05:00</b>'+btn('stop','Detener','btn','Square')+btn('switch','Cambiar organización','link')+'</div>')
      if(is('Cambio de organización'))switchOrg()
    }else if(!is('Origen')){
      root.insertAdjacentHTML('beforeend','<div class="record failure stack" role="alert"><b class="row">'+icon('CircleAlert')+'No pudimos guardar el formulario.</b>'+(is('Sin código')?'':'<span>Código E-73C8</span>')+actions(btn('forms','Cerrar')+(is('Sin código')?'':primary('report','Reportar el problema')) )+'</div>')
      if(is('Borrador existente'))pop('Tenés un pedido sin enviar','<p>Podés volver al borrador sin perder tus cambios.</p>',primary('draft','Ver borrador'))
    }
  }
  function switchOrg(){pop('¿Cambiar a Bosque?','<p>Se detendrá la grabación y se descartarán el video y el borrador de Grupo Delta.</p>',primary('switchYes','Cambiar y descartar'))}
  function platform(){
    if(at('Agente')){
      shell('Casos del asistente',stack(box('De los formularios',pad('Recibir una respuesta'))+(is('Sin Soporte')?'':box('De Soporte · 1',pad(row(icon('LockKeyhole')+'<b>Cuando alguien pide ayuda con la app</b>')+check('enabled','Pedir al soporte',true))))+(is('Caso propio')?box('Caso propio',pad(field('when','Cuándo',tr('Cuando falla el formulario'))+'<label>Qué hacer<select><option>Pedir al soporte</option><option>Derivar a un operador</option></select></label>')):'')+box('Siempre al final',pad('Derivar a una persona'))+(is('Operador')?note('Florencia está atendiendo la conversación. El asistente no interviene.'):'') ),is('Sin Soporte','Operador')?'':btn('test','Probar')+primary('save','Guardar cambios'),{platform:true,section:'WhatsApp',sub:'Plataforma · Atención automática',panel:'Consultas|Asistente|Casos del asistente'})
    }else{
      const limits=(t,list)=>box(t,pad(list.map(([k,v,u],i)=>'<label>'+k+'<div class="row"><input style="max-width:7rem" type="number" min="1" value="'+v+'"> '+u+'</div></label>').join('')))
      const conflict=is('Conflicto')?note('Otra persona modificó estos valores. '+btn('latest','Ver lo nuevo','link'),true)+box('Tamaño del video',grid([['Tu edición','80 MB'],['Último cambio','65 MB']])):''
      shell('Soporte',stack(conflict+'<div class="columns">'+stack(limits('Video',[['Tamaño máximo',is('Fuera de rango')?125:100,'MB'],['Duración máxima',5,'minutos'],['Permisos de carga',10,'por hora']])+(is('Fuera de rango')?note('El tamaño debe estar entre 1 y 100 MB.',true):'')+limits('Capturas',[['Cantidad por pedido',5,'archivos'],['Tamaño por captura',5,'MB']]))+stack(limits('Pedidos',[['Altas por persona',10,'por hora'],['Fallas automáticas por ámbito',20,'por día']])+limits('Pedidos resueltos',[['Esperar la confirmación',7,'días']])+limits('Pedidos cerrados',[['Conservar durante',90,'días']]))+'</div>'),btn('latest','Descartar cambios')+(is('Conflicto','Fuera de rango')?'':primary('save','Guardar cambios')),{platform:true,section:'Configuración',sub:'Plataforma · Todas las organizaciones',panel:'General|Archivos|Formularios|Soporte'})
      if(is('Guardado'))toast('Se guardaron los cambios.')
    }
  }
  const deadlines=new Map();const mutedKeys=new Set();if(muted)mutedKeys.add(org+'|'+(at('Detalle')?'SOP-284':'SOP-279'));function muteKey(){return org+'|'+(at('Detalle','Resolucion')?selected?.[0]:'SOP-279')} function render(){muted=mutedKeys.has(muteKey());
    if(dialog.open)dialog.close()
    snack.hidden=true
    if(is('Sin permiso','Organización no disponible','Módulo apagado','Acceso revocado','Enlace vencido','Otra organización','Sin lectura total')&&!(at('Pedidos')&&is('Sin lectura total'))){
      const change=is('Otra organización')&&at('Avisos')
      root.innerHTML='<main class="content">'+empty('LockKeyhole',change?'¿Cambiar de organización?':is('Organización no disponible')?state:is('Sin permiso','Sin lectura total')?'No tenés permiso para entrar':'Este contenido no está disponible',change?'Estás en Bosque. Para continuar, cambiá a Grupo Delta.':'Revisá el acceso seleccionado o volvé al inicio.',change?row(btn('stay','Cancelar')+primary('noticeOpen','Cambiar a Grupo Delta')):btn('exit','Volver al inicio'))+'</main>'
    }else if(is('Cargando','Error recuperable','Límite de solicitudes')){
      const loading=is('Cargando'),limit=is('Límite de solicitudes')
      shell(at('Preferencias','Avisos')?'Avisos':'Soporte',empty(loading?'Clock':'CircleAlert',loading?'Cargando…':limit?'Llegaste al límite de solicitudes':'No pudimos cargar la información',limit?'Volvé a intentarlo en 2 minutos.':loading?spin:'Conservamos tus cambios.',loading||limit?'':btn('retry','Reintentar')),'',{platform:at('Agente','Limites')})
    }else if(at('Inicio','WhatsApp'))channels()
    else if(at('Preferencias','Avisos'))effects()
    else if(at('Agente','Limites'))platform()
    else if(at('Falla','Grabacion')&&!is('Permiso denegado','Incompatible','Corte automático','Reporte preparado'))forms()
    else if(at('Nuevo','Similares','Video','Clasificacion','Falla','Grabacion')){
      if(is('Corte automático'))video=true
      editor()
      if(is('Reproducción'))play()
    }else if(at('Adhesion')){editor();detail()}
    else {listPage();if(!at('Pedidos')&&!is('Eliminado'))detail();if(is('Eliminado'))toast('Se eliminó el pedido de la organización.')}
    enhance()
    for(const option of root.querySelectorAll('.seg button'))option.setAttribute('aria-pressed',String(option.classList.contains('on')))
    root.querySelectorAll('.nav .on,.w-ln.on').forEach(el=>el.setAttribute('aria-current','page'))
    translateNewContent()
    document.body.dataset.ready='true'
  }
  function play(){pop('formulario.webm','<div class="viewer">'+thumb()+ib('pause','Play','Reproducir video')+'</div><progress aria-label="Reproducción" value="0" max="38"></progress><time>00:00 / 00:38</time>',btn('download','Descargar','btn','Download'))}
  const go=(p,s='Principal')=>{page=p;state=s;render();if(!dialog.open&&!$('.pane'))$('.content')?.focus({preventScroll:true})}
  const local=s=>go(page,s)
  const back=()=>{
    if(origin==='Avisos'){origin='';go('Avisos')}
    else if(origin==='WhatsApp'){origin='';go('WhatsApp','Aceptado')}
    else {go('Pedidos');const n=visible().indexOf(selected);root.querySelector('[data-go="open'+n+'"]')?.focus()}
  }
  function read(){
    if($('#title'))title=$('#title').value
    if($('#desc'))desc=$('#desc').value
    if($('#reply'))reply=$('#reply').value
  }
  const choose=(h,items,a)=>pop(h,stack(items.map((x,i)=>btn(a+i,x)).join('')))
  function click(a){if(a==='switchYes'||a==='stay'){prefs.fill(false);withdrawn=true;noBell=false}
    read()
    if(a==='followEdit')return configureFollow()
    if(a==='restoreM'||a==='saveM'){let until=$('#untilM').value;if(a==='saveM'&&$('#muteM').checked&&(!until||until<='2026-12-17T12:00')){$('#untilM').setAttribute('aria-invalid','true');$('#dateMsg').hidden=false;$('#untilM').focus();return}if(a==='saveM')deadlines.set(muteKey(),until);else deadlines.delete(muteKey());muted=a==='saveM'&&$('#muteM').checked;if(muted)mutedKeys.add(muteKey());else mutedKeys.delete(muteKey());render();return toast(muted?L('WhatsApp silenciado para este pedido.','WhatsApp muted for this request.'):L('Preferencias restablecidas.','Preferences restored.'))}
    if(a==='close')return dialog.close()
    if(a==='compact')return root.classList.toggle('narrow')
    if(a==='menu')return choose('Acciones',at('Agente','Limites')?['Configuración','Casos del asistente']:['Inicio','Soporte','Avisos','Actualizar'],'nav')
    if(a.startsWith('nav'))a=(at('Agente','Limites')?['Limites','Agente']:['Inicio','Pedidos','Avisos','refresh'])[+a.slice(3)]
    if(a==='Pedidos'||a==='Nuevo'){origin='';priv=false;video=false;photo=false;if(a==='Nuevo'){title='';desc=''}}
    if(['Pedidos','Nuevo','Inicio','Avisos','Preferencias','Limites','Agente','WhatsApp'].includes(a))return go(a,a==='WhatsApp'?'Entrada':'Principal')
    if(a==='refresh'){dialog.close();return toast('Se solicitó la actualización de los pedidos.')}
    if(a==='bell')return bell()
    if(a==='all'||a==='mine'){all=a==='all';more=false;if(!all&&type==='Sistema')type='';return go('Pedidos',is('Sin lectura total','Reingreso')?state:'Míos')}
    if(a==='search')return pop('Buscar pedidos',find('mobileQuery'),primary('apply','Buscar'))
    if(a==='filters')return pop('Filtros',stack(chip('type',type||'Tipo')+chip('status',filter||'Estado')+btn('clear','Limpiar filtros')),primary('apply','Aplicar'),'filters')
    if(a==='type')return choose('Tipo',['Todos','Problema','Mejora',...(all?['Sistema']:[])],'kind')
    if(a==='status')return choose('Estado',['Todos','En curso','Recibido','Resuelto','Enviando'],'filter')
    if(a==='clear'||a==='apply'||a.startsWith('kind')||a.startsWith('filter')){
      if(a==='clear')q=type=filter=''
      if(a==='apply'&&dialog.querySelector('input'))q=dialog.querySelector('input').value
      if(a.startsWith('kind'))type=['','Problema','Mejora','Sistema'][+a.slice(4)]
      if(a.startsWith('filter'))filter=['','En curso','Recibido','Resuelto','Enviando'][+a.slice(6)]
      more=false;return go('Pedidos',is('Sin lectura total','Reingreso')?state:'Míos')
    }
    if(a.startsWith('sort')){asc=sort===+a.slice(4)?!asc:true;sort=+a.slice(4);return render()}
    if(a==='next'||a==='prev'){more=a==='next';return render()}
    if(a.startsWith('open')||a==='up'||a==='down'){
      const list=visible(),n=a.startsWith('open')?+a.slice(4):list.indexOf(selected)+(a==='up'?-1:1)
      if(!list[n])return toast('Llegaste al extremo de la lista.')
      selected=list[n];more=n>=10;reply='';if(selected[6]==='new')selected[6]=''
      return go(selected===system||selected===old?'Sistema':selected===resolved?'Resolucion':'Detalle',selected===resolved?(selected[5]==='Reabierto'?'Reabierto':selected.fixed?'Confirmado':'Pregunta'):selected[0]==='—'?'Sin número':selected[5]==='Eliminado'?'Eliminación confirmada':'Conversación')
    }
    if(a==='back')return back()
    if(a==='cancel'){if(origin==='Inicio')return go('Inicio');if(origin==='Falla'||at('Falla'))return go('Falla','Origen');return back()}
    if(a==='Problema'||a==='Mejora'){kind=a;return render()}
    if(a==='attach'||a==='attachVideo')return choose(a==='attach'?'Adjuntar captura':'Adjuntar un video',mobile()?['Cámara','Galería']:['Elegir archivo'],a==='attach'?'file':'movie')
    if(a.startsWith('file')){const duplicate=photo;photo=true;return local(duplicate?'Captura duplicada':'Principal')}
    if(a.startsWith('movie')){video=true;return go('Video','Vista previa')}
    if(a==='remove'||a==='removeVideo'){if(a==='remove')photo=false;else video=false;return local('Principal')}
    if(a==='preview')return pop('formulario.png','<div class="viewer">'+thumb()+'</div>')
    if(a==='record')return go('Grabacion','Grabando')
    if(a==='switch')return switchOrg()
    if(a==='switchYes'||a==='stay'){org='Bosque';rows.length=0;hasReadAll=false;title=desc=q=reply=filter=type=origin='';photo=video=priv=all=more=false;return go('Pedidos','Vacío inicial')}
    if(a==='stop'||a==='resume'){video=true;go('Video','Vista previa');if(a==='resume')toast('Se completó la carga.');return}
    if(a==='play')return play()
    if(a==='pause'){dialog.querySelector('progress').value=18;dialog.querySelector('time').textContent='00:18 / 00:38';dialog.querySelector('[data-go=pause]').innerHTML=icon('Pause');return}
    if(a==='download'){dialog.close();return toast('Descarga simulada · formulario.webm')}
    if(a==='send'||a==='verify'||a==='confirmSend'){
      if(!title.trim()||!desc.trim()){
        const el=!title.trim()?$('#title'):$('#desc')
        el.setAttribute('aria-invalid','true');el.focus()
        if(!el.parentElement.querySelector('.error')&&!(el.id==='title'&&is('Campo inválido')))el.insertAdjacentHTML('afterend','<span class="error" role="alert">'+(!title.trim()?'Escribí un título.':'Completá la descripción.')+'</span>')
        return
      }
      if(a==='send'&&mobile())return pop('Revisá el envío',grid([['Título',esc(title)],['Privacidad',priv?'Privado':'Compartido'],['Archivos',(photo?'1 captura':'Sin capturas')+(video?' y 1 video':'')]])+note(privacy())+box('Lo que recibe el proveedor',sent()),primary('confirmSend','Enviar','Send'))
      return accepted()
    }
    if(a==='accepted'){selected=['—','16/12/2026, 11:20',kind,title,'Lucía Fernández','Enviando',priv?'private':''];rows.unshift(selected);q=type=filter='';return go('Detalle','Sin número')}
    if(a.startsWith('similar')){selected=['SOP-'+(a==='similar0'?280:276),'15/12/2026, 10:20','Problema',a==='similar0'?'No se guardan los cambios en Formularios':'Error al guardar una inscripción','Tomás Acosta','En curso',''];return go('Adhesion','Compañero')}
    if(a==='draft'){go('Similares','Coincidencias');root.querySelector('[data-go=similar0]')?.focus();return}
    if(a==='askjoin')return join()
    if(a==='join'){selected=[...selected];selected[6]='follow';if(!rows.some(r=>r[0]===selected[0]))rows.unshift(selected);return go('Detalle','Ya seguido')}
    if(a==='problem'){local('Sigue pasando');$('#reply')?.focus();return}
    if(a==='question')return local('Pregunta')
    if(a==='fixed'){selected.fixed=true;return local('Confirmado')}
    if(a==='reply'||a==='reopen'){
      if(!reply.trim()){$('#reply').focus();$('#reply').setAttribute('aria-invalid','true');return toast('Escribí una respuesta para continuar.')}
      if(a==='reopen')selected[5]='Reabierto'
      return local(a==='reply'?'Respuesta pendiente':'Reabierto')
    }
    if(a==='resend')return local('Respuesta pendiente')
    if(a==='delete')return removeCase()
    if(a==='removed'){const n=rows.indexOf(selected);if(n>=0)rows.splice(n,1);go('Pedidos');return toast('Se eliminó el pedido de la organización.')}
    if(a==='review'){origin='Inicio';return go('Nuevo')}
    if(a==='report'){origin='Falla';return go('Nuevo','Reporte preparado')}
    if(a==='forms')return local('Origen')
    if(a==='noticeOpen'&&(is('Reapertura','Nueva respuesta')||special()==='Aviso de reapertura')){origin='Avisos';selected=rows.find(r=>r[0]==='SOP-279')||rows[0];if(is('Reapertura')||special()==='Aviso de reapertura'){selected[5]='Reabierto';return go('Resolucion','Reabierto')}return go('Detalle','Conversación')}if(a==='noticeOpen'&&special()==='Lectura incompleta'){origin='Avisos';selected=rows[2];return go('Detalle','Lectura parcial')}if(a==='noticeOpen'&&selected?.[5]==='Reabierto'){origin='Avisos';return go('Resolucion','Reabierto')}if(a==='noticeOpen'){if(!rows.length){dialog.close();return go('Avisos','Enlace vencido')}origin='Avisos';org='Grupo Delta';selected=rows.find(r=>r[0]==='SOP-279')||rows[0];return go('Resolucion',selected.fixed?'Confirmado':'Pregunta')}
    if(a==='savePrefs'){prefs=prefs.map((v,i)=>$('#pref'+i)?.checked??v);go('Avisos');return toast('Se guardaron tus preferencias en '+org+'.')}
    if(a==='save'){return toast('Se guardaron los cambios.')}
    if(a==='test')return pop('Probar el asistente',note('Vista previa · No se crea un pedido.')+bubble('Asistente','Elegí la organización para tu pedido.'))
    if(a==='exit'){dialog.close();root.innerHTML='<main class="content">'+empty('House','Inicio','Acceso actual')+'</main>';return}
    if(a==='retry'||a==='latest')return local(at('Resolucion')?'Pregunta':at('WhatsApp')?'Entrada':'Principal')
    if(a==='delta'||a==='bosque'){org=a==='delta'?'Grupo Delta':'Bosque';return local('Privacidad')}
    if(a==='share'||a==='private'){priv=a==='private';channel=priv?'Privado':'Compartido';return local('Revisar')}
    if(a==='edit')return pop('Cambiar el pedido',field('title','Título',title)+field('desc','Detalle',desc,4000,true),primary('edited','Revisar'))
    if(a==='waOpen'&&is('Aviso agrupado'))return click('noticeOpen');if(a==='waOpen'){origin='WhatsApp';if(org!=='Grupo Delta'){rows.length=0;hasReadAll=false;}selected=['SOP-285','16/12/2026, 11:35',kind,title,'Lucía Fernández','Recibido',priv?'private':''];rows.unshift(selected);return go('Detalle','Desde WhatsApp')}
    const next={operator:'Operador',identify:'Verificar identidad',org:'Elegir organización',privacy:'Privacidad',change:'Cambiar',edited:'Revisar',create:'Aceptado'}
    if(next[a])local(next[a])
  }
  document.addEventListener('click',event=>{const target=event.target.closest('[data-go]');if(target){click(target.dataset.go);translateNewContent()}else event.target.closest('tr')?.querySelector('td button[data-go]')?.click()})
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!dialog.open&&$('.pane'))click(at('Adhesion')?'draft':'back')})
  document.addEventListener('input',e=>{
    if(e.target.id==='query'&&!dialog.open){q=e.target.value;more=false;$('#results').innerHTML=collection();present($('#results'))}
    if(e.target.id==='title'&&!dialog.open){if(e.target.value.trim())root.querySelector('.error')?.remove();clearTimeout(typing);typing=setTimeout(()=>{if($('#title')&&$('#title').value.toLowerCase().includes(english?'save':'guardar')&&!priv&&!dialog.open&&at('Nuevo')){read();go('Similares','Coincidencias');$('#title').focus()}},650)}
  })
  document.addEventListener('change',e=>{if(e.target.id==='priv'){read();priv=e.target.checked;render();$('#priv').focus()}})
  if(at('Adhesion'))selected=['SOP-280','15/12/2026, 10:20','Problema','No se guardan los cambios en Formularios','Tomás Acosta','En curso','']
  if(at('Adhesion')&&is('Ya seguido'))selected[6]='follow';if(at('Falla'))origin='Falla'
  if(is('Campo inválido'))title=''
  if(at('Grabacion')&&mobile()&&is('Cambio de organización'))video=true
  render()
}
