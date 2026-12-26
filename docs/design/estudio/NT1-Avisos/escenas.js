// Maqueta del Estudio: datos ficticios. No lee ni guarda nada.
function piezasNT(cel){
  const trazos={
    House:'<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    Bell:'<path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/>',
    MessageCircle:'<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/>',
    Building2:'<path d="M10 12h4"/><path d="M10 8h4"/><path d="M14 21v-3a2 2 0 0 0-4 0v3"/><path d="M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2"/><path d="M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16"/>',
    Files:'<path d="M15 2h-4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8"/><path d="M16.706 2.706A2.4 2.4 0 0 0 15 2v5a1 1 0 0 0 1 1h5a2.4 2.4 0 0 0-.706-1.706z"/><path d="M5 7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 1.732-1"/>',
    Settings:'<path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/>',
    Search:'<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
    Filtro:'<path d="M10 5H3"/><path d="M12 19H3"/><path d="M14 3v4"/><path d="M16 17v4"/><path d="M21 12h-9"/><path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/><path d="M8 12H3"/>',
    Puntos:'<circle cx="12" cy="12" r="1"/><circle cx="12" cy="5" r="1"/><circle cx="12" cy="19" r="1"/>',
    Mas:'<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
    Si:'<circle cx="12" cy="12" r="10"/><path d="m16 9-5.5 5.5L8 12"/>',
    No:'<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
    Clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    Alerta:'<circle cx="12" cy="12" r="10"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
    X:'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    Check:'<path d="M20 6 9 17l-5-5"/>',
    Guardar:'<path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"/>',
    Der:'<path d="m9 18 6-6-6-6"/>',
    Izq:'<path d="m15 18-6-6 6-6"/>',
    Reloj:'<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2"/><path d="M5 3 2 6"/><path d="m22 6-3-3"/><path d="M6.38 18.7 4 21"/><path d="M17.64 18.67 20 21"/>',
    Abajo:'<path d="m6 9 6 6 6-6"/>',
    Mas1:'<path d="M5 12h14"/><path d="M12 5v14"/>',
    Tacho:'<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'
  }
  const ic=(n,t=18)=>'<svg width="'+t+'" height="'+t+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+trazos[n]+'</svg>'
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')

  const boton=(acc,cont,cls='',extra='')=>'<button type="button" class="'+cls+'" data-acc="'+acc+'" '+extra+'>'+cont+'</button>'
  // El menú de hoy, con Avisos después de Inicio. `martin` aprueba; Lucía solo carga.
  function marco({martin,activo='Avisos',migas=['Avisos'],titulo='Avisos',total=0,campana=false,cuerpo,encima=''}){
    const persona=martin?{nombre:'Martín Gómez',l:'M'}:{nombre:'Lucía Fernández',l:'L'}
    if(cel)return '<div class="nt-app"><div class="estado"><span>9:41</span><span>5G</span></div>'
      +'<header class="barraTel">'+boton('nada',ic('Izq',22),'mas','aria-label="Volver"')+'<strong>'+titulo+'<small>Grupo Delta</small></strong></header>'
      +'<div class="nt-flujo">'+cuerpo+'</div>'
      +'<nav class="abajo" aria-label="Secciones">'+[['House','Inicio'],['MessageCircle','Chats'],[martin?'Files':'Building2',martin?'Formularios':'Ventas'],['Mas','Más']].map(([i,t])=>boton('nada',ic(i,21)+t)).join('')+'</nav>'+encima+'</div>'
    const items=[['House','Inicio'],['Bell','Avisos'],...(martin?[['Files','Gestión de formularios'],['MessageCircle','WhatsApp']]:[['MessageCircle','WhatsApp'],['Building2','Ventas']])]
    return '<div class="nt-app"><aside class="nt-lado"><div class="w-mk">Portal</div><div class="nt-org">Grupo Delta<small>Organización</small></div>'
      +items.map(([i,t],n)=>boton('nada',ic(i,17)+'<span>'+t+'</span>','nt-item'+(t===activo?' on':'')+(n===items.length-1?' last':''),t===activo?'aria-current="page"':'')).join('')
      +'<div class="nt-aire"></div><div class="nt-yo"><b>'+persona.l+'</b>'+persona.nombre+'</div></aside><main>'
      +'<div class="nt-arriba">'+[...(activo==='Inicio'?[]:['Inicio']),...migas].map((m,n,t)=>n===t.length-1?'<b>'+m+'</b>':'<span>'+m+'</span><i>/</i>').join('')
      +boton('campana',ic('Bell',20)+(total?'<span aria-hidden="true">'+total+'</span>':''),'nt-campana','aria-label="Avisos: '+total+'" aria-haspopup="dialog" aria-expanded="'+campana+'"')
      +'<div class="nt-quien"><b>'+persona.l+'</b>'+persona.nombre+'</div></div><div class="nt-flujo">'+cuerpo+'</div></main>'+encima+'</div>'
  }
  return {ic,esc,boton,marco}
}

