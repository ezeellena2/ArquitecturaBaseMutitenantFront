// Trabajos de Plataforma. Prototipo local del Estudio: nada se guarda ni se consulta. Datos ficticios, hora de Buenos Aires.
(function montar(){
const R=document.querySelector('#dc-root .viewport')
if(!R||R.dataset.mode.includes('{'))return requestAnimationFrame(montar)
const icons={"house":"<path d=\"M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8\"/><path d=\"M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/>","building-2":"<path d=\"M10 12h4\"/><path d=\"M10 8h4\"/><path d=\"M14 21v-3a2 2 0 0 0-4 0v3\"/><path d=\"M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2\"/><path d=\"M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16\"/>","settings":"<path d=\"M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/>","message-circle":"<path d=\"M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719\"/>","folders":"<path d=\"M20 5a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h2.5a1.5 1.5 0 0 1 1.2.6l.6.8a1.5 1.5 0 0 0 1.2.6z\"/><path d=\"M3 8.268a2 2 0 0 0-1 1.738V19a2 2 0 0 0 2 2h11a2 2 0 0 0 1.732-1\"/>","refresh-cw":"<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\"/><path d=\"M21 3v5h-5\"/><path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\"/><path d=\"M8 16H3v5\"/>","send":"<path d=\"M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z\"/><path d=\"m21.854 2.147-10.94 10.939\"/>","circle-alert":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><line x1=\"12\" x2=\"12\" y1=\"8\" y2=\"12\"/><line x1=\"12\" x2=\"12.01\" y1=\"16\" y2=\"16\"/>","chevron-down":"<path d=\"m6 9 6 6 6-6\"/>","check":"<path d=\"M20 6 9 17l-5-5\"/>","shield-check":"<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"/><path d=\"m9 12 2 2 4-4\"/>","back":"<path d=\"m15 18-6-6 6-6\"/>","search":"<path d=\"m21 21-4.34-4.34\"/><circle cx=\"11\" cy=\"11\" r=\"8\"/>","ellipsis":"<circle cx=\"12\" cy=\"12\" r=\"1\"/><circle cx=\"19\" cy=\"12\" r=\"1\"/><circle cx=\"5\" cy=\"12\" r=\"1\"/>","sparkles":"<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\"/><path d=\"M20 2v4\"/><path d=\"M22 4h-4\"/><circle cx=\"4\" cy=\"20\" r=\"2\"/>","bell":"<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"/><path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"/>","file-text":"<path d=\"M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z\"/><path d=\"M14 2v5a1 1 0 0 0 1 1h5\"/><path d=\"M10 9H8\"/><path d=\"M16 13H8\"/><path d=\"M16 17H8\"/>","users":"<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"/><path d=\"M16 3.128a4 4 0 0 1 0 7.744\"/><path d=\"M22 21v-2a4 4 0 0 0-3-3.87\"/><circle cx=\"9\" cy=\"7\" r=\"4\"/>","x":"<path d=\"M18 6 6 18\"/><path d=\"m6 6 12 12\"/>","clock-3":"<circle cx=\"12\" cy=\"12\" r=\"10\"/><path d=\"M12 6v6h4\"/>","mail":"<path d=\"m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7\"/><rect x=\"2\" y=\"4\" width=\"20\" height=\"16\" rx=\"2\"/>","lock-keyhole":"<circle cx=\"12\" cy=\"16\" r=\"1\"/><rect x=\"3\" y=\"10\" width=\"18\" height=\"12\" rx=\"2\"/><path d=\"M7 10V7a5 5 0 0 1 10 0v3\"/>","user-round":"<circle cx=\"12\" cy=\"8\" r=\"5\"/><path d=\"M20 21a8 8 0 0 0-16 0\"/>","sliders":"<path d=\"M3 6h9\"/><path d=\"M16 6h5\"/><path d=\"M3 12h3\"/><path d=\"M10 12h11\"/><path d=\"M3 18h9\"/><path d=\"M16 18h5\"/><circle cx=\"14\" cy=\"6\" r=\"2\"/><circle cx=\"8\" cy=\"12\" r=\"2\"/><circle cx=\"14\" cy=\"18\" r=\"2\"/>","fold":"<path d=\"m11 17-5-5 5-5\"/><path d=\"m18 17-5-5 5-5\"/>","key":"<path d=\"m21 2-9.6 9.6\"/><circle cx=\"7.5\" cy=\"15.5\" r=\"5.5\"/><path d=\"m21 2-2.5 5.5L15 4\"/>","grid":"<rect x=\"3\" y=\"3\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"14\" y=\"3\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"14\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/><rect x=\"3\" y=\"14\" width=\"7\" height=\"7\" rx=\"1\"/>","logo":"<path d=\"m12 3 9 4.5-9 4.5-9-4.5z\"/><path d=\"m3 12 9 4.5 9-4.5\"/><path d=\"m3 16.5 9 4.5 9-4.5\"/>","filter":"<path d=\"M3 6h18\"/><path d=\"M7 12h10\"/><path d=\"M10 18h4\"/>"}
const ic=(n,w=17)=>`<svg aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[n]}</svg>`
const btn=(act,text,cls='btn',icon='',extra='')=>`<button type="button" class="${cls}" data-act="${act}" ${extra}>${icon?ic(icon):''}${text}</button>`

// Las únicas palabras de estado, con el tono de su punto.
const tones={'Completada':'ok','Al día':'ok','En curso':'info','Reintentando':'info','Parcial':'warn','Omitida':'','Demorada':'warn','Falló':'bad','A revisar':'bad','Sin datos':'','Pedida':'info',
 'Aceptado':'ok','Sin confirmar':'warn','Pendiente':''}
const dot=w=>`<span class="dot ${tones[w]}">${w}</span>`
const pairs=rows=>'<dl class="pairs">'+rows.map(([a,v])=>`<dt>${a}</dt><dd>${v}</dd>`).join('')+'</dl>'
const box=(title,body,icon='',side='')=>`<section class="box">${title?`<div class="head">${icon?ic(icon):''}<h2>${title}</h2>${side?`<span class="soft">${side}</span>`:''}</div>`:''}${body}</section>`
const notice=(title,text,kind='')=>`<div class="notice ${kind}" role="note">${ic(kind==='calm'?'check':'circle-alert',19)}<div><b>${title}</b><p>${text}</p></div></div>`
const empty=(title,text,action='')=>`<div class="empty"><h2>${title}</h2><p>${text}</p>${action}</div>`
const pick=(id,label,options,value,set)=>`<span class="pick"><select id="${id}" aria-label="${label}" class="${set?'set':''}">${options.map((o,i)=>`<option ${i===value?'selected':''}>${o}</option>`).join('')}</select>${ic('chevron-down',14)}${ic('filter',18).replace('<svg','<svg class="f"')}</span>`
const steps=list=>'<ol class="steps">'+list.map(([t,a,b])=>`<li><time>${t}</time><div>${a}<small>${b}</small></div></li>`).join('')+'</ol>'
const todo=list=>'<ol class="todo">'+list.map(([a,b])=>`<li><b>${a}</b><span>${b}</span></li>`).join('')+'</ol>'

const fixed='No, está protegido. ',later='Todavía no'
// nombre, resultado, última, próximo, qué pasó, para qué sirve, si se puede cambiar, función, qué se nota si no corre
const jobs=[
 ['Limpieza de límites de uso','Parcial','26/12/2026, 00:35','27/12/2026, 00:35','Falló en 1 organización. En las demás borró 1.240 contadores. Corrida 481.','Borra los contadores que ya no cuentan.',later,'Límites de uso','Nadie lo nota. Los límites siguen andando.'],
 ['Limpieza de respuestas guardadas','Completada','26/12/2026, 00:40','27/12/2026, 00:40','Borró 318 respuestas.','Borra las respuestas que se guardan un día para no hacer dos veces el mismo pedido.',later,'Límites de uso','Nadie lo nota, pero quedan textos de chats sin cifrar.'],
 ['Limpieza de mensajes de WhatsApp','Completada','26/12/2026, 00:45','27/12/2026, 00:45','Borró 48 mensajes.','Borra los chats que pasaron el plazo de cada organización.',later,'Chats de WhatsApp','Quedan guardados más de lo prometido.'],
 ['Limpieza de invitaciones','Completada','26/12/2026, 00:20','27/12/2026, 00:20','Borró 12 invitaciones.','Borra las cerradas o vencidas que pasaron el plazo de Configuración.',fixed+'Primero tiene que quedar registrado el vencimiento.','Invitaciones','Quien nunca aceptó sigue figurando en Usuarios.'],
 ['Limpieza de cargas sin confirmar','Completada','26/12/2026, 00:20','27/12/2026, 00:20','No encontró nada para borrar.','Borra los archivos que alguien empezó a subir y no terminó.',later,'Archivos','Nadie lo nota. Ocupan lugar.'],
 ['Limpieza de envíos viejos','Completada','26/12/2026, 00:30','27/12/2026, 00:30','Borró 902 envíos.','Borra los correos y mensajes 30 días después de terminados.',fixed+'Hoy el plazo es fijo.','Correos y mensajes','Nadie lo nota. Ocupan lugar.'],
 ['Limpieza de códigos y sesiones','Completada','26/12/2026, 00:10','27/12/2026, 00:10','Borró 77 registros.','Borra códigos, ingresos y sesiones vencidos.',fixed+'Cuida los datos de ingreso de las personas.','Cuentas y bajas','Nadie lo nota. Un código vencido no sirve igual.'],
 ['Limpieza de documentos de Formularios','Completada','26/12/2026, 01:00','27/12/2026, 01:00','Borró 9 documentos.','Vence las propuestas y borra los documentos que pasaron el plazo de cada organización.',later,'Documentos de Formularios','Quedan guardados más de lo prometido.'],
 ['Revisión de plantillas de WhatsApp','Completada','26/12/2026, 01:55','27/12/2026, 01:55','Revisó 3 cuentas.','Compara nuestras plantillas con las de Meta.',later,'Plantillas de WhatsApp','Una que Meta cambió se ve como antes.'],
 ['Limpieza de sesiones de formularios','Completada','26/12/2026, 00:50','27/12/2026, 00:50','Limpió 6 sesiones.','Borra las opciones y ubicaciones de formularios ya contestados o vencidos.',later,'Formularios por WhatsApp','Nadie lo nota, pero quedan ubicaciones guardadas.'],
 ['Limpieza de conversaciones del Asistente','Completada','26/12/2026, 02:00','27/12/2026, 02:00','Borró 21 conversaciones.','Borra las conversaciones y adjuntos que pasaron el plazo de la configuración del Asistente.',later,'Conversaciones del Asistente','Quedan guardadas más de lo prometido.'],
 ['Limpieza de copias del Asistente','Completada','26/12/2026, 09:07','26/12/2026, 10:07','Vació 3 copias.','Vacía las copias de trabajo de más de un día.',later,'Conversaciones del Asistente','Nadie lo nota.'],
 ['Limpieza de comentarios de integraciones','Completada','26/12/2026, 00:30','27/12/2026, 00:30','No encontró nada para borrar.','Borra los comentarios viejos de las integraciones.',later,'Integraciones','Nadie lo nota.'],
 ['Limpieza de avisos leídos','Completada','26/12/2026, 00:25','27/12/2026, 00:25','Borró 5 marcas.','Olvida qué avisos se abrieron hace más de 90 días.',fixed+'Es corto y no ahorra nada cambiarlo.','Avisos de la campana','Nadie lo nota.']]
// Un trabajo en cada estado: cuál, palabra, qué pasó y, si cambia, cuándo corrió.
const samples=[[0,'Falló','La base no respondió a tiempo. Corrida 481.'],[1,'Demorada','Tenía que correr a las 00:40 y no corrió.','25/12/2026, 00:40'],[2,'Parcial','Se acabó el tiempo. Sigue la próxima vez.'],[3,'En curso','Empezó hace 2 minutos.','26/12/2026, 09:38'],[4,'Omitida','La anterior seguía corriendo.'],[8,'Omitida','Falta configurar la cuenta de Meta.'],[5,'Sin datos','Corrió antes de que se guardara el historial.']]
const support='Avisale a quien mantiene el servicio'
const todoJob=j=>j[1]==='Parcial'?'Nada por ahora. A la próxima vuelve a probar. Si mañana sigue igual, '+support[0].toLowerCase()+support.slice(1)+'.':j[1]==='Falló'||j[1]==='Demorada'?support+', con el número de la corrida.':j[4].startsWith('Falta configurar')?'Cargá la cuenta en WhatsApp › Configuración.':'Nada.'
const calls=['A revisar','Falló','Demorada','Parcial']
const word=j=>j[1]==='Omitida'&&alert(j)?'<span class="dot warn">Omitida</span><small class="soft">Falta configurar</small>':dot(j[1])
const alert=j=>calls.includes(j[1])||j[1]==='Omitida'&&j[4].startsWith('Falta configurar')

// función, estado, cuántos, de cuántas organizaciones, desde, qué hacer, mientras tanto, en Horarios, ícono
const stuck=[
 ['Archivos','Falló','2 archivos','1 organización','26/12/2026, 06:30',support+': hay que ver por qué no se borran','Siguen ocupando lugar. No los ve nadie.','Limpieza de cargas sin confirmar','folders'],
 ['Avisos del tope de IA','Demorada','1 aviso','1 organización','24/12/2026, 14:24','Que alguien de la organización verifique su correo','El Asistente sigue andando. Nadie se enteró de que llegó al 80 % del tope.','','sparkles'],
 ['Difusiones','Demorada','1 en pausa','1 organización','26/12/2026, 06:20','La organización la ve Pausada en WhatsApp › Difusiones, con el motivo y el botón','3 personas no la recibieron, y no sigue sola.','','send']]
const mail=['Correos y mensajes','Demorada','14 esperando','6 organizaciones','26/12/2026, 09:10',support+' ya. Lo más común es que el servidor de correo haya rechazado la clave','Hay gente que no recibe códigos ni avisos. 3 códigos vencieron sin salir.','Limpieza de envíos viejos','send']
const slow=['Publicación de formularios','Reintentando','1 pedido','1 organización','26/12/2026, 09:25','Nada. Se vuelve a intentar solo','Ese formulario todavía no está publicado.','','file-text']
const includes={'Correos y mensajes':'Códigos, invitaciones y avisos','Cuentas y bajas':'Recuperar el acceso y borrar una cuenta','Invitaciones':'El vencimiento de las invitaciones','Archivos':'Fotos, audios y documentos que ya no se usan','Integraciones':'Credenciales por vencer','Chats de WhatsApp':'Mensajes que llegan, sus fotos y audios, y los avisos de espera','Asistente en WhatsApp':'Lo que contesta el Asistente en un chat','Difusiones':'Promociones y envíos a muchos','Plantillas de WhatsApp':'Los cambios que hace Meta','Formularios por WhatsApp':'Lo que un cliente contesta en un formulario','Publicación de formularios':'Publicar y activar un formulario','Acciones de formularios':'Lo que pasa después de aprobar una respuesta','Documentos de Formularios':'Leer una foto, un PDF o una planilla','Conversaciones del Asistente':'Lo que se le pregunta al Asistente','Avisos del tope de IA':''}
const calmFn=n=>[n,'Al día','','','','','','',{'Archivos':'folders','Difusiones':'send','Avisos del tope de IA':'sparkles'}[n]||'clock-3']
const every=Object.keys(includes)
// Funciones que solo tienen horario: no hay cola de la que decir algo.
const noQueue=['Límites de uso','Avisos de la campana']
const queues=['work','outbox','files','whatsapp','whatsappinbound','whatsappassistant','whatsapptranscription','formpublications','forms','assistant']

let page=R.dataset.page,mode=Number(R.dataset.mode),find='',view=0,org='Organización Norte',reason='Seguimiento de una incidencia',caso=0,filter=0,agreed=false,chosen=true,timer
const history=[]
if(page==='Operacion')caso=mode
if(page==='Salidas')filter=mode
if(page==='Resumen'&&mode===1)view=1
const plain=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
const has=(...names)=>!find||names.some(n=>plain(n).includes(plain(find)))
// Primero lo que requiere atención: lo que nota la gente y, después, de lo más grave a lo menos. El resto, por nombre.
const quiet=['Archivos','Avisos del tope de IA','Integraciones','Invitaciones','Plantillas de WhatsApp']
const grave=j=>alert(j)?calls.includes(j[1])?calls.indexOf(j[1]):calls.length:calls.length+1
const hidden=j=>alert(j)&&quiet.includes(j[0])?1:0
const ordered=list=>list.sort((a,b)=>alert(b)-alert(a)||hidden(a)-hidden(b)||grave(a)-grave(b)||a[0].localeCompare(b[0],'es'))
const count=(n,one,many)=>`${n} ${n===1?one:many}`
const attention=(j,f)=>j||f?[j?count(j,'trabajo','trabajos'):'',f?count(f,'función','funciones'):''].filter(Boolean).join(' y ')+(j+f===1?' requiere atención':' requieren atención'):'Nada requiere atención'

function root(active,body,summary){
 return `<div class="cover"><div class="stamp">${ic('clock-3',20)}</div><div><h1 tabindex="-1">Trabajos</h1><p>${summary}</p></div>${btn('refresh','Actualizar','btn','refresh-cw')}</div>
 <div class="seg" role="group" aria-label="Qué querés ver">${btn('jobs','Horarios','','',`aria-pressed="${active===0}"`)}${btn('stuck','Qué está trabado','','',`aria-pressed="${active===1}"`)}</div>${body}`
}
const filters=(what,options,value,set)=>`<div class="box bar"><label class="find">${ic('search',15)}<input type="search" id="find" value="${find}" placeholder="${what}" aria-label="${what}"></label>${pick('filter','Estado',options,value,set)}</div>`
const waiting='<div class="box wait" role="status"><span class="spin"></span>Consultando…</div>'
const failed=box('',empty('No se pudo consultar','Eso no quiere decir que esté todo bien. Probá de nuevo.',btn('retry','Reintentar')))
const nothing=box('',empty('Sin coincidencias','Probá con otra palabra.',btn('clear','Limpiar filtros')))

function horarios(){
 const time='26/12/2026, 09:40'
 if(mode===4)return root(0,waiting,'Consultando…')
 if(mode===5)return root(0,failed,'Última consulta: 26/12/2026, 09:12')
 const list=jobs.map(j=>j.slice())
 if(mode===1)samples.forEach(([i,w,t,when])=>{list[i][1]=w;list[i][4]=t;if(when)list[i][2]=when})
 if(mode===2){list[0][1]='Completada';list[0][4]='Borró 1.240 contadores.'}
 if(mode===3)list.forEach(j=>{j[1]='Sin datos';j[4]='Todavía no corrió desde que se guarda el historial.'})
 const shown=ordered(list.filter(j=>has(j[0],j[5],j[7])&&(filter===0||(filter===1?alert(j):j[1]==='Completada'))))
 R._jobs=list
 return root(0,filters('Buscar un trabajo',['Resultado: todos','Requieren atención','Completada'],filter,filter>0)+(shown.length?box('',`<table class="grid"><caption class="hidden">Trabajos automáticos</caption><thead><tr><th>Trabajo</th><th style="width:150px">Resultado</th><th style="width:172px">Última ejecución</th><th style="width:172px">Próximo turno</th></tr></thead><tbody>${shown.map(j=>{const i=list.indexOf(j);return `<tr data-act="job${i}"><td>${btn('job'+i,`<span class="glyph">${ic('clock-3',15)}</span>${j[0]}`,'name')}</td><td>${word(j)}</td><td class="wide when">${j[2]}</td><td class="wide when">${j[3]}</td><td class="low only">Última ${j[2]} · Próximo ${j[3]}</td></tr>`}).join('')}</tbody></table><div class="foot"><span>${count(shown.length,'trabajo','trabajos')} · Consultado ${time}</span></div>`):nothing),
  attention(list.filter(alert).length,mode===2?0:3))
}
function trabados(){
 if(mode===4)return root(1,waiting,'Consultando…')
 if(mode===5)return root(1,failed,'Última consulta: 26/12/2026, 09:12')
 const bad=mode===2?[]:mode===8?[mail,...stuck]:stuck
 const data=[...bad,...(mode===2?[]:[slow])];every.forEach(n=>{if(!data.some(s=>s[0]===n))data.push(calmFn(n))})
 // Buscar mira todas las funciones y lo que incluyen, aunque el filtro esté puesto.
 const all=mode===2||view===1,shown=ordered((mode===3?[]:data).filter(s=>has(s[0],includes[s[0]])&&(all||find||alert(s))))
 R._stuck=data
 const tools=filters('Buscar una función',['Requieren atención','Todas'],all?1:0,!all)
 const hint=all||find?'':`<p class="hint only">Solo lo que requiere atención ${btn('all','Ver todas','link')}</p>`
 const foot=`<div class="foot"><span>Últimos 30 días · Consultado el 26/12/2026, 09:40</span>${btn('tech','Detalle técnico','link')}</div>`
 const good=mode===2?notice('No encontramos nada frenado','Miramos lo que tenía que pasar en los últimos 30 días.','calm'):''
 return root(1,tools+hint+good+(shown.length?box('',`<table class="grid"><caption class="hidden">Funciones</caption><thead><tr><th style="width:226px">Función</th><th style="width:138px">Estado</th><th style="width:132px">Cuántos</th><th style="width:166px">Desde</th><th>Qué hacer</th></tr></thead><tbody>${shown.map(s=>{const i=data.indexOf(s);return `<tr data-act="fn${i}"><td>${btn('fn'+i,`<span class="glyph">${ic(s[8],15)}</span>${s[0]}`,'name')}</td><td>${dot(s[1])}</td><td class="wide">${s[2]?`${s[2]}<small class="soft">${s[3]}</small>`:'—'}</td><td class="wide when">${s[4]||'—'}</td><td class="wide soft">${s[5]||'—'}</td>${s[2]?`<td class="low only">${s[2]}, de ${s[3]} · desde ${s[4]}<br>${s[5]}</td>`:''}</tr>`}).join('')}</tbody></table>${foot}`):nothing),
  attention(mode===2?0:1,bad.length))
}
const ficha=(title,meta,action='',state='')=>`<div class="ficha">${btn('back',ic('back',18),'sq','','aria-label="Volver"')}<div><h1 tabindex="-1">${title}</h1><div class="meta">${state}${state?'<span>·</span>':''}${meta}</div></div><span class="push"></span>${action}</div>${state?`<div class="state only">${state}</div>`:''}`
const again=btn('refresh','Actualizar','btn','refresh-cw')

// Inicio de Plataforma, como es hoy. Lo único nuevo es el primer grupo de «Para resolver».
function inicio(){
 const top=mode===1?mail:stuck[2],more=mode===1?4:3
 const row=(icon,title,sub,state,since,act)=>`<tr data-act="${act}"><td>${btn(act,`<span class="glyph">${ic(icon,15)}</span><span>${title}${sub?`<small class="soft">${sub}</small>`:''}</span>`,'name')}</td><td class="wide">${state}</td><td class="wide when">${since}</td><td class="go">${btn(act,'Revisar','link')}</td><td class="low only">${state} ${since}</td></tr>`
 const group=(title,area,n)=>`<tr class="group"><td colspan="4"><b>${title}</b><span class="soft wide">${area}</span><b class="soft">${n}</b></td></tr>`
 const jobsGroup=mode===2?'':mode===3?'<tr class="group"><td colspan="4"><b>Trabajos</b><span class="bad-text">No se pudo consultar.</span>'+btn('retry','Reintentar')+'</td></tr>'
  :group('Trabajos','Administración',more+1)+row(top[8],top[0],`y ${more} más requieren atención`,dot(top[1]),top[4].split(',')[0],'stuck')
 const total=(mode===2||mode===3?0:more+1)+3
 const list=`<section class="box resolve"><div class="head"><h2>Para resolver</h2><b class="soft count">${total}</b></div><table class="grid"><caption class="hidden">Para resolver</caption><thead><tr><th style="width:44%">Pendiente</th><th>Estado</th><th style="width:132px">Desde</th><th style="width:96px"></th></tr></thead><tbody>${jobsGroup}
 ${group('Organizaciones por aprobar','Organizaciones',2)}${row('building-2','Gamma S.A.','','<span class="dot info">Espera aprobación</span>','24/12/2026','out')}${row('building-2','Épsilon S.R.L.','','<span class="dot info">Espera aprobación</span>','22/12/2026','out')}
 ${group('Recuperaciones pendientes','Recuperaciones',1)}${row('key','pe•••@omega.ejemplo.com','','<span class="dot info">Pendiente</span>','25/12/2026','out')}</tbody></table></section>`
 return `<div class="ficha"><div><h1 tabindex="-1">Inicio</h1><div class="meta">Plataforma</div></div></div>
 <div class="cover only"><div><p>Buen día, Martín</p></div>${btn('out','Ver menú','btn')}</div>
 <div class="home"><aside class="talks wide">${btn('out','+ Nueva conversación','btn')}<p class="soft">Todavía no hay conversaciones</p></aside><div>
 <section class="box ask wide"><div class="stamp">${ic('sparkles',18)}</div><h2>¿Qué querés consultar?</h2><div class="fake">Preguntá sobre las organizaciones y las cuentas${ic('send',16)}</div><div class="chips"><span>Organizaciones por aprobar</span><span>Recuperaciones pendientes</span><span>Seguridad de hoy</span></div></section>${list}</div></div>`
}

// mensaje, función, cola, estado, cuántos, desde
const broken=[['files.delete-stored-files','Archivos','files','Falló','1 pedido','26/12/2026, 06:30'],['forms.execute-publication','Publicación de formularios','formpublications','Reintentando','1 pedido','26/12/2026, 09:25']]
function tecnico(){
 const off=mode===2,rows=mode===0?[]:off?[['whatsapp.sync-templates','Plantillas de WhatsApp','whatsapp','Demorada','14 pedidos','26/12/2026, 09:22'],...broken]:broken
 return ficha('Detalle técnico','Últimos 30 días',again)+
 (off?notice('En esta copia nadie atiende whatsapp','Hay 14 pedidos esperando desde las 9:22. Puede que otra copia los atienda.','bad'):'')+
 (mode===3?notice('Hay 3 pedidos más viejos sin resolver','El primero tenía que salir el 02/11/2026.'):'')+
 box('Pedidos con problemas',rows.length?`<table class="grid plain"><caption class="hidden">Pedidos con problemas</caption><thead><tr><th>Mensaje</th><th style="width:170px">Cola</th><th style="width:150px">Estado</th><th style="width:120px">Cuántos</th><th style="width:166px">Desde</th></tr></thead><tbody>${rows.map(q=>`<tr><td><b class="code">${q[0]}</b><small class="soft">${q[1]}</small></td><td class="wide">${q[2]}</td><td>${dot(q[3])}</td><td class="wide">${q[4]}</td><td class="wide when">${q[5]}</td><td class="low only">${q[2]} · ${q[4]} desde ${q[5]}</td></tr>`).join('')}</tbody></table><div class="foot"><span>El motivo de cada falla está en los registros del servidor. Difusiones y Avisos del tope no usan esta tabla: su cola está al día.</span></div>`:'<div class="dbody soft">Ninguno.</div>','circle-alert')+
 `<div class="cols even"><div>${box('La copia que contestó',pairs([['Versión','34a43b6'],['Prendida desde','25/12/2026, 22:14'],['Publica en RabbitMQ','<span class="dot ok">Conectada</span>'],['Mensajes dentro de RabbitMQ','<span class="soft">Sin medición</span>']])+`<div class="foot"><span>Otra copia puede estar distinta</span>${btn('ops','Abrir Hangfire','link')}</div>`,'settings','26/12/2026, 09:40')}</div>
 <div>${box('Colas que escucha',`<ul class="ears">${queues.map(q=>`<li><span>${q}</span>${off&&q==='whatsapp'?'<span class="dot bad">Apagada</span>':'<span class="dot ok">Escuchando</span>'}</li>`).join('')}</ul>`,'folders',off?'9 de 10':'10 de 10')}</div></div>`
}
const casos=[['Archivos','Lote L17','Falló','26/12/2026, 06:30','folders','100 archivos · faltan 2'],['Difusiones','Difusión D42','Demorada','26/12/2026, 06:20','send','Programada 06:15 · 10 destinatarios'],['Avisos del tope de IA','Aviso A08','Demorada','24/12/2026, 14:24','sparkles','80 % · diciembre']]
function organizacion(){
 const meta=`<b>${reason}</b> · Últimos 30 días`
 if(mode===4)return box('',empty('Ya no tenés permiso para ver estos casos','Pedíselo a quien administra los operadores.',btn('home','Volver a Trabajos')))
 if(mode===3)return ficha(org,meta)+box('',empty('La consulta venció','Pasaron 15 minutos. Volvé a decir por qué la necesitás.',btn('choose','Volver a consultar','btn main')))
 const none=mode===2||org!=='Organización Norte'
 return ficha(org,meta,btn('choose','Cambiar organización'))+(none?box('',empty('Sin casos en los últimos 30 días','No encontramos nada frenado en esta organización.')):box('',`<table class="grid"><caption class="hidden">Casos de ${org}</caption><thead><tr><th>Caso</th><th style="width:230px">Función</th><th style="width:150px">Estado</th><th style="width:172px">Desde</th></tr></thead><tbody>${casos.map((c,i)=>`<tr data-act="case${i}"><td>${btn('case'+i,`<span class="glyph">${ic(c[4],15)}</span><span>${c[1]}<small class="soft">${c[5]}</small></span>`,'name')}</td><td class="wide">${c[0]}</td><td>${dot(c[2])}</td><td class="wide when">${c[3]}</td><td class="low only">${c[0]} · desde ${c[3]}</td></tr>`).join('')}</tbody></table><div class="foot"><span>3 casos · Quedó registrado que los consultaste</span></div>`))
}
function detalle(){
 const head=(title,w,f)=>ficha(title,`${f} · ${org}`,again,dot(w)+' ')
 if(caso===1)return head('Aviso A08','Demorada','Avisos del tope de IA')+notice('Falta alguien que pueda recibirlo','Se llegó al 80 % del tope y todavía no salió ningún correo. El Asistente sigue andando.')+
 `<div class="cols"><div>${box('Aviso',pairs([['Llegó al','80 % del tope'],['Mes','Diciembre de 2026'],['Quién la paga','La organización'],['Quién puede recibirlo','Nadie con el correo verificado'],['Correos enviados','Ninguno']]),'sparkles')}${box('Qué hacer',todo([['Que alguien de la organización verifique su correo','Apenas alguien pueda recibirlo, el aviso sale solo.']]),'check')}</div><div>${box('Qué pasó',steps([['14:24','Se llegó al 80 %','24/12/2026. El aviso quedó registrado.'],['14:24','No había a quién mandarlo','No se generó ningún correo.']]),'clock-3')}</div></div>`
 if(caso===2)return head('Lote L17','Falló','Archivos')+notice('Quedan 2 de 100 archivos sin borrar','Siguen ocupando lugar. No los ve nadie.','bad')+
 `<div class="cols"><div>${box('Archivos',pairs([['Borrados','98'],['Sin borrar','2'],['Cuál falló','<span class="soft">No se sabe: falla el lote entero</span>'],['Último intento','06:36']]),'folders')}${box('Qué hacer',todo([[support,'Suele ser un permiso o un corte del almacén.'],['No hace falta cargarlos de nuevo','Se borran porque nadie más los usa.']]),'check')}</div><div>${box('Qué pasó',steps([['06:30','Se liberaron 100 archivos','Nadie más los usaba.'],['06:30','Se borraron 98',''],['06:36','Se acabaron los intentos','Dos quedaron sin borrar.']]),'clock-3','26/12/2026')}</div></div>`
 return head('Difusión D42','Demorada','Difusiones')+notice('Quedó en pausa porque venció el plazo de envío','3 personas no la recibieron, y no sigue sola. Hay 1 envío sin confirmar.')+
 `<div class="cols"><div>${box('Destinatarios',pairs([['Aceptados por Meta','6'],['Llegaron al teléfono','5'],['Sin confirmar','1'],['Pendientes','3']])+`<div class="foot"><span>10 en total</span>${btn('sends','Ver los envíos','link')}</div>`,'users')}${box('Qué hacer',todo([['Reprogramar los 3 pendientes','Lo hace la organización, en WhatsApp › Difusiones.'],['No repetir el envío sin confirmar','Meta pudo haberlo aceptado.']]),'check')}</div><div>${box('Qué pasó',steps([['06:15','Se programó',''],['06:16','Empezó a salir','Meta aceptó 6.'],['06:16','Un envío quedó sin respuesta',''],['06:20','Venció el plazo','Los pendientes quedaron en pausa.']]),'clock-3','26/12/2026')}</div></div>`
}
function envios(){
 const all=Array.from({length:10},(_,i)=>['Envío '+String(i+1).padStart(2,'0'),i<6?'Aceptado':i===6?'Sin confirmar':'Pendiente',i<5?'Llegó al teléfono':i<6?'Meta lo aceptó':i===6?'Meta no contestó':'Venció el plazo',i<7?'06:16':'06:20'])
 const words=['','Sin confirmar','Pendiente','Aceptado'],shown=all.filter(a=>(!filter||a[1]===words[filter])&&has(a[0]))
 return ficha('Envíos de la difusión D42',`Difusiones · ${org}`,again,dot('Demorada')+' ')+filters('Buscar un envío',['Estado: todos','Sin confirmar','Pendientes','Aceptados'],filter,filter>0)+
 (shown.length?box('',`<table class="grid plain"><caption class="hidden">Envíos</caption><thead><tr><th>Envío</th><th style="width:200px">Estado</th><th>Qué se sabe</th><th style="width:120px">Hora</th></tr></thead><tbody>${shown.map(a=>`<tr><td><b>${a[0]}</b></td><td>${dot(a[1])}</td><td class="wide">${a[2]}</td><td class="wide">${a[3]}</td><td class="low only">${a[2]} · ${a[3]}</td></tr>`).join('')}</tbody></table><div class="foot"><span>${shown.length} de 10 · Sin teléfonos ni nombres</span></div>`):nothing)
}
// Entrega 4. Quedan dibujados y se ponen al día cuando llegue su turno.
function revisar(){
 if(mode===2)return box('',empty('No tenés permiso para intervenir','Podés ver el caso, pero no cambiarlo.',btn('home','Volver a Trabajos')))
 const done=mode===1
 return ficha('Revisar el lote L17',`${dot('A revisar')} · Archivos · ${org}`)+notice('Solo un archivo se puede volver a pedir','Del otro no se sabe si llegó a borrarse.')+
 box('Archivos sin borrar',`<div class="dbody"><label class="check"><input type="checkbox" id="chosen" ${done?'disabled':chosen?'checked':''}>Archivo 099 · Miniatura</label><p class="soft">${done?'Ya lo borró otra copia.':'El almacén rechazó el borrado. El original ya no está.'}</p><b>Archivo 100 · Original</b><p class="soft">El almacén no contestó. Comprobá si existe antes de repetir.</p></div><div class="dfoot">${btn('proof','Ver qué se sabe del 100')}${btn('preview','Revisar la selección','btn main','',done||!chosen?'disabled':'')}</div>`,'folders')
}
function confirmar(){
 const top=ficha('Volver a pedir el borrado',`Lote L17 · Archivos · ${org}`)
 if(mode===1)return top+notice('El lote cambió','Otra copia terminó el borrado. Lo que habías elegido ya no vale.','bad')+`<div>${btn('changed','Revisar de nuevo','btn main')}</div>`
 if(mode>=2)return top+notice(mode===2?'Pedido recibido':'El almacén confirmó el borrado',mode===2?'Todavía no está confirmado que se haya borrado.':'El archivo 100 sigue sin confirmar.','calm')+box('Pedido R18',pairs([['Borrados',mode===2?'98 de 100':'99 de 100'],['Sin confirmar','Archivo 100']])+`<div class="foot"><span></span>${mode===2?btn('result','Consultar el resultado','link'):btn('restart','Empezar de nuevo','link')}</div>`,'folders')
 return top+box('¿Volver a pedir el borrado de una miniatura?',pairs([['Archivo','099 · Miniatura'],['Ya borrados','98'],['Queda afuera','100, sin confirmar']])+`<div class="dbody"><label class="field">Motivo${pick('why','Motivo',['Se resolvió la falla del almacén','El rechazo fue pasajero'],0)}</label><label class="check"><input type="checkbox" id="agree" ${agreed?'checked':''}>Revisé qué se va a borrar. No se deshace.</label></div><div class="dfoot">${btn('back','Cancelar')}${btn('submit','Volver a pedir','btn main','',agreed?'':'disabled')}</div>`,'folders')
}

const pages={Inicio:inicio,Horarios:horarios,Resumen:trabados,Diagnostico:tecnico,Colas:organizacion,Operacion:detalle,Salidas:envios,Revisar:revisar,Confirmar:confirmar}
const titles=()=>({Inicio:'Inicio',Horarios:'Horarios',Resumen:'Qué está trabado',Diagnostico:'Detalle técnico',Colas:org,Operacion:['Difusión D42','Aviso A08','Lote L17'][caso],Salidas:'Envíos de D42',Revisar:'Revisar el lote L17',Confirmar:'Volver a pedir el borrado'})[page]
const isRoot=()=>page==='Horarios'||page==='Resumen'
const denied=()=>isRoot()&&mode===6
const item=(act,text,icon,on='')=>btn(act,`${ic(icon)}<span>${text}</span>`,'item '+on)

function paint(focus,first){
 const home=page==='Inicio',no=denied(),body=no?box('',empty('No tenés permiso para ver los trabajos','Pedíselo a quien administra los operadores.')):pages[page]()
 R.innerHTML=`<div class="layout ${home?'alone':''}"><aside class="rail"><div class="w-mk">${ic('logo',26)}Portal</div><div class="who"><b>Plataforma</b>Administración del servicio</div><div class="fade" style="margin-top:0"></div>${item('home0','Inicio','house',home?'on':'')}<div class="fade"></div>${btn('out',ic('grid')+'<span>Gestión</span>'+ic('chevron-down',14),'item')}<div class="fade"></div>${item('out','WhatsApp','message-circle')}<div class="fade"></div><span class="push" style="margin:auto 0"></span><div class="fade"></div>${btn('out',ic('shield-check')+'<span>Administración</span>'+ic('chevron-down',14),home?'item':'item on')}<div class="account"><span class="ini">M</span><div><b>Martín Sosa</b>Plataforma</div></div></aside>
 <aside class="sub"><h2>Administración</h2>${item('out','Auditoría','file-text')}${no?'':item('home','Trabajos','clock-3','on')}${item('out','Documentos legales','file-text')}${item('out','Configuración','sliders')}${item('out','Configuración de Formularios','file-text')}<span class="fold">${ic('back',14)}</span></aside>
 <div class="workspace"><div class="mast">Plataforma<span class="sep">/</span>${home?'<b>Inicio</b>':isRoot()?'<b>Trabajos</b>':`Trabajos<span class="sep">/</span><b>${titles()}</b>`}<span class="push"></span>${ic('bell',18)}<span class="me"><span class="ini">M</span><span><b>Martín Sosa</b>Plataforma</span></span></div>
 <header class="${home?'root':''}">${home?'':btn('back',ic('back',22),'back','','aria-label="Volver"')}<div><strong tabindex="-1">${isRoot()?'Trabajos':titles()}</strong><small>${home?'Plataforma':isRoot()?'Administración':page==='Diagnostico'?'Trabajos':page==='Colas'?reason:org}</small></div>${isRoot()||home?'':page==='Colas'?btn('choose',ic('ellipsis',20),'icon','','aria-label="Cambiar organización"'):btn('refresh',ic('refresh-cw',19),'icon','','aria-label="Actualizar"')}</header>
 <main class="page"><div class="flow">${body}</div></main>
 <nav class="dock" aria-label="Secciones">${btn('out',ic('building-2',20)+'Organizaciones','')}${btn('out',ic('users',20)+'Cuentas','')}${btn('out',ic('key',20)+'Recuperaciones','')}${btn('out','<span class="ini">M</span>Más','on')}</nav></div></div>
 <dialog aria-labelledby="dt"></dialog><div class="flash" role="status" hidden></div>`
 if(first)return
 const target=focus&&R.querySelector(focus)
 ;(target||R.querySelector(innerWidth<768?'header strong':'h1'))?.focus({preventScroll:true})
}
function dialog(title,body,actions){
 const d=R.querySelector('dialog')
 d.innerHTML=`<div class="dlg"><h2 id="dt" tabindex="-1">${title}</h2>${btn('close',ic('x',18),'','','aria-label="Cerrar"')}</div><div class="dbody">${body}</div><div class="dfoot">${actions}</div>`
 if(!d.open)d.showModal()
 d.querySelector('h2').focus()
}
function say(text){
 const f=R.querySelector('.flash')
 f.textContent=text;f.hidden=false;clearTimeout(timer);timer=setTimeout(()=>{f.hidden=true},3200)
}
function openJob(i){
 const j=(R._jobs||jobs)[i],[name,result,last,next,what,use,change,fn,meanwhile]=j,s=stuck.find(x=>x[0]===fn),calm=['Completada','En curso','Sin datos'].includes(result)||result==='Omitida'&&!alert(j)
 dialog(name,`<div class="framed">${pairs([['Resultado',`${dot(result)} <span class="soft">· ${last}</span>`],['Qué pasó',what],...(calm?[]:[['Mientras tanto',meanwhile],['Qué hacer',todoJob(j)]]),['Próximo turno',`${next} · ${i===11?'cada hora':'todos los días'}`],...(calm?[]:[['Última vez completa',next.replace('27/12','25/12')+' · 2 veces a medias en 30 días']]),['Para qué sirve',use],...(noQueue.includes(fn)?[]:[['Es parte de',`${fn} · ${dot(s?s[1]:'Al día')}`]]),['Se puede cambiar',change]])}</div>`,btn('runs','Ver historial')+(s?btn('stuck','Ver qué está trabado'):'')+btn('close','Cerrar','btn main'))
}
function openFn(i,cases){
 const [name,word,many,orgs,since,next,meanwhile,job]=(R._stuck||stuck)[i]
 const what=name==='Correos y mensajes'?'Lo que espera salir y lo que venció sin salir.':['Archivos','Difusiones','Avisos del tope de IA'].includes(name)?'Sus pedidos y lo que quedó sin hacer.':'Si hay pedidos esperando de más. No dice si cada uno llegó a buen fin.'
 dialog(name,`<div class="framed">${pairs([['Estado',dot(word)],...(many?[['Cuántos',`${many}, de ${orgs}`],['Desde',since],['Mientras tanto',meanwhile],['Qué hacer',next+'.']]:[]),...(includes[name]?[['Incluye',includes[name]]]:[]),['Qué miramos',what],['En Horarios',job||'No tiene. Se hace apenas hace falta']])}</div>`,(cases?btn('choose','Ver por organización'):'')+btn('close','Cerrar','btn main'))
}
function choose(){
 dialog('Ver los casos de una organización',`<label class="field">Organización${pick('org','Organización',['Organización Norte','Organización Sur','Plataforma, sin organización'],0)}</label><label class="field">Por qué la consultás${pick('reason','Motivo',['Seguimiento de una incidencia','Lo pidió la organización','Control de rutina'],0)}</label><p class="soft">Queda registrado en Auditoría.</p>`,btn('close','Cancelar')+btn('enter','Ver sus casos','btn main'))
}
function go(next,state=0,keep){
 history.push({page,mode,view,caso,filter,find});page=next;mode=state;if(!keep){filter=0;find=''}
 paint()
}
function back(){
 const last=history.pop()
 if(last)({page,mode,view,caso,filter,find}=last)
 else{page=({Inicio:'Inicio',Horarios:'Horarios',Resumen:'Resumen',Diagnostico:'Resumen',Colas:'Resumen',Operacion:'Colas',Salidas:'Operacion',Revisar:'Operacion',Confirmar:'Revisar'})[page];mode=0;filter=0;if(page==='Operacion')caso=0}
 paint()
}
R.addEventListener('input',e=>{if(e.target.id==='find'){find=e.target.value;const at=e.target.selectionStart;paint('#find');R.querySelector('#find').setSelectionRange(at,at)}})
R.addEventListener('change',e=>{
 const t=e.target
 if(t.id==='filter'){if(page==='Resumen'){view=t.selectedIndex;if(mode===2||mode===3)mode=0}else filter=t.selectedIndex;paint('#filter')}
 if(t.id==='chosen'){chosen=t.checked;paint('#chosen')}
 if(t.id==='agree'){agreed=t.checked;paint('#agree')}
})
R.addEventListener('click',e=>{
 const d=R.querySelector('dialog')
 if(e.target===d)return d.close()
 const a=e.target.closest('[data-act]')?.dataset.act
 if(!a||e.target.closest('button:disabled'))return
 if(a==='close')return d.close()
 if(a==='enter'){org=R.querySelector('#org').value;if(org.startsWith('Plataforma'))org='Plataforma';reason=R.querySelector('#reason').value;d.close();return page==='Colas'?(mode=0,paint()):go('Colas')}
 if(a==='choose')return choose()
 if(a==='runs')return say('El historial es el tablero ya aprobado JP1-Historial.')
 if(d.open)d.close()
 if(a==='out')return say('Esta parte queda fuera de la muestra.')
 if(a==='refresh')return say('Consultado recién. Sin cambios.')
 if(a==='retry'){mode=0;return paint()}
 if(a==='all'){view=1;return paint('#filter')}
 if(a==='ops')return say('Es el tablero técnico de siempre, de solo lectura.')
 if(a==='clear'){find='';filter=0;view=0;mode=0;return paint()}
 if(a==='home0'){history.length=0;page='Inicio';mode=0;filter=0;find='';return paint()}
 if(a==='home'){history.length=0;page='Horarios';mode=0;filter=0;find='';return paint()}
 if(a==='back')return back()
 if(a==='jobs'||a==='stuck'){history.length=0;page=a==='jobs'?'Horarios':'Resumen';mode=0;filter=0;view=0;find='';return paint(`[data-act="${a}"]`)}
 if(a==='tech')return go('Diagnostico',1)
 if(a==='sends')return go('Salidas')
 if(/^job\d/.test(a))return openJob(+a.slice(3))
 if(/^fn\d/.test(a))return openFn(+a.slice(2))
 if(/^case\d/.test(a)){history.push({page,mode,view,caso,filter,find});caso=[2,0,1][+a.slice(4)];page='Operacion';mode=0;return paint()}
 if(a==='proof')return dialog('Archivo 100','<p>El almacén todavía no contestó. Sigue a revisar.</p>',btn('close','Cerrar','btn main'))
 if(a==='preview')return go('Confirmar')
 if(a==='changed'){history.length=0;page='Revisar';mode=1;return paint()}
 if(a==='submit'){mode=2;return paint()}
 if(a==='result'){mode=3;return paint()}
 if(a==='restart'){history.length=0;chosen=true;agreed=false;page='Revisar';mode=0;return paint()}
})
R.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('tr[data-act]'))e.target.click()})
paint(null,true)
if(page==='Horarios'&&mode===7)openJob(0)
if(page==='Resumen'&&mode===7)openFn(0)
if(page==='Resumen'&&mode===9)openFn(2,true)
if(page==='Colas'&&mode===1)choose()
})()
