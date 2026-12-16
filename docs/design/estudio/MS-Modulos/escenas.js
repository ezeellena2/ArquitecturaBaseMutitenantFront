// Interacciones locales de maqueta. No lee tarjetas, persiste ni envía datos.
function mostrarModulos(id, movil, escenas) {
  const raiz = document.querySelector('#dc-root .sc-host')
  const marca = raiz?.querySelector('[data-escena]')
  if (!marca || marca.dataset.escena.includes('{{')) return requestAnimationFrame(()=>mostrarModulos(id,movil,escenas))
  const dlg = document.querySelector('#ms-panel')
  const link = (k,label)=>'<a class="ms-choice" href="'+(movil?'M-':'')+'MS-'+k+'.dc.html">'+label+'</a>'
  const datos = lineas=>'<dl>'+lineas.split(';').map(par=>par.split('|')).map(([t,v])=>'<dt>'+t+'</dt><dd>'+v+'</dd>').join('')+'</dl>'
  function abrir(titulo,contenido,accion='Cerrar',seguir=null){
    dlg.innerHTML='<header><h2 id="ms-titulo">'+titulo+'</h2><button aria-label="Cerrar" type="button">×</button></header>'+contenido+
      '<footer>'+(seguir?'<button type="button">Cancelar</button>':'')+'<button type="button" class="ms-next '+(accion==='Dar de baja'?'ms-danger':'')+'">'+accion+'</button></footer>'
    dlg.querySelectorAll('button').forEach(b=>b.onclick=()=>dlg.close())
    if(seguir)dlg.querySelector('.ms-next').onclick=seguir
    if(!dlg.open)dlg.showModal()
    dlg.querySelector('h2').tabIndex=-1
    dlg.querySelector('h2').focus()
  }
  function escena(i){
    const [estado, ,titulo,info,aviso,accion]=escenas[i]
    let extra='',siguiente=null
    if(accion==='Dar de baja')siguiente=()=>abrir('Baja confirmada',datos(info))
    if(accion==='Probar gratis')siguiente=()=>abrir('Prueba iniciada',datos('Módulo|Formularios;Fin de la prueba|30/12/2026;Cargo|Sin cargo'))
    if(accion==='Generar mi archivo')siguiente=()=>abrir('Preparando el archivo','<p>Te avisamos por correo cuando esté listo.</p>')
    if(accion==='Revisar rechazo'){
      extra='<label>Motivo para la organización<textarea rows="2">No quedan lugares para esta edición.</textarea></label><label>Motivo interno de Plataforma<textarea rows="2">Cupo de diciembre completo.</textarea></label>'
      siguiente=()=>abrir('Confirmá que sos vos','<p>El pedido sigue pendiente hasta que confirmes tu identidad.</p>')
    }
    if(accion==='Gestionar'||accion==='Ver suscripción')siguiente=()=>abrir('Gestionar Formularios',datos('Contrato|Vigente;Nuevas altas|Cerradas')+'<p>La baja conserva el período pagado.</p>','Dar de baja',()=>abrir('¿Dar de baja Formularios?','<p>Podés usarlo hasta el 05/01/2027. La baja es definitiva y no hay reembolso.</p>','Dar de baja',()=>abrir('Baja pedida','<p>La suscripción termina el 05/01/2027.</p>')))
    if(estado==='Acceso por dos vías')siguiente=()=>abrir('Suscripción de Formularios',datos('Cobro|Rechazado;Fin de la gracia|26/12/2026;Cortesía|Vigente'))
    if(accion==='Ver estado')siguiente=()=>abrir('Confirmación pendiente','<p>El pago todavía no está confirmado.</p>')
    if(accion==='Revisar oferta')siguiente=()=>abrir('Oferta de Formularios',datos('Nuevas altas|Cerradas;Suscripciones vigentes|5')+link('Ficha','Ver ficha'))
    if(accion==='Volver a Módulos')extra+=link('Modulos','Módulos')
    abrir(titulo,datos(info)+'<p>'+aviso+'</p>'+extra,accion,siguiente)
  }
  if(id==='Suscribir'){
    const campo=raiz.querySelector('.mod-acepto [type=checkbox],.mod-acepto[role=checkbox],input[type=checkbox]')
    const pagar=[...raiz.querySelectorAll('button')].find(b=>b.textContent.trim()==='Suscribirme')
    if(campo&&pagar&&['Primer cobro individual','En prueba: el primer cobro al terminarla','Sin aceptar','Listo para suscribirse'].includes(marca.dataset.base)){
      function aceptar(si){
        if(campo.tagName==='INPUT')campo.checked=si
        else{
          campo.setAttribute('aria-checked',String(si))
          campo.querySelector('.caja')?.classList.toggle('on',si)
        }
        pagar.disabled=!si
        pagar.setAttribute('aria-disabled',String(!si))
        pagar.title=si?'':'Aceptá el cobro para seguir.'
      }
      aceptar(marca.dataset.base==='Listo para suscribirse')
      if(campo.tagName==='INPUT')campo.onchange=()=>aceptar(campo.checked)
      else{
        campo.tabIndex=0
        campo.onclick=()=>aceptar(campo.getAttribute('aria-checked')!=='true')
        campo.onkeydown=e=>{if(e.key===' '){e.preventDefault();campo.click()}}
      }
      pagar.onclick=()=>abrir('Estamos confirmando el pago','<p>Ya recibimos tu solicitud. No vuelvas a ingresar la tarjeta.</p>')
    }
  }
  for(const tip of raiz.querySelectorAll('.mod-tip,.mod-i [role=tooltip]')){
    const caja=tip.parentElement
    if(!caja)continue
    if(!caja.getAttribute('aria-label'))caja.setAttribute('aria-label',tip.textContent)
    caja.tabIndex=0
    if(innerWidth<550){
      const envolver=caja.closest('dd,.op,.hp,.ap-fijo,.ap-cuerpo,.ap-hoja')||caja
      const limite=envolver.getBoundingClientRect(),rect=tip.getBoundingClientRect()
      const delta=Math.min(0,Math.min(innerWidth-12,limite.right)-rect.right)
      tip.style.transform='translateX('+Math.max(12-rect.left,delta)+'px)'
    }
  }
  const lista=()=>abrir('Formularios',link('Suscribir','Suscribirme')+link('Confirmar','Probar gratis 14 días')+link('Pedir','Pedir'))
  const primario=marca.dataset.escena
  if(primario!==''&&id==='Mensajes'){
    const [, ,titulo,info,aviso]=escenas[Number(primario)]
    raiz.querySelector('.msg-barra h1').textContent=titulo
    raiz.querySelector('.mail-asunto').textContent=titulo
    raiz.querySelector('.mail-cuerpo').innerHTML='<div class="ms-mail"><h2>'+titulo+'</h2><p>Hola, Lucía.</p>'+datos(info)+'<p>'+aviso+'</p>'+link('Modulos','Ver Módulos')+'</div>'
    raiz.querySelector('.seg3')?.remove()
    raiz.querySelectorAll('.msg-it.on').forEach(b=>b.classList.remove('on'))
  }else if(primario!==''){
    raiz.querySelectorAll('.ap-hoja,.ap-velo,.velo,.mod-menu').forEach(el=>el.remove())
    if(id==='Pedir'||marca.dataset.base==='Cotización vencida')raiz.querySelectorAll('.mod-pagina,.ap-cuerpo').forEach(el=>el.replaceChildren())
    escena(Number(primario))
  }
  raiz.querySelectorAll('[role=menuitem]').forEach(b=>{
    if(b.tagName==='SPAN')b.tabIndex=0
    b.addEventListener('keydown',e=>{if(b.tagName==='SPAN'&&['Enter',' '].includes(e.key)){e.preventDefault();b.click()}})
  })
  const visibles=[...raiz.querySelectorAll('.tt-f,.mod-card')]
  const buscador=raiz.querySelector('input[placeholder*="uscar"]')
  if(buscador&&visibles.length){
    buscador.removeAttribute('readonly')
    const vacio=document.createElement('p')
    vacio.textContent='No hay coincidencias.'
    vacio.hidden=true
    visibles.at(-1).after(vacio)
    buscador.oninput=()=>{
      let cantidad=0
      for(const fila of visibles){
        const si=fila.textContent.toLocaleLowerCase().includes(buscador.value.trim().toLocaleLowerCase())
        fila.style.display=si?'':'none'
        if(si)cantidad++
      }
      vacio.hidden=cantidad>0
    }
  }
  raiz.addEventListener('click',e=>{
    const control=e.target.closest('button,[role=menuitem],.mod-i')
    if(!control||control.disabled)return
    const texto=control.textContent.trim()
    if(control.classList.contains('mod-i')){
      const aviso=document.createElement('p')
      aviso.textContent=control.getAttribute('aria-label')
      abrir('Detalle',aviso.outerHTML)
      return
    }
    if(id==='Modulos'&&control.matches('[role=menuitem]')){
      const ruta=texto==='Pedir'?'Pedir':texto.startsWith('Probar')?'Confirmar':texto.startsWith('Exportar')?'Exportar':texto==='Suscribirme'?'Suscribir':null
      if(ruta){const a=document.createElement('a');a.href=(movil?'M-':'')+'MS-'+ruta+'.dc.html';control.after(a);a.click();a.remove();return}
    }
    if(control.matches('.kebab,[aria-label^="Acciones"]')){
      if(id==='Modulos'&&control.getAttribute('aria-label')?.includes('Formularios')&&marca.dataset.base==='Apagado')return lista()
      if(id==='Catalogo'||id==='Ficha')return abrir('Módulo',link('Ficha','Ver ficha')+link('Precio','Nuevo precio'))
      if(['Pedidos','Suscripciones','Organizacion','Configuracion'].includes(id)&&control.closest('.tt-f,.mod-card')?.textContent.includes('Grupo Delta'))return escena(0)
    }
    if(texto==='Pedir'&&id==='Pedir')abrir('Pedido enviado','<p>Te avisamos cuando Plataforma lo resuelva.</p>'+link('Modulos','Volver a Módulos'))
    if(texto==='Cancelar')abrir('Cambios descartados',link(['Confirmar','Exportar','Pedir','Suscribir'].includes(id)?'Modulos':'Catalogo','Volver'))
    if(texto==='Dar de baja'&&id==='Confirmar')abrir('Baja pedida','<p>Se conserva el período ya pagado.</p>')
    if(texto==='Reintentar')abrir('Reintentando','<p>Actualizando la información…</p>')
  })
}
