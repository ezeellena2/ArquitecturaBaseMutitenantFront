// Escenas de Diseño. Solo datos ficticios en la memoria del tablero.
function soporte(){
  const $=s=>document.querySelector(s), root=$('#dc-root .sc-host #so')
  if(!root||root.dataset.view.includes('{{'))return requestAnimationFrame(soporte)
  const dialog=$('#popup'),snack=$('#snack')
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
    if(!dialog.open)dialog.showModal()
    dialog.querySelector('textarea,input,button')?.focus()
  }
  let timer,typing
  function toast(text){clearTimeout(timer);snack.hidden=false;snack.textContent=text;timer=setTimeout(()=>snack.hidden=true,3600)}
  let page=root.dataset.page,state=root.dataset.view,origin='',org='Grupo Delta',kind='Problema',q='',filter='',type='',sort=1,asc=false,more=false
  let priv=['Privado','Borrador privado'].includes(state),photo=page==='Nuevo'||page==='Clasificacion',video=page==='Video',reply='',title='No puedo guardar el formulario',desc='Al guardar el formulario de inscripción, la pantalla queda cargando. Probé dos veces y no se guardaron los cambios.',channel='Compartido'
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
  if(is('Texto largo'))rows[0][3]=long
  if(is('Sin coincidencias')&&at('Pedidos'))q='Inventario'
  if(is('Reingreso','Vacío inicial')||at('Borrar')&&is('Eliminado')){if(at('Borrar'))rows.splice(2,1);else rows.length=0}
  if(is('Envío incierto'))rows.unshift(['—','16/12/2026, 11:05','Problema','No se guarda la respuesta','Lucía Fernández','Enviando',''])
  const system=['F-8K2','16/12/2026, 11:02','Sistema','No se pudo procesar la solicitud','Sistema','Recibido','system']
  const old=['SOP-202','19/11/2026, 14:20','Problema','Error al modificar un usuario','Lucía Fernández','Resuelto','old']
  let hasReadAll=!is('Sin lectura total','Reingreso')
  let all=is('De todos','Resumen seguro','Historial privado'),selected=at('Sistema')?(is('Historial privado')?old:system):at('Resolucion','Borrar')?rows[2]:is('Seguido')?rows[1]:rows[0]
  const visible=()=>[...(all&&hasReadAll&&org==='Grupo Delta'?[system,old]:[]),...rows].filter(r=>(!filter||r[5]===filter)&&(!type||r[2]===type)&&r[3].toLowerCase().includes(q.toLowerCase())).sort((a,b)=>{
    const val=x=>sort===1?x[1].slice(0,10).split('/').reverse().join('')+x[1].slice(10):x[sort]
    return val(a).localeCompare(val(b))*(asc?1:-1)
  })
  const thumb=()=>'<div class="thumb"><svg viewBox="0 0 240 135" aria-hidden="true"><rect width="240" height="135" fill="var(--fondo)"/><path fill="var(--lateral)" d="M0 0h43v135H0z"/><path fill="var(--superficie)" d="M43 0h197v25H43zM52 34h179v91H52z"/><rect x="179" y="7" width="48" height="11" rx="2" fill="var(--marca)"/><path stroke="var(--lateral-acento)" stroke-width="3" d="M6 12h26M6 28h18M6 42h24M6 56h27"/><path stroke="var(--borde)" stroke-width="8" d="M62 48h150M62 63h120M62 78h96M62 93h150M62 108h81"/><path stroke="var(--peligro)" stroke-width="2" fill="none" d="M156 73h56v10h-56z"/></svg></div>'
  function shell(h,body,tools='',opts={}){
    const {platform=false,section='Soporte',sub=org,back='',panel='',flush=false,noNav=false}=opts
    const person=platform?'Martín Paz':'Lucía Fernández',context=platform?'Plataforma':org
    const line=(t,i,a,on=false)=>'<'+(a?'button data-go="'+a+'"':'div')+' class="w-ln '+(on?'on':'')+'">'+icon(i)+'<span>'+t+'</span></'+(a?'button':'div')+'>'
    const nav='<aside class="w-sb"><div class="w-mk">Portal</div><div class="org"><b>'+context+'</b><small>'+(platform?'Operador':'Organización')+'</small></div>'+'<div class="row rail">'+line('Inicio','House',platform?'':'Inicio',section==='Inicio')+ib('compact','ChevronsLeft','Contraer o expandir menú')+'</div>'+line('WhatsApp','MessageCircle',platform?'Agente':'',section==='WhatsApp')+(platform?line('Organizaciones','Building2',''):line('Gestión de formularios','Files','',section==='Formularios')+line('Avisos','Bell','Avisos',section==='Avisos'))+'<div class="grow"></div><div class="rule"></div>'+(platform?'':line('Soporte','CircleHelp','Pedidos',section==='Soporte'))+line(platform?'Configuración':'Administración','Settings',platform?'Limites':'',section==='Configuración')+'<div class="row who"><span class="avatar">'+person[0]+'</span><span>'+person+'<small>'+context+'</small></span></div></aside>'
    const top='<div class="w-tb"><span class="grow">Inicio '+(section==='Inicio'?'':'　/　'+section)+(section===h?'':'　/　<b>'+h+'</b>')+'</span>'+(platform?'':ib('bell','Bell','Avisos'))+'<span class="avatar">'+person[0]+'</span><div class="person">'+person+'<br><small>'+context+'</small></div></div>'
    const heading='<div class="grow"><h1>'+h+'</h1><small>'+sub+'</small></div>'
    const band='<header class="w-bnd">'+(back?ib(back,'ChevronLeft','Volver'):'')+heading+actions(tools)+'</header>'
    const list=at('Pedidos','Detalle','Sistema','Resolucion','Borrar')&&body.includes('id="results"')
    const bar='<header class="band ap-bar mobile">'+(back?ib(back,'ChevronLeft','Volver'):'')+heading+(list?ib('search','Search','Buscar')+ib('filters','SlidersHorizontal','Filtros'):'')+ib('menu','EllipsisVertical','Acciones')+'</header>'
    const bottom='<nav class="mobile nav ap-nav">'+(platform?btn('Limites','Configuración','','Settings')+btn('Agente','Asistente','','MessageCircle'):btn('Inicio','Inicio','','House')+btn('Inicio','Asistente','','Sparkles')+btn('Avisos','Avisos','','Bell')+btn('menu','Más','on','Menu'))+'</nav>'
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
    const heads=['N.º','Fecha','Tipo','Título',all?'Solicitante':'','Estado'].map((t,i)=>t?'<th>'+btn('sort'+i,t,'',sort===i?asc?'ArrowUp':'ArrowDown':'')+'</th>':'').join('')
    return '<div class="box desk"><div class="scroll"><table><thead><tr><th aria-label="Relación"></th>'+heads+'</tr></thead><tbody>'+cells+'</tbody></table></div><div class="foot"><span class="grow">'+(start+1)+'–'+Math.min(end,list.length)+' de '+list.length+'</span>10 por página　 Página '+(more?2:1)+' de '+Math.ceil(list.length/10)+(more?ib('prev','ChevronLeft','Página anterior'):'')+(list.length>end?ib('next','ChevronRight','Página siguiente'):'')+'</div></div><div class="feed mobile">'+list.slice(0,end).map((r,n)=>btn('open'+n,'<div class="grow"><b>'+r[3]+'</b><small>'+r[0]+' · '+r[1].slice(0,10)+' · '+r[5]+'</small></div>'+marker(r),'item')).join('')+(list.length>end?btn('next','Cargar más','link'):'')+'</div>'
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
    const invalid=is('Campo inválido')
    const form=box('El pedido',pad('<div><b>Tipo</b></div><div class="seg">'+['Problema','Mejora'].map(k=>btn(k,k,kind===k?'on':'')).join('')+'</div>'+field('title','Título',invalid?'':title)+(invalid?'<span role="alert" class="error">Escribí un título.</span>':'')+field('desc',kind==='Problema'?'¿Qué pasó?':'¿Qué te gustaría mejorar?',desc,4000,true)))
    const audience=box('Privacidad',pad(check('priv','Privado',priv)+'<div id="audience">'+privacy()+'</div>'))
    const files=is('Sin almacenamiento')?note('Los archivos no están disponibles. Podés enviar el texto del pedido.'):box('Capturas'+(photo?' · 1 de 5':''),(photo?pad(row(btn('preview',thumb(),'').replace('<button','<button aria-label="Ver captura"')+'<div class="grow">formulario.png<br><small>184 KB</small></div>'+ib('remove','Trash2','Quitar captura'))):'')+(is('Captura duplicada')?note('Ya agregaste esta captura.',true):''),btn('attach','Adjuntar','btn','Paperclip'))+box('Video',video?pad(videoCard()):'',video?ib('removeVideo','Trash2','Quitar video'):(mobile()?'':btn('record','Grabar pantalla','btn','Monitor'))+btn('attachVideo','Adjuntar video','btn','Video'))
    const provider=box('Lo que recibe el proveedor',pad('Soporte recibe el pedido, los archivos que adjuntes y estos datos.')+sent())
    const warning=is('Resultado incierto')?note('Todavía no pudimos confirmar el envío. '+btn('verify','Consultar estado','link'),true):is('Sin conexión')?note('Se perdió la conexión. Conservamos tu borrador. '+btn('retry','Reintentar','link'),true):is('Permiso denegado','Incompatible')?note(is('Incompatible')?'Este navegador no permite grabar. Adjuntá un video.':'No diste permiso para grabar la pantalla. Podés adjuntar un video.',true):is('Corte automático')?note('Llegaste a los 5 minutos. Revisá la grabación antes de enviar.'):''
    const tools=btn('cancel','Cancelar')+(is('Resultado incierto','Sin conexión','Permiso vencido','Interrumpido','Conflicto','Demasiado grande')?'':is('Enviando','Subiendo')?row(spin+'Enviando…'):primary('send',mobile()?'Revisar envío':'Enviar','Send'))
    shell('Nuevo pedido',stack(warning+'<div class="columns">'+stack(form+(mobile()?audience:'')+(similar?matches:'')+files)+stack((mobile()?'':audience)+provider)+'</div>'),tools,{sub:org+' · Soporte',back:'cancel',noNav:true})
    if(is('Aceptado'))accepted()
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
  const join=()=>pop('A mí también me pasa',grid([['Pedido',selected[0]],['Organización',org],['Se comparte','Tu nombre, correo, pantalla, versión y comentario con el proveedor. El comentario queda en la conversación compartida.']])+field('comment','Comentario opcional','',4000,true),primary('join','Sumarme'))
  function detail(){
    const sys=selected[6]==='system',oldCase=selected[6]==='old'||is('Privado ajeno'),deleted=is('Eliminación confirmada'),blocked=is('Acceso sin verificar','Envío pendiente'),follow=selected[6]==='follow'||is('Ya seguido'),colleague=at('Adhesion')&&!follow
    const res=at('Resolucion')||selected[5]==='Resuelto'
    const name=is('Sin autor')?'Solicitante':colleague||follow?'Tomás Acosta':is('Privado ajeno')?'Julia Paz':'Lucía Fernández'
    const titleText=selected[3]
    const status=deleted?'Eliminado':is('Reabierto')?'Reabierto':is('Sin número')?'Enviando':selected[5]
    const close=at('Adhesion')?'draft':'back'
    const head='<div class="panelhead"><div class="row"><div class="grow"><h2>'+esc(titleText)+'</h2></div>'+(!sys&&!oldCase&&!blocked&&!follow&&!colleague&&(deleted||res&&(!at('Resolucion')||is('Plazo vencido','Confirmado')))?ib('delete','Trash2','Eliminar pedido'):'')+(!colleague&&!at('Adhesion')?ib('up','ArrowUp','Anterior')+ib('down','ArrowDown','Siguiente'):'')+ib(close,'X','Cerrar detalle')+'</div>'+row(tag(status)+(is('Sin número')?'':'<small>'+selected[0]+'</small>')+'<small>'+selected[1]+'</small>')+row('<small>'+org+(is('Desde WhatsApp')?' · WhatsApp':'')+(oldCase||selected[6]==='private'?' · Privado':follow?' · Lo seguís':'')+'</small>')+'</div>'
    let msgs=note('Este pedido todavía no tiene número. Te avisaremos cuando se reciba.'),foot=''
    if(sys)msgs=note('Este reporte se generó automáticamente. Solo está disponible el resumen de la organización.')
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
    const wa=at('WhatsApp'),from=wa?'Soporte · Plataforma':'Asistente',say=t=>bubble(from,t),me=t=>bubble('Lucía Fernández',t,'10:41',true)
    let chat='',tools=''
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
    const thread=$('.thread');if(thread)thread.scrollTop=thread.scrollHeight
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
      if(mobile()){editor();if(is('Cambio de organización'))switchOrg();return}
      root.insertAdjacentHTML('beforeend','<div class="record row wrap"><span class="dot"></span><b>Grabando · 00:38 / 05:00</b>'+btn('stop','Detener','btn','Square')+btn('switch','Cambiar organización','link')+'</div>')
      if(is('Cambio de organización'))switchOrg()
    }else if(!is('Origen')){
      root.insertAdjacentHTML('beforeend','<div class="record stack"><b class="danger">No pudimos guardar el formulario.</b>'+(is('Sin código')?'':'<span>Código E-73C8</span>')+actions(btn('forms','Cerrar')+(is('Sin código')?'':primary('report','Reportar el problema')) )+'</div>')
      if(is('Borrador existente'))pop('Tenés un pedido sin enviar','<p>Podés volver al borrador sin perder tus cambios.</p>',primary('draft','Ver borrador'))
    }
  }
  function switchOrg(){pop('¿Cambiar a Bosque?','<p>Se detendrá la grabación y se descartarán el video y el borrador de Grupo Delta.</p>',primary('switchYes','Cambiar y descartar'))}
  function platform(){
    if(at('Agente')){
      shell('Casos del asistente',stack(box('De los formularios',pad('Recibir una respuesta'))+(is('Sin Soporte')?'':box('De Soporte · 1',pad(row(icon('LockKeyhole')+'<b>Cuando alguien pide ayuda con la app</b>')+check('enabled','Pedir al soporte',true))))+(is('Caso propio')?box('Caso propio',pad(field('when','Cuándo','Cuando falla el formulario')+'<label>Qué hacer<select><option>Pedir al soporte</option><option>Derivar a un operador</option></select></label>')):'')+box('Siempre al final',pad('Derivar a una persona'))+(is('Operador')?note('Florencia está atendiendo la conversación. El asistente no interviene.'):'') ),is('Sin Soporte','Operador')?'':btn('test','Probar')+primary('save','Guardar cambios'),{platform:true,section:'WhatsApp',sub:'Plataforma · Atención automática',panel:'Consultas|Asistente|Casos del asistente'})
    }else{
      const limits=(t,list)=>box(t,pad(list.map(([k,v,u],i)=>'<label>'+k+'<div class="row"><input style="max-width:7rem" type="number" min="1" value="'+v+'"> '+u+'</div></label>').join('')))
      const conflict=is('Conflicto')?note('Otra persona modificó estos valores. '+btn('latest','Ver lo nuevo','link'),true)+box('Tamaño del video',grid([['Tu edición','80 MB'],['Último cambio','65 MB']])):''
      shell('Soporte',stack(conflict+'<div class="columns">'+stack(limits('Video',[['Tamaño máximo',is('Fuera de rango')?125:100,'MB'],['Duración máxima',5,'minutos'],['Permisos de carga',10,'por hora']])+(is('Fuera de rango')?note('El tamaño debe estar entre 1 y 100 MB.',true):'')+limits('Capturas',[['Cantidad por pedido',5,'archivos'],['Tamaño por captura',5,'MB']]))+stack(limits('Pedidos',[['Altas por persona',10,'por hora'],['Fallas automáticas por ámbito',20,'por día']])+limits('Pedidos resueltos',[['Esperar la confirmación',7,'días']])+limits('Pedidos cerrados',[['Conservar durante',90,'días']]))+'</div>'),btn('latest','Descartar cambios')+(is('Conflicto','Fuera de rango')?'':primary('save','Guardar cambios')),{platform:true,section:'Configuración',sub:'Plataforma · Todas las organizaciones',panel:'General|Archivos|Formularios|Soporte'})
      if(is('Guardado'))toast('Se guardaron los cambios.')
    }
  }
  function render(){
    if(dialog.open)dialog.close()
    snack.hidden=true
    if(is('Sin permiso','Organización no disponible','Módulo apagado','Acceso revocado','Enlace vencido','Otra organización','Sin lectura total')&&!(at('Pedidos')&&is('Sin lectura total'))){
      const change=is('Otra organización')&&at('Avisos')
      root.innerHTML='<main class="content">'+empty('LockKeyhole',change?'¿Cambiar de organización?':is('Organización no disponible')?state:is('Sin permiso','Sin lectura total')?'No tenés permiso para entrar':'Este contenido no está disponible',change?'Estás en Bosque. Para continuar, cambiá a Grupo Delta.':'Revisá el acceso seleccionado o volvé al inicio.',change?row(btn('stay','Cancelar')+primary('noticeOpen','Cambiar a Grupo Delta')):btn('exit','Volver al inicio'))+'</main>'
    }else if(is('Cargando','Error recuperable','Límite de solicitudes')){
      const loading=is('Cargando'),limit=is('Límite de solicitudes')
      shell(at('Preferencias','Avisos')?'Avisos':'Soporte',empty(loading?'Clock':'CircleAlert',loading?'Cargando…':limit?'Llegaste al límite de solicitudes':'No pudimos cargar la información',limit?'Volvé a intentarlo en 2 minutos.':loading?spin:'Conservamos tus cambios.',loading||limit?'':btn('retry','Reintentar')),'',{platform:at('Agente','Limites')})
    }else if(at('Inicio','WhatsApp'))channels()
    else if(at('Preferencias','Avisos'))notices()
    else if(at('Agente','Limites'))platform()
    else if(at('Falla','Grabacion')&&!is('Permiso denegado','Incompatible','Corte automático','Reporte preparado'))forms()
    else if(at('Nuevo','Similares','Video','Clasificacion','Falla','Grabacion')){
      if(is('Corte automático'))video=true
      editor()
      if(is('Reproducción'))play()
    }else if(at('Adhesion')){editor();detail()}
    else {listPage();if(!at('Pedidos')&&!is('Eliminado'))detail();if(is('Eliminado'))toast('Se eliminó el pedido de la organización.')}
    for(const option of root.querySelectorAll('.seg button'))option.setAttribute('aria-pressed',String(option.classList.contains('on')))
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
  function click(a){
    read()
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
      return go(selected===system||selected===old?'Sistema':selected===rows[2]?'Resolucion':'Detalle',selected===rows[2]?'Pregunta':selected[0]==='—'?'Sin número':'Conversación')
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
        if(!el.parentElement.querySelector('.error'))el.insertAdjacentHTML('afterend','<span class="error" role="alert">'+(!title.trim()?'Escribí un título.':'Completá la descripción.')+'</span>')
        return
      }
      if(a==='send'&&mobile())return pop('Revisá el envío',grid([['Título',esc(title)],['Privacidad',priv?'Privado':'Compartido'],['Archivos',(photo?'1 captura':'Sin capturas')+(video?' y 1 video':'')]])+note(privacy())+box('Lo que recibe el proveedor',sent()),primary('confirmSend','Enviar','Send'))
      return accepted()
    }
    if(a==='accepted'){selected=['—','16/12/2026, 11:20',kind,title,'Lucía Fernández','Enviando',priv?'private':''];rows.unshift(selected);q=type=filter='';return go('Detalle','Sin número')}
    if(a.startsWith('similar')){selected=['SOP-'+(a==='similar0'?280:276),'15/12/2026, 10:20','Problema',a==='similar0'?'No se guardan los cambios en Formularios':'Error al guardar una inscripción','Tomás Acosta','En curso',''];return go('Adhesion','Compañero')}
    if(a==='draft')return go('Similares','Coincidencias')
    if(a==='askjoin')return join()
    if(a==='join'){selected=[...selected];selected[6]='follow';if(!rows.some(r=>r[0]===selected[0]))rows.unshift(selected);return go('Detalle','Ya seguido')}
    if(a==='problem')return local('Sigue pasando')
    if(a==='question')return local('Pregunta')
    if(a==='fixed')return local('Confirmado')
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
    if(a==='noticeOpen'){if(!rows.length){dialog.close();return go('Avisos','Enlace vencido')}origin='Avisos';org='Grupo Delta';selected=rows.find(r=>r[0]==='SOP-279')||rows[0];return go('Resolucion','Pregunta')}
    if(a==='savePrefs'){go('Avisos');return toast('Se guardaron tus preferencias en '+org+'.')}
    if(a==='save'){return toast('Se guardaron los cambios.')}
    if(a==='test')return pop('Probar el asistente',note('Vista previa · No se crea un pedido.')+bubble('Asistente','Elegí la organización para tu pedido.'))
    if(a==='exit'){dialog.close();root.innerHTML='<main class="content">'+empty('House','Inicio','Acceso actual')+'</main>';return}
    if(a==='retry'||a==='latest')return local(at('Resolucion')?'Pregunta':at('WhatsApp')?'Entrada':'Principal')
    if(a==='delta'||a==='bosque'){org=a==='delta'?'Grupo Delta':'Bosque';return local('Privacidad')}
    if(a==='share'||a==='private'){priv=a==='private';channel=priv?'Privado':'Compartido';return local('Revisar')}
    if(a==='edit')return pop('Cambiar el pedido',field('title','Título',title)+field('desc','Detalle',desc,4000,true),primary('edited','Revisar'))
    if(a==='waOpen'){origin='WhatsApp';if(org!=='Grupo Delta'){rows.length=0;hasReadAll=false;}selected=['SOP-285','16/12/2026, 11:35',kind,title,'Lucía Fernández','Recibido',priv?'private':''];rows.unshift(selected);return go('Detalle','Desde WhatsApp')}
    const next={operator:'Operador',identify:'Verificar identidad',org:'Elegir organización',privacy:'Privacidad',change:'Cambiar',edited:'Revisar',create:'Aceptado'}
    if(next[a])local(next[a])
  }
  document.addEventListener('click',event=>{const target=event.target.closest('[data-go]');if(target)click(target.dataset.go);else event.target.closest('tr')?.querySelector('td button[data-go]')?.click()})
  document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!dialog.open&&$('.pane'))click(at('Adhesion')?'draft':'back')})
  document.addEventListener('input',e=>{
    if(e.target.id==='query'&&!dialog.open){q=e.target.value;more=false;$('#results').innerHTML=collection()}
    if(e.target.id==='title'&&!dialog.open){clearTimeout(typing);typing=setTimeout(()=>{if($('#title')&&$('#title').value.toLowerCase().includes('guardar')&&!priv&&!dialog.open&&at('Nuevo')){read();go('Similares','Coincidencias');$('#title').focus()}},650)}
  })
  document.addEventListener('change',e=>{if(e.target.id==='priv'){read();priv=e.target.checked;render();$('#priv').focus()}})
  if(at('Adhesion'))selected=['SOP-280','15/12/2026, 10:20','Problema','No se guardan los cambios en Formularios','Tomás Acosta','En curso','']
  if(at('Falla'))origin='Falla'
  if(at('Grabacion')&&mobile()&&is('Cambio de organización'))video=true
  render()
}
