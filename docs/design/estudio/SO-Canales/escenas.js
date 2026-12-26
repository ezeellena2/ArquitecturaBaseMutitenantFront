// Soporte en los canales. Datos ficticios en la memoria del tablero: no llama a la IA, a Jira ni a Meta.
function soporteCanales(){
  const root=document.querySelector('#dc-root .sc-host #so')
  if(!root||root.dataset.view.includes('{{')||root.dataset.language.includes('{{'))return requestAnimationFrame(soporteCanales)
  const en=root.dataset.language==='English',L=(es,inEn)=>en?inEn:es
  document.documentElement.lang=en?'en-US':'es-AR'
  const page=root.dataset.page
  let state=root.dataset.view,open=null,filtro=false
  const is=(...s)=>s.includes(state)
  const icon=i=>'<svg aria-hidden="true"><use href="#i'+i+'"/></svg>'
  const btn=(go,label,cls='',i='')=>'<button class="btn '+cls+'" data-go="'+go+'">'+(i?icon(i):'')+label+'</button>'
  const link=(go,label,i='')=>'<button class="link" data-go="'+go+'">'+label+(i?icon(i):'')+'</button>'
  const ib=(go,i,label,cls='')=>'<button class="ib '+cls+'" data-go="'+go+'" aria-label="'+label+'" title="'+label+'">'+icon(i)+'</button>'
  const dato=(k,v,cls='')=>'<div class="'+cls+'"><dt>'+k+'</dt><dd>'+v+'</dd></div>'
  // Fecha completa, con la hora después de una coma, como en toda la app.
  const F=s=>{if(!en)return s;const [d,m,y]=s.slice(0,10).split('/'),h=s.slice(12);if(!h)return m+'/'+d+'/'+y;const [H,M]=h.split(':').map(Number);return m+'/'+d+'/'+y+', '+(H%12||12)+':'+String(M).padStart(2,'0')+' '+(H<12?'AM':'PM')}
  const punto=(s,label)=>'<span class="estado"><i class="dot '+s+'"></i>'+label+'</span>'

  /* Marco */
  function marco({platform=false,activo,panel,titulo,sub,ico='Files',atras='',tools='',cuerpo,lado='',pie='',nav=''}){
    const quien=platform?'Martín Paz':is('¿Cuántos abrimos?')?'Valeria Castro':'Lucía Fernández',donde=platform?L('Plataforma','Platform'):'Grupo Delta'
    const ln=(t,i,on,fl=true)=>'<button class="w-ln '+(on?'on':'')+'" data-go="">'+(i?icon(i):'')+'<span>'+t+'</span>'+(fl?'<svg class="fl" aria-hidden="true"><use href="#iChevronRight"/></svg>':'')+'</button><div class="sep"></div>'
    const menu=platform?ln(L('Inicio','Home'),'House',false,false)+ln(L('Gestión','Management'),'Building2',activo!=='admin')+ln('WhatsApp','MessageCircle',false)
      :ln(L('Inicio','Home'),'House',false,false)+ln('WhatsApp','MessageCircle',false)+ln(L('Gestión de formularios','Manage forms'),'Files',activo==='forms')
    const lateral='<aside class="w-sb"><div class="w-mk">Portal</div><div class="w-cx"><b>'+donde+'</b><small>'+(platform?L('Administración del servicio','Service administration'):L('Organización','Organization'))+'</small></div><div class="sep"></div>'+menu+'<div class="grow"></div><div class="sep"></div>'+(platform||is('Sin Soporte')?'':ln(L('Soporte','Support'),'CircleHelp',false,false))+ln(L('Administración','Administration'),'ShieldCheck',activo==='admin')+'<div class="w-us"><span class="avatar">'+quien[0]+'</span><div class="grow"><b>'+quien+'</b><small>'+(platform?'martin@example.com':quien.split(' ')[0].toLowerCase().replace('í','i')+'@example.com')+'</small></div></div></aside>'
    const segundo='<aside class="w-panel"><div class="pc">'+panel.t+'</div>'+panel.items.map(([t,i])=>'<button data-go="" class="w-ln '+(t===panel.on?'on':'')+'">'+icon(i)+'<span>'+t+'</span></button>').join('')+'</aside>'
    const arriba='<div class="w-tb"><span class="migas">'+panel.migas.slice(0,-1).join(' &nbsp;/&nbsp; ')+' &nbsp;/&nbsp; <b>'+panel.migas.at(-1)+'</b></span>'+ib('asistente','Sparkles',L('Asistente','Assistant'),lado?'on':'')+ib('','Bell',L('Avisos','Notifications'))+'<span class="avatar">'+quien[0]+'</span><div class="person"><b>'+quien+'</b><small>'+donde+'</small></div></div>'
    const barra='<header class="ap-bar mobile">'+(atras?ib('','ChevronLeft',L('Volver','Back'),'atras'):'')+'<div class="grow"><h1>'+titulo+'</h1><small>'+panel.t+'</small></div>'+ib('asistente','Sparkles',L('Asistente','Assistant'),lado?'on':'')+ib('','EllipsisVertical',L('Acciones','Actions'))+'</header>'
    const banda='<header class="hero"><span class="ico">'+icon(ico)+'</span><div class="grow"><h1>'+titulo+'</h1><small>'+sub+'</small></div>'+tools+'</header>'
    const abajo='<nav class="nav mobile">'+(nav||[[L('Inicio','Home'),'House'],['Chats','MessageCircle'],[L('Contactos','Contacts'),'Users'],[L('Más','More'),'Menu']].map(([t,i],n)=>'<button data-go="" class="'+(n===3?'on':'')+'">'+icon(i)+t+'</button>').join(''))+'</nav>'
    root.innerHTML=lateral+segundo+'<div class="work">'+arriba+barra+'<main class="content" tabindex="-1">'+banda+cuerpo+'</main>'+pie+abajo+'</div>'+lado
  }

  /* 1 · El Asistente ayuda y, si no alcanza, ofrece el pedido */
  const T={
    pide:L('No me anda la planilla, no la puedo bajar','The spreadsheet isn’t working, I can’t download it'),
    ayuda:L('Se baja con <b>Exportar a Excel</b>, <span class="sd">arriba a la derecha</span><span class="sm">en ⋮</span>, y vos tenés permiso. Si hay un filtro puesto, baja solo lo filtrado.','Use <b>Export to Excel</b> <span class="sd">at the top right</span><span class="sm">under ⋮</span>. You have permission to do it. If a filter is on, it only downloads what you see.'),
    pregunta:L('¿Qué pasa cuando lo tocás?','What happens when you select it?'),
    sigue:L('Queda cargando y no baja nada. Probé dos veces','It keeps loading and nothing downloads. I tried twice'),
    ofrece:L('Con lo que me contás, esto lo tiene que ver soporte. Te preparé el pedido. Revisalo antes de enviarlo:','From what you’re telling me, support needs to look at this. I prepared the request. Check it before you send it:'),
    titulo:L('No puedo exportar la planilla','I can’t export the spreadsheet'),
    detalle:L('En las respuestas de «Visita a cliente» toco «Exportar a Excel», queda cargando y no baja nada. Probé dos veces.','In the “Client visit” responses I select “Export to Excel”, it keeps loading and nothing downloads. I tried twice.'),
    ven:L('Soporte y vos. Tus compañeros, mientras esté abierto. Y siempre, quienes pueden ver los pedidos de todos.','Support and you. Your coworkers, while it’s open. And always, people who can see everyone’s requests.'),
    efecto:L('Va al equipo de soporte de la aplicación con tu nombre, tu correo y en qué pantalla estabas. Después de enviarlo no se puede cambiar ni borrar.','It goes to the app’s support team with your name, your email and the screen you were on. Once sent, it can’t be changed or deleted.'),
    listo:L('Listo. Soporte ya tiene tu pedido.','Done. Support has your request.'),
    luego:L('Por ahora no te llega un aviso: mirá ahí en qué está, o preguntame.','You won’t get a notification for now: check its status there, or ask me.'),
  }
  const yo=t=>'<div class="yo">'+t+'</div>'
  const ella=t=>'<div class="ella"><div class="quien">'+icon('Sparkles')+L('Asistente','Assistant')+'</div>'+t+'</div>'
  const tarjeta=(titulo,filas,efecto,botones,mas='')=>'<article class="tarjeta"><header>'+icon('CircleHelp')+'<div><small>'+L('Pedido a soporte · sin enviar','Support request · not sent')+'</small><b>'+titulo+'</b></div></header><dl class="datos">'+filas+'</dl><p class="efecto">'+efecto+'</p><div class="botones">'+botones+'</div>'+mas+'</article>'
  const pedido=()=>tarjeta(T.titulo,dato(L('Tipo','Type'),L('Problema','Problem'))+dato(L('Privado','Private'),'No')+dato(L('Detalle','Details'),T.detalle,'todo texto')+dato(L('Lo ven','Who can see it'),T.ven,'todo texto'),T.efecto,btn('enviar',L('Enviar a soporte','Send to support'),'primary','Send')+btn('cambiar',L('Cambiar algo','Change something')),'<div class="mas">'+link('pantalla',L('Abrir en la pantalla: privado o con capturas','Open the screen: private or with screenshots'),'ChevronRight')+'</div>')
  const hecho=()=>'<div class="hecho">'+icon('CircleCheck')+'<div class="grow"><b>'+T.listo+'</b><br><small>'+T.titulo+'</small><br><small>'+T.luego+'</small><br>'+link('ver',L('Ver pedido','View request'),'ChevronRight')+'</div></div>'
  const primero=()=>yo(T.pide)+ella('<p>'+T.ayuda+'</p><p>'+T.pregunta+'</p>'+link('',L('Ver ayuda: exportar respuestas','See help: exporting responses'),'ChevronRight'))
  const hilo={
    'Primero ayuda':primero,
    'Ofrece el pedido':()=>primero()+yo(T.sigue)+ella('<p>'+T.ofrece+'</p>'+pedido()),
    'Enviado':()=>yo(T.sigue)+ella('<p>'+T.ofrece+'</p>'+hecho()),
    '¿En qué quedó?':()=>yo(L('¿En qué quedó mi pedido de la planilla?','What happened with my spreadsheet request?'))+ella('<p>'+L('«No puedo exportar la planilla» está <b>en curso</b> desde el 26/12/2026, 16:20.','“I can’t export the spreadsheet” has been <b>in progress</b> since 12/26/2026, 4:20 PM.')+'</p>'+link('ver',L('Ver pedido','View request'),'ChevronRight')),
    '¿Cuántos abrimos?':()=>yo(L('¿Cuántos pedidos a soporte abrimos este mes?','How many support requests did we open this month?'))+ella('<p>'+L('Del 01/12/2026 al 31/12/2026 abrieron <b>12</b>. De esos, siguen abiertos 3.','From 12/01/2026 to 12/31/2026 you opened <b>12</b>. 3 of them are still open.')+'</p><div class="tarjeta mini"><table><thead><tr><th>'+L('Tipo','Type')+'</th><th>'+L('Pedidos','Requests')+'</th></tr></thead><tbody><tr><td>'+L('Problema','Problem')+'</td><td>9</td></tr><tr><td>'+L('Mejora','Improvement')+'</td><td>3</td></tr></tbody></table></div><div class="row wrap">'+link('ver',L('Ver pedidos','View requests'),'ChevronRight')+link('',L('Descargar planilla','Download spreadsheet'),'Download')+'</div>'),
    'Solo los suyos':()=>yo(L('¿Cuántos pedidos a soporte abrimos este mes?','How many support requests did we open this month?'))+ella('<p>'+L('Del 01/12/2026 al 31/12/2026 vos abriste <b>3</b>.','From 12/01/2026 to 12/31/2026 you opened <b>3</b>.')+'</p><p>'+L('Para ver los de todos hace falta el permiso «Ver los pedidos de todos». Pedíselo a quien administra la organización.','To see everyone’s you need the “View everyone’s requests” permission. Ask whoever manages the organization.')+'</p>'+link('ver',L('Ver mis pedidos','View my requests'),'ChevronRight')),
    'Pedido privado':()=>yo(L('Mandale a soporte, en privado, que veo los sueldos de otra persona','Tell support, privately, that I can see someone else’s salary'))+ella('<p>'+L('Lo dejé armado. Como es privado, revisá en la pantalla quién lo va a leer antes de enviarlo.','It’s ready. Since it’s private, check on the screen who will read it before you send it.')+'</p>'+tarjeta(L('Veo los sueldos de otra persona','I can see someone else’s salary'),dato(L('Tipo','Type'),L('Problema','Problem'))+dato(L('Privado','Private'),L('Sí','Yes'))+dato(L('Lo ven','Who can see it'),L('Soporte, vos y quienes pueden ver los pedidos de todos','Support, you and people who can see everyone’s requests'),'todo texto'),T.efecto,btn('pantalla',L('Revisar en Soporte','Review in Support'),'primary','LockKeyhole'))),
  }
  function wa(){
    const m=(t,h,mio)=>'<div class="m '+(mio?'yo':'')+'">'+t+'<time>'+h+'</time></div>',p=t=>'<p>'+t+'</p>'
    const charla=is('WhatsApp · Ayuda y pedido')
      ?m(T.pide,'16:01',1)+m(p(L('Se baja con <b>Exportar a Excel</b>, en las respuestas del formulario: en la compu, arriba a la derecha; en el celular, en ⋮. ¿En qué formulario te pasa?','Use <b>Export to Excel</b> in the form’s responses: at the top right on a computer, under ⋮ on a phone. Which form is it?')),'16:01')+m(L('En Visita a cliente. Queda cargando y no baja nada, probé dos veces','In Client visit. It keeps loading and nothing downloads, I tried twice'),'16:02',1)
        +m(p(L('Te preparé el pedido. Sale cuando toques «Enviar a soporte»:','I prepared the request. It’s sent when you tap “Send to support”:'))+p('<b>'+T.titulo+'</b><br>'+L('Problema','Problem')+' · '+T.detalle)+'<p class="chico">'+L('Va con tu nombre y tu correo. Lo ven tus compañeros mientras esté abierto y, siempre, quienes pueden ver los pedidos de todos. Después no se puede cambiar ni borrar.','It goes with your name and email. Your coworkers can see it while it’s open and people who can see everyone’s requests always can. It can’t be changed or deleted later.')+'</p>'+p(L('Si es privado o lleva fotos, terminalo en la app: ','If it’s private or has photos, finish it in the app: ')+'<a>app.example.com/org/soporte/nuevo</a>'),'16:02')
        +'<button class="bt" data-go="">'+L('Enviar a soporte','Send to support')+'</button><button class="bt" data-go="">'+L('Cambiar algo','Change something')+'</button>'
        +m(L('Enviar a soporte','Send to support'),'16:03',1)+m(p(T.listo+' '+L('Por ahora no te llega un aviso: preguntame por acá.','You won’t get a notification for now: ask me here.'))+'<a>app.example.com/org/soporte/7c2e</a>','16:03')
      :m(L('¿En qué quedó lo de la planilla?','What happened with the spreadsheet?'),'09:12',1)+m(p(L('«No puedo exportar la planilla» está <b>en curso</b> desde el 26/12/2026, 16:20.','“I can’t export the spreadsheet” has been <b>in progress</b> since 12/26/2026, 4:20 PM.'))+'<a>app.example.com/org/soporte/7c2e</a>','09:12')
        +m(L('Y necesito avisarles algo privado','And I need to tell them something private'),'09:14',1)+m(p(L('Mejor contalo en la app: lo que escribís acá queda en este chat y lo puede leer quien atiende el número. Te lo dejo abierto con «Privado» marcado:','Better tell them in the app: what you type here stays in this chat, and whoever answers this number can read it. I’ll open it with “Private” already on:'))+'<a>app.example.com/org/soporte/nuevo</a>','09:14')
    return '<section class="wa mobile"><header>'+icon('ChevronLeft')+'<span class="avatar">D</span><div class="grow"><b>Grupo Delta</b><small>'+L('Cuenta de empresa','Business account')+'</small></div>'+icon('EllipsisVertical')+'</header><div class="hilo">'+charla+'</div><div class="escribir"><span>'+L('Mensaje','Message')+'</span></div></section>'
  }
  function Ayuda(){
    const filas=[['VIS-000130','15/12/2026, 16:20','Paula Méndez','Corralón El Puente'],['VIS-000129','15/12/2026, 11:47','Florencia Fuentes','Obra Centro'],['VIS-000128','14/12/2026, 17:02','Martín Paz','Distribuidora Norte'],['VIS-000127','14/12/2026, 09:30','Marta Gil','Ferretería Sur'],['VIS-000126','13/12/2026, 15:30','Tomás Acosta','Ferretería Rosales'],['VIS-000125','13/12/2026, 14:10','Bruno Silva','Obra Centro'],['VIS-000124','13/12/2026, 12:20','Paula Méndez','Corralón El Puente'],['VIS-000123','13/12/2026, 11:04','Tomás Acosta','Ferretería Rosales']]
    const nombre=L('Visita a cliente','Client visit'),tabla='<div class="card desk"><div class="filtros"><span class="find">'+icon('Search')+L('Buscar en textos largos','Search long text')+'</span><span class="chip">'+L('Empresa','Company')+icon('ChevronDown')+'</span></div><table><thead><tr><th>'+L('N.º','No.')+'</th><th>'+L('Recibida ↓','Received ↓')+'</th><th>'+L('Cargó','Entered by')+'</th><th>'+L('Cliente','Client')+'</th></tr></thead><tbody>'+filas.map(r=>'<tr>'+r.map((c,i)=>'<td>'+(i===1?F(c):i?c:'<b>'+c+'</b>')+'</td>').join('')+'</tr>').join('')+'</tbody></table><div class="pie"><span class="grow">1–8 '+L('de','of')+' 24</span>'+L('Página 1 de 3','Page 1 of 3')+'</div></div>'
      +'<div class="card lista mobile">'+filas.map(r=>'<button data-go=""><span class="grow"><b>'+r[0]+'</b><small>'+L('Cliente','Client')+' '+r[3]+'</small></span></button>').join('')+'</div>'
    const lado='<aside class="ia" aria-label="'+L('Asistente','Assistant')+'"><header>'+icon('Sparkles')+'<h2>'+L('Asistente','Assistant')+'</h2>'+ib('','Clock',L('Conversaciones','Conversations'))+ib('','X',L('Cerrar','Close'))+'</header><div class="lugar"><span class="grow">'+L('Estás en','You’re in')+' <b>'+L('Respuestas','Responses')+' · '+nombre+'</b></span>'+ib('','X',L('Quitar la referencia','Remove reference'))+'</div><div class="hilo" id="hilo">'+(hilo[state]||primero)()+'</div><div class="escribir">'+icon('Paperclip')+'<span class="grow">'+L('Escribí tu consulta','Type your question')+'</span><button class="btn primary" data-go="" aria-label="'+L('Enviar','Send')+'">'+icon('ArrowUp')+'</button></div></aside>'
    marco({activo:'forms',titulo:nombre,sub:L('Versión 4 publicada · 24 respuestas','Version 4 published · 24 responses'),atras:1,tools:btn('',L('Exportar a Excel','Export to Excel'),'desk'),
      panel:{t:L('Gestión de formularios','Manage forms'),on:L('Formularios','Forms'),items:[[L('Formularios','Forms'),'Files'],[L('Documentos recibidos','Received documents'),'Inbox'],[L('Catálogos','Lists'),'Menu'],[L('Biblioteca','Library'),'Film']],migas:[L('Inicio','Home'),L('Gestión de formularios','Manage forms'),L('Formularios','Forms'),nombre]},cuerpo:tabla,lado:state.startsWith('WhatsApp')?wa():lado})
    const h=root.querySelector('.hilo'),abajo=()=>{if(h&&is('Ofrece el pedido'))h.scrollTop=h.scrollHeight}
    abajo();document.fonts.ready.then(abajo)
  }

  /* 2 · Lo que ve Plataforma */
  const falta=L('Falta pasarlo','Not sent yet')
  const rows=[
    [T.titulo,'Grupo Delta','curso',L('En curso','In progress'),'26/12/2026, 16:02','SOP-291',''],
    [L('El comprobante sale en blanco','The receipt comes out blank'),'Grupo Delta','nuevo',L('Recibido','Received'),'26/12/2026, 15:40','',''],
    [L('Veo los sueldos de otra persona','I can see someone else’s salary'),'Grupo Delta','nuevo',L('Recibido','Received'),'26/12/2026, 11:15','SOP-290','privado'],
    [L('Filtrar contactos por localidad','Filter contacts by city'),'Bosque','nuevo',L('Recibido','Received'),'26/12/2026, 10:05','SOP-289',''],
    [L('Ver los saldos por sucursal','View balances by branch'),'Bosque','curso',L('En curso','In progress'),'23/12/2026, 09:48','SOP-284',''],
    [L('No llega el correo de invitación','The invitation email doesn’t arrive'),'Cooperativa Horizonte','listo',L('Resuelto','Resolved'),'22/12/2026, 14:21','SOP-281',''],
    [L('Ordenar las respuestas por fecha','Sort responses by date'),'Grupo Río','listo',L('Resuelto','Resolved'),'21/12/2026, 17:33','SOP-279',''],
    [L('El archivo adjunto no se abre','The attachment won’t open'),'Bosque','listo',L('Resuelto','Resolved'),'20/12/2026, 08:57','SOP-276',''],
  ]
  const jira=r=>r[5]?'<span class="link">'+r[5]+icon('ExternalLink')+'</span>':punto('falta',falta)
  const candado=r=>r[6]?'<span title="'+L('Privado','Private')+'" aria-label="'+L('Privado','Private')+'">'+icon('LockKeyhole')+'</span>':''
  const captura=n=>btn('',L('Ver captura ','View screenshot ')+n,'','Eye')
  function ficha(r){
    const chat=r[5]==='SOP-289',desde=chat?L('Asistente','Assistant'):r[5]?L('Nuevo pedido','New request'):L('Aviso de error','Error notice')
    return '<aside class="pane" tabindex="-1" aria-label="'+r[0]+'"><header>'+ib('cerrar','ChevronLeft',L('Volver a Soporte','Back to Support'),'mobile')+'<h2>'+r[0]+'</h2>'+ib('antes','ArrowUp',L('Anterior','Previous'),'desk')+ib('despues','ArrowDown',L('Siguiente','Next'),'desk')+ib('cerrar','X',L('Cerrar','Close'),'desk')+'</header><div class="cuerpo">'
      +(r[6]?'<div class="aviso neutro">'+icon('LockKeyhole')+'<span><b>'+L('Privado','Private')+'.</b> '+L('En ','At ')+r[1]+L(' lo ven solo quien lo pidió y quienes pueden ver los de todos. No lo comentes con otra persona de la organización.',' only the requester and people who can see everyone’s requests can view it. Don’t discuss it with anyone else there.')+'</span></div>':'')
      +(r[5]?'':'<div class="aviso" style="margin:0">'+icon('Clock')+'<span>'+L('Todavía no se pudo pasar a Jira. Se vuelve a intentar solo. Quien lo pidió lo ve como recibido.','It couldn’t be sent to Jira yet. It retries on its own. The requester sees it as received.')+'</span></div>')
      +'<dl class="datos">'+dato(L('Organización','Organization'),r[1])+dato(L('Estado','Status'),punto(r[2],r[3]))+dato(L('Lo pidió','Requested by'),'Lucía Fernández<br><small>lucia@example.com</small>')+dato(L('Llegó','Received'),F(r[4]))+dato(L('Tipo','Type'),L('Problema','Problem'))+dato(L('Desde','From'),desde)+dato(L('Qué pasó','What happened'),r[6]?L('En la ficha de otra persona aparece su sueldo. No debería verlo.','Someone else’s record shows their salary. I shouldn’t see it.'):r[5]?T.detalle:L('Al abrir el comprobante de una respuesta sale una hoja en blanco.','Opening a response’s receipt shows a blank page.'),'todo texto')+'</dl>'
      +(chat?'':'<section class="bloque"><h3>'+L('Capturas','Screenshots')+' · 2</h3><div class="capturas">'+captura(1)+captura(2)+'</div></section>')
      +'<section class="bloque"><h3>'+L('Dónde estaba','Where they were')+'</h3><dl class="datos">'+dato(L('Pantalla','Screen'),r[6]?L('Ficha de un usuario','User record'):L('Respuestas de un formulario','Form responses'))+dato(L('Versión','Version'),'2026.12.26')+dato(L('Ruta','Path'),r[6]?'/org/usuarios/…':'/org/formularios/…/respuestas','todo')+(r[5]?'':dato(L('Código de la falla','Fault code'),'4f1c9a72 &nbsp;'+link('',L('Copiar','Copy')),'todo'))+'</dl></section>'
      +'<small>'+(chat?L('Queda registrado que abriste este pedido.','It’s logged that you opened this request.'):L('Queda registrado que abriste este pedido y cada captura que veas.','It’s logged that you opened this request and each screenshot you view.'))+'</small></div><footer><small class="grow">'+(r[5]?L('Se sigue en Jira. Quien lo pidió ve el estado, no tus comentarios.','Follow it in Jira. The requester sees its status, not your comments.'):L('Lo vas a poder abrir cuando pase a Jira.','You can open it once it reaches Jira.'))+'</small>'+(r[5]?btn('',L('Abrir ','Open ')+r[5],'primary','ExternalLink'):'')+'</footer></aside>'
  }
  const navPlataforma=()=>[[L('Organizaciones','Organizations'),'Building2'],[L('Cuentas','Accounts'),'Users'],[L('Consultas','Inquiries'),'MessageCircle'],[L('Más','More'),'Menu']].map(([t,i],n)=>'<button data-go="" class="'+(n===3?'on':'')+'">'+icon(i)+t+'</button>').join('')
  function Plataforma(){
    const vacio=is('Sin pedidos'),lista=vacio?[]:filtro||is('Falta pasarlo a Jira')?rows.filter(r=>!r[5]):rows
    if(open===null&&!vacio){if(is('Un pedido'))open=rows[0];if(is('Un pedido privado'))open=rows[2];if(is('Uno que falta pasar'))open=rows[1]}
    const filtros='<div class="filtros desk"><span class="find">'+icon('Search')+L('Buscar por título o número','Search by title or number')+'</span>'+[L('Organización: todas','Organization: all'),L('Tipo: todos','Type: all'),L('Estado: todos','Status: all')].map(t=>'<span class="chip">'+t+icon('ChevronDown')+'</span>').join('')+'<button class="chip" data-go="filtro">'+(is('Falta pasarlo a Jira')||filtro?L('Jira: falta pasarlo','Jira: not sent'):L('Jira: todos','Jira: all'))+icon('ChevronDown')+'</button></div>'
    const cuerpo=vacio?'<div class="card vacio">'+icon('Inbox')+'<h2>'+L('Todavía no llegó ningún pedido','No requests yet')+'</h2><p>'+L('Acá vas a ver lo que cada organización le manda a soporte.','What each organization sends to support will show up here.')+'</p></div>'
      :(filtro||is('Falta pasarlo a Jira')?'<div class="aviso">'+icon('Clock')+'<span>'+L('Un pedido espera desde el 26/12/2026, 15:40, para pasar a Jira. Se vuelve a intentar solo.','One request has been waiting since 12/26/2026, 3:40 PM, to reach Jira. It retries on its own.')+'</span></div>':'')
      +'<div class="card desk" style="display:block">'+filtros+'<table><thead><tr><th>'+L('Pedido','Request')+'</th><th>'+L('Organización','Organization')+'</th><th>'+L('Estado','Status')+'</th><th>'+L('Llegó ↓','Received ↓')+'</th><th>Jira</th></tr></thead><tbody>'+lista.map(r=>'<tr class="'+(r===open?'sel':'')+'"><td><span class="row"><button class="asunto" data-go="abrir'+rows.indexOf(r)+'">'+r[0]+'</button>'+candado(r)+'</span></td><td>'+r[1]+'</td><td>'+punto(r[2],r[3])+'</td><td class="sub">'+F(r[4])+'</td><td>'+jira(r)+'</td></tr>').join('')+'</tbody></table><div class="pie"><span class="grow">1–'+lista.length+' '+L('de','of')+' '+(lista.length>1?18:1)+'</span>'+L('Página 1','Page 1')+'</div></div>'
      +'<div class="card lista mobile"><div class="filtros mobile"><span class="find">'+icon('Search')+L('Buscar','Search')+'</span>'+ib('filtro','SlidersHorizontal',L('Filtros','Filters'))+'</div>'+lista.map(r=>'<button data-go="abrir'+rows.indexOf(r)+'"><span class="grow"><b>'+r[0]+' '+candado(r)+'</b><small>'+r[1]+' · '+F(r[4].slice(0,10))+'</small></span>'+(r[5]?punto(r[2],r[3]):punto('falta',falta))+'</button>').join('')+'</div>'
    marco({platform:true,titulo:L('Soporte','Support'),sub:vacio?L('Pedidos de las organizaciones','Requests from organizations'):L('18 pedidos · 5 abiertos · 1 falta pasarlo a Jira','18 requests · 5 open · 1 not sent to Jira'),ico:'CircleHelp',
      panel:{t:L('Gestión','Management'),on:L('Soporte','Support'),items:[[L('Organizaciones','Organizations'),'Building2'],[L('Cuentas','Accounts'),'Users'],[L('Recuperaciones','Recoveries'),'LockKeyhole'],[L('Soporte','Support'),'CircleHelp']],migas:[L('Plataforma','Platform'),L('Gestión','Management'),L('Soporte','Support')]},cuerpo,lado:open?ficha(open):'',
      nav:navPlataforma()})
    root.querySelectorAll('.w-tb .ib.on,.ap-bar .ib.on').forEach(e=>e.classList.remove('on'))
  }

  /* 3 · Los topes que fija Plataforma */
  function Limites(){
    const corto=is('Un plazo más corto que el otro'),revisar=is('Revisar cambios'),otra=is('Otra persona lo cambió'),dias=L('días','days')
    const tope=(t,ayuda,v,u,mal='')=>'<div class="tope'+(mal?' mal':'')+'"><div class="grow"><b>'+t+'</b><small>'+ayuda+'</small>'+(mal?'<small class="error" role="alert">'+mal+'</small>':'')+'</div><span class="num"><i>'+v+'</i>'+u+'</span></div>'
    const caja=(i,t,filas)=>'<section class="card caja"><h3>'+icon(i)+t+'</h3>'+filas+'</section>'
    const cuerpo=(otra?'<div class="aviso">'+icon('CircleAlert')+'<span class="grow">'+L('Otra persona cambió la configuración de Soporte mientras la editabas. Tus cambios siguen acá.','Someone else changed the Support settings while you were editing. Your changes are still here.')+'</span>'+link('leer',L('Volver a leer','Reload'))+'</div>':'')
      +'<div class="stack">'+caja('CircleHelp',L('Pedidos','Requests'),tope(L('Pedidos por hora','Requests per hour'),L('De cada persona o integración, desde cualquier canal. De 1 a 100.','Per person or integration, from any channel. From 1 to 100.'),10,L('pedidos','requests')))
      +caja('Paperclip',L('Capturas','Screenshots'),tope(L('Capturas por pedido','Screenshots per request'),L('Con 0 no se pueden sumar. De 0 a 10.','With 0, none can be added. From 0 to 10.'),5,L('capturas','screenshots'))+tope(L('Tamaño de cada una','Size of each one'),L('De 1 a 10 MB.','From 1 to 10 MB.'),5,'MB'))
      +caja('Clock',L('Conservación','Retention'),tope(L('Después de cerrado','After it’s closed'),L('Pasado este plazo se borra el pedido, con sus capturas. De 30 a 365.','After this time the request is deleted, with its screenshots. From 30 to 365.'),corto?365:90,dias)
        +tope(L('Sin cambios','Without changes'),L('Vale también para uno abierto que nadie movió: así ninguno queda para siempre. De 180 a 730.','It also applies to an open one that nobody moved, so none is kept forever. From 180 to 730.'),corto||revisar?180:365,dias,corto?L('Tiene que ser igual o mayor que «Después de cerrado».','It has to be equal to or greater than “After it’s closed”.'):''))+'</div>'
    const dialogo='<div class="velo"><section class="dialogo" role="dialog" aria-modal="true" aria-label="'+L('¿Guardar estos topes?','Save these limits?')+'"><h2>'+L('¿Guardar estos topes?','Save these limits?')+'</h2><p>'+L('Valen para todas las organizaciones.','They apply to every organization.')+'</p><dl class="datos">'+dato(L('Sin cambios','Without changes'),L('De 365 a 180 días','From 365 to 180 days'),'todo')+'</dl>'
      +'<div class="aviso" style="margin:0">'+icon('CircleAlert')+'<span>'+L('Los pedidos que llevan más de 180 días sin cambios se borran en la próxima limpieza, con sus capturas. No se pueden recuperar.','Requests with no changes for more than 180 days are deleted in the next cleanup, with their screenshots. They can’t be recovered.')+'</span></div>'
      +'<div class="campo">'+L('Motivo','Reason')+'<i>'+L('Guardar menos tiempo los datos de las personas','Keep people’s data for less time')+'</i></div><footer>'+btn('volver',L('Cancelar','Cancel'))+btn('volver',L('Guardar cambios','Save changes'),'primary')+'</footer></section></div>'
    marco({platform:true,activo:'admin',titulo:L('Configuración de Soporte','Support settings'),sub:L('Topes para todas las organizaciones','Limits for every organization'),ico:'SlidersHorizontal',atras:1,
      panel:{t:L('Administración','Administration'),on:L('Configuración de Soporte','Support settings'),items:[[L('Auditoría','Audit log'),'Clock'],[L('Documentos legales','Legal documents'),'Files'],[L('Configuración','Settings'),'SlidersHorizontal'],[L('Configuración de Formularios','Forms settings'),'Files'],[L('Configuración de Soporte','Support settings'),'CircleHelp']],migas:[L('Plataforma','Platform'),L('Administración','Administration'),L('Configuración de Soporte','Support settings')]},cuerpo,
      pie:'<div class="piefijo">'+btn('volver',L('Descartar cambios','Discard changes'))+btn('revisar',L('Revisar cambios','Review changes'),'primary')+'</div>',lado:revisar?dialogo:'',nav:navPlataforma()})
    root.querySelector('.tope.mal')?.scrollIntoView({block:'center'})
    root.querySelectorAll('.w-tb .ib.on,.ap-bar .ib.on').forEach(e=>e.classList.remove('on'))
  }

  /* 4 · El aviso de error de hoy, con «Reportar el problema» */
  function Reporte(){
    const c=(t,v)=>'<div class="campo">'+t+'<i>'+v+'</i></div>'
    const abierto=is('Pedido abierto')?'<aside class="pane reporte" tabindex="-1" aria-label="'+L('Reportar el problema','Report the problem')+'"><header>'+ib('','ChevronLeft',L('Volver a lo que estaba cargando','Back to what you were entering'),'mobile')+'<h2>'+L('Reportar el problema','Report the problem')+'</h2>'+ib('','X',L('Cerrar','Close'),'desk')+'</header><div class="cuerpo">'
      +'<div class="aviso neutro">'+icon('Pencil')+'<span>'+L('Lo que estabas cargando sigue ahí.','What you were entering is still there.')+'</span></div>'
      +c(L('Título','Title'),L('No se guarda la respuesta','The response won’t save'))
      +'<div class="campo alto">'+L('Qué pasó','What happened')+'<i>'+L('Toco «Guardar respuesta» y sale un error. Probé tres veces.','I select “Save response” and get an error. I tried three times.')+'</i></div>'
      +'<div class="opcion"><span class="grow"><b>'+L('Privado','Private')+'</b><small>'+L('Lo ven soporte, vos y quienes pueden ver los pedidos de todos.','Support, you and people who can see everyone’s requests can view it.')+'</small></span><i class="sw" role="switch" aria-checked="false" aria-label="'+L('Privado','Private')+'"></i></div>'
      +'<div class="sumar">'+btn('',L('Sumar capturas','Add screenshots'),'','Paperclip')+'<small>'+L('Revisá que no muestren datos de otras personas.','Check that they don’t show other people’s data.')+'</small></div>'
      +'<section class="bloque"><h3>'+L('Lo que recibe soporte','What support receives')+'</h3><dl class="datos">'+dato(L('Solicitante','Requester'),'Lucía Fernández<br><small>lucia@example.com</small>')+dato(L('Pantalla','Screen'),L('Cargar una respuesta','Enter a response'))+dato(L('Versión','Version'),'2026.12.26')+dato(L('Código de la falla','Fault code'),L('Incluido','Included'))+'</dl></section>'
      +'<small>'+L('Después de enviarlo no se puede cambiar ni borrar.','Once sent, it can’t be changed or deleted.')+'</small></div><footer><span class="grow"></span>'+btn('',L('Cancelar','Cancel'))+btn('',L('Enviar a soporte','Send to support'),'primary','Send')+'</footer></aside>':''
    marco({activo:'forms',titulo:L('Cargar una respuesta','Enter a response'),sub:L('Visita a cliente','Client visit'),atras:1,ico:'Pencil',
      panel:{t:L('Gestión de formularios','Manage forms'),on:L('Formularios','Forms'),items:[[L('Formularios','Forms'),'Files'],[L('Documentos recibidos','Received documents'),'Inbox'],[L('Catálogos','Lists'),'Menu'],[L('Biblioteca','Library'),'Film']],migas:[L('Inicio','Home'),L('Formularios','Forms'),L('Visita a cliente','Client visit'),L('Cargar una respuesta','Enter a response')]},
      cuerpo:'<div class="card"><div class="campos">'+c(L('Cliente','Client'),'Corralón El Puente')+c(L('Fecha de la visita','Visit date'),F('26/12/2026'))+c(L('Quién fue','Who went'),'Paula Méndez')+c(L('¿Se concretó la venta?','Was the sale closed?'),L('Sí','Yes'))+c(L('Qué se habló','What was discussed'),L('Quiere cemento y hierro para enero.','Wants cement and steel for January.'))+'</div></div>',
      pie:'<div class="piefijo">'+btn('',L('Cancelar','Cancel'))+btn('',L('Guardar respuesta','Save response'),'primary')+'</div>'
        +'<div class="toast" role="alert">'+icon('CircleAlert')+'<span>'+L('Algo salió mal. Probá de nuevo en un rato.','Something went wrong. Try again in a while.')+'</span>'+ib('','X',L('Cerrar','Close'))+'<div class="acciones">'+(is('Sin Soporte')?'':link('reportar',L('Reportar el problema','Report the problem')))+link('',L('Copiar código','Copy code'))+'</div></div>',lado:abierto})
    if(abierto)root.querySelector('.toast').remove()
    root.querySelectorAll('.w-tb .ib.on,.ap-bar .ib.on').forEach(e=>e.classList.remove('on'))
  }

  const draw=()=>({Ayuda,Plataforma,Limites,Reporte})[page]()
  root.addEventListener('click',e=>{
    const go=e.target.closest('[data-go]')?.dataset.go
    if(!go)return
    if(go==='enviar'){state='Enviado';return draw()}
    if(go==='revisar'){state='Revisar cambios';return draw()}
    if(go==='volver'||go==='leer'){state='Los cinco topes';return draw()}
    if(go==='reportar'){state='Pedido abierto';return draw()}
    if(go==='filtro'){filtro=!filtro;state='Todos';open=null;return draw()}
    if(go.startsWith('abrir')){open=rows[Number(go.slice(5))];return draw()}
    if(go==='cerrar'){open=false;return draw()}
    if(go==='antes'||go==='despues'){const n=rows.indexOf(open)+(go==='antes'?-1:1);if(rows[n]){open=rows[n];draw()}}
  })
  draw()
}
