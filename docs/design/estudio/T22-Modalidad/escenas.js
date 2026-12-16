// Maquetas del Estudio. El estado y los datos ficticios viven únicamente en el tablero.
function traspaso(){
  const $=s=>document.querySelector(s), root=$('#dc-root .sc-host #t22')
  if(!root||root.dataset.view.includes('{{'))return requestAnimationFrame(traspaso)
  const {page:p,prefix,view:initial}=root.dataset, en=root.dataset.language==='English'
  const pop=$('#popup'), snack=$('#snack'), t=s=>String(s).split('|')[en?1:0]??String(s)
  document.documentElement.lang=en?'en':'es-AR'
  const start={"Modalidad":"Ambos","Participante":"Resumen","Carga":"En curso","Limites":"Alcance del agente","Proveedor":"Clave propia","Modelos":"Catálogo","Tareas":"Configurables","Horario":"Automático","Catalogos":"Sin uso","Plantilla":"Ventana cerrada","Bases":"Conexiones","Conexion":"Una empresa","Asistencia":"Autorizada","Reactivar":"Solicitud","Pendientes":"Pendiente","Visor":"Respuestas"}
  let mobileSearch=false, scopeChoice=initial==='Cambio de alcance'?'south':initial==='Toda la organización'?'all':'north', hostChoice=initial==='Túnel de la plataforma', provider=initial==='Cambiar proveedor'?'Gemini':'OpenAI', needsKey=['Cambiar proveedor','Cambio de región'].includes(initial), trialKey=false, v=initial, prev=start[p], op='', q='', order=0, descending=false, filter='', timer
  const at=(...x)=>x.includes(v), is=(...x)=>x.includes(p)
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
  const ic=i=>i?'<svg aria-hidden="true" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"><use href="#i'+i+'"/></svg>':''
  const b=(a,s,c='btn',i='')=>'<button class="'+c+'" data-act="'+a+'">'+ic(i)+t(s)+'</button>'
  const ok=(a,s='Guardar cambios|Save changes')=>b(a,s,'btn primary')
  const ib=(a,i,s)=>'<button class="ib" aria-label="'+t(s)+'" title="'+t(s)+'" data-act="'+a+'">'+ic(i)+'</button>'
  const off=(label,why)=>'<button class="btn" aria-disabled="true" data-why="'+t(why)+'" title="'+t(why)+'">'+t(label)+'</button>'
  const link=(id,s,c='link',i='')=>'<a class="'+c+'" href="'+prefix+id+'.dc.html">'+ic(i)+t(s)+'</a>'
  const a=(id,s,c='btn',i='')=>link('T22-'+id,s,c,i)
  const tag=(s,c='done')=>'<span class="tag '+c+'">'+t(s)+'</span>'
  const wrap=(c,...x)=>'<div class="'+c+'">'+x.join('')+'</div>'
  const stack=(...x)=>wrap('stack',...x), row=(...x)=>wrap('row',...x), acts=(...x)=>wrap('actions',...x)
  const grid=(...x)=>wrap('pad grid',...x)
  const box=(s,x,h='')=>wrap('box',s?wrap('cap','<h2>'+t(s)+'</h2>',h):'',x)
  const facts=(...pairs)=>'<dl>'+pairs.map(([k,x])=>'<dt>'+t(k)+'</dt><dd>'+t(x)+'</dd>').join('')+'</dl>'
  const field=(s,x,kind='text')=>'<label>'+t(s)+'<input type="'+kind+'" value="'+esc(t(x))+'"></label>'
  const pick=(s,items)=>'<label>'+t(s)+'<select>'+items.map(([x,z])=>'<option data-target="'+(z||'')+'">'+t(x)+'</option>').join('')+'</select></label>'
  const seg=(s,opts,active)=>'<div role="group" aria-label="'+t(s)+'" class="seg">'+opts.map(([x,z])=>'<button data-act="'+z+'" class="'+(z===active?'on':'')+'" aria-pressed="'+(z===active)+'">'+t(x)+'</button>').join('')+'</div>'
  const note=(s,action='',kind='warn')=>wrap('notice '+kind,ic(kind==='good'?'CircleCheck':'CircleAlert'),wrap('grow',t(s)),action)
  const empty=(s,action='',icon='Inbox')=>wrap('empty',ic(icon),'<h2>'+t(s)+'</h2>',action)
  const info=(s)=>'<button class="ib" data-why="'+t(s)+'" aria-label="'+t('Más información|More information')+'">'+ic('Info')+'</button>'
  const close=ib('close','X','Cerrar|Close'),cancel=b('close','Cancelar|Cancel')
  const date=en?'12/16/2026':'16/12/2026', org='Grupo Delta', north='Delta Norte S.A.', south='Delta Sur S.R.L.'
  const all='Toda la organización|Entire organization', user='Lucía Fernández', wa='WhatsApp', forms='Gestión de formularios|Form management', admin='Administración|Administration', config='Configuración|Settings', ai='Asistente|Assistant'
  const area=is('Carga','Pendientes','Plantilla','Limites')?wa:is('Modalidad','Catalogos','Visor')?forms:is('Horario','Tareas')?config:admin
  const plat=is('Modelos','Tareas','Horario','Asistencia'),person=plat?'Martín Sosa':user
  const context=plat?t('Plataforma|Platform'):at('Personal')?'Personal':org
  const defaults={Modalidad:'Pedido de materiales',Participante:'Grupo Delta',Carga:'Chats',Limites:ai,Proveedor:config,Modelos:config,Tareas:'Tareas automáticas|Scheduled tasks',Horario:'Conciliar entregas|Reconcile deliveries',Catalogos:'Catálogos|Catalogs',Plantilla:'Chats',Bases:'Bases externas|External databases',Conexion:'Depósito Norte',Asistencia:'Stock por depósito',Reactivar:'Módulos|Modules',Pendientes:'Chats',Visor:'Visita a cliente'}
  const title=t(defaults[p])
  function say(x){clearTimeout(timer);snack.textContent=t(x);snack.hidden=false;timer=setTimeout(()=>snack.hidden=true,3400)}
  function modal(s,x,buttons='',cls=''){
    pop.className=cls
    pop.innerHTML=stack(row('<h2 class="grow" id="popupTitle">'+t(s)+'</h2>',close),x,buttons?acts(buttons):'')
    if(!pop.open)pop.showModal()
    pop.scrollTop=0
  }
  const back={Horario:'T22-Tareas',Conexion:'T22-Bases',Modalidad:'FRM-Formularios',Limites:'WA-Asistente',Visor:'FRM-Respuestas',Carga:'WA-Chats',Pendientes:'WA-Chats',Plantilla:'WA-Chats',Catalogos:'FRM-Catalogos',Proveedor:'Asistente-Config-Org',Modelos:'Plat-Asistente-Config-23',Reactivar:'MOD-Modulos',Bases:'BX-Configuracion',Asistencia:'Plat-BX-Consulta'}
  function frame(body,tools='',sub='',flush=false){
    if(is('Participante')||at('Personal')){
      const personal=at('Personal')
      root.innerHTML=wrap('work',wrap('band',ic(personal?'Sparkles':'MessageCircle'),wrap('grow','<h1>'+t(personal?'Asistente personal|Personal assistant':'WhatsApp · Martina López')+'</h1><small>'+t(personal?'Personal · Lucía Fernández':'Vista del contacto|Contact’s view')+'</small>')),'<main tabindex="-1" class="content '+(flush?'flush':'')+'">'+body+'</main>',tools?wrap('fixed actions',tools):'')
      return
    }
    const line=(s,i,active=false,id='')=>{
      const cls='w-ln'+(active?' on':'')
      return '<'+(id?'a href="'+prefix+id+'.dc.html"':'div')+' aria-label="'+t(s)+'" class="'+cls+'">'+ic(i)+'<span>'+t(s)+'</span>'+(active?ic('ChevronRight'):'')+'</'+(id?'a':'div')+'>'
    }
    const menu=plat?[['Organizaciones|Organizations','Building2',area===admin,'T22-Asistencia'],[config,'Settings',area===config,'T22-Tareas'],[ai,'Sparkles',is('Modelos'),'T22-Modelos']]:[[wa,'MessageCircle',area===wa,'T22-Carga'],[forms,'Files',area===forms,'T22-Modalidad']]
    const side='<aside class="w-sb"><div class="w-mk">Portal</div><div class="org"><b>'+context+'</b><small>'+t(plat?'Operador|Operator':'Organización|Organization')+'</small></div><div class="row rail">'+line('Inicio|Home','House')+ib('compact','ChevronsLeft','Contraer menú|Collapse menu')+'</div>'+menu.map(x=>line(...x)).join('')+'<div class="grow"></div>'+(plat?'':line(admin,'Settings',area===admin,'T22-Bases'))+row('<span class="avatar">'+person[0]+'</span>','<span>'+person+'<small>'+context+'</small></span>').replace('class="row"','class="row who"')+'</aside>'
    const links=plat?(is('Modelos')?[[config,'Modelos']]:is('Asistencia')?[[org,'Asistencia']]:[[defaults.Tareas,'Tareas']]):area===wa?[['Chats','Carga'],['Contactos|Contacts',''],['Difusiones|Broadcasts',''],[ai,'Limites']]:area===forms?[['Formularios|Forms','Modalidad'],[defaults.Catalogos,'Catalogos'],['Respuestas|Responses','Visor']]:[['Empresas|Companies',''],[config,'Bases'],[defaults.Reactivar,'Reactivar'],[ai,'Proveedor']]
    const panel='<aside class="w-panel"><div class="pc">'+t(plat&&is('Modelos')?ai:area)+ib('panel','ChevronLeft','Ocultar panel|Hide panel')+'</div>'+links.map(([label,dest])=>line(label,'',dest===p||dest==='Tareas'&&is('Horario')||dest==='Bases'&&is('Conexion')||dest==='Carga'&&is('Pendientes','Plantilla'),dest?'T22-'+dest:'')).join('')+'</aside>'
    const top=wrap('w-tb',ib('panel','Menu','Mostrar u ocultar panel|Toggle panel'),wrap('grow',t('Inicio|Home')+'　/　'+t(plat&&is('Modelos')?ai:area)+'　/　<b>'+title+'</b>'),ic('Bell'),'<span class="avatar">'+person[0]+'</span>',wrap('person',person+'<br><small>'+context+'</small>'))
    const heading=(back[p]&&!is('Catalogos','Proveedor','Modelos','Bases','Reactivar')?link(back[p],'<span class="sr">'+t('Volver|Back')+'</span>','ib','ChevronLeft'):'')+wrap('grow','<h1>'+title+'</h1><small>'+t(sub||context)+'</small>')
    const finders=body.includes('id="q"')?ib('search','Search','Buscar|Search')+ib('filter','SlidersHorizontal','Filtros|Filters'):''
    const bottom='<nav class="mobile nav ap-nav">'+b('home','Inicio|Home','','House')+(plat?a('Modelos',ai,'','Sparkles'):a('Carga','Chats',area===wa?'on':'','MessageCircle')+a('Modalidad','Formularios|Forms',area===forms?'on':'','Files'))+b('more','Más|More','','EllipsisVertical')+'</nav>'
    root.innerHTML=side+panel+wrap('work',top,wrap('w-bnd',heading,acts(tools)),wrap('band ap-bar mobile',heading,finders,ib('more','EllipsisVertical','Acciones|Actions')),'<main class="content '+(flush?'flush':'')+'" tabindex="-1">'+body+'</main>',tools?wrap('mobile fixed actions',tools):'',bottom)
  }
  function list(headers,data,none,alt,filterLabel='Estado|Status'){
    const term=q.trim().toLowerCase(), labels=[...new Set(data.map(r=>t(r[headers.length-1])))]
    let rows=data.filter(r=>(!filter||t(r[headers.length-1])===filter)&&r.slice(0,headers.length).some(x=>t(x).toLowerCase().includes(term)))
    if(order)rows.sort((a,b)=>t(a[order-1]).localeCompare(t(b[order-1]),en?'en':'es',{numeric:true})*(descending?-1:1))
    const search=wrap('paper row tools'+(mobileSearch||q||filter?'':' desk'),'<label class="row find grow">'+ic('Search')+'<input type="search" id="q" placeholder="'+t('Buscar|Search')+'" aria-label="'+t('Buscar|Search')+'" value="'+esc(q)+'"></label>',b('filter',esc(filter||t(filterLabel))+ic('ChevronDown'),'chip'),q||filter?b('clear','Limpiar|Clear','link'):'')
    filters=labels
    const no=empty(q||filter?'No encontramos resultados|No results found':none,q||filter?b('clear','Limpiar filtros|Clear filters'):'')
    if(!rows.length)return stack(search,no)
    const head=headers.map((s,i)=>'<th>'+b('sort'+(i+1),t(s)+ic(order===i+1?descending?'ArrowDown':'ArrowUp':'ArrowDownUp'),'')+'</th>').join('')
    const out=rows.map(r=>{
      const go=r[headers.length],first=at('Solo lectura')?b('onlyread',r[0],'link'):go[0]==='@'?a(go.slice(1),r[0],'link'):b(go,r[0],'link')
      const last=r[headers.length+1]||''
      const vals=r.slice(1,headers.length)
      const cells=vals.map((x,i)=>i===vals.length-1?tag(x,/Susp|Pend|Desact|Sin |Manual|Off|Not |Disabled/.test(x)?'wait':'done'):t(x))
      return ['<tr><td>'+first+'</td>'+cells.map(x=>'<td>'+x+'</td>').join('')+(alt?'<td>'+last+'</td>':'')+'</tr>',wrap('item',wrap('grow',first,vals.map(x=>'<small>'+t(x)+'</small>').join('')),last)]
    })
    return stack(search,wrap('box desk','<table><thead><tr>'+head+(alt?'<th style="width:4rem"></th>':'')+'</tr></thead><tbody>'+out.map(r=>r[0]).join('')+'</tbody></table>',wrap('foot','<span class="grow">1–'+rows.length+t(' de | of ')+rows.length+'</span>',t('Página 1 de 1|Page 1 of 1'))),wrap('feed mobile',out.map(r=>r[1]).join('')))
  }
  let filters=[], mode='Ambos', photo=at('Segunda foto')?1:0, man=false
  const long='Inventario de materiales y herramientas del centro de distribución de San Martín'
  const save=(z='Guardado')=>b('reset','Descartar cambios|Discard changes')+ok(z)
  const busy=()=>wrap('row','<span class="spin"></span>',t('Procesando…|Processing…'))
  const generic={
    'Sin permiso':['No tenés permiso para ver esta información|You don’t have access to this information','LockKeyhole'],
    'Organización no disponible':['Organización no disponible|Organization unavailable','Building2'],
    'Módulo apagado':['El módulo no está disponible|Module unavailable','LockKeyhole'],
    'Error recuperable':['No pudimos cargar los datos|We couldn’t load the data','CircleAlert',b('reset','Reintentar|Retry')],
    'Límite de solicitudes':['Demasiadas solicitudes|Too many requests','Clock','<span id="wait">'+t('Reintentá en 15 segundos|Try again in 15 seconds')+'</span>'],
    'Acceso retirado':['Ya no tenés acceso al archivo|File access withdrawn','LockKeyhole'],
    'Credencial revocada':['La clave ya no está disponible|Key no longer available','LockKeyhole',b('Cambiar proveedor','Reemplazar clave|Replace key')],
    'Cambio de equipo':['Ya no tenés acceso a este chat|You no longer have access to this chat','LockKeyhole']
  }
  function draw(){
    if(at('Cargando'))return frame(wrap('paper stack',busy(),'<div class="skeleton"></div>'.repeat(5)))
    if(generic[v]){const [label,icon,act]=generic[v];return frame(empty(label,act||'',icon))}
    if(is('Modalidad')){
      if(at('Ambos','Solo Flow','Solo conversación','Solo en la app'))mode=v
      const app=mode==='Solo en la app', talk=mode==='Solo conversación'
      const bad=at('Pregunta incompatible','Sin número','Sin capacidad de IA')
      const how=seg('Modalidad|Mode',[['Flow','Solo Flow'],['Conversación|Conversation','Solo conversación'],['Ambos|Both','Ambos']],mode)
      const fields=grid(field('Nombre *|Name *','Pedido de materiales'),field('Texto del botón *|Button label *','Enviar'),pick('Para quiénes *|Audience *',[['Clientes|Customers'],['Internos|Staff']]),pick('Dónde se completa *|Where to fill it out *',app?[['Solo en la app|In the app only'],['WhatsApp','Ambos']]:[['WhatsApp'],['Solo en la app|In the app only','Solo en la app']]),app?'':wrap('full stack','<b>'+t('Modalidad de WhatsApp|WhatsApp mode')+'</b>',how))
      const qs=['Material','Cantidad','Comprobante'].map((x,i)=>row('<span class="avatar">'+(i+1)+'</span>',wrap('grow','<b>'+x+'</b>'),t(['Lista|List','Número|Number','Documento|Document'][i]))).join('')
      const sample=wrap('device desk stack','<b>Pedido de materiales</b>',talk?wrap('preview','¿Qué material necesitás?'):field('Material','Cemento')+field('Cantidad','4')+field('Comprobante','remito.pdf'),tag(talk?'Conversación|Conversation':app?'App':'Flow'))
      const alert=at('Sin número')?note('No hay un número disponible para publicar.|No number is available for publishing.',b('Solo en la app','Solo en la app|In the app only')):at('Sin capacidad de IA')?note('El asistente no admite la carga conversacional.|This assistant cannot collect responses in chat.',b('Solo Flow','Usar Flow|Use Flow')):bad?note('«Comprobante» no está disponible en este Flow.|“Comprobante” is unavailable in this Flow.',b('Solo conversación','Usar conversación|Use conversation'),'bad'):at('Nueva versión')?note('La versión publicada sigue activa hasta que confirmes.|The published version stays active until you confirm.'):''
      frame(stack(alert,wrap('columns',stack(box('Formulario|Form',fields),box('Preguntas|Questions',wrap('pad stack',qs))),sample)),b('reset','Descartar|Discard')+b('draft','Guardar cambios|Save changes')+(bad?off('Publicar|Publish','Revisá la modalidad de publicación.|Check publishing mode.'):ok('Publicar','Publicar|Publish')),at('Versión publicada')?'Publicado · Versión 4|Published · Version 4':'Borrador · Versión 4|Draft · Version 4')
      if(at('Publicar'))modal('Publicar la versión 4|Publish version 4',stack(facts(['Formulario|Form',title],['Modalidad|Mode',app?'Solo en la app|In the app only':talk?'Conversación|Conversation':mode==='Solo Flow'?'Flow':'Flow y conversación|Flow and conversation'],['Preguntas|Questions','3']),note('Las cargas abiertas requieren revisar el resumen si cambia la versión.|Open submissions need a new review if the version changes.')),cancel+ok('Versión publicada','Publicar versión 4|Publish version 4'))
      if(at('Versión publicada'))say('Versión 4 publicada|Version 4 published')
    }
    const msg=(x,mine=false,time='10:14')=>wrap('bubble'+(mine?' mine':''),x,'<time>'+time+(mine?' ✓✓':'')+'</time>')
    const thread=(...x)=>wrap('thread','<span class="day">'+date+'</span>',...x)
    const avatar='<span class="avatar">ML</span>'
    const chathead=row(avatar,wrap('grow','<b>Martina López</b><br><small>'+t('Ventas · Clientes|Sales · Customers')+'</small>'))
    const uncertain=note('Estamos verificando el resultado. No repitas la operación.|We’re checking the outcome. Don’t repeat this action.',ic('Clock'))
    const take='Tomar el control|Take over'
    const chat=(line,content,tools='',header='')=>{
      const choices=wrap('stack pad',seg('Bandeja|Inbox',[['Clientes|Customers','clients'],['Internos|Staff','staff']],'clients'),'<label class="find row">'+ic('Search')+'<input type="search" id="contacts" placeholder="'+t('Buscar|Search')+'" aria-label="'+t('Buscar|Search')+'"></label>')
      const sample=wrap('chatline sel',avatar,wrap('grow','<b>Martina López</b><small>'+t(line)+'</small>'),'<small>10:14</small>')
      frame(wrap('chatgrid','<aside>'+choices+sample+wrap('chatline','<span class="avatar">DR</span>',wrap('grow','<b>Diego Romero</b><small>¡Muchas gracias!</small>'))+'</aside>',wrap('talk',row(wrap('grow',chathead),header),content,tools?wrap('compose',tools):'')),'',org+' · '+t('Clientes|Customers'),true)
    }
    const summary=(qty='4',file=true)=>facts(['Material','Cemento'],['Cantidad|Quantity',qty+' '+t('bolsas|bags')],...(file?[['Comprobante|Receipt','remito.pdf']]:[]))
    if(is('Participante')){
      const blocked=at('Interno sin vincular'),done=at('Confirmado','Cancelado','Derivado')
      const adjust=at('Corregir','Falta cantidad','Dato ambiguo')
      let x=blocked?msg(t('Vinculá tu cuenta para completar este formulario interno.|Link your account to use this staff form.')):msg('Pedido de materiales · '+t('Versión 4|Version 4'))+msg('Necesito cemento para la obra.',true)
      if(!blocked){
        if(at('flow'))x=box('Pedido de materiales',wrap('pad stack',field('Material','Cemento'),field('Cantidad','4','number'),field('Comprobante','remito.pdf'),acts(b('Elegir modalidad','Volver|Back'),ok('Confirmado','Enviar|Submit'))))
        else if(at('Elegir modalidad'))x=msg('Pedido de materiales'+acts(b('Falta cantidad','Conversar|Chat'),b('flow','Abrir Flow|Open Flow')))
        else if(at('Audio','Foto'))x+=msg(ic(at('Audio')?'Play':'Camera')+t(at('Audio')?' Audio · 0:08':' Foto del comprobante| Receipt photo'),true)+msg(t('¿Está bien así?|Is that right?')+summary('4')+acts(b('Resumen','Revisar resumen|Review summary'),b('Corregir','Corregir|Edit')))
        else if(at('Archivo rechazado','Corrección pendiente'))x+=msg(t(at('Archivo rechazado')?'No pudimos leer el archivo. Mandalo de nuevo.|We couldn’t read that file. Please resend.':'Cambiaste la cantidad. Revisá el nuevo resumen.|Quantity changed. Check the new summary.')+acts(b('Corregido','Continuar|Continue')))
        else if(at('Adjunto requerido','Adjunto vencido'))x+=msg(t(at('Adjunto requerido')?'Mandame el comprobante para seguir.|Send the receipt to continue.':'El archivo ya no está guardado. Volvé a adjuntarlo.|File expired. Attach it again.')+acts(b('Resumen','Adjuntar comprobante|Attach receipt','btn','Paperclip')))
        else if(at('Confirmación en revisión','Carga vencida','En pausa'))x+=msg(t(at('Carga vencida')?'Venció la carga. Podés empezar otra.|Submission expired. Start again.':at('En pausa')?'Una persona está atendiendo tu pedido. La carga quedó en pausa.|Someone is helping you. This submission is paused.':'Todavía estamos verificando la confirmación. Esperá antes de hacer cambios.|We’re checking your confirmation. Please wait before making changes.'))
        else if(adjust)x+=msg(at('Dato ambiguo')?'¿Son 4 bolsas o 4 pallets?':at('Falta cantidad')?'¿Cuántas bolsas necesitás?':'¿Qué cantidad querés poner?')+msg(acts(b('Corregido','6 bolsas'),b('Cancelado','Cancelar|Cancel')))
        else if(done)x+=msg(t(at('Confirmado')?'Listo, guardamos tu respuesta PED-0048.|Done, your response PED-0048 was saved.':at('Cancelado')?'Cancelaste la carga.|Submission canceled.':'Te va a responder una persona del equipo.|Someone from the team will reply.'))
        else x+=msg(ic('Paperclip')+' remito.pdf','yes')+(at('Versión nueva','Resumen anterior')?msg(t('El resumen cambió. Revisá esta versión antes de confirmar.|The summary changed. Check this version before confirming.')):'')+msg('<b>'+t('Revisá tu pedido|Check your order')+'</b>'+summary(at('Corregido')?'6':'4',!at('Sin adjunto'))+acts(ok('Confirmado','Confirmar|Confirm'),b('Corregir','Corregir|Edit'),at('Sin adjunto')?'':b('Sin adjunto','Quitar adjunto|Remove attachment'),b('Cancelado','Cancelar|Cancel','btn danger')))
      }
      frame(wrap('contact talk',row(ic('MessageCircle'),'<b>Grupo Delta · Ventas</b>'),thread(x)),done?b('reset','Volver al ejemplo|Back to example'):'',t('Contacto · Martina López|Contact · Martina López'),true)
    }
    if(is('Carga')){
      const locked=at('Resultado incierto','Conflicto'),limited=at('Sin lectura de respuestas'),paused=at('En pausa con confirmación','En pausa','Detalle','Descartar','Derivado'),ended=at('Descartada')
      const strip=at('Guardada')?note('Cargada conversando · PED-0048|Submitted in chat · PED-0048',link('FRM-Respuesta-25','Ver respuesta|View response','btn'),'good'):ended?note('Carga descartada|Submission discarded','','good'):locked?uncertain:note('Pedido de materiales · '+t('2 de 3 · Vence 16/12/2026, 18:00|2 of 3 · Expires 12/16/2026, 18:00'),limited?'':b(paused?'Detalle':'read','Ver detalle|View details'), 'good')
      chat('Necesito cemento',strip+thread(msg('Necesito cemento para la obra.'),msg('¿Cuántas bolsas necesitás?',true),msg('Cuatro.'),at('En pausa con confirmación')?msg(t('Tocó Confirmar con la carga en pausa. No se guardó.|Tapped Confirm while paused. Nothing was saved.')):''),locked||at('Guardada')?'':ended?tag('Atención manual|Manual support'):paused?b('Descartar','Descartar carga|Discard submission','btn danger')+b('En curso','Reanudar|Resume'):ok('En pausa',take),tag(paused||ended?'En pausa|Paused':locked?'En revisión|In review':'Asistente|Assistant',paused?'wait':'done'))
      if(at('Detalle')||op==='read')modal('Carga en curso|Active submission',stack(facts(['Formulario|Form','Pedido de materiales'],['Versión|Version','4'],['Falta|Missing','Comprobante']),summary('4',false)),paused?b('Descartar','Descartar carga|Discard submission','btn danger'):ok('En pausa',take))
      if(at('Descartar'))modal('¿Descartar la carga?|Discard this submission?',facts(['Contacto|Contact','Martina López'],['Formulario|Form','Pedido de materiales'],['Respuestas sin guardar|Unsaved answers','2']),cancel+b('Descartada','Descartar carga|Discard submission','btn dangerfill'))
      if(at('Derivado'))say('Se alcanzó el límite del agente.|Agent limit reached.')
    }
    if(is('Limites')){
      const bad=at('Supera el máximo')
      frame(stack(wrap('tabs','<span>'+t('Perfil|Profile')+'</span><span>'+t('Conocimiento|Knowledge')+'</span><span>'+t('Casos|Cases')+'</span><span class="active">'+t('Límites|Limits')+'</span>'),
        box('Agente|Agent',grid(pick('Bandeja|Inbox',[['Clientes|Customers'],['Internos|Staff']]),field('Equipo|Team','Ventas'))),
        box('Topes|Limits',at('Sin conversación')?empty('No hay versiones que admitan conversación.|No version supports conversation.'):stack(grid(field('Tope de respuestas *|Reply limit *','10','number'),field('Tope de ofrecimientos de formularios *|Form offer limit *','3','number'),field('Tope de una carga conversando *|Conversational submission limit *',bad?'32':'12','number'),pick('Derivar al equipo *|Hand over to *',[['Ventas'],['Atención']])),facts(['Máximo de Plataforma|Platform maximum','24 '+t('mensajes por carga|messages per submission')],['Al llegar al límite|On reaching the limit','Necesita una persona|Needs a person'])),info('Cuenta los mensajes de la persona durante una carga. Al superar el tope, deriva al equipo.|Counts messages from the participant during a submission. Hands over to staff if the limit is exceeded.')),
        bad?note('Ingresá hasta 24 mensajes por carga.|Enter up to 24 messages per submission.','','bad'):''),at('Sin conversación')?'':save(),'Ventas · '+org)
    }
    const fee=en?'US$0.05':'US$ 0,05', num='+54 11 5550 0134'
    function template(resolving=false){
      const resume=at('Retomar','Solo conversación','Fuera de ventana'),direct=at('Dentro de ventana')
      const blocked=at('No disponible','Sin consentimiento','Falta aprobación','Plantilla retirada','Flow distinto','Contacto de baja')
      const reason=at('Sin consentimiento')?'El contacto no autorizó este envío.|Contact has not authorized this message.':at('No disponible')?'El servicio no está disponible. Probá de nuevo más tarde.|Service unavailable. Try again later.':at('Falta aprobación')?'Falta la aprobación de la plantilla.|Template approval pending.':at('Flow distinto')?'La plantilla corresponde a otra versión.|Template belongs to another version.':at('Contacto de baja')?'El contacto se dio de baja.|Contact opted out.':'La plantilla fue retirada.|Template withdrawn.'
      const form=at('Solo conversación')?'Visita a cliente':'Pedido de materiales'
      const preview=wrap('preview stack',resume?'Hola, Martina. ¿Seguimos con tu pedido?':'Hola, Martina. Completá tu pedido de materiales.',wrap('row',ic(resume?'MessageCircle':'Files'),'<b>'+(resume?'Sí, continuar':'Completar pedido')+'</b>'))
      const send=direct?'Enviar formulario|Send form':resume?'Enviar plantilla|Send template':'Enviar Flow|Send Flow'
      modal(resume?'Retomar conversación|Resume conversation':send,
        stack(at('Cierre al editar')?note('Pasaron 24 horas. Conservamos tu selección. Revisá el costo antes de enviar.|24 hours passed. We kept your selection. Review the fee before sending.'):'',
          direct||resolving?'':seg('Acción|Action',[['Retomar|Resume','Retomar'],...(at('Solo conversación')?[]:[['Enviar Flow|Send Flow','Enviar Flow']])],resume?'Retomar':'Enviar Flow'),
          facts(['Para|To','Martina López'],['Desde|From','Ventas · '+num],...(resolving?[['Entrada|Message','15/12/2026 · 09:12|12/15/2026 · 09:12']]:[['Formulario|Form',form+' · v4']])),
          direct?'':blocked?note(reason,'','bad'):stack(wrap('grid',pick('Idioma|Language',[['Español (Argentina)']]),pick('Plantilla|Template',[[resume?'retomar_pedido':'pedido_materiales_v4']])),preview,facts(['Costo estimado|Estimated cost',fee],['Ventana|Window','Cerrada|Closed']))),
        cancel+(blocked?off(send,reason):ok(resolving?'Resuelto':direct?'Envío directo':'Enviado',send)),'wide')
    }
    if(is('Plantilla')){
      const direct=at('Dentro de ventana','Envío directo')
      chat('¿Me pasás el formulario?',thread(msg('¿Me pasás el formulario?'),at('Enviado','Envío directo')?msg(t(at('Envío directo')?'Flow enviado|Flow sent':'Plantilla enviada|Template sent'),true):''),at('Resultado incierto')?uncertain:tag(direct?'Ventana abierta|Window open':'Fuera de las 24 horas|Outside 24 hours','wait')+(at('Enviado')?tag('Esperando respuesta|Awaiting reply'):ok(direct?'Dentro de ventana':'Enviar Flow','Enviar formulario|Send form')))
      if(!at('Envío directo','Enviado','Resultado incierto','chat'))template()
    }
    if(is('Pendientes')){
      const no=at('Vencido','Ya resuelto','Resuelto','Sin pendientes')
      if(no)frame(empty(at('Vencido')?'Venció el plazo para responder|Reply period expired':at('Ya resuelto')?'Otra persona resolvió esta entrada|Someone else resolved this message':at('Resuelto')?'Entrada resuelta|Message resolved':'No hay entradas pendientes|No pending messages',link('WA-Chats','Volver a chats|Back to chats','btn')),'','Pendientes|Pending')
      else{
        chat('Entrada pendiente|Pending message',note('Aceptada antes de la suspensión|Accepted before suspension',tag('1 de 2|1 of 2','wait'))+thread(msg('¿Puedo retirar el pedido hoy?',false,'09:12')),at('Resultado incierto','Conflicto')?uncertain:at('Baja del contacto','Sin ventana ni plantilla')?b('Descartar','Descartar|Discard','btn danger')+off('Responder|Reply',at('Baja del contacto')?'El contacto se dio de baja.|Contact opted out.':'No hay una plantilla válida.|No valid template.'):b('Descartar','Descartar|Discard','btn danger')+ok('Responder','Responder|Reply'),tag('Revisión manual|Manual review','wait'))
        if(at('Responder','Descartar')){
          const del=at('Descartar')
          modal(del?'Descartar entrada|Discard message':'Responder a Martina|Reply to Martina',stack(facts(['Equipo|Team','Ventas'],['Aceptada|Accepted',date+' · 09:12']),del?'':field('Mensaje *|Message *','Sí, podés pasar hasta las 18.'),field('Motivo *|Reason *',del?'Resuelto por teléfono':'Retiro acordado')),cancel+(del?b('Resuelto','Descartar|Discard','btn dangerfill'):ok('Resuelto','Enviar respuesta|Send reply')))
        }
        if(at('Fuera de ventana'))template(true)
      }
    }
    const flagged=at('Prueba fallida','Sin herramientas','Revocado','Sin calificar')
    const test=at('Prueba correcta')?note('Conexión y herramientas verificadas.|Connection and tools verified.','','good'):at('Resultado incierto')?uncertain:flagged?note(at('Sin herramientas')?'El modelo no admite las herramientas necesarias.|Required tools aren’t supported.':at('Revocado')?'Se retiró el acceso al modelo.|Model access revoked.':at('Sin calificar')?'Falta verificar las capacidades.|Capabilities haven’t been verified.':'No pudimos verificar la conexión.|We couldn’t verify the connection.',b('Prueba correcta','Reintentar|Retry'),'bad'):''
    const checks=facts(['Texto|Text','Disponible|Available'],['Herramientas|Tools',at('Sin herramientas')?'No disponible|Unavailable':'Disponible|Available'],['Visión|Vision','Disponible|Available'],['Documentos|Documents','Disponible|Available'],['Voz|Voice','Conexión actual|Current connection'])
    const tryModel=b('Prueba correcta','Probar herramientas|Test tools','btn','Play')
    if(is('Proveedor')){
      const own=!at('Plataforma','Personal'),changed=needsKey
      const model=own?provider==='Gemini'?'Gemini · Piloto':provider==='Anthropic'?'Claude Sonnet 5.5':'GPT · Ventas':'Claude Sonnet 5.5'
      if(at('Personal'))frame(box('Modelo de chat|Chat model',facts(['Proveedor|Provider','Anthropic'],['Modelo|Model',model],['Clave|Key','Plataforma|Platform'])),'','Personal')
      else frame(stack(at('Cambio de región')?note('Cambió la región. Se necesita una clave nueva.|Region changed. A new key is required.'):test,box('Clave y modelo|Key and model',grid(
        pick('Qué clave usar|Key source',own?[['La nuestra|Our own','Clave propia'],['La de Plataforma|Platform key','Plataforma']]:[['La de Plataforma|Platform key','Plataforma'],['La nuestra|Our own','Clave propia']]),
        own?pick('Proveedor|Provider',[provider,...['OpenAI','Anthropic','Gemini'].filter(x=>x!==provider)].map(x=>[x,'provider'+x])):pick('Proveedor|Provider',[['Anthropic']]),
        changed?wrap('stack','<b>'+t('Clave de ejemplo|Sample key')+'</b>',b('mockkey','Usar clave de prueba|Use test key')):own?wrap('stack','<b>'+t('Clave|Key')+'</b>',row(tag('Configurada|Configured'),b('Cambiar proveedor','Reemplazar|Replace','link'))):'',
        pick('Modelo de chat|Chat model',[[model]]),wrap('full row',seg('Esfuerzo|Effort',[['Bajo|Low','low'],['Medio|Medium','medium'],['Alto|High','high']],'medium'),at('Resultado incierto')||changed?off('Probar herramientas|Test tools',changed?'Elegí la clave de prueba.|Select test key.':'La prueba sigue en revisión.|Test in review.'):tryModel))),
        wrap('grid',box('Capacidades|Capabilities',checks),box('Consumo|Usage',facts(['A cargo de|Billed to',own?org:'Plataforma|Platform'],['Modelo|Model',model],['Tope mensual|Monthly cap','US$ 100'])))),
        flagged||changed||trialKey||at('Resultado incierto')?off('Guardar cambios|Save changes','Verificá la conexión y las herramientas.|Verify connection and tools.'):save(),ai)
    }
    if(is('Modelos')){
      const data=[['GPT · Ventas','OpenAI','Chat','En prueba|Testing','Editar'],['Claude Sonnet 5.5','Anthropic','Chat','Disponible|Available','claude'],['Gemini · Piloto','Gemini','Chat','Sin calificar|Unverified','Sin calificar']]
      frame(stack(wrap('tabs',b('general','General',''),'<span class="active">'+t('Catálogo de modelos|Model catalog')+'</span>'),list(['Modelo|Model','Proveedor|Provider','Uso|Use','Estado|Status'],data,'Sin modelos|No models')),'',ai)
      if(at('Editar','Sin calificar','Prueba correcta','Prueba fallida','Revocado')){
        const demo=at('Sin calificar')||provider==='Gemini'
        modal(demo?'Gemini · Piloto':'GPT · Ventas',stack(test,wrap('grid',field('Entrada · US$ / 1 M|Input · US$ / 1 M',en?'2.00':'2,00'),field('Salida · US$ / 1 M|Output · US$ / 1 M',en?'8.00':'8,00')),checks,seg('Esfuerzo|Effort',[['Bajo|Low','low'],['Medio|Medium','medium'],['Alto|High','high']],'medium'),flagged||at('Editar')?tryModel:pick('Ofrecer a|Offer to',[['Organizaciones|Organizations'],['Personal'],['Ambos|Both']])),cancel+(at('Prueba correcta')?ok('Guardado'):off('Guardar cambios|Save changes','Verificá el modelo.|Test this model.')),'wide')
      }
    }
    if(at('Sin resultados')&&!q)q='xyz'
    const none=at('Sin tareas','Sin conexiones','Sin catálogos')
    if(is('Tareas')){
      const data=[[at('Datos largos')?'Conciliación de comprobantes de entrega con confirmación diferida del proveedor':'Conciliar entregas|Reconcile deliveries','10:30','11:00','Automático|Automatic','@Horario'],['Actualizar tarifas|Refresh rates','08:00','—','Manual','rates'],['Renovar indicadores|Refresh metrics','07:30','—','Desactivado|Disabled','metrics']]
      frame(list(['Tarea|Task','Última ejecución|Last run','Próxima ejecución|Next run','Modo|Mode'],none?[]:data,'Sin tareas configurables|No configurable tasks',false,'Modo|Mode'),'',at('Solo lectura')?'Solo lectura|Read only':date+' · Buenos Aires')
    }
    if(is('Horario')){
      const read=at('Solo lectura'),disabled=at('Desactivado'),manual=at('Manual'),run=at('Ejecución coincidente','Aceptada','En curso','Resultado incierto'),history=at('Historial','Sin ejecuciones')
      const tabs=wrap('tabs',b('Automático','Programación|Schedule',history?'':'active'),b('Historial','Historial|History',history?'active':''))
      const options=seg('Modo|Mode',[['Automático|Automatic','Automático'],['Manual','Manual'],['Desactivado|Disabled','Desactivado']],disabled?v:manual?v:'Automático')
      const when=at('Horario repetido','Horario inexistente')?'Madrid':'Buenos Aires'
      const freq=at('Frecuencia no permitida')
      const fields=grid(wrap('full',options),disabled||manual?'':pick('Frecuencia *|Frequency *',[[freq?'Cada minuto|Every minute':'Diaria|Daily'],['Cada 30 minutos|Every 30 minutes']]),disabled||manual?'':field('Hora *|Time *',when==='Madrid'?'02:30':'11:00','time'),pick('Zona horaria *|Time zone *',[[when]]),field('Motivo *|Reason *','Control de entregas'))
      const status=at('Ejecución coincidente')?note('El turno automático ya inició la ejecución 481.|Scheduled run 481 already started.',b('Historial','Ver historial|View history'),'good'):at('Resultado incierto')?uncertain:run?note(at('Aceptada')?'Ejecución 481 aceptada. Pendiente de inicio.|Run 481 accepted. Waiting to start.':'Ejecución 481 en curso.|Run 481 in progress.',b('Historial','Ver historial|View history'),'good'):freq?note('La frecuencia mínima es de 30 minutos.|Minimum interval is 30 minutes.','','bad'):at('Horario repetido')?note('La hora se repite. Se ejecutará una sola vez.|The clock repeats. The task will run once.'):at('Horario inexistente')?note('Las 02:30 no existen ese día. Se ejecutará a las 03:00.|02:30 is skipped. It will run at 03:00.'):at('Programado')?note('Se guardó el horario. Próxima ejecución a las 11:00.|Schedule saved. Next run at 11:00.','','good'):''
      const last=facts(['Última ejecución|Last run',date+' · 10:30'],['Resultado|Result','Completada|Completed'],['Modo actual|Current mode','Automático|Automatic'],['Zona horaria|Time zone','Buenos Aires'])
      const log=at('Sin ejecuciones')?empty('Todavía no hay ejecuciones|No runs yet'):list(['Ejecución|Run','Hora|Time','Origen|Source','Estado|Status'],[['480','10:30','Automático|Automatic','Completada|Completed','log'],['479','10:00','Martín Sosa','Revisar|Review','retrylog']],'Sin ejecuciones|No runs')
      frame(stack(tabs,status,history?log:stack(read||run||at('Solo ejecutar')?'':box('Horario|Schedule',fields),box('Última ejecución|Last run',last))),history||read||run?'':(at('Solo administrar')?'':disabled?off('Ejecutar ahora|Run now','La tarea está desactivada.|Task disabled.'):b('Ejecutar','Ejecutar ahora|Run now','btn','Play'))+(at('Solo ejecutar')?'':freq?off('Guardar cambios|Save changes','Revisá la frecuencia.|Check frequency.'):ok('Programado')),read?'Solo lectura|Read only':config)
      if(at('Ejecutar'))modal('¿Ejecutar ahora?|Run now?',stack(facts(['Tarea|Task',title],['Solicita|Requested by',person],['Horario|Schedule','Sin cambios|Unchanged']),field('Motivo *|Reason *','Verificar entregas pendientes')),cancel+ok('Aceptada','Confirmar ejecución|Confirm run'))
    }
    if(is('Catalogos')){
      const cat=at('Datos largos')?long:'Motivos de visita'
      const data=[[cat,'Locales|Local','8','Activo|Active','Acciones',ib('Acciones','EllipsisVertical','Acciones|Actions')],['Productos','ERP central','331','Activo|Active','external',ib('external','EllipsisVertical','Productos')],['Localidades','Locales|Local','18','Activo|Active','Con historial',ib('Con historial','EllipsisVertical','Localidades')],['Servicios','Asistente|Assistant','12','Pendiente|Pending','proposal',ib('proposal','EllipsisVertical','Servicios')]]
      frame(list(['Catálogo|Catalog','Origen|Source','Opciones|Options','Estado|Status'],none?[]:data.slice(at('Eliminado')?1:0),'Todavía no hay catálogos|No catalogs yet',true),'',forms)
      if(at('Acciones','Con historial','Dependencia privada','Historial incompleto')){
        const why=at('Dependencia privada')?'Hay una dependencia que no podés consultar.|A dependency is outside your access.':at('Historial incompleto')?'No se pudo verificar todo el historial.|Couldn’t verify the entire history.':'Ya se usó en una versión anterior.|Already used in a previous version.'
        modal(at('Con historial')?'Localidades':cat,stack(link('FRM-Catalogo','Ver catálogo|View catalog','btn'),'<hr>',at('Acciones')?b('Confirmar','Eliminar catálogo|Delete catalog','btn danger','Trash2'):off('Eliminar catálogo|Delete catalog',why)))
      }
      if(at('Confirmar','Uso concurrente')){
        const conflict=at('Uso concurrente')
        modal(conflict?'El catálogo ya está en uso|Catalog now in use':'¿Eliminar el catálogo?|Delete catalog?',stack(facts(['Catálogo|Catalog',cat],['Opciones propias|Local options','8']),note(conflict?'Se vinculó a un borrador. Conservamos todas las opciones.|Linked to a draft. We kept all options.':'También se eliminarán las opciones. No se puede deshacer.|Options will also be deleted. This can’t be undone.')),conflict?ok('reset','Actualizar|Refresh'):cancel+b('Eliminado','Eliminar catálogo|Delete catalog','btn dangerfill'))
      }
      if(at('Eliminado'))say('Catálogo eliminado|Catalog deleted')
    }
    const directTunnel='Túnel propio|Own tunnel', hosted='Túnel de la plataforma|Platform tunnel'
    if(is('Bases')){
      const rows=[['ERP central',all,hosted,'Activa|Active','global'],[at('Datos largos')?long:'Depósito Norte',north,directTunnel,'Activa|Active','@Conexion']]
      if(!at('Solo Norte'))rows.push(['Contabilidad Sur',south,directTunnel,at('Empresa retirada')?'Suspendida|Suspended':'Pendiente|Pending','south'])
      frame(list(['Conexión|Connection','Alcance|Scope','Modo|Mode','Estado|Status'],none?[]:rows,'Sin conexiones|No connections'),link('BX-Conexion','Agregar conexión|Add connection','btn primary','Plus'),org)
    }
    if(is('Conexion','Asistencia')){
      const help=is('Asistencia'),general=scopeChoice==='all',suspended=at('Empresa retirada'),changed=at('Cambio de alcance'),tested=at('Verificada','Guardada')
      const scope=general?all:scopeChoice==='south'?south:north
      const result=at('Resultado anterior')?note('La conexión cambió. Descartamos la prueba anterior.|Connection changed. We discarded the previous test.'):suspended?note('Se retiró la empresa. La conexión, las consultas y la copia local están suspendidas.|Company removed. Connection, queries and local copy suspended.','','bad'):changed?note('El nuevo alcance requiere otra verificación.|New scope requires verification.'):tested?note('Conexión verificada. Solo lectura.|Connection verified. Read only.','','good'):''
      const infoBox=facts(['Organización|Organization',org],['Conexión|Connection','Depósito Norte'],['Alcance|Scope',scope],['Modo|Mode',hostChoice?hosted:directTunnel])
      if(help){
        if(at('Sin autorización','Acceso vencido'))frame(empty(at('Acceso vencido')?'Venció la asistencia|Support session expired':'Se necesita autorización|Authorization required','','LockKeyhole'),'','Plataforma|Platform')
        else frame(stack(result,box('Asistencia registrada|Audited support',infoBox),box('Consulta|Query',facts(['Nombre|Name',title],['Disponible en|Available in',suspended?'—':'Catálogos, Asistente|Catalogs, Assistant'],['Operador|Operator',person],['Estado|Status',suspended?'Suspendida|Suspended':'Solo lectura|Read only']))),'',org+' · '+t('Asistencia|Support'))
      }else{
        const modes=hostChoice?[[hosted],[directTunnel,'Una empresa']]:[[directTunnel],[hosted,'Túnel de la plataforma']]
        const levels=[scope,...[all,north,south].filter(x=>x!==scope)].map(x=>[x,x===all?'all':x===north?'north':'south'])
        const form=box('Conexión|Connection',grid(field('Nombre *|Name *','Depósito Norte'),pick('Alcance *|Scope *',levels),pick('Modo *|Mode *',modes),field('Base de datos *|Database *','Deposito_2026')))
        const verify=box('Prueba de conexión|Connection test',stack(facts(['Servidor|Server','SQL Server · depósito'],['Alcance verificado|Verified scope',tested?scope:'—'],['Permisos|Permissions',tested?'Solo lectura|Read only':'—'],['Última prueba|Last test',tested?date+' · 11:32':'—']),wrap('pad actions',b('Verificar identidad','Verificar identidad|Verify identity'),b('testdb','Probar conexión|Test connection'))))
        frame(stack(result,suspended?box('Conexión|Connection',infoBox):stack(form,verify)),suspended?'':tested?save('Guardada'):off('Guardar cambios|Save changes','Primero verificá la conexión.|Verify the connection first.'),suspended?'Suspendida|Suspended':tested?'Verificada|Verified':'Pendiente de verificar|Verification pending')
        if(at('Verificar identidad'))modal('Verificar identidad|Verify identity',stack(facts(['Servidor|Server','SQL Server · depósito'],['Alcance|Scope',scope],['Certificado|Certificate','DB · 9D 02 34 D8']),note('Compará la identidad con el administrador de la base.|Check the identity with your database administrator.')),cancel+ok('identity','Confirmar identidad|Confirm identity'))
      }
    }
    if(is('Reactivar')){
      const blocked=at('Apagado global'),other=at('Otro derecho vigente'),pending=at('Solicitud')
      frame(stack(box('WhatsApp',facts(['Organización|Organization',org],['Suscripción|Subscription',pending?'Pendiente de reactivación|Reactivation pending':'Activa|Active'],['Disponibilidad|Availability',blocked?'Suspendido por Plataforma|Suspended by Platform':pending?'En espera|Waiting':other?'Activo por otro derecho|Active through another entitlement':'Disponible|Available'])),blocked?note('La suspensión de Plataforma sigue vigente.|Platform suspension is still active.'):other?note('El acceso sigue activo sin interrupción.|Access continued without interruption.','','good'):pending?note('Esperando la confirmación de la suscripción.|Waiting for subscription confirmation.',b('Reactivado','Actualizar|Refresh','btn','RefreshCw')):at('Sin bandeja')?note('Se reactivó WhatsApp.|WhatsApp reactivated.','','good'):note('Hay mensajes anteriores pendientes de revisión.|Earlier messages need review.',a('Pendientes','Ir a chats|Open chats'),'good')),'',org)
    }
    if(is('Visor')){
      const own=at('Mis respuestas'),draft=at('Sin enviar'),bad=at('Archivo no disponible')
      const stamp=at('Sin fecha')?'—':date+(at('Otra zona')?' · 18:24 (Madrid)':' · 14:24')
      const name='visita-0'+(photo+1)+'.jpg'
      const scene=i=>'<svg class="scene" aria-label="'+t('Depósito|Warehouse')+' '+(i+1)+'" role="img" viewBox="0 0 640 380"><rect width="640" height="380" fill="#bfd9e1"/><path fill="#e0e2da" d="M0 86L330 16 640 92V290H0Z"/><path fill="#77878b" d="M0 96L330 25 640 102V112L330 39 0 107Z"/><path fill="#939c9b" d="M0 270H640V380H0Z"/><rect x="62" y="110" width="300" height="166" fill="#38444c"/>'+Array.from({length:i?6:9},(_,j)=>'<g transform="translate('+(78+j%3*92)+' '+(224-Math.floor(j/3)*52)+')"><rect width="88" height="49" fill="#c99661"/><path stroke="#f0c88a" stroke-width="11" d="M44 0V49"/><rect x="8" y="14" width="22" height="18" fill="#ebe8d5"/></g>').join('')+'<rect x="416" y="134" width="145" height="74" fill="#7b969d"/><path stroke="#f2f5f4" stroke-width="6" d="M488 134V208M416 170H561"/><path stroke="#e8cf93" stroke-width="7" d="M0 348L620 302"/></svg>'
      frame(stack(box('VIS-000128',facts(['Cliente|Customer','Ferretería del Sur'],['Responsable|Owner',user],['Estado|Status',draft?'Borrador|Draft':'Enviada|Submitted'])),box('Fotos de la visita|Visit photos',wrap('pad thumbs',...[0,1].map(i=>b('photo'+i,scene(i),''))))),'',own?'Mis respuestas|My responses':'Respuestas|Responses')
      if(!at('Detalle')){
        const media=bad?empty('Archivo no disponible|File unavailable',b('retryphoto','Reintentar|Retry')):wrap('picture',ib('prev','ChevronLeft','Anterior|Previous'),scene(photo),ib('next','ChevronRight','Siguiente|Next'))
        const thumbs=wrap('thumbs',...[0,1].map(i=>b('photo'+i,scene(i),'').replace('<button','<button aria-pressed="'+(photo===i)+'"')))
        const details=facts(['Archivo|File',name],['Tamaño|Size',photo?'780 KB':'940 KB'],...(draft?[]:[['Fecha de respuesta|Response date',stamp]]),...(at('Captura acreditada')?[['Fecha de captura|Capture date',date+' · 13:10'],['Origen|Source','Registro de cámara|Camera record']]:[]))
        modal('Fotos de la visita|Visit photos',media+(bad?'':thumbs+details),'','photo')
        if(!bad)pop.querySelector(photo?'[data-act=next]':'[data-act=prev]').disabled=true
      }
    }
    if(at('Guardado','Guardada'))say('Cambios guardados|Changes saved')
    if(at('Conflicto'))modal('La versión cambió|Version changed',stack(note('Conservamos tus cambios.|We kept your changes.'),wrap('grid',box('Tu versión|Your version',wrap('pad',date+' · 10:21')),box('Versión actual|Current version',wrap('pad',date+' · 10:24')))),b('close','Volver|Back')+ok('reset','Actualizar|Refresh'))
  }
  function update(){
    const focus=document.activeElement?.dataset?.act
    if(pop.open)pop.close()
    snack.hidden=true
    draw()
    if(focus&&!pop.open){
      const target=[...root.querySelectorAll('[data-act]')].find(el=>el.dataset.act===focus&&el.offsetWidth)
      ;(target||root.querySelector('main'))?.focus({preventScroll:true})
    }
    document.body.dataset.ready=p
  }
  function go(next){
    if(next==='Sin calificar')provider='Gemini'
    if(next==='Editar'&&is('Modelos'))provider='OpenAI'
    if(next==='Prueba correcta')trialKey=false
    if(next==='Cambiar proveedor')needsKey=true
    if(next==='reset'||next===start[p]){needsKey=trialKey=false;provider='OpenAI'}
    prev=v;v=next;op='';update()
  }
  function dismiss(){
    if(pop.open)pop.close()
    if(is('Visor'))go('Detalle')
    else if(is('Plantilla'))go('chat')
    else if(is('Pendientes')&&at('Responder','Descartar','Fuera de ventana'))go('Pendiente')
    else if(at('Conflicto'))go(start[p])
    else if(at('Publicar','Descartar','Ejecutar','Detalle','Confirmar','Acciones','Verificar identidad','Editar','Con historial','Dependencia privada','Historial incompleto'))v=prev
  }
  pop.addEventListener('cancel',e=>{e.preventDefault();dismiss()})
  document.addEventListener('keydown',e=>{
    if(pop.open&&is('Visor')&&['ArrowRight','ArrowLeft'].includes(e.key)){
      e.preventDefault()
      photo=e.key==='ArrowLeft'?0:1;update()
    }
  })
  document.addEventListener('input',e=>{
    if(e.target.id==='q'){
      q=e.target.value
      if(at('Sin resultados'))v=start[p]
      update()
      const input=$('#q');input.focus()
      input.setSelectionRange(q.length,q.length)
    }
    if(e.target.id==='contacts'){
      const q=e.target.value.toLowerCase()
      root.querySelectorAll('.chatline').forEach(x=>x.hidden=!x.innerText.toLowerCase().includes(q))
    }
  })
  document.addEventListener('change',e=>{
    const next=e.target.selectedOptions?.[0]?.dataset.target
    if(!next)return
    if(next.startsWith('provider')){provider=next.slice(8);go('Cambiar proveedor');return}
    if(is('Conexion')){
      man=false
      if(['all','north','south'].includes(next)){scopeChoice=next;go('Cambio de alcance')}
      else {hostChoice=next==='Túnel de la plataforma';go('Cambio de alcance')}
      return
    }
    go(next)
  })
  document.addEventListener('click',e=>{
    const el=e.target.closest('button')
    if(!el)return
    if(el.dataset.why){
      if(pop.open){
        pop.querySelector('[role=status]')?.remove()
        el.insertAdjacentHTML('afterend','<div role="status">'+esc(el.dataset.why)+'</div>')
      }else say(el.dataset.why)
      return
    }
    const k=el.dataset.act
    if(!k)return
    if(k==='close')return dismiss()
    if(k==='compact')return root.classList.toggle('narrow')
    if(k==='panel'){const node=root.querySelector('.w-panel');node.hidden=!node.hidden;return}
    if(k==='more'||k==='home')return modal(k==='more'?'Más|More':'Inicio|Home',stack(facts(['Perfil|Profile',person],['Acceso|Access',context]),...(plat?[a('Tareas',defaults.Tareas),a('Modelos',ai),a('Asistencia','Asistencia|Support')]:[a('Modalidad','Formularios|Forms'),a('Catalogos',defaults.Catalogos),a('Bases',defaults.Bases),a('Proveedor',ai),a('Pendientes','Chats')])))
    if(k==='mockkey'){needsKey=false;trialKey=true;go('Clave lista');return}
    if(k==='search'){mobileSearch=!mobileSearch;update();$('#q')?.focus();return}
    if(k==='onlyread')return modal('Solo lectura|Read only',stack(facts(['Tarea|Task',el.textContent],['Acceso|Access','Consulta|Read only'])))
    if(k==='filter')return modal('Filtros|Filters',stack(...filters.map((x,i)=>b('f'+i,x)),b('clear','Limpiar filtros|Clear filters','link')),'','filters')
    if(/^f\d+$/.test(k)){filter=filters[Number(k.slice(1))];update();return}
    if(k==='clear'||k==='reset'){q='';filter='';if(k==='clear'){if(at('Sin resultados'))v=start[p];update();return}go(start[p]);return}
    if(k.startsWith('sort')){const n=Number(k.slice(4));descending=order===n&&!descending;order=n;update();return}
    if(k==='read'){op=k;update();return}
    if(k==='draft')return say('Borrador guardado|Draft saved')
    if(['low','medium','high'].includes(k)){
      el.parentElement.querySelectorAll('button').forEach(x=>{x.classList.toggle('on',x===el);x.setAttribute('aria-pressed',String(x===el))});return
    }
    if(['prev','next','photo0','photo1','retryphoto'].includes(k)){
      photo=['photo1','next'].includes(k)?1:0
      if(at('Archivo no disponible','Detalle'))v='Respuestas'
      update();return
    }
    if(k==='identity'){man=true;go('Identidad aprobada');return say('Identidad confirmada|Identity confirmed')}
    if(k==='testdb')return go(man?'Verificada':'Verificar identidad')
    if(k==='Guardado'&&is('Limites')&&Number(root.querySelectorAll('input[type=number]')[2]?.value)>24)return go('Supera el máximo')
    if(k==='external'||k==='proposal')return modal(k==='external'?'Productos':'Servicios',stack(link('FRM-Catalogo','Ver catálogo|View catalog','btn'),note(k==='external'?'El origen es externo.|External data source.':'La propuesta está pendiente.|The proposal is pending.')))
    if(k==='clients'||k==='staff')return modal('Bandeja|Inbox',link('WA-Chats','Ver chats|View chats','btn'))
    if(k==='general')return modal('General',link('Plat-Asistente-Config-23','Ver configuración|View settings','btn'))
    if(['metrics','rates','global','south','claude','log','retrylog'].includes(k)){
      const item=el.closest('tr,.item')
      return modal(el.textContent,facts(['Estado|Status',item.querySelector('.tag,small:last-child')?.textContent||'—'],['Acceso|Access',context]))
    }
    go(k)
  })
  if(at('Límite de solicitudes')){
    let secs=15
    const timer=setInterval(()=>{
      const out=$('#wait')
      if(!out||--secs<=0){clearInterval(timer);if(out)out.innerHTML=b('reset','Reintentar|Retry');return}
      out.textContent=en?'Try again in '+secs+' seconds':'Reintentá en '+secs+' segundos'
    },1000)
  }
  update()
}
