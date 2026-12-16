function muestra(cfg){
  const {i,title,buttons,links,extraMessages,spname}=cfg
  const $=(s,el=document)=>el.querySelector(s)
  const many=(s,el=document)=>Array.from(el.querySelectorAll(s))
  const escape=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const node=(tag,text,cls='')=>{const e=document.createElement(tag);e.textContent=text;e.className=cls;return e}
  const join=(link,text)=>'<a class="btn" href="'+links[link-1]+'">'+text+'</a>'
  const bt=(label,primary=false)=>'<button class="btn'+(primary?' primary':'')+'" data-act="'+escape(label)+'">'+escape(label)+'</button>'
  const box=$('#popup')
  let lastTarget
  function pop(label,html,full=false){
    if(!box.open)lastTarget=document.activeElement
    box.innerHTML='<div class="stack"><h2>'+escape(label)+'</h2>'+html+'<button class="btn" data-close>Volver</button></div>'
    box.classList.toggle('filters',full)
    if(!box.open)box.showModal()
    box.querySelector('input,select,textarea,button,a')?.focus()
    if(label==='Verificar canal'){
      const pin=$('input',box),ok=$('[data-act="Confirmar código"]',box)
      ok.disabled=true;pin.oninput=()=>ok.disabled=!/^\d{6}$/.test(pin.value)
    }
  }
  function close(){if(box.open)box.close();lastTarget?.focus?.()}
  const snack=$('#snack')
  let timer
  function say(message){
    snack.textContent=message;snack.hidden=false;clearTimeout(timer);timer=setTimeout(()=>snack.hidden=true,3500)
  }
  function menu(label,acts){
    pop(label,'<div class="menu">'+acts.map(a=>{
      const [txt,ref]=a.split('>')
      return ref?'<a href="'+links[Number(ref)-1]+'">'+txt+'</a>':'<button data-act="'+escape(txt)+'">'+txt+'</button>'
    }).join('')+'</div>')
  }
  function ready(){
    const nt=$('#dc-root .sc-host #nt'),scene=nt&&$('#scene',nt)
    if(!scene||!nt||nt.dataset.view?.includes('{{'))return requestAnimationFrame(ready)
    const view=nt.dataset.view||'Principal'
    const warn=extraMessages[view]||({
      'Tramo sin cobertura':'Quedaron destinatarios sin política. Completá el tramo antes de publicar.',
      'Sin variante':'Falta el idioma que exige el canal. Agregá una variante.',
      'Dominio pendiente':'El dominio sigue pendiente de verificación.',
      'Referencia cruzada':'Este paso apunta a otra secuencia que depende de la actual.',
      'Hora inexistente':'Elegí otra hora para la apertura. Esta hora no existe en la zona elegida.',
      'Capacidad agotada':'No queda capacidad operativa. Las invitaciones y los códigos siguen disponibles.'
    })[view]
    const banner=(msg,cls='warn')=>{
      const area=node('div','', 'banner '+cls)
      area.setAttribute('role','status');area.append(node('p',msg));scene.prepend(area)
      return area
    }

    const safeEnd=msg=>{
      const wrap=node('div','', 'single')
      const area=node('div','', 'frame stack')
      area.append(node('h1','Avisos'),node('p',msg))
      if(i!==34)area.insertAdjacentHTML('beforeend',i===3?bt('Cancelar'):bt('Volver'))
      wrap.append(area);nt.replaceChildren(wrap);document.body.dataset.ready='true'
    }
    const savedChildren=Array.from(scene.childNodes)
    const hide=selector=>many(selector,nt).forEach(e=>{if(!e.hidden)e.dataset.restore='';e.hidden=true})
    const forbid=message=>{
      scene.replaceChildren()
      hide('.actions,.footbar,.appbar button,.fab')
      scene.append(node('div',message,'box center'))
    }
    const hideWrites=()=>many('.actions,.footbar,.appbar button,.step button,td .ib,.rowm .ib,.fab').forEach(e=>e.hidden=true)

    if(['Recurso revocado','Permiso retirado','Cuenta ajena','Sesión cerrada','Enlace inexistente','Enlace ajeno','Sin permiso','Organización no disponible','No disponible','Módulo inactivo','Ingreso requerido','Enlace vencido','Enlace no disponible','Caso revocado','Asignación retirada','Acceso perdido','Acceso retirado','Baja confirmada'].includes(view)){
      const stateText={'Sin permiso':'No tenés permiso para ver esta pantalla.','Organización no disponible':'Esta organización no está disponible.','Módulo inactivo':'La función no está habilitada para este acceso.','Ingreso requerido':'Ingresá para continuar.','Baja confirmada':'Registramos tu solicitud. Podés cerrar esta página.'}
      safeEnd(i===3&&view!=='Ingreso requerido'?'Este aviso no está disponible.':stateText[view]||warn||'Este aviso no está disponible.')
      if(i===3)$('[data-act=Cancelar]',nt).onclick=()=>{safeEnd('Seguís en tu acceso de Bosque.');$('[data-act=Cancelar]',nt).remove()}
      if(i!==34&&i!==3)$('[data-act=Volver]',nt).onclick=()=>{safeEnd('Volviste al inicio de tu acceso.');$('[data-act=Volver]',nt).remove()}
      return
    }else if(view==='Cargando'){
      forbid('Cargando…');for(let k=0;k<4;k++)scene.append(node('div','','skeleton'))
    }else if(['Sin datos','Sin coincidencias','Mantenimiento'].includes(view)){
      forbid(view==='Sin datos'?'Todavía no hay datos para mostrar.':view==='Mantenimiento'?'El servicio está en mantenimiento. Volvé a intentarlo más tarde.':'No encontramos resultados con esos filtros.')
      hide('.fab')
      if(view==='Sin coincidencias'){
        scene.insertAdjacentHTML('beforeend',bt('Limpiar filtros'))
        $('[data-act]',scene).onclick=()=>{scene.replaceChildren(...savedChildren);many('[data-restore]',nt).forEach(e=>e.hidden=false)}
      }
    }else if(view==='Texto largo'){
      const example='Seguimiento de solicitudes de atención y visitas de clientes de todas las sucursales del corredor metropolitano · Customer service and appointment updates'
      const target=$('.cap h2,dd,.preview p,label input[type=text],td:first-child button',scene)
      if(target?.localName==='input')target.value=example
      else if(target)target.textContent=example
      if($('.rowm strong',scene))$('.rowm strong',scene).textContent=example
    }else if(view!=='Principal'){
      const information={'Hay cambios':'Otra persona modificó esta versión. Conservamos tu borrador.','Error recuperable':'No pudimos actualizar esta vista. Tus cambios se mantienen.','Cobertura parcial':'Falta información de una fuente. Los datos disponibles siguen visibles.','Sin conexión':'Sin conexión. Los cambios quedan en este dispositivo.','Límite de solicitudes':'Alcanzaste el límite. Volvé a intentarlo en 30 segundos.'}
      const area=banner(warn||information[view]||view,view==='Error recuperable'?'err':'warn')
      if(view==='Hay cambios'||view==='Otra sesión')area.insertAdjacentHTML('beforeend',bt('Ver lo nuevo'))
      if(['Error recuperable','Cobertura parcial','Cobertura incompleta','Sin conexión','Interrupción'].includes(view))area.insertAdjacentHTML('beforeend',bt('Reintentar'))
      if(view==='Solo lectura'||view==='Grupo pequeño'||view==='Sin permiso de edición')hideWrites()

      if(view==='Fallo confirmado'||view==='Confirmación propia'||view==='Aprobada'||view==='En curso'||view==='Pausada'){
        const act={'Fallo confirmado':'Revisar reintento','Confirmación propia':'Confirmar esta revisión','Aprobada':'Programar campaña','En curso':'Pausar','Pausada':'Reanudar'}[view]
        hideWrites();area.insertAdjacentHTML('beforeend',bt(act,true))
      }else if(view==='Variante en inglés'){
        $('select',scene).value='Inglés'
        $('textarea',scene).value='We look forward to seeing you on {fecha} at {hora}.'
      }else if(view==='Bosque'){
        hideWrites();many('.banner.info',scene).forEach(x=>x.remove())

        $('select',scene).value='Bosque'
        many('section',scene).slice(1).forEach(x=>x.remove());scene.append(node('div','No autorizaste comunicaciones de Bosque.','center box'))
      }else if(view==='Canal retirado'){
        $('.sortable .step:last-child',scene)?.remove()
      }else if(view==='Verificar canal')area.insertAdjacentHTML('beforeend',bt('Verificar canal'))
      else if(view==='Vista previa')many('.fields',scene).forEach(f=>f.closest('section').hidden=true)
      else if(view==='Acuse registrado'||view==='Banda descartada'||view==='Mandato vencido'||view==='Revocada'||view==='Credencial revocada'||view==='Tramo habilitado'||view==='Entrega aceptada'||view==='Recibo tardío'){
        hideWrites()
        if(i===57)$('.notice',scene)?.remove()
        else many('.banner:not(:first-child)',scene).forEach(e=>e.remove())
      }else if((view===spname&&![4,6,9,11,12,17,23,25,28,30,31,37,41,42,51,57,58,60].includes(i))||['Tramo sin cobertura','Sin variante','Referencia cruzada','Hora inexistente'].includes(view)||['Prueba vencida','Revisión vencida','Sin conexión','Límite de solicitudes','Hay cambios','Corte en preparación','Tope superado','Destino no verificado','Ventana cerrada','Rama sin salida','Lectura atrasada','Autor de la revisión','Pendiente de recibo'].includes(view)){
        many('.primary,.step button,.fab',nt).forEach(e=>{e.setAttribute('aria-disabled','true');if(e.localName==='a')e.removeAttribute('href');e.title=warn||information[view]||view;e.style.opacity='.55'})
      }
    }
        // Cada estado cambia los datos y los caminos de acción, incluidos los menús.
    const remove=selector=>many(selector,scene).forEach(e=>e.remove())
    const replace=(selector,text)=>{const el=$(selector,scene);if(el)el.textContent=text}
    const field=name=>many('.fields label',scene).find(l=>l.firstChild.textContent===name)?.querySelector('input,select,textarea')
    const removeRow=index=>remove('[data-index="'+index+'"]')
    const blocked=new Set()
    function block(...labels){
      for(const action of labels)blocked.add(action)
      many('.actions>*,.footbar>*,.step a,.step button,.fab',nt).forEach(e=>{
        if(!blocked.has(e.getAttribute('aria-label')||e.textContent))return
        e.setAttribute('aria-disabled','true');e.removeAttribute('href')
        e.title=warn||'Esta acción no está disponible.';e.style.opacity='.55'
      })
    }
    function setFact(label,value){
      const term=many('dt',scene).find(t=>t.textContent===label)
      if(term)term.nextElementSibling.textContent=value
    }
    function rowStatus(index,value){
      replace('tbody [data-index="'+index+'"] .status',value)
      replace('.rowm[data-index="'+index+'"] .status',value)
    }
    function noWrites(){
      hideWrites()
      hide('.step a,.banner a,.banner button,.rowm .ib,td .ib')
      many('input,select,textarea',scene).filter(el=>!el.closest('.tools')).forEach(el=>el.disabled=true)
    }
    const readOnly=['Solo lectura','Sin permiso de edición'].includes(view)
    if(readOnly)noWrites()
    if(view==='Grupo pequeño'){
      scene.replaceChildren()
      banner('Grupo pequeño. Ocultamos valores, totales y vínculos a registros para proteger a los destinatarios.')
      noWrites()
    }
    if(view==='Otra sesión'||view==='Hay cambios')block(...buttons.map(x=>x.split('>')[0]).filter(v=>/Guardar|Publicar|Aprobar|Confirmar|Habilitar/.test(v)))
    if(view==='Cumplido durante la edición'){
      rowStatus(0,'Cumplido')
      const el=$('[data-menus]',scene),options=JSON.parse(el.dataset.menus)
      options[0]='Ver detalle';el.dataset.menus=JSON.stringify(options)
    }
    if(view==='Sin casos elegibles'){
      hide('.box,.tools,.appbar [data-act=Buscar],.appbar [data-act=Filtros]')
    }
    if(view==='Pausa de la regla')rowStatus(0,'Pausada')
    if(view==='Falta certificación')setFact('Permiso','Solo prueba manual')
    if(view==='Permiso bloqueado'||view==='Permiso denegado')rowStatus(0,'Bloqueado')
    if(view==='Dirección reemplazada')setFact('Estado','Pendiente de verificar el reemplazo')
    if(view==='Credencial revocada'||view==='Revocada')remove('section:has(.fields)')
    if(view==='Aprobada'||view==='En curso'||view==='Pausada'){
      remove('.banner:not(:first-child)')
      if(view==='Pausada')scene.firstElementChild.insertAdjacentHTML('beforeend','<p>320 envíos pendientes · 860 aceptados</p>')
    }
    if(view==='Rol retirado')field('Rol de organización').value=''
    if(view==='Regla duplicada')scene.firstElementChild.insertAdjacentHTML('beforeend',bt('Consultar definición'))
    if(view==='Correo pendiente'){
      setFact('Cuenta verificada','Pendiente');setFact('Próxima salida','Sin programar')
      scene.firstElementChild.insertAdjacentHTML('beforeend',bt('Ir a Mi cuenta'))
    }
    if(view==='Resumen vacío')setFact('Próxima salida','Sin novedades')
    if(view==='Silencio activo')remove('.banner:not(:first-child)')
    if(view==='Permiso de origen retirado'){
      if(i===11)removeRow(0)
      if(i===60){remove('.box:first-of-type');hide('.actions,.appbar button,.footbar')}
    }
    if(view==='Fallo confirmado'||view==='Recibo tardío'||view==='Entrega aceptada'){
      remove('.banner:not(:first-child)')
      $('.trace',scene)?.append(node('li',view==='Fallo confirmado'?'10:21 · Rechazo confirmado. Se admite un reintento.':'10:21 · El proveedor aceptó la entrega.'))
    }
    if(['Credencial inválida','Capacidad agotada'].includes(view)){
      rowStatus(1,view);block('Probar entrega','Habilitar')
    }
    if(view==='Tramos superpuestos')field('Desde').value='5.000'
    if(view==='Nuevo máximo de Plataforma'){
      replace('tbody tr:nth-child(2) td:nth-child(2)','10.000')
      replace('tbody tr:nth-child(2) td:nth-child(4)','10.000')
      replace('.rowm[data-index="1"] small:first-of-type','Plataforma · 10.000')
      replace('.rowm[data-index="1"] small:last-of-type','Efectivo · 10.000')
    }
    if(view==='Falta una variable')field('Inglés').value='Maintenance ends at {hora}.'
    if(['Mismo autor','Identidad sin verificar','Autor de la revisión','Prueba vencida','Revisión vencida'].includes(view)){
      hide('.appbar [data-act=Acciones],.actions,.footbar')
      if(view==='Mismo autor')setFact('Preparó','Daniel Soto')
      if(view==='Prueba vencida')setFact('Verificación reciente','Vencida')
      if(view==='Identidad sin verificar')scene.firstElementChild.insertAdjacentHTML('beforeend',bt('Verificar identidad'))
    }
    if(view==='Confirmación propia'){

      setFact('Preparó','Daniel Soto')
      const h=$('dl',scene)?.closest('section')?.querySelector('h2')
      if(h)h.textContent='Confirmación propia reforzada'
    }
    if(view==='Sin simulador')remove('.box:has(.trace),.box:has(dl)')
    if(view==='Sin destino válido'||view==='Corte actualizado')remove('.box:has(dl)')
    if(view==='Cambió la fuente'||view==='Corte en preparación')block('Preparar campaña','Enviar prueba')
    if(['Remitente pendiente','Tope superado','Corte en preparación'].includes(view))block('Enviar prueba','Revisar')
    if(view==='En curso'||view==='Pausada')scene.firstElementChild.insertAdjacentHTML('beforeend',bt('Detener los envíos pendientes'))
    if(view==='Baja vigente')rowStatus(0,'Retirado')
    if(view==='Interrupción'){hideWrites();scene.firstElementChild.insertAdjacentHTML('beforeend',bt('Reanudar lote'))}
    if(view==='Lote confirmado')noWrites()
    if(view==='Autorización retirada')remove('.step:first-child')
    if(view==='Dominio suspendido'||view==='Dominio pendiente'){rowStatus(0,view);block('Probar envío','Guardar cambios')}
    if(view==='Sin automatizaciones'){
      remove('.banner:not(:first-child),.step:last-child')
      hide('.w-panel,.w-bnd .ib,.appbar a,.actions a,.appbar [data-act=Acciones]')
    }
    if(view==='Origen desactivado'){removeRow(0);block('Nueva regla')}
    if(view==='Ciclo detectado')replace('.sortable .step:nth-child(4)>span','Volver al paso 2 sin condición de salida')
    if(view==='Hora repetida'){field('Zona horaria').value='Nueva York';scene.firstElementChild.insertAdjacentHTML('beforeend','<dl><dt>Apertura excepcional</dt><dd>Domingo 07/11/2027 · 01:30</dd><dt>Única ejecución</dt><dd>05:30 UTC</dd><dt>Segunda aparición</dt><dd>Sin otro aviso</dd></dl>')}
    if(view==='Límite de frecuencia')replace('.box:last-child .trace li:first-child p','Omitido por el límite semanal.')
    if(i===45&&view==='Referencia ambigua'){
      remove('.box:has(dl),.bubble:nth-child(2),.banner:not(:first-child)')
      scene.firstElementChild.insertAdjacentHTML('beforeend',bt('Turnos de diciembre')+bt('Turnos de enero'))
    }
    if(['Credencial revocada','Mandato vencido','Revocada'].includes(view))noWrites()
    if(view==='Falta certificación'){
      field('Automatización').disabled=true
      block('Continuar al mapeo')
    }
    if(i===49&&view==='Referencia ambigua')block('Aceptar línea base')
    if(view==='Vacío válido'||view==='Lectura atrasada'){
      remove('.banner:not(:first-child)')
      many('.w-bnd small',nt).forEach(s=>s.textContent='Agenda externa · '+view)
      setFact('Errores','Ninguno');setFact('Cobertura','4 de 4 páginas')
    }
    if(view==='Cambió el esquema')block('Resincronizar','Revisar reanudación')
    if(view==='Certificación pendiente')field('Adaptador').value='Chat'
    if(view==='Proveedor suspendido'){hide('.rowm .ib,td .ib');rowStatus(2,'Suspendido')}
    if(['Resultado incierto','Destino no verificado'].includes(view))block('Probar destino','Editar proveedor alternativo','Editar canal alternativo','Configurar principal')
    if(['Permiso bloqueado','Permiso denegado'].includes(view)){
      hideWrites();scene.firstElementChild.insertAdjacentHTML('beforeend',bt('Ver ayuda'))
    }
    if(view==='Presión de conexiones')hide('.rowm .ib,td .ib')
    if(view==='Evidencia tardía')$('.trace',scene).insertAdjacentHTML('beforeend','<li><b>Recibo tardío</b><small>16/12/2026, 10:21</small><p>Entrega confirmada. La lectura sigue sin confirmación.</p></li>')
    if(view==='Falta evidencia'){
      remove('.trace li:not(:first-child)')
      $('.trace',scene).append(node('li','Pendiente · Verificar bajas'),node('li','Pendiente · Conciliar intentos'))
    }

    if(['Límite de solicitudes','Sin conexión','Hay cambios'].includes(view)){
      block(...buttons.map(b=>b.split('>')[0]).filter(x=>!/^Volver|Cancelar$/.test(x)))
      hide('.rowm .ib,td .ib,.step a,.fab')
    }
    if(i===16&&view==='Nuevo máximo de Plataforma')field('Límite por día').value='12.000'
    if(view==='Autorización retirada')hideWrites()
    if(view==='Ya cumplido'){noWrites();remove('.banner.info')}
    if(i===21&&view==='Autor de la revisión')replace('tbody tr:first-child td:nth-child(5)','Alicia Pérez')
    const tools=savedChildren.find(el=>el.classList?.contains("tools"))||$('.tools',scene)
    if(view==='Permiso de origen retirado'&&i===11||view==='Origen desactivado'||view==='Cumplido durante la edición')filter()
    function filter(){
      if(!tools)return
      const term=$('input',tools).value.trim().toLocaleLowerCase()
      const cols=many('select',tools)
      let n=0
      many('tbody tr',scene).forEach(tr=>{
        const match=tr.innerText||tr.textContent
        tr.hidden=!match.toLowerCase().includes(term)||cols.some(sel=>{
          const col=Number(sel.dataset.col)
          if(!sel.value)return false
          if(col>=0)return tr.cells[col].textContent!==sel.value
          if(sel.value==='Hoy')return !tr.textContent.includes('16/12/2026')
          if(sel.value==='Esta semana')return !/1[456789]\/12\/2026/.test(tr.textContent)
          return sel.value==='Vencidas'?tr.dataset.index!=='3':tr.dataset.index==='3'
        })
        const mobile=$('.rowm[data-index="'+tr.dataset.index+'"]',scene)
        if(mobile){mobile.hidden=tr.hidden;if(mobile.previousElementSibling?.matches('.dateGroup'))mobile.previousElementSibling.hidden=tr.hidden}
        if(!tr.hidden)n++
      })
      $('[data-empty]',scene).hidden=!!n
      $('.pager',scene).hidden=!n
      $('.pager span',scene).textContent='1–'+n+' de '+n
      $('[data-clear]',tools).hidden=!term&&!cols.some(s=>s.value)
    }
    tools?.addEventListener('input',filter)
    function rowInfo(id,more){
      const el=$('tbody tr[data-index="'+id+'"]',scene)
      if(!el)return
      const values=many('td',el).slice(0,-1).map(e=>e.textContent)
      const attrs=many('th',scene).slice(0,-1)
      const actions=JSON.parse($('[data-menus]',scene).dataset.menus)[id].split('|').filter(x=>!(view==='En uso'&&x==='Retirar')&&!(view==='Pausa de la regla'&&x==='Pausar regla')&&!(view==='Origen desactivado'&&x==='Crear regla>7'))
      if(readOnly)return pop(values[0],'<dl>'+values.map((v,j)=>'<dt>'+escape(attrs[j].textContent)+'</dt><dd>'+escape(v)+'</dd>').join('')+'</dl>')
      if(more)return menu(values[0],['Ver información',...actions.filter(x=>x!=='Ver detalle'&&x!=='Ver información')])
      pop(values[0],'<dl>'+values.map((v,j)=>'<dt>'+escape(attrs[j].textContent.replace(' ↓',''))+'</dt><dd>'+escape(v)+'</dd>').join('')+'</dl>'+actions.filter(x=>x.includes('>')).map(x=>join(+x.split('>')[1],x.split('>')[0])).join(''))
    }
    let rowId=0,selectedItem
    const used=new Set()
    function commit(action){
      if(used.has(action)){close();return say('La operación ya quedó registrada en esta muestra.')}
      if(/conciliación|reintento|ejecución|Confirmar lote|Enviar prueba|siguiente tramo|Aprobar|Confirmar esta revisión/i.test(action))used.add(action)
      close()
      if(action==='Confirmar baja'){safeEnd('Registramos tu solicitud. Podés cerrar esta página.');return}
      if(action==='Cambiar empresa'){safeEnd('Elegí una empresa con acceso vigente.');return}
      if(action==='Acusar recepción'){
        const b=$('.banner',scene)
        if(b)b.textContent='Acuse institucional registrado el 16/12/2026 a las 10:35.'
        hideWrites();return
      }
      if(action==='Solicitar ejecución')return say('Recibo EX-240 · Sin duplicar el aviso.')
      if(action==='Retirar autorización'&&selectedItem){selectedItem.remove();many('.order',scene).forEach((el,j)=>el.textContent=j+1)}
      if(action==='Confirmar código'){if(view==='Principal')invalid('');setFact('Estado','Verificado');setFact('Desafío','Completado');setFact('Reenvío','—')}
      if(action==='Nueva regla'||action==='Editar regla')return pop('Regla de Delta S.A.','<label>Origen empresarial<select><option>Parte de visita</option><option>Catálogo de insumos</option></select></label><p>La revisión pertenece solo a Delta S.A.</p>'+bt('Guardar borrador',true))
      const msg=/guardar/i.test(action)?'Se guardaron los cambios en esta muestra.':/prueba|ensayo|simula|calcular/i.test(action)?'Prueba simulada. No se enviaron mensajes.':'Acción simulada · '+action
      say(msg)
    }
    document.addEventListener('click',event=>{
      const b=event.target.closest('button')
      if(!b)return
      if(b.getAttribute('aria-disabled')==='true')return say(b.title)
      if(b.hasAttribute('data-close'))return close()
      if(b.dataset.confirm)return commit(b.dataset.confirm)
      if(b.hasAttribute('data-clear')){many('input,select',tools).forEach(x=>x.value='');filter();return}
      if(b.dataset.row!==undefined||b.dataset.open!==undefined){
        rowId=b.dataset.row??b.dataset.open;return rowInfo(rowId,b.dataset.row!==undefined)
      }
      if(b.dataset.sort!==undefined){
        const n=Number(b.dataset.sort),tbody=$('tbody',scene),mul=b.dataset.rev?1:-1
        const sorted=many('tr',tbody).sort((a,c)=>mul*a.cells[n].textContent.localeCompare(c.cells[n].textContent,'es',{numeric:true}))
        b.dataset.rev=mul===1?'':'1'
        many('th button',scene).forEach(el=>el.textContent=el.textContent.replace(/ [↑↓]$/,''))
        b.textContent+=mul===1?' ↑':' ↓'
        sorted.forEach(el=>tbody.append(el));return
      }
      if(b.dataset.shift){
        const item=b.closest('.step'),parent=item.parentElement
        const next=+b.dataset.shift>0?item.nextElementSibling:item.previousElementSibling
        if(next?.querySelector('.order')){
          if(+b.dataset.shift>0)next.after(item);else next.before(item)
          many('.order',parent).forEach((e,j)=>e.textContent=j+1)
          b.focus()
        }
        return
      }
      const a=b.dataset.act
      if(b.closest('.step'))selectedItem=b.closest('.step')
      if(!a)return
      if(a==='Acciones')return menu(title,buttons.filter((x,j)=>!blocked.has(x.split('>')[0])&&!many('.actions>*',nt)[j]?.hasAttribute('aria-disabled')).concat($('[aria-disabled=true]',nt)?['Ver motivo del bloqueo']:[]))
      if(a==='Ver motivo del bloqueo')return pop('Acción no disponible','<p>'+escape($('[aria-disabled=true]',nt)?.title||warn||view)+'</p>')
      if(a==='Ver información')return rowInfo(rowId,false)
      if(a==='Más filtros')return $('.extra',tools)?.classList.toggle('reveal')
      if(a==='Filtros'||a==='Buscar'){
        const controls=many('input,select',tools)
        const selected=controls.filter(el=>(a==='Buscar')===(el.tagName==='INPUT'))
        pop(a,selected.map(el=>'<label>'+el.getAttribute('aria-label')+el.outerHTML+'</label>').join('')+bt('Aplicar',true)+bt('Restablecer'),true)
        const inputs=many('input,select',box)
        inputs.forEach((e,j)=>e.value=selected[j].value)
        $('[data-act=Aplicar]',box).onclick=()=>{inputs.forEach((e,j)=>selected[j].value=e.value);filter();close()}
        $('[data-act=Restablecer]',box).onclick=()=>{controls.forEach(x=>x.value='');filter();close()}
        return
      }
      if(['Aplicar','Restablecer'].includes(a))return
      if(i===43&&a==='Cambiar empresa')return pop('Cambiar empresa','<p>Se cerrará la consulta de Delta S.A. antes de volver a comprobar tus permisos.</p><button data-confirm="Cambiar empresa" class="btn primary">Confirmar cambio</button>')
      if(a==='Revisar'&&i===7)return pop('Revisión humana','<p>'+escape($('.preview p',scene).textContent)+'</p><p>El cambio se aplicará a nuevas solicitudes.</p><button class="btn primary" data-confirm="Activar regla">Activar regla</button>')
      if(a==='Verificar canal')return pop(a,'<label>Código ficticio de 6 dígitos<input inputmode="numeric" autocomplete="off"></label>'+bt('Confirmar código',true)+'<small>Reenvío disponible en 60 segundos</small>',true)
      if(a==='Vista previa')return pop(a,$('.preview',scene)?.outerHTML||'')
      if(a==='Descartar'){b.closest('.banner')?.remove();return say('El comunicado sigue en la bandeja.')}
      if(a==='Ver lo nuevo')return pop(a,'<dl><dt>Tu versión</dt><dd>Borrador sin guardar</dd><dt>Versión disponible</dt><dd>Actualizada el 16/12/2026 a las 10:30</dd></dl>'+bt('Conservar borrador'))
      if(['Ver detalle','Ver causa','Ver evidencia','Ver cronología','Ver campos','Ver fase','Ver certificación','Revisar disponibilidad','Ver permiso','Revisar alcance'].includes(a))return rowInfo(rowId,false)
      if(a==='Limpiar filtros')return
      if(a==='Reintentar'){close();if(view!=='Sin conexión')$('#scene .banner')?.remove();return say(view==='Sin conexión'?'Sin conexión. Conservamos tu borrador.':'Se solicitó la actualización de la vista.')}
      if(a==='Volver'||a==='Cancelar'){close();return say('Se mantiene el acceso actual.')}
      if(a==='Agregar paso')return pop(a,'<label>Tipo de paso<select><option>Espera</option><option>Condición</option><option>Canal</option><option>Plantilla</option><option>Escalamiento</option><option>Salida</option></select></label>'+bt('Incorporar al borrador',true))
      if(['Ensayar','Simular','Volver a calcular','Ejecutar ensayo','Estimar','Preparar corte','Actualizar','Validar sin importar'].includes(a)){
        close();$('.trace,.measure,dl',scene)?.scrollIntoView({block:'center'});return say('Vista de prueba actualizada. No se realizaron envíos.')
      }
      const confirmation={
        'Detener los envíos pendientes':'Se detendrán 320 envíos pendientes. Los 860 aceptados por el proveedor no se pueden retirar.',
        'Pausar regla':extraMessages['Pausa de la regla'],
        'Acusar recepción':'Vas a confirmar la recepción de este comunicado en nombre de Grupo Delta.',
        'Retirar autorización':'Vas a retirar la autorización de Grupo Delta para este canal y finalidad.',
        'Solicitar conciliación':'Se consultará el recibo del intento existente sin repetir la entrega.',
        'Revisar reintento':'Se intentará entregar una vez la obligación E-418. El intento anterior no fue aceptado.',
        'Habilitar siguiente tramo':'Solo se habilitará el lote 085 de Grupo Delta. Los demás seguirán en pausa.',
        'Confirmar esta revisión':'Confirmá el alcance de 1.240 contactos y el máximo de ARS 18.600.',
        'Aceptar línea base':'La primera lectura quedará como referencia y no se enviarán avisos históricos.',
        'Confirmar lote':'Se incorporarán 1.240 altas y se excluirán 80 filas.',
        'Exportar resultados':'Solo se incluirán grupos autorizados. Se vuelven a comprobar los permisos al descargar. Vence el 16/12/2026 a las 11:30.',
        'Exportar':'La descarga temporal solo incluye resultados autorizados y vence el 16/12/2026 a las 11:30.'
      }
      if(a==='Cancelar'&&i===3){safeEnd('Seguís en Bosque. No se abrió el aviso.');$('[data-act=Cancelar]',nt).remove();return}
      if(a==='Turnos de diciembre'||a==='Turnos de enero')return pop(a,'<p>El segmento queda seleccionado para revisión humana.</p>'+(a==='Turnos de diciembre'?join(29,'Abrir borrador'):bt('Volver al chat')))
      if(a==='Consultar definición')return pop('Escalar solicitudes','<p>Solicitud pendiente · 2 horas · Supervisión · Campana</p>')
      if(a==='Ver ayuda')return pop('Permisos del equipo','<p>Abrí los ajustes de notificaciones, elegí este sitio y permití los avisos. La bandeja sigue disponible.</p>')
      if(a==='Ir a Mi cuenta')return pop('Mi cuenta','<p>En Datos de contacto, verificá tu correo antes de activar los resúmenes.</p>')
      if(a==='Ver dependencias')return pop('Reglas que usan esta revisión','<p>Escalar solicitudes · revisión 3</p><p>Recordar rendiciones · revisión 2</p>')
      if(a==='Confirmar código')return commit(a)
      if(a==='Confirmar baja'||([5,44].includes(i)&&a==='Guardar cambios'))return commit(a)
      if(a==='Agregar una variante'||a==='Agregar idioma')return pop('Variante de idioma','<label>Idioma<select><option>Inglés</option><option>Portugués</option></select></label><label>Asunto<input></label><label>Mensaje<textarea></textarea></label>'+bt('Guardar variante',true))
      if(a==='Incorporar al borrador'){
        const group=$('.sortable'),item=node('div','','step')
        item.innerHTML='<b class="order">'+(many('.order',group).length+1)+'</b><span>'+escape($('select',box).value)+'</span>'+bt('Editar paso')
        const sample=$('.step',group)
        many('[data-shift]',sample).forEach(b=>item.append(b.cloneNode(true)))
        group.lastElementChild.before(item);close();return
      }
      if(a==='Enviar prueba')return pop('Probar con el destino de control','<p>En producción, esta acción consumiría saldo y entregaría un correo al control verificado de Grupo Delta. El prototipo no envía mensajes.</p><button class="btn primary" data-confirm="Enviar prueba">Simular prueba</button>')
      const needs=/Conciliar|Habilitar siguiente tramo|Devolver|Revocar|Suspender|Congelar|Desactivar|Autorizar|Pausar|Detener/.test(a)
      const proof=/Aprobar$|Conciliar|Desactivar por incidente|Publicar política|Aprobar comunicado|Habilitar siguiente tramo|Confirmar esta revisión|Congelar|Autorizar|Revocar mandato/.test(a)
      const msg=confirmation[a]||('Vas a confirmar «'+a+'» en '+title+'.')
      pop(a,'<p>'+escape(msg)+'</p>'+(needs?'<label>Motivo<textarea required></textarea></label>':'')+(proof?'<p>Se requiere una verificación reciente de tu identidad.</p>':'')+'<div class="buttons"><button class="btn" data-close>Cancelar</button><button class="btn primary" data-confirm="'+escape(a)+'">'+(proof?'Verificar y confirmar':'Confirmar')+'</button></div>')
      if(needs){
        const ok=$('[data-confirm]',box);ok.disabled=true
        $('textarea',box).oninput=e=>ok.disabled=!e.target.value.trim()
      }
    })
    // El estado de un acceso nunca se reutiliza como preferencia de otro.
    const personalPreferences=[0,1]
    let profile=0
    function refreshPreview(){
      const preview=$('.preview',scene)
      if(i===2&&preview){
        const account=field('Acceso'),option=field('Novedades opcionales')
        if(!account)return
        personalPreferences[profile]=option.selectedIndex
        profile=account.selectedIndex
        option.selectedIndex=personalPreferences[profile]
        preview.hidden=option.selectedIndex!==0
        const texts=profile?['Mi cuenta','Actualizaste tus datos de contacto']:['Formularios','Se aprobó tu solicitud S-082']
        many('.preview p',scene).slice(0,2).forEach((p,k)=>p.textContent=texts[k])
        replace('.banner.info p','Tus preferencias de '+account.value+' se aplican solo en este acceso.')
        many('.w-cx b,.who small,.w-bnd small,.appbar small',nt).forEach(el=>el.textContent=account.value)
        hideWithContext(profile)
      }
      if(i===7&&preview){
        preview.firstElementChild.textContent='Cuando siga pendiente «'+field('Formulario').value+'» durante '+field('Demora').value+' '+field('Unidad').value.toLowerCase()+', avisá a '+(field('Rol de organización').value||'un rol vigente')+' por la campana.'
      }
      if(i===18&&preview&&field('Mensaje')){
        const msg=field('Mensaje').value.replaceAll('{fecha}','22/12/2026').replaceAll('{hora}','14:30')
        const content=many('p',preview)
        if(content[1])content[1].textContent=field('Asunto').value
        if(content[2])content[2].textContent=msg
      }
    }
    function hideWithContext(personal){
      many('.w-sb,.w-panel,.w-tb .person,.w-tb a,.w-bnd .ib,.appbar a,.actions a,.appbar [data-act=Acciones]',nt).forEach(el=>el.hidden=!!personal)
    }
    function invalid(reason){
      let error=$('[data-validation]',scene)
      if(!error){error=node('div','','banner err');error.dataset.validation='';error.setAttribute('role','alert');scene.prepend(error)}
      error.hidden=!reason;error.textContent=reason
      many('.actions .primary,.footbar .primary,.dialogbox .primary',nt).forEach(el=>{if(el.localName==='button')el.disabled=!!reason})
      if(reason)block(buttons.at(-1).split('>')[0])
      else{
        blocked.delete(buttons.at(-1).split('>')[0])
        many('.primary',nt).forEach(el=>{el.removeAttribute('aria-disabled');el.style.opacity='';el.title='';if(el.localName==='a'&&buttons.at(-1).includes('>'))el.href=links[Number(buttons.at(-1).split('>')[1])-1]})
      }
    }
    scene.addEventListener('input',e=>{
      if(!e.target.closest('.fields'))return
      refreshPreview()
      if([5,44].includes(i)&&view==='Principal'){
        const day=field(i===5?'Día':'Hasta').value
        if(i===5){
          const hour=field('Hora').value
          const past=!day||!hour||day+'T'+hour<='2026-12-16T10:30'
          invalid(past?'Elegí una fecha y hora posteriores al momento actual.':'')
          replace('.banner.info p',past?'Sin aviso programado.':'Próximo aviso el '+day.split('-').reverse().join('/')+' a las '+hour+' en '+field('Zona horaria').value+'.')
        }else{
          field('Hasta').parentElement.hidden=field('Actividad').selectedIndex!==0
        }
      }
      if(i===10){
        const mode=field('Modalidad').value
        setFact('Próxima salida',mode==='Desactivado'?'Desactivada':mode==='Inmediato'?'Al recibir el aviso':'17/12/2026, '+field('Hora de resumen').value)
        field('Hora de resumen').parentElement.hidden=mode!=='Resumen diario'
        replace('.banner.info p',mode==='Desactivado'?'Los avisos siguen en la bandeja.':'Silencio desde las '+field('Desde').value+' hasta las '+field('Hasta el día siguiente').value+' del día siguiente.')
      }
      if(view==='Principal'){
        const number=name=>Number(field(name).value.replaceAll('.','').replace(',','.'))
        if(i===15)invalid(!field('Motivo').value.trim()?'Indicá un motivo.':number('Desde')!==5001||!(number('Hasta')>=number('Desde'))?'Revisá la continuidad del tramo a partir de 5.001.':'')
        if(i===16)invalid(!(number('Límite por día')>0&&number('Límite por día')<=25000)?'El límite debe estar entre 1 y 25.000.':'')
        if(i===19){
          const keys=name=>(field(name).value.match(/\{[^}]+\}/g)||[]).sort().join()
          invalid(keys('Español')!==keys('Inglés')||!field('Inglés').value.trim()||!field('Español').value.trim()?'Revisá las variables de las dos variantes.':'')
        }
        if(i===26&&e.target===field('Canal institucional')){setFact('Estado','Verificación pendiente');invalid('Verificá el canal nuevo antes de guardar.')}
        if(i===29)invalid(!(number('Presupuesto en ARS')>=18600)?'El máximo de ARS 18.600 supera el presupuesto.':'')
        if(i===36&&e.target===field('Cuenta'))field('Número').selectedIndex=e.target.selectedIndex
        if(i===36&&e.target===field('Número'))field('Cuenta').selectedIndex=e.target.selectedIndex
        if(i===52)invalid(field('Adaptador').value==='Chat'?'La certificación de Chat sigue pendiente.':'')
      }
      if([33,56].includes(i)){
        const origin=field('Emisor').value
        many('section',scene).slice(1).forEach(s=>s.hidden=origin==='Bosque')
        hide('.banner.info')
        remove('[data-origin]')
        const note=node('p',origin==='Bosque'?'No hay canales autorizados para Bosque.':'Preferencias de Grupo Delta.','box center')
        note.dataset.origin='';scene.append(note)
        if(origin==='Bosque')hideWrites()
        else if(view==='Principal')many('.footbar,.actions,.appbar [data-act=Acciones],.step button',nt).forEach(el=>el.hidden=false)
      }
    })
    if(view==='Variante en inglés')refreshPreview()
    if(i===4&&$('tbody',scene))many('.rowm',scene).forEach(el=>{
      const date=$('tbody tr[data-index="'+el.dataset.index+'"] td:nth-child(2)',scene)?.textContent.split(',')[0]
      if(date)el.before(node('h3',date,'dateGroup'))
    })
    if(i===5&&['Cambio de horario','Fecha pasada'].includes(view)){
      field('Día').value=view==='Fecha pasada'?'2026-12-10':'2027-03-14'
      field('Hora').value='02:30'
      if(view==='Cambio de horario')field('Zona horaria').value='Nueva York'
      replace('.banner.info p',view==='Fecha pasada'?'Sin aviso programado.':'Corrección sugerida · 14/03/2027 a las 03:00 en Nueva York.')
    }
    if(i===61&&view==='Tramo habilitado')remove('.trace li:last-child')

    document.body.dataset.ready='true'
    scene.addEventListener('change',e=>{
      if(i===2&&e.target.localName==='select'){
        const preview=$('.preview',scene)
        if(preview)preview.hidden=$('select',scene).selectedIndex!==0
      }
      if([20,24,28,29,30].includes(i))say('El cambio requiere una nueva revisión.')
    })
  }
  requestAnimationFrame(ready)
}
