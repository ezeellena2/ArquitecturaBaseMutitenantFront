// Maquetas del Estudio. El estado y los datos ficticios viven únicamente en el tablero.
function traspaso(){
  const $=s=>document.querySelector(s), root=$('#dc-root .sc-host #t22')
  if(!root||root.dataset.view.includes('{{'))return requestAnimationFrame(traspaso)
  const {page:p,prefix,view:initial}=root.dataset, en=root.dataset.language==='English'
  const pop=$('#popup'), snack=$('#snack'), t=s=>String(s).split('|')[en?1:0]??String(s)
  document.documentElement.lang=en?'en':'es-AR'
  let v=initial, folder='Ventas', selected='Todas', previous='Menú', groupOpen=v!=='Grupo plegado', drawer=p!=='CM3',timer
  const readonly=p==='CM5', edit=!readonly&&initial!=='Solo catálogos', catalogs=['Catálogos','Carpetas del catálogo','Solo catálogos'].includes(initial)
  const names=['Pedido de materiales','Visita a cliente','Solicitud de compra','Control de entrega'], marked=new Set(['Pedido de materiales'])
  const folders=p==='CM2'?['Ventas','Visitas']:['Compras','Ventas','Visitas'], assignment=new Set(['Ventas'])
  let chosenIcon='Bandeja', moving='Al menú, como carpeta propia', name='Compras', returnTo=''

  const at=(...x)=>x.includes(v), is=(...x)=>x.includes(p)
  const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
  const ic=i=>i?'<svg aria-hidden="true" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"><use href="#i'+i+'"/></svg>':''
  const b=(a,s,c='btn',i='')=>'<button class="'+c+'" data-act="'+a+'">'+ic(i)+t(s)+'</button>'
  const ok=(a,s='Guardar cambios|Save changes')=>b(a,s,'btn primary')
  const ib=(a,i,s)=>'<button class="ib" aria-label="'+t(s)+'" title="'+t(s)+'" data-act="'+a+'">'+ic(i)+'</button>'
  const off=(label,why)=>'<button class="btn" aria-disabled="true" aria-description="'+t(why)+'" data-why="'+t(why)+'" title="'+t(why)+'">'+t(label)+'</button>'
  const link=(id,s,c='link',i='')=>'<a class="'+c+'" href="'+prefix+id+'.dc.html">'+ic(i)+t(s)+'</a>'
  const tag=(s,c='done')=>'<span class="tag '+c+'">'+t(s)+'</span>'
  const wrap=(c,...x)=>'<div class="'+c+'">'+x.join('')+'</div>'
  const stack=(...x)=>wrap('stack',...x), row=(...x)=>wrap('row',...x), acts=(...x)=>wrap('actions',...x)
  const grid=(...x)=>wrap('pad grid',...x)
  const box=(s,x,h='')=>wrap('box',s?wrap('cap','<h2>'+t(s)+'</h2>',h):'',x)
  const facts=(...pairs)=>'<dl>'+pairs.map(([k,x])=>'<dt>'+t(k)+'</dt><dd>'+t(x)+'</dd>').join('')+'</dl>'
  const field=(s,x,kind='text')=>'<label>'+t(s)+'<input type="'+kind+'" value="'+esc(t(x))+'"></label>'
  const pick=(s,items,chosen)=> {
    const choices=items.map(([label,state])=>[t(label),state||''])
    const selected=choices.find(([_,state])=>state===chosen)||choices[0]
    return wrap('choice','<span>'+t(s)+'</span>','<button type="button" class="selector" data-choices="'+esc(JSON.stringify(choices))+'" aria-haspopup="listbox" aria-expanded="false" aria-label="'+esc(t(s)+' · '+selected[0])+'"><span>'+esc(selected[0])+'</span>'+ic('ChevronDown')+'</button>')
  }
  function sheet(anchor,label,content,select=false){
    document.querySelector('.options')?.remove()
    const layer=document.createElement('div')
    layer.className='options'+(select?' select-list':' menu-list')
    layer.popover='auto'
    layer.innerHTML=wrap('option-head', '<b class="grow">'+esc(label)+'</b>',ib('close-list','X','Cerrar|Close'))+
      '<div role="'+(select?'listbox':'menu')+'" aria-label="'+esc(label)+'">'+content+'</div>'
    if(!select){
      layer.querySelectorAll('[role=menu] button,[role=menu] a').forEach(item=>item.setAttribute('role','menuitem'))
      anchor.setAttribute('aria-haspopup','menu')
    }
    ;(pop.open?pop:document.body).append(layer)
    anchor.setAttribute('aria-expanded','true')
    const choices=[...layer.querySelectorAll('[role] button, [role] a')]
    layer.addEventListener('toggle',()=>{
      if(!layer.matches(':popover-open')){
        anchor.setAttribute('aria-expanded','false')
        layer.remove()
        if(!document.activeElement||document.activeElement===document.body)anchor.focus({preventScroll:true})
      }
    })
    layer.addEventListener('keydown',e=>{
      const offset=choices.indexOf(document.activeElement)
      if(e.key==='Escape'){e.preventDefault();layer.hidePopover();anchor.focus();return}
      if(['ArrowUp','ArrowDown','Home','End'].includes(e.key)){
        e.preventDefault()
        const i=e.key==='Home'?0:e.key==='End'?choices.length-1:(offset+(e.key==='ArrowUp'?-1:1)+choices.length)%choices.length
        choices[i]?.focus()
      }
      if(e.key==='Tab')layer.hidePopover()
    })
    layer.addEventListener('click',e=>{
      const option=e.target.closest('button,a')
      if(!option)return
      if(option.dataset.why){explain(option);e.stopPropagation();return}
      layer.hidePopover()
      if(option.dataset.act==='close-list'){e.stopPropagation();anchor.focus();return}
      if(select){
        e.stopPropagation()
        const target=option.dataset.value
        if(anchor.querySelector('span'))anchor.querySelector('span').textContent=option.innerText.trim()
        anchor.setAttribute('aria-label',label+' · '+option.innerText.trim())
        anchor.focus()
        if(target)choose(target)
      }
    })
    layer.showPopover()
    if(innerWidth>=768){
      const r=anchor.getBoundingClientRect()
      layer.style.width=Math.min(innerWidth-24,Math.max(select?r.width:0,244))+'px'
      layer.style.left=Math.max(12,Math.min(innerWidth-layer.offsetWidth-12,select?r.left:r.right-layer.offsetWidth))+'px'
      layer.style.top=Math.max(8,r.bottom+layer.offsetHeight+8>innerHeight?r.top-layer.offsetHeight-5:r.bottom+5)+'px'
    }
    ;(choices.find(x=>x.ariaSelected==='true')||choices[0])?.focus({preventScroll:true})
  }
  function explain(btn){
    const parent=btn.closest('.options,dialog')||document.body
    parent.querySelector('.reason')?.remove()
    const hint=document.createElement('span')
    hint.className='reason';hint.role='status';hint.textContent=btn.dataset.why;parent.append(hint)
    const r=btn.getBoundingClientRect()
    hint.style.left=Math.max(8,Math.min(innerWidth-hint.offsetWidth-8,r.x))+'px'
    hint.style.top=Math.max(8,r.y-hint.offsetHeight-6)+'px'
    setTimeout(()=>hint.remove(),3800)
  }
  document.addEventListener('focusin',e=>{if(e.target.matches('[data-why]'))explain(e.target)})
  document.addEventListener('pointerover',e=>{const h=e.target.closest('[data-why]');if(h&&!h.contains(e.relatedTarget))explain(h)})
  const note=(s,action='',kind='warn')=>wrap('notice '+kind,ic(kind==='good'?'CircleCheck':'CircleAlert'),wrap('grow',t(s)),action)
  const empty=(s,action='',icon='Inbox')=>wrap('empty',ic(icon),'<h2>'+t(s)+'</h2>',action)
  const info=(s)=>'<button class="ib" data-why="'+t(s)+'" aria-label="'+t('Más información|More information')+'">'+ic('Info')+'</button>'
  const close=ib('close','X','Cerrar|Close'),cancel=b('close','Cancelar|Cancel')
  function say(x){clearTimeout(timer);snack.textContent=t(x);snack.hidden=false;timer=setTimeout(()=>snack.hidden=true,3400)}
  function modal(s,x,buttons='',cls=''){
    pop.className=cls
    pop.innerHTML=stack(row('<h2 class="grow" id="popupTitle">'+t(s)+'</h2>',close),x,buttons?acts(buttons):'')
    if(!pop.open)pop.showModal()
    pop.scrollTop=0
  }
  const icons={Edificio:'Building2',Personas:'Users',Documentos:'Files',Bandeja:'Inbox',Mensajes:'MessageCircle',Envíos:'Send',Inicio:'House',Calendario:'Clock',Fotos:'Camera',Archivos:'Paperclip',Avisos:'Bell',Configuración:'Settings'}
  const check=(label,set,extra='',cls='')=>'<label class="colcheck '+cls+'"><input type="checkbox" data-mark="'+esc(label)+'" '+(set.has(label)?'checked':'')+'>'+esc(label)+extra+'</label>'
  const nav=(act,label,icon,active=false)=>b(act,'<span>'+label+'</span>','w-ln'+(active?' on':''),icon).replace('<button','<button title="'+label+'"')
  const dots=(k,label)=>ib(k,'EllipsisVertical','Acciones de '+label)
  const add=nav('Agregar formularios','Agregar formularios','Plus')
  function draw(){
    document.querySelector('.options')?.remove()
    if(pop.open)pop.close()
    snack.hidden=true
    const long=at('Datos largos'),list=is('CM3')||at('Catálogos','Formularios','Solo catálogos','Carpetas del catálogo','Carpetas del formulario','Filtro de carpeta')
    const onlyCat=at('Catálogos','Carpetas del catálogo','Solo catálogos')||catalogs&& !at('Formularios')
    const none=at('Sin permiso','Sin acceso','Módulo apagado','Cargando','Error','Sin carpetas','Límite de solicitudes')
    const newItem=at('Carpeta vacía','Agregar formularios','Conflicto','Guardada')
    const label=newItem?name:long?'Ventas y seguimiento de clientes del interior':folder
    const folderMenu=none?'':(readonly||!newItem&&!folders.includes('Compras')?'':nav('Compras',esc(name),'Inbox',newItem||folder==='Compras'))+nav('Ventas',long?label:'Ventas','Building2',!newItem&&folder==='Ventas'&&!list)
    const rail=wrap('row rail',nav('Inicio','Inicio','House'),ib('compact','ChevronsLeft','Contraer menú'))
    const side=wrap('w-sb',wrap('w-mk','Portal'),wrap('org','<b>Grupo Delta</b><small>Organización</small>'),rail,readonly?'':nav('Formularios','Gestión de formularios','Files',list),nav('Inicio','WhatsApp','MessageCircle'),folderMenu,edit&&(!none||at('Sin carpetas'))?nav('Nueva carpeta','Nueva carpeta','Plus'):'',wrap('grow'),readonly?'':nav('Inicio','Administración','Settings'),wrap('row who','<span class="avatar">L</span>Lucía Fernández'))
    const group=wrap('folder-group',row(b('fold','Visitas','grow',groupOpen?'ChevronDown':'ChevronRight'),edit?dots('sub','Visitas'):''),groupOpen?at('Subcarpeta vacía')?add:nav('open','Visita a cliente','Files'):'')
    const tree=wrap('branch',wrap('pc',ic(newItem?icons[chosenIcon]:folder==='Compras'?'Inbox':'Building2'),wrap('grow',esc(label)),edit?dots('folder',esc(label)):''),at('Solo con catálogos')?nav('Catálogos','Ver sus 2 catálogos','Files'):newItem?at('Guardada')?[...marked].map(x=>nav('open',x,'Files')).join(''):wrap('pad','Todavía no hay formularios en «'+esc(name)+'»'):nav('open',folder==='Compras'?'Solicitud de compra':'Pedido de materiales','Files')+(folder==='Ventas'?group:''),edit?add:'')
    const panel=list||none?'':wrap('w-panel',tree)
    const title=list?onlyCat?'Catálogos':'Formularios':readonly?at('Solo lectura')?'Respuestas':'Completar formulario':'Inicio'
    const top=wrap('w-tb',ib('drawer','Menu','Menú'),wrap('grow',title==='Inicio'?'Inicio':'Inicio　/　'+title),ic('Bell'),'<span class="avatar">L</span>','Lucía Fernández')
    const heading=wrap('w-bnd','<h1>'+title+'</h1>')+wrap('band ap-bar mobile',ib('drawer','Menu','Menú'),wrap('grow','<h1>'+title+'</h1><small>Grupo Delta</small>'),'<span class="avatar">L</span>')
    const items=onlyCat?['Motivos de visita','Localidades']:names
    const rows=items.filter((x,i)=>selected==='Todas'||i===['Ventas','Visitas','Compras','Sin carpeta'].indexOf(selected))
    const rowset=rows.map(x=>wrap('folder-item',ic('Files'),wrap('grow','<b>'+x+'</b><br><small>'+ (x===names[3]?'Borrador':onlyCat?'Local':'Publicado')+'</small>'),readonly?'':dots('item',x))).join('')
    const results=stack(wrap('row paper tools','<label class="find row grow">'+ic('Search')+'<input type="search" placeholder="Buscar" aria-label="Buscar"></label>',b('filter',selected==='Todas'?'Carpeta':selected,'chip','ChevronDown')),wrap('box',at('Sin resultados')||!rows.length?empty('Sin resultados',b('clear','Limpiar filtros')):rowset))
    const home=box('Accesos recientes',wrap('pad stack',row(ic('Files'),wrap('grow','<b>Pedido de materiales</b><br><small>Grupo Delta</small>'),b('open',readonly?at('Solo lectura')?'Ver respuestas':'Completar':'Diseñar'))))
    const unavailable=at('Cargando')?'':at('Error','Límite de solicitudes')?note(at('Error')?'No se pudieron leer las carpetas.':'Esperá unos segundos antes de volver a intentar.',b('Menú','Reintentar'),'bad'):at('Sin carpetas')?empty('Todavía no hay carpetas',b('Nueva carpeta','Nueva carpeta')):empty('Contenido no disponible')
    const main=wrap('work',top,heading,'<main class="content">'+(none?unavailable:list?results:home)+'</main>')
    const mobile=drawer&&!list&&!none?wrap('mobile curtain',wrap('folder-drawer',row(wrap('grow','<b>Grupo Delta</b><br><small>Lucía Fernández</small>'),ib('drawer','X','Cerrar menú')),nav('Inicio','Inicio','House'),readonly?'':nav('Formularios','Gestión de formularios','Files'),nav('Inicio','WhatsApp','MessageCircle'),readonly||newItem||!folders.includes('Compras')||folder==='Compras'?'':nav('Compras','Compras','Inbox'),tree,edit?nav('Nueva carpeta','Nueva carpeta','Plus'):'',readonly?'':nav('Inicio','Administración','Settings'))):''
    root.innerHTML=side+panel+main+mobile
    root.classList.toggle('narrow',at('Menú contraído'))
    const button=k=>[...root.querySelectorAll('[data-act]')].find(x=>x.dataset.act===k&&x.offsetWidth)
    if(at('Filtro de carpeta'))menu(button('filter'))
    if(at('Menú de carpeta','Menú de subcarpeta'))menu(button(at('Menú de carpeta')?'folder':'sub'))
    if(at('Nueva carpeta','Nombre repetido','Editar','Nueva subcarpeta')){
      const sub=at('Nueva subcarpeta'),editing=at('Editar')
      modal(sub?'Nueva subcarpeta':editing?'Editar carpeta':'Nueva carpeta',stack(sub?facts(['Carpeta','Ventas']):'',field('Nombre *',editing||at('Nombre repetido')?'Ventas':sub?'Presupuestos':name),at('Nombre repetido')?note('Ya hay una carpeta con ese nombre.','','bad'):'',sub?'':row(ic(icons[chosenIcon]),pick('Ícono',Object.keys(icons).map(x=>[x,'icon'+x]),'icon'+chosenIcon))),cancel+ok('create',editing?'Guardar':'Crear carpeta'))
    }
    if(at('Agregar formularios','Conflicto')){
      modal('Formularios de «'+esc(name)+'»',stack(at('Conflicto')?note('La carpeta cambió. Conservamos tu selección.',b('Agregar formularios','Volver a leer')):'','<label class="row find">'+ic('Search')+'<input type="search" aria-label="Buscar" placeholder="Buscar"></label>',...names.map(x=>check(x,marked,x===names[3]?tag('Borrador','wait'):''))),cancel+(at('Conflicto')?off('Guardar','Volvé a leer la lista.'):ok('Guardada','Guardar')))
    }
    if(at('Carpetas del formulario','Carpetas del catálogo','Solo catálogos')){
      modal('Carpetas de «'+esc(item||items[0])+'»',stack(...folders.map(x=>check(x,assignment,'',x==='Visitas'?'nested':'')),edit?b('createMore','Nueva carpeta','link','Plus'):''),cancel+ok('saved','Guardar'))
    }
    if(at('Mover','Conflicto al mover'))modal('Mover «Visitas»',stack(at('Conflicto al mover')?note('La ubicación cambió.',b('Mover','Volver a leer')):'',pick('Destino',['Al menú, como carpeta propia','Adentro de «Compras»'].map(x=>[x,'move'+x]),'move'+moving)),cancel+(at('Mover')?ok('moved','Mover'):off('Mover','Volvé a leer el destino.')))
    if(at('Borrar'))modal('¿Borrar «'+(subMenu?'Visitas':'Ventas')+'»?',stack(facts(['Subcarpetas',subMenu?'0':'1'],['Formularios vinculados',subMenu?'1':'2'],['Catálogos vinculados',subMenu?'0':'2']),note('Los formularios y catálogos se conservan. Se quitan los vínculos a la carpeta.')),cancel+b('removed','Borrar carpeta','btn danger'))
    document.body.dataset.ready=p
  }
  let item='', subMenu=at('Menú de subcarpeta')
  function menu(el){
    if(!el)return
    const k=el.dataset.act
    if(k==='filter')return sheet(el,'Carpeta',['Todas','Sin carpeta',...folders].map(x=>'<button role="option" aria-selected="'+(selected===x)+'" data-value="filter'+esc(x)+'">'+(selected===x?ic('Check'):'')+(x==='Visitas'?'　':'')+esc(x)+'</button>').join(''),true)
    if(k==='item'){
      item=el.closest('.folder-item').querySelector('b').innerText
      return sheet(el,item,b(catalogs||v==='Catálogos'?'Carpetas del catálogo':'Carpetas del formulario','Carpetas…','menu-action','Files'))
    }
    subMenu=k==='sub'
    const blocked=!subMenu&&folder==='Ventas'&&!at('Carpeta vacía')
    sheet(el,subMenu?'Visitas':folder,b('Editar','Editar…','menu-action','Pencil')+(subMenu?b('Agregar formularios','Agregar formularios…','menu-action','Plus'):b('Nueva subcarpeta','Nueva subcarpeta…','menu-action','Plus'))+(blocked?off('Mover a…','Tiene subcarpetas. No puede ir adentro de otra.'):b('Mover','Mover a…','menu-action','ArrowLeft'))+'<hr>'+b('Borrar','Borrar','menu-action danger','Trash2'))
  }
  function go(next){previous=v;v=next;draw()}
  function choose(target){
    if(target.startsWith('filter')){selected=target.slice(6);go(catalogs||v==='Catálogos'?'Catálogos':'Formularios')}
    if(target.startsWith('move'))moving=target.slice(4)
    if(target.startsWith('icon')){chosenIcon=target.slice(4);pop.querySelector('.row .choice')?.previousElementSibling?.remove();const field=pop.querySelector('.choice');field.insertAdjacentHTML('beforebegin',ic(icons[chosenIcon]))}
  }
  function back(){
    if(returnTo){const next=returnTo;returnTo='';return go(next)}
    if(at('Carpetas del catálogo','Solo catálogos','Carpetas del formulario'))return go(catalogs||at('Carpetas del catálogo')?'Catálogos':'Formularios')
    go(is('CM3')?'Formularios':at('Agregar formularios','Conflicto')?'Carpeta vacía':'Menú')
  }
  pop.addEventListener('cancel',e=>{e.preventDefault();back()})
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!pop.open&&!document.querySelector('.options')&&drawer){drawer=false;draw()}})
  document.addEventListener('input',e=>{
    const el=e.target
    if(el.type==='search')for(const node of el.closest('dialog,main').querySelectorAll('.folder-item,.colcheck'))node.hidden=!node.textContent.toLowerCase().includes(el.value.toLowerCase())
    if(el.dataset.mark){const set=at('Agregar formularios','Conflicto')?marked:assignment;el.checked?set.add(el.dataset.mark):set.delete(el.dataset.mark)}
  })
  document.addEventListener('click',e=>{
    const el=e.target.closest('button')
    if(!el)return
    if(el.dataset.choices){
      const options=JSON.parse(el.dataset.choices)
      sheet(el,el.parentElement.firstElementChild.textContent,options.map(([label,state])=>{
        const selected=el.querySelector('span').textContent===label
        return '<button role="option" data-value="'+esc(state)+'" aria-selected="'+selected+'">'+esc(label)+(selected?ic('Check'):'')+'</button>'
      }).join(''),true)
      return
    }
    if(el.dataset.why){explain(el);return}
    const k=el.dataset.act
    if(!k)return
    if(['folder','sub','item','filter'].includes(k))return menu(el)
    if(k==='close')return back()
    if(k==='compact')return root.classList.toggle('narrow')
    if(k==='drawer'){if(innerWidth>=768)return root.classList.toggle('narrow');drawer=!drawer;return draw()}
    if(k==='fold'){groupOpen=!groupOpen;return draw()}
    if(k==='createMore'){returnTo=v;return go('Nueva carpeta')}
    if(k==='create'){
      const x=pop.querySelector('input').value.trim().replaceAll('|',' ')
      if(!x)return say('Ingresá un nombre.')
      if(!at('Editar')&&folders.some(y=>y.toLowerCase()===x.toLowerCase()))return go('Nombre repetido')
      if(at('Editar','Nueva subcarpeta')){go('Menú');return say('Cambios guardados')}
      name=x;drawer=true
      if(!folders.includes(name))folders.push(name)
      if(returnTo){assignment.add(name);return back()}
      return go('Carpeta vacía')
    }
    if(k==='open'){drawer=false;return modal(el.closest('.branch')?el.textContent:'Pedido de materiales',facts(['Organización','Grupo Delta'],['Acceso',readonly?at('Solo lectura')?'Ver respuestas':'Completar':'Diseñar']),b('close','Volver'))}
    if(k==='Inicio'){drawer=false;return go('Menú')}
    if(k==='Ventas'||k==='Compras'){folder=k;drawer=true;return go('Menú')}
    if(k==='saved'){back();return say('Carpetas guardadas')}
    if(k==='removed'||k==='moved'){go('Menú');return say(k==='removed'?'Carpeta borrada. El contenido se conservó.':'Carpeta movida')}
    if(k==='clear'){selected='Todas';return go(catalogs?'Catálogos':'Formularios')}
    go(k)
  })
  draw()
}