function avisosPrimeraEntrega(){
  const root=document.querySelector('#dc-root .sc-host #nt1')
  if(!root||root.dataset.escena.includes('{{'))return requestAnimationFrame(avisosPrimeraEntrega)
  const cel=root.dataset.cel==='si', escena=root.dataset.escena
  document.documentElement.lang='es-AR'
  if(cel)root.classList.add('cel')

  const {ic,esc,boton,marco}=piezasNT(cel)

  const novedades=[
    {n:'S-082',ok:true,form:'Solicitud de compra',fecha:'26/12/2026, 10:12',hasta:'26/03/2027',leida:false},
    {n:'S-079',ok:false,form:'Solicitud de compra',fecha:'26/12/2026, 09:40',hasta:'26/03/2027',leida:false},
    {n:'V-031',ok:true,form:'Visita a cliente',fecha:'25/12/2026, 17:05',hasta:'25/03/2027',leida:false},
    {n:'S-075',ok:true,form:'Solicitud de compra',fecha:'22/12/2026, 11:20',hasta:'22/03/2027',leida:true,guardada:true},
    {n:'S-071',ok:true,form:'Solicitud de compra',fecha:'18/12/2026, 09:02',hasta:'18/03/2027',leida:true},
    {n:'V-028',ok:false,form:'Visita a cliente',fecha:'15/12/2026, 16:48',hasta:'15/03/2027',leida:true}
  ]
  const pendientes=[
    {t:'3 por aprobar en Solicitud de compra',fecha:'26/12/2026, 10:05'},
    {t:'1 por aprobar en Visita a cliente',fecha:'25/12/2026, 18:30'}
  ]
  const texto=a=>(a.ok?'Se aprobó':'Se rechazó')+' tu solicitud '+a.n
  const titulo=a=>(a.ok?'Se aprobó':'Se rechazó')+' tu solicitud <span class="num">'+a.n+'</span>'

  // Quién mira: Lucía carga solicitudes; Martín aprueba y también carga.
  const martin=['Lo que espera por mí','La campana','La campana, con una parte sin leer','Información parcial'].includes(escena)
  let tab=['Lo que espera por mí','Información parcial'].includes(escena)?'atencion':'novedades'
  let filtro=escena==='Guardadas'?'Guardadas':escena==='Un filtro sin resultados'?'Guardadas':'Todas'
  let busca=escena==='Sin coincidencias'?'S-999':escena==='Buscar una solicitud'?'S-07':''
  let campana=escena.startsWith('La campana'), filtros=escena==='Elegir qué ver'
  let ficha=escena==='Aviso abierto'?'S-082':null, menu=escena==='Qué se puede hacer'?'S-082':null
  let vacio=escena==='Sin novedades'||escena==='Formularios apagado', apagado=escena==='Formularios apagado', falla=escena==='No se pudo cargar', parcial=escena==='Información parcial'||escena==='La campana, con una parte sin leer', retirado=escena==='Ya no se puede ver'
  if(retirado)novedades.shift()
  if(escena==='Un filtro sin resultados')novedades.forEach(a=>{a.guardada=false})

  const propias=()=>vacio||falla?[]:martin?novedades.filter(a=>a.n==='V-031'):novedades
  const sinLeer=()=>propias().filter(a=>!a.leida).length
  const espera=()=>martin&&!parcial?pendientes.length:0
  const sinAbrir=()=>espera()?pendientes.filter(p=>!p.leida).length:0
  const visibles=()=>propias().filter(a=>(filtro==='Todas'||filtro==='Sin leer'&&!a.leida||filtro==='Guardadas'&&a.guardada||filtro==='Aprobadas'&&a.ok||filtro==='Rechazadas'&&!a.ok)
    &&(!busca||texto(a).toLowerCase().includes(busca.toLowerCase())||a.form.toLowerCase().includes(busca.toLowerCase())))

  // En la compu la fecha va en su columna; en el celular, debajo del texto.
  const fechaBajo=a=>cel?'<small class="fecha">'+a.fecha+'</small>':'', fechaAl=a=>cel?'':a.fecha
  const cuadro=a=>'<span class="nt-ic '+(a.ok?'':'no')+'">'+ic(a.ok?'Si':'No')+'</span>'
  const nada=(i,t,p='',b='')=>'<div class="nt-nada"><span class="nt-ic">'+ic(i,23)+'</span><b>'+t+'</b>'+(p?'<p>'+p+'</p>':'')+b+'</div>'

  function filasNovedades(){
    if(falla)return nada('Alerta','No pudimos cargar tus avisos','Probá de nuevo en un rato.',boton('reintentar','Reintentar','nt-btn'))
    if(apagado)return nada('Bell','Formularios está apagado','Cuando lo prendan vuelven tus novedades. No se perdieron.')
    if(!propias().length)return nada('Bell','Todavía no tenés novedades','Cuando se apruebe o se rechace una solicitud tuya, la vas a encontrar acá durante 90 días.')
    const filas=visibles()
    const barra='<div class="nt-barra"><label class="buscar">'+ic('Search',17)+'<span class="sr">Buscar avisos</span><input placeholder="'+(cel?'Número o formulario':'Buscar por número o formulario')+'" value="'+esc(busca)+'" data-buscar></label>'
      +boton('filtros',ic('Filtro',17)+(cel?'<span class="sr">Filtros</span>':filtro==='Todas'?'Filtros':filtro),'nt-btn'+(filtro==='Todas'?'':' on'),'aria-haspopup="menu" aria-expanded="'+filtros+'"')+'</div>'
    if(!filas.length)return barra+nada('Search',busca?'No encontramos «'+esc(busca)+'»':{'Sin leer':'No tenés novedades sin leer',Aprobadas:'Ninguna aprobada',Rechazadas:'Ninguna rechazada',Guardadas:'No guardaste ninguna'}[filtro],busca?'Buscamos en lo que pasó en los últimos 90 días.':filtro==='Guardadas'?'Guardá una desde sus tres puntos.':'',boton('limpiar',busca?'Borrar la búsqueda':'Ver todas','nt-btn'))
    return barra+'<div class="cab"><span>Novedad</span><span>Fecha</span></div><ul>'+filas.map(a=>'<li class="nt-fila '+(a.leida?'':'nueva')+'">'
      +boton('abrir:'+a.n,cuadro(a)+'<span class="txt">'+titulo(a)+(a.leida?'':'<span class="sr">, sin leer</span>')+fechaBajo(a)+'</span><span class="meta">'+(a.guardada?'<span class="sr">Guardada</span>'+ic('Guardar',15):'')+(a.leida?'':'<i class="pto"></i>')+fechaAl(a)+'</span>','abrir')
      +boton('menu:'+a.n,ic('Puntos',19),'mas','aria-haspopup="menu" aria-expanded="'+(menu===a.n)+'" aria-label="Acciones de '+a.n+'"')+'</li>').join('')
      +'</ul><div class="pie"><span>Se borran a los 90 días</span>'+(filtro==='Todas'&&!busca&&!martin?boton('mas','Ver más novedades'):'')+'</div>'
  }
  function filasAtencion(){
    if(parcial)return nada('Alerta','No pudimos leer las aprobaciones','Puede haber solicitudes que esperan tu decisión.')
    if(!martin)return nada('Si','Nada espera una decisión tuya')
    return '<ul>'+pendientes.map((p,i)=>'<li class="nt-fila '+(p.leida?'':'nueva')+'">'+boton('ir:'+i,'<span class="nt-ic espera">'+ic('Clock')+'</span><span class="txt">'+p.t+fechaBajo(p)+'</span><span class="meta">'+(p.leida?'':'<i class="pto"></i>')+fechaAl(p)+'</span>','abrir')+'<span class="flecha">'+ic('Der',18)+'</span></li>').join('')
      +'</ul><div class="pie"><span>Se van solos cuando se resuelven</span></div>'
  }
  const acciones=a=>boton('ir-a:'+a.n,ic('Der')+'Abrir '+a.n)+boton('guardar:'+a.n,ic('Guardar')+(a.guardada?'Quitar de guardadas':'Guardar'))+(a.leida?'':boton('leer:'+a.n,ic('Check')+'Marcar como leída'))
  const opciones=()=>['Todas','Sin leer','Aprobadas','Rechazadas','Guardadas'].map(o=>boton('filtro:'+o,o+(filtro===o?'<span class="tilde">'+ic('Check',16)+'</span>':''),'','role="menuitemradio" aria-checked="'+(filtro===o)+'"')).join('')

  function verFicha(){
    const a=novedades.find(x=>x.n===ficha)
    return '<div class="velo" data-acc="cerrar"><section class="nt-ficha" role="dialog" aria-modal="true" aria-label="Aviso"><span class="asa"></span><header>Aviso'+boton('cerrar',ic('X',19),'mas','aria-label="Cerrar"')+'</header>'
      +'<div class="quees">'+cuadro(a)+'<span>'+texto(a)+'</span></div><dl>'
      +[['Formulario',a.form],['Fecha',a.fecha],['Se borra el',a.hasta+', aunque la guardes']].map(([k,v])=>'<div class="dato"><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('')
      +'</dl>'+(a.ok?'':'<p class="aparte">El motivo está en la solicitud.</p>')+'<footer>'+boton('guardar:'+a.n,ic('Guardar',17)+(a.guardada?'Quitar de guardadas':'Guardar'),'nt-btn')+boton('ir-a:'+a.n,'Abrir '+a.n,'nt-btn pri')+'</footer></section></div>'
  }
  function verCampana(){
    const mias=propias().filter(a=>!a.leida), porVer=espera()?pendientes.map((p,i)=>[p,i]).filter(([p])=>!p.leida):[], total=porVer.length+mias.length
    return '<section class="nt-lista" aria-label="Avisos"><h2>Avisos<span>'+total+'</span></h2>'
      +(parcial?'<div class="falto" role="status">'+ic('Alerta',18)+'<span>No pudimos leer las aprobaciones.</span>'+boton('reintentar','Reintentar')+'</div>':'')
      +(porVer.length?'<div class="grupo">Atención</div>'+porVer.map(([p,i])=>boton('ir:'+i,'<span class="nt-ic espera">'+ic('Clock')+'</span><span class="txt">'+p.t+'<small>'+p.fecha+'</small></span><i class="pto"></i>','av nueva')).join(''):'')
      +(mias.length?'<div class="grupo">Novedades</div>'+mias.map(a=>boton('abrir:'+a.n,cuadro(a)+'<span class="txt">'+titulo(a)+'<small>'+a.fecha+'</small></span><i class="pto"></i>','av nueva')).join(''):'')
      +boton('ver','Ver avisos','verlos')+'</section>'
  }

  function dibujar(){
    const total=sinAbrir()+sinLeer()
    const enAvisos=!campana
    const cartel=parcial?'<div class="nt-parcial" role="status">'+ic('Alerta',20)+'<div><b>Información parcial</b>No pudimos leer las aprobaciones. Lo demás está al día.</div>'+boton('reintentar','Reintentar','nt-btn')+'</div>'
      :retirado?'<div class="nt-parcial" role="status">'+ic('Alerta',20)+'<div><b>Ese aviso ya no está disponible</b>Lo sacamos de la lista.</div>'+boton('entendido','Entendido','nt-btn')+'</div>':''
    const n=sinLeer(), resumen=['Grupo Delta',...(falla||apagado?[]:n?[n+(n===1?' novedad sin leer':' novedades sin leer')]:espera()?[]:['Al día'])].join(' · ')
    const tabs='<div class="nt-vistas"><div class="nt-seg" role="group" aria-label="Qué avisos ver">'+[['atencion','Atención',espera(),'esperan'],['novedades','Novedades',sinLeer(),'sin leer']].map(([k,t,c,q])=>boton('tab:'+k,t+(c?'<small>'+c+'<span class="sr"> '+q+'</span></small>':''),'','aria-pressed="'+(tab===k)+'"')).join('')+'</div></div>'
    const caja='<section class="nt-caja">'+tabs+(tab==='novedades'?filasNovedades():filasAtencion())+'</section>'
    const nov=menu?novedades.find(a=>a.n===menu):null
    const banda=enAvisos?'<section class="nt-banda"><span class="sim">'+ic('Bell',23)+'</span><div><h1>Avisos</h1><p>'+resumen+'</p></div></section>'
      :'<section class="nt-banda"><span class="sim">'+ic('House',23)+'</span><div><h1>Hola, Martín</h1><p>Grupo Delta</p></div></section>'
    const hoja=(rotulo,t,dentro)=>'<div class="velo" data-acc="cerrar"><section class="hoja" role="dialog" aria-label="'+rotulo+'"><span class="asa"></span><h2>'+t+'</h2><div class="nt-menu" role="menu">'+dentro+'</div></section></div>'
    if(cel){
      root.innerHTML=marco({martin,cuerpo:cartel+caja,encima:(ficha?verFicha():'')+(nov?hoja('Acciones',titulo(nov),acciones(nov)):'')+(filtros?hoja('Elegir qué ver','Ver',opciones()):'')})
    }else{
      root.innerHTML=marco({martin,activo:enAvisos?'Avisos':'Inicio',migas:[enAvisos?'Avisos':'Inicio'],total,campana,cuerpo:enAvisos?cartel+banda+caja:banda,encima:(campana?verCampana():'')+(ficha?verFicha():'')})
      const ubicar=(ancla,html,ancho)=>{
        const r=ancla.getBoundingClientRect(), caja=document.createElement('div')
        caja.className='nt-menu';caja.role='menu';caja.innerHTML=html
        caja.style.left=Math.round(r.right-ancho)+'px';caja.style.top=Math.round(r.bottom+4)+'px'
        root.querySelector('.nt-app').append(caja)
      }
      if(nov)ubicar(root.querySelector('[data-acc="menu:'+nov.n+'"]'),acciones(nov),236)
      if(filtros)ubicar(root.querySelector('[data-acc="filtros"]'),opciones(),236)
    }
  }
  root.addEventListener('click',e=>{
    const el=e.target.closest('[data-acc]'); if(!el)return
    if(el.classList.contains('velo')&&e.target!==el)return
    const [acc,dato]=el.dataset.acc.split(':'), a=novedades.find(x=>x.n===dato)
    const habia=menu||filtros
    if(acc!=='menu')menu=null
    if(acc!=='filtros')filtros=false
    if(acc==='reintentar'&&campana){parcial=false;return dibujar()}
    if(acc==='tab'){tab=dato}
    else if(acc==='abrir'){a.leida=true;ficha=dato;campana=false}
    else if(acc==='menu'){menu=menu===dato?null:dato}
    else if(acc==='filtros'){filtros=!filtros}
    else if(acc==='filtro'){filtro=dato}
    else if(acc==='guardar'){a.guardada=!a.guardada}
    else if(acc==='leer'){a.leida=true}
    else if(acc==='limpiar'){busca='';filtro='Todas'}
    else if(acc==='campana'){campana=!campana}
    else if(acc==='ver'){campana=false;tab=espera()?'atencion':'novedades'}
    else if(acc==='cerrar'){ficha=null}
    else if(acc==='reintentar'){parcial=falla=false}
    else if(acc==='entendido'){retirado=false}
    else if(acc==='ir-a'){a.leida=true;ficha=null}
    else if(acc==='ir'){pendientes[+dato].leida=true}
    else if(!habia)return
    dibujar()
  })
  root.addEventListener('input',e=>{
    if(!e.target.matches('[data-buscar]'))return
    busca=e.target.value;dibujar()
    const campo=root.querySelector('[data-buscar]');campo?.focus();campo?.setSelectionRange(busca.length,busca.length)
  })
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(menu||filtros||ficha||campana)){menu=ficha=null;filtros=campana=false;dibujar()}})
  dibujar()
}

function avisameSiSeDemora(){
  const root=document.querySelector('#dc-root .sc-host #nt1')
  if(!root||root.dataset.escena.includes('{{'))return requestAnimationFrame(avisameSiSeDemora)
  const cel=root.dataset.cel==='si', escena=root.dataset.escena, {ic,boton,marco}=piezasNT(cel)
  document.documentElement.lang='es-AR'
  if(cel)root.classList.add('cel')
  const propios=[{t:'Solicitud S-094',f:'28/12/2026, 09:00'},{t:'Visita V-033',f:'29/12/2026, 11:30'}]
  let reglas=[{t:'Visita a cliente',f:'más de 1 día'}]
  if(escena==='En mis recordatorios')reglas.unshift({t:'Solicitud de compra',f:'más de 2 horas'})
  if(escena==='Dejaron de andar')reglas=[{t:'Solicitud de compra',f:'más de 2 horas',mal:'En pausa: estos avisos se apagaron en tu organización el 03/01/2027.',boton:'Reanudar'},{t:'Visita a cliente',f:'más de 1 día',mal:'No te podemos avisar: ya no ves esas solicitudes.'}]
  let [form,cuanto,unidad]=escena==='Ya la tenía'?['Visita a cliente','1','días']:['Solicitud de compra','2','horas']
  let tope=escena==='Llegó al tope', cambia=escena==='Cambiarla'?0:-1, menu=-1
  let dialogo=escena==='Avisarme si se demora'||escena==='Ya la tenía'||tope||cambia>=0, igual=escena==='Ya la tenía', quitar=escena==='Quitarla'?0:-1
  if(cambia>=0)[form,cuanto,unidad]=['Visita a cliente','1','días']
  const grupo=(t,b='')=>'<div class="cab grupo2"><span>'+t+'</span>'+b+'</div>'
  const puntos=(x,acc)=>{const i=acc.startsWith('cambiar:')?+acc.split(':')[1]:-1;return '<span class="ancla"><button type="button" class="mas" data-acc="'+(i<0?'nada':'menu:'+i)+'" aria-haspopup="menu" aria-expanded="'+(i>=0&&menu===i)+'" aria-label="Acciones de '+x.t+'">'+ic('Puntos',19)+'</button>'+(i>=0&&menu===i?'<div class="nt-menu" role="menu">'+(x.mal&&!x.boton?'':boton('cambiar:'+i,ic('Reloj')+'Cambiar','','role="menuitem"'))+boton('pedir:'+i,ic('X')+'Dejar de avisarme','','role="menuitem"')+'</div>':'')+'</span>'}
  const fila=(icono,x,acc)=>'<li class="nt-fila"><button type="button" class="abrir" data-acc="'+acc+'"><span class="nt-ic">'+ic(icono)+'</span><span class="txt">'+x.t+(cel&&x.f?'<small class="fecha">'+x.f+'</small>':'')+'</span><span class="meta">'+(cel?'':x.f)+'</span></button>'+puntos(x,acc)+'</li>'
  const parada=(x,i)=>'<li class="nt-fila"><span class="abrir"><span class="nt-ic espera">'+ic('Alerta')+'</span><span class="txt">Si una '+x.t+' pasa '+x.f.replace('más de ','')+'<small>'+x.mal+'</small></span></span>'+(x.boton?boton('reanudar:'+i,x.boton,'nt-btn chico'):'')+puntos(x,'cambiar:'+i)+'</li>'
  const campo=(t,v,ops)=>'<label class="campo"><span>'+t+'</span><span class="sel"><select data-campo="'+t+'">'+ops.map(o=>'<option'+(o===v?' selected':'')+'>'+o+'</option>').join('')+'</select>'+ic('Abajo',17)+'</span></label>'
  function verDialogo(){
    const n=cuanto==='1'?unidad.replace(/s$/,''):unidad
    return '<div class="velo" data-acc="cerrar"><section class="nt-ficha" role="dialog" aria-modal="true" aria-label="Avisarme si se demora"><span class="asa"></span><header>Avisarme si se demora'+boton('cerrar',ic('X',19),'mas','aria-label="Cerrar"')+'</header><div class="cuerpo">'
      +campo('Formulario',form,['Solicitud de compra','Visita a cliente'])
      +'<div class="par"><label class="campo"><span>Si pasa más de</span><input type="number" min="1" value="'+cuanto+'" data-campo="cuanto"></label>'+campo('Unidad',unidad,['horas','días'])+'</div>'
      +(tope?'<div class="nt-parcial" role="alert">'+ic('Alerta',20)+'<div><b>Llegaste a 20</b>Quitá una para agregar otra.</div></div>':igual?'<div class="nt-parcial" role="alert">'+ic('Alerta',20)+'<div><b>Ya la tenés</b>Te avisamos cuando una '+form+' pasa '+cuanto+' '+n+' sin que nadie la decida.</div></div>'
        :'<div class="resumen">'+ic('Bell',20)+'<div><b>Te avisamos por la campana</b>Cuando una '+form+' pase '+cuanto+' '+n+' sin que nadie la decida. Si la resuelven antes, no te llega nada.</div></div>'
        +(cambia>=0?'<p class="nota">Cuentan también la noche y el fin de semana. Las que ya esperan siguen con el plazo de antes.</p>':'<p class="nota">Cuentan también la noche y el fin de semana. Vale para las que lleguen desde ahora: hay 3 esperando y esas no cuentan. <button type="button" data-acc="nada">Ver las 3</button></p>'))
      +'</div><footer>'+boton('cerrar',tope?'Entendido':'Cancelar','nt-btn'+(tope?' pri':''))+(tope?'':igual?boton('cerrar','Verla','nt-btn pri'):boton('crear',cambia>=0?'Guardar':'Avisarme','nt-btn pri'))+'</footer></section></div>'
  }
  const verQuitar=()=>'<div class="velo" data-acc="cerrar"><section class="nt-ficha" role="alertdialog" aria-modal="true" aria-label="Dejar de avisarme"><span class="asa"></span><header>¿Dejar de avisarte?'+boton('cerrar',ic('X',19),'mas','aria-label="Cerrar"')+'</header><div class="cuerpo"><p>No te vamos a avisar más cuando una '+reglas[quitar].t+' pase '+reglas[quitar].f.replace('más de ','')+' sin que nadie la decida. Los avisos que ya te llegaron quedan.</p></div><footer>'+boton('cerrar','Cancelar','nt-btn')+boton('quitar','Dejar de avisarme','nt-btn pri')+'</footer></section></div>'
  function dibujar(){
    const agregar=boton('nueva',ic('Mas1',16)+'Agregar','agregar')
    const caja='<section class="nt-caja">'+grupo('Próximos')+'<ul>'+propios.map(x=>fila('Reloj',x,'nada')).join('')+'</ul>'
      +grupo('Si algo se demora',agregar)+'<ul>'+reglas.map((x,i)=>x.mal?parada(x,i):fila('Clock',{t:'Si una '+x.t+' pasa '+x.f.replace('más de ',''),f:''},'cambiar:'+i)).join('')+'</ul></section>'
    const banda='<section class="nt-banda"><span class="sim">'+ic('Reloj',23)+'</span><div><h1>Mis recordatorios</h1><p>Grupo Delta</p></div>'+boton('nada','Nuevo recordatorio','nt-btn arriba')+'</section>'
    root.innerHTML=marco({martin:true,migas:['Avisos','Mis recordatorios'],titulo:'Mis recordatorios',total:3,cuerpo:(cel?boton('nada',ic('Mas1',17)+'Nuevo recordatorio','nt-btn ancho'):banda)+caja,encima:(dialogo?verDialogo():'')+(quitar>=0?verQuitar():'')})
  }
  root.addEventListener('click',e=>{
    const el=e.target.closest('[data-acc]'); if(!el)return
    if(el.classList.contains('velo')&&e.target!==el)return
    const [acc,dato]=el.dataset.acc.split(':')
    if(acc!=='menu')menu=-1
    if(acc==='nueva'){dialogo=true;igual=tope=false;cambia=-1}
    else if(acc==='menu'){menu=menu===+dato?-1:+dato}
    else if(acc==='cambiar'){cambia=+dato;const [,n,u]=reglas[cambia].f.match(/(\d+) (\S+)/);form=reglas[cambia].t;cuanto=n;unidad=u.startsWith('hora')?'horas':'días';dialogo=true;igual=tope=false}
    else if(acc==='crear'){const f='más de '+cuanto+' '+(cuanto==='1'?unidad.replace(/s$/,''):unidad);if(reglas.some((r,i)=>i!==cambia&&r.t===form&&r.f===f))igual=true;else{if(cambia>=0)reglas[cambia]={t:form,f};else reglas.unshift({t:form,f});dialogo=false;cambia=-1}}
    else if(acc==='reanudar'){delete reglas[+dato].mal}
    else if(acc==='pedir'){quitar=+dato}
    else if(acc==='quitar'){reglas.splice(quitar,1);quitar=-1}
    else if(acc==='cerrar'){dialogo=igual=tope=false;quitar=cambia=-1}
    else if(acc!=='nada')return
    dibujar()
  })
  root.addEventListener('change',e=>{
    const k=e.target.dataset.campo; if(!k)return
    if(k==='Formulario')form=e.target.value;else if(k==='Unidad')unidad=e.target.value;else cuanto=String(Math.max(1,parseInt(e.target.value,10)||1))
    igual=false;dibujar()
  })
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&(dialogo||quitar>=0||menu>=0)){if(menu>=0)menu=-1;else{dialogo=igual=tope=false;quitar=cambia=-1}dibujar()}})
  dibujar()
}
