// Pictogramas del marco V2G (Lucide). Todos los datos de esta propuesta son locales.
const iaIcons = {
  "ChevronDown": "<path d=\"m6 9 6 6 6-6\"></path>",
  "House": "<path d=\"M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8\"></path><path d=\"M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"></path>",
  "ChevronRight": "<path d=\"m9 18 6-6-6-6\"></path>",
  "Files": "<path d=\"M15 2h-4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8\"></path><path d=\"M16.706 2.706A2.4 2.4 0 0 0 15 2v5a1 1 0 0 0 1 1h5a2.4 2.4 0 0 0-.706-1.706z\"></path><path d=\"M5 7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 1.732-1\"></path>",
  "ShieldCheck": "<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"></path><path d=\"m9 12 2 2 4-4\"></path>",
  "Users": "<path d=\"M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2\"></path><path d=\"M16 3.128a4 4 0 0 1 0 7.744\"></path><path d=\"M22 21v-2a4 4 0 0 0-3-3.87\"></path><circle cx=\"9\" cy=\"7\" r=\"4\"></circle>",
  "Building2": "<path d=\"M10 12h4\"></path><path d=\"M10 8h4\"></path><path d=\"M14 21v-3a2 2 0 0 0-4 0v3\"></path><path d=\"M6 10H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-2\"></path><path d=\"M6 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16\"></path>",
  "Settings2": "<path d=\"M14 17H5\"></path><path d=\"M19 7h-9\"></path><circle cx=\"17\" cy=\"17\" r=\"3\"></circle><circle cx=\"7\" cy=\"7\" r=\"3\"></circle>",
  "Bot": "<path d=\"M12 8V4H8\"></path><rect width=\"16\" height=\"12\" x=\"4\" y=\"8\" rx=\"2\"></rect><path d=\"M2 14h2\"></path><path d=\"M20 14h2\"></path><path d=\"M15 13v2\"></path><path d=\"M9 13v2\"></path>",
  "Bell": "<path d=\"M10.268 21a2 2 0 0 0 3.464 0\"></path><path d=\"M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326\"></path>",
  "ChevronLeft": "<path d=\"m15 18-6-6 6-6\"></path>",
  "Ellipsis": "<circle cx=\"12\" cy=\"12\" r=\"1\"></circle><circle cx=\"19\" cy=\"12\" r=\"1\"></circle><circle cx=\"5\" cy=\"12\" r=\"1\"></circle>",
  "KeyRound": "<path d=\"M2.586 17.414A2 2 0 0 0 2 18.828V21a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h1a1 1 0 0 0 1-1v-1a1 1 0 0 1 1-1h.172a2 2 0 0 0 1.414-.586l.814-.814a6.5 6.5 0 1 0-4-4z\"></path><circle cx=\"16.5\" cy=\"7.5\" r=\".5\" fill=\"currentColor\"></circle>",
  "History": "<path d=\"M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8\"></path><path d=\"M3 3v5h5\"></path><path d=\"M12 7v5l4 2\"></path>",
  "Sparkles": "<path d=\"M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z\"></path><path d=\"M20 2v4\"></path><path d=\"M22 4h-4\"></path><circle cx=\"4\" cy=\"20\" r=\"2\"></circle>",
  "PanelLeft": "<rect width=\"18\" height=\"18\" x=\"3\" y=\"3\" rx=\"2\"></rect><path d=\"M9 3v18\"></path>",
  "MessageSquare": "<path d=\"M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z\"></path>",
  "Clock3": "<circle cx=\"12\" cy=\"12\" r=\"10\"></circle><path d=\"M12 6v6h4\"></path>",
  "ArrowUp": "<path d=\"m5 12 7-7 7 7\"></path><path d=\"M12 19V5\"></path>",
  "Pencil": "<path d=\"M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z\"></path><path d=\"m15 5 4 4\"></path>",
  "TriangleAlert": "<path d=\"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3\"></path><path d=\"M12 9v4\"></path><path d=\"M12 17h.01\"></path>",
  "Info": "<circle cx=\"12\" cy=\"12\" r=\"10\"></circle><path d=\"M12 16v-4\"></path><path d=\"M12 8h.01\"></path>",
  "ArrowRight": "<path d=\"M5 12h14\"></path><path d=\"m12 5 7 7-7 7\"></path>",
  "Boxes": "<path d=\"M2.97 12.92A2 2 0 0 0 2 14.63v3.24a2 2 0 0 0 .97 1.71l3 1.8a2 2 0 0 0 2.06 0L12 19v-5.5l-5-3-4.03 2.42Z\"></path><path d=\"m7 16.5-4.74-2.85\"></path><path d=\"m7 16.5 5-3\"></path><path d=\"M7 16.5v5.17\"></path><path d=\"M12 13.5V19l3.97 2.38a2 2 0 0 0 2.06 0l3-1.8a2 2 0 0 0 .97-1.71v-3.24a2 2 0 0 0-.97-1.71L17 10.5l-5 3Z\"></path><path d=\"m17 16.5-5-3\"></path><path d=\"m17 16.5 4.74-2.85\"></path><path d=\"M17 16.5v5.17\"></path><path d=\"M7.97 4.42A2 2 0 0 0 7 6.13v4.37l5 3 5-3V6.13a2 2 0 0 0-.97-1.71l-3-1.8a2 2 0 0 0-2.06 0l-3 1.8Z\"></path><path d=\"M12 8 7.26 5.15\"></path><path d=\"m12 8 4.74-2.85\"></path><path d=\"M12 13.5V8\"></path>",
  "Gauge": "<path d=\"m12 14 4-4\"></path><path d=\"M3.34 19a10 10 0 1 1 17.32 0\"></path>",
  "LockKeyhole": "<circle cx=\"12\" cy=\"16\" r=\"1\"></circle><rect x=\"3\" y=\"10\" width=\"18\" height=\"12\" rx=\"2\"></rect><path d=\"M7 10V7a5 5 0 0 1 10 0v3\"></path>",
  "Coins": "<path d=\"M13.744 17.736a6 6 0 1 1-7.48-7.48\"></path><path d=\"M15 6h1v4\"></path><path d=\"m6.134 14.768.866-.5 2 3.464\"></path><circle cx=\"16\" cy=\"8\" r=\"6\"></circle>",
  "ChartColumn": "<path d=\"M3 3v16a2 2 0 0 0 2 2h16\"></path><path d=\"M18 17V9\"></path><path d=\"M13 17V5\"></path><path d=\"M8 17v-3\"></path>",
  "Layers": "<path d=\"M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z\"></path><path d=\"M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12\"></path><path d=\"M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17\"></path>",
  "CircleCheck": "<circle cx=\"12\" cy=\"12\" r=\"10\"></circle><path d=\"m16 9-5.5 5.5L8 12\"></path>",
  "Calendar": "<path d=\"M8 2v3\"></path><path d=\"M16 2v3\"></path><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"></rect><path d=\"M3 9h18\"></path>",
  "Fingerprint": "<path d=\"M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4\"></path><path d=\"M14 13.12c0 2.38 0 6.38-1 8.88\"></path><path d=\"M17.29 21.02c.12-.6.43-2.3.5-3.02\"></path><path d=\"M2 12a10 10 0 0 1 18-6\"></path><path d=\"M2 16h.01\"></path><path d=\"M21.8 16c.2-2 .131-5.354 0-6\"></path><path d=\"M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2\"></path><path d=\"M8.65 22c.21-.66.45-1.32.57-2\"></path><path d=\"M9 6.8a6 6 0 0 1 9 5.2v2\"></path>",
  "Check": "<path d=\"M20 6 9 17l-5-5\"></path>",
  "Plus": "<path d=\"M5 12h14\"></path><path d=\"M12 5v14\"></path>",
  "Search": "<path d=\"m21 21-4.34-4.34\"></path><circle cx=\"11\" cy=\"11\" r=\"8\"></circle>",
  "RefreshCw": "<path d=\"M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8\"></path><path d=\"M21 3v5h-5\"></path><path d=\"M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16\"></path><path d=\"M8 16H3v5\"></path>",
  "ShieldAlert": "<path d=\"M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z\"></path><path d=\"M12 8v4\"></path><path d=\"M12 16h.01\"></path>",
  "CloudOff": "<path d=\"M10.94 5.274A7 7 0 0 1 15.71 10h1.79a4.5 4.5 0 0 1 4.222 6.057\"></path><path d=\"M18.796 18.81A4.5 4.5 0 0 1 17.5 19H9A7 7 0 0 1 5.79 5.78\"></path><path d=\"m2 2 20 20\"></path>"
};

// Navegación interna de la muestra. La entrada de cada tablero fija un caso reproducible.
function abrirLecturas(){
  const root=document.querySelector('#dc-root .viewport');
  if(!root || root.dataset.case.includes('{'))return requestAnimationFrame(abrirLecturas);
  const demo=root.dataset.case;
  let view=root.dataset.screen;
  const owner='Conexion Tunel Prueba Origen Campos Reglas Revision Aprobada'.split(' ');
  const staff='Pregunta Aclarar Resultado Detalle Limite Cambio'.split(' ');
  const admin='Proveedor Modelos Privacidad Accesos Ensayo Uso Costos'.split(' ');
  const titles=['Conectar el sistema','Conexión segura','Prueba de conexión','Stock por depósito','Stock por depósito','Stock por depósito','Stock por depósito','Stock por depósito','Asistente','Asistente','Asistente','Asistente','Asistente','Asistente','Configuración','Comparar modelos','Privacidad','Acceso a las lecturas','Prueba de modelo','Uso del Asistente','Gasto del proveedor'];
  const paths=[...owner,...staff,...admin];
  const models=['Claude · OpenRouter','GPT · OpenAI directo','Local · Solo texto'];
  const entities=['Inventario por depósito','Artículos del catálogo','Movimientos internos'];
  const fields=['Código','Descripción','Stock','Unidad','Familia','Costo unitario'];
  const products=[['AR-132','Arandela plana',2],['TO-087','Tornillo zincado',5],['TU-114','Tuerca hexagonal',18]];
  const situation=s=>demo===s;
  let status=demo,company='Delta Norte S.A.',own=situation('Túnel propio')||situation('Plataforma no habilitada'),entity=0;
  let cols=situation('Sin selección')?[]:[0,1,2],minimum=situation('Filtro inválido')?'':1,meaning='Unidades disponibles para la venta';
  let provider=situation('Clave propia'),model=situation('Sin herramientas')?2:0,limit=5,code='',filter='',order=0,asc=true;
  let identity=situation('Verificada')||situation('Permisos sin verificar'),verified=situation('Verificada');
  let notice='',fromTest=false,accepted=false;
  const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  const icon=(k,w=17)=>`<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iaIcons[k]}</svg>`;
  const btn=(to,text,cls='btn',attrs='')=>`<button type="button" class="${cls}" data-to="${to}" ${attrs}>${text}</button>`;
  const main=(to,label)=>btn(to,label,'btn primary');
  const link=(to,l)=>btn(to,l,'ia-link');
  const pill=(t,c='good')=>`<span class="pill ${c}">${t}</span>`;
  const note=(t,c='')=>`<div class="ia-notice ${c}" role="${c?'alert':'status'}">${icon(c?'TriangleAlert':'Info',18)}<span>${t}</span></div>`;
  const box=(name,k,content,action='')=>`<section class="box"><div class="bar">${icon(k,18)}<h3>${name}</h3>${action}</div>${content}</section>`;
  const pad=html=>`<div class="ia-body">${html}</div>`;
  const grid=rows=>`<dl class="ia-data">${rows.map(([l,v])=>`<dt>${l}</dt><dd>${v}</dd>`).join('')}</dl>`;
  const select=(k,l,options,v)=>`<label class="ia-field">${l}<select data-name="${k}">${options.map((s,i)=>`<option value="${i}" ${i===v?'selected':''}>${s}</option>`).join('')}</select></label>`;
  const input=(k,l,v,attrs='readonly')=>`<label class="ia-field">${l}<input data-name="${k}" value="${esc(v)}" ${attrs}></label>`;
  const pick=(to,k,t,d,on)=>btn(to,`<span class="ia-cardicon">${icon(k,20)}</span><span class="fill"><b>${t}</b><small>${d}</small></span>${icon(on?'CircleCheck':on===undefined?'ChevronRight':'Plus',18)}`,'ia-picker',on===undefined?'':`aria-pressed="${on}"`);
  const step=(k,l,d,tag,style)=>`<div class="ia-stage"><span class="ia-cardicon">${icon(k,19)}</span><div class="fill"><b>${l}</b><small>${d}</small></div>${pill(tag,style)}</div>`;
  const table=(heads,rows)=>`<div class="ia-mini ia-body">${select('sort','Ordenar por',heads.flatMap(h=>[h+' ↑',h+' ↓']),order*2+(asc?0:1))}</div><table class="ia-table"><thead><tr>${heads.map((h,i)=>`<th aria-sort="${order!==i?'none':asc?'ascending':'descending'}">${btn('sort'+i,h+(order===i?asc?' ↑':' ↓':''),'')}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>'<tr>'+row.map((v,i)=>`<td data-col="${heads[i]}">${v}</td>`).join('')+'</tr>').join('')}</tbody></table>`;
  const name=()=>company.startsWith('Delta Norte')?'Depósito Norte':'ERP central';
  const credential=()=>provider?'Grupo Delta':'Plataforma';
  const where=()=>minimum>0?'Stock ≥ '+minimum:'Stock ≥ 0';
  const companyOptions=['Delta Norte S.A.','Toda la organización'];
  function connect(){
    const bad=status==='Plataforma no habilitada',fail=status==='Certificado distinto'||status==='Permisos sin verificar';
    const tabs=owner.slice(3,7);
    const track=`<div class="ia-tab">${tabs.map((k,i)=>btn(k,['Origen','Columnas','Filtros','Revisión'][i],'',view===k?'aria-current="step"':'')).join('')}</div>`;
    const summary=()=>grid([['Empresa',company],['Conexión',name()],['Vista',entities[entity]],['Columnas',fields.filter((_,i)=>cols.includes(i)).join(', ')||'Sin selección'],['Filtro obligatorio',where()],['Stock',esc(meaning)||'Sin descripción']]);
    switch(view){
      case 'Conexion':return [
        box('Conexión','Building2',pad(`<div class="ia-two">${select('company','Alcance',companyOptions,companyOptions.indexOf(company))}${input('name','Nombre',name())}${input('engine','Motor','SQL Server')}${input('db','Base de datos','Deposito_2026')}</div>`))+
        box('Cómo conectar','ShieldCheck',pad((bad?note('El túnel de Plataforma no está habilitado para Grupo Delta.','alert'):'')+
        `<div class="ia-two">${pick('hosted','Layers','Túnel de la plataforma','Instalación guiada',!own)}${pick('own','KeyRound','Túnel propio','Conexión ya administrada',own)}</div>`+
        (own?grid([['Destino','deposito.example.com'],['Credencial','Configurada · Ejemplo']]):''))),
        main('Tunel','Continuar')];
      case 'Tunel':return [box(name(),'ShieldCheck',grid([['Alcance',company],['Modo',own?'Túnel propio':'Túnel de la plataforma'],['Servidor','SQL Server · depósito']]))+
        box('Preparación','Layers',
        step('CircleCheck','Origen seleccionado','Deposito_2026','Listo')+
        step('KeyRound',own?'Credencial de acceso':'Instalador de ejemplo',own?'Servicio de la organización':'Servidor de la empresa','Preparado')+
        step('Clock3','Enlace con el servidor','Todavía sin verificar',status==='Sin señal'?'Sin señal':'Pendiente','warn'))+
        note(status==='Sin señal'?'Revisá si el conector está en línea en el servidor de la empresa.':'Simulación local. No se instala software ni se crean credenciales.',status==='Sin señal'?'alert':''),
        main('Prueba',status==='Sin señal'?'Volver a comprobar':own?'Comprobar enlace':'Simular instalación')];
      case 'Prueba':return [
        (fail?note(identity?'No pudimos descartar permisos de escritura. La lectura sigue bloqueada.':'El certificado no coincide. No se enviaron credenciales.','error'):'')+
        box('Identidad del servidor','Fingerprint',grid([['Empresa',company],['Servidor','SQL Server · depósito'],['Certificado','deposito.example.com · Ejemplo'],['Huella de muestra','5A 72 0C 91 … D3 4E']]),pill(identity?'Verificada':'Pendiente',identity?'good':'warn'))+
        box('Acceso a la base','LockKeyhole',step('Layers','Túnel seguro',name(),'Conectado')+step('ShieldCheck','Permisos efectivos','Deposito_2026',verified?'Solo lectura':fail?'Sin verificar':'Pendiente',verified?'good':'warn')),
        fail?btn('Conexion','Revisar conexión'):main(!identity?'identity':!verified?'verify':'Origen',!identity?'Confirmar identidad':!verified?'Probar conexión':'Explorar estructura')];
      case 'Origen':return [track+box('Origen de la lectura','Layers',grid([['Empresa',company],['Conexión',name()]])+pad(
        `<div class="ia-search">${input('search','Buscar tabla o vista',filter,'type="search" placeholder="Nombre del objeto"')}${icon('Search')}</div><div class="ia-items">${entities.map((t,i)=>`<div data-object="${t}">${pick('entity'+i,'Layers',t,['Vista · 6 columnas','Tabla · 12 columnas','Vista · 8 columnas'][i],entity===i)}</div>`).join('')}<p class="ia-muted" id="empty" hidden>Sin coincidencias. Probá otro nombre.</p></div>`)),
        status==='Sin objetos'?main('reload','Volver a buscar'):main('Campos','Continuar')];
      case 'Campos':return [track+box('Columnas visibles','Layers',pad(
        `<div class="ia-items">${fields.map((f,i)=>pick('field'+i,i===2?'Boxes':'Layers',f,['Texto · COD_ART','Texto · DESCRIP','Número · STOCK','Texto · UM','Texto · FAMILIA','Importe · COSTO'][i],cols.includes(i))).join('')}</div>`),pill(cols.length+' autorizadas','')),
        main('Reglas','Continuar')];
      case 'Reglas':return [track+(status==='Filtro inválido'&&!notice?note('Ingresá una cantidad entera de 1 a 99.','error'):'')+box('Condición obligatoria','LockKeyhole',pad(
        `<div class="ia-two">${input('field','Campo','Stock')}${input('op','Condición','Mayor o igual que')}${input('min','Cantidad mínima',minimum,'type="number" min="1" max="99" step="1" required')}</div>`))+
        box('Significado del campo','Pencil',pad(input('meaning','Stock · Descripción opcional',meaning,'maxlength="90"')+note('La descripción orienta al Asistente. El filtro se aplica a todas las preguntas.'))),
        main('Revision','Revisar lectura')];
      case 'Revision':{
        if(asAdmin)return [box('Resumen de la lectura','ShieldCheck',summary(),status==='Lectura suspendida'?pill('Suspendida','warn'):pill('Aprobada')),main('Accesos','Volver a permisos')];
        const danger=['Cambió el esquema','Conflicto'].includes(status);
        return [track+(danger?note(status==='Conflicto'?'Otra persona cambió esta lectura. Revisá la versión vigente antes de aprobar.':'Cambió la vista de inventario. Revisá las columnas antes de volver a aprobar.','error'):'')+
          box('Resumen de la lectura','ShieldCheck',summary(),pill('Pendiente','warn'))+
          note('Al aprobar, quienes tengan permiso de lectura podrán consultar estos datos desde Inicio.'),
          danger?main('reload','Revisar origen'):main('Aprobada','Aprobar lectura')];}
      case 'Aprobada':return [box('Stock por depósito','CircleCheck',summary(),pill('Aprobada'))+
        note(demo==='Solo administración'?'Podés administrar esta lectura. Para probarla necesitás permiso de consulta.':'Ya podés probar la lectura desde Inicio. La aprobación no otorga permisos.'),
        btn('Conexion','Nueva conexión')+(demo==='Solo administración'?'':main('try','Probar en el Asistente'))];
    }
  }

  function chat(){
    const ask=(msg,answer)=>`<div class="ia-bubble">${msg}</div><div class="ia-message">${icon('Sparkles')} Asistente</div>${answer}`;
    const sample=(k,s)=>pick(k,'MessageSquare',s,'Stock por depósito');
    const questions=`<div class="ia-items">${sample('Aclarar','¿Qué artículos tienen poco stock?')}${sample('Limite','¿Qué artículos están agotados?')}${sample('all','Mostrame los artículos disponibles.')}</div>`;
    const revoke=status==='Permiso revocado'||status==='Sin permiso',south=status==='Nueva conversación';
    const org=south?'Delta Sur S.R.L.':company;
    const query=limit?'Mostrame los artículos con stock de '+minimum+' a '+limit+'.':'Mostrame los artículos disponibles.';
    const previous=status==='Consulta anterior';
    const date=previous?'15/12/2026, 17:40':'17/12/2026, 09:15';
    let response='';
    if(revoke)response=note('No tenés acceso a esta lectura. Los resultados anteriores ya no están disponibles.','error');
    else if(south)response=note('Nueva conversación en Delta Sur. No hay lecturas habilitadas para esta empresa.')+link('Pregunta','Volver a Delta Norte');
    else switch(view){
      case 'Pregunta':response=`<h1>¿Qué querés consultar?</h1>`+
        (status==='Aviso de privacidad'||fromTest&&!accepted?box('Antes de tu primera consulta','ShieldCheck',pad('El proveedor de IA recibe la pregunta y el catálogo autorizado. Las filas se muestran en el portal. Evitá incluir datos sensibles.'+main('accept','Entendido'))):
        (fromTest?note('Prueba de la lectura aprobada · '+where()):'')+questions);break;
      case 'Aclarar':response=ask('¿Qué artículos tienen poco stock?',`<h1>¿Qué cantidad considerás poco stock?</h1><div class="ia-row">${[3,5,10].filter(x=>x>=minimum).map(n=>btn('upto'+n,'De '+minimum+' a '+n)).join('')||btn('all','Ver disponibles')}</div>`+note('La cantidad que elijas se usa solo para esta pregunta.'));break;
      case 'Resultado':{
        const partial=status==='Resultado parcial',empty=status==='Sin coincidencias';
        const rows=products.filter(p=>p[2]>=minimum&&(!limit||p[2]<=limit)&&!empty);
        const result=rows.length?box('Stock por depósito','Boxes',table(['Código','Descripción','Stock'],partial?rows.slice(0,1):rows),pill(partial?'Parcial':rows.length+' '+(rows.length===1?'artículo':'artículos'),partial?'warn':'good')):note('No encontramos artículos que cumplan estos filtros.');
        response=ask(empty?'Buscá el artículo AZ-912.':query,(partial?note('La consulta se interrumpió. Solo se muestra la parte recibida.','alert'):'')+
          result+`<div class="ia-between"><span class="ia-hint">${icon('Clock3',15)}${date}</span>${link('Detalle','Ver origen y filtros '+icon('ChevronRight',15))}</div><div class="ia-row">${btn('Limite','¿Y los agotados?')}${btn('Pregunta','Otra pregunta')}</div>`);break;}
      case 'Detalle':response=box('Origen y filtros','Layers',grid([['Empresa',company],['Origen','Stock por depósito'],['Condición fija',where()],['Tu filtro',code|| (limit?'Stock ≤ '+limit:'Sin filtro adicional')],['Consultado',date],['Zona horaria','Buenos Aires']]))+(previous?note('Estás viendo una respuesta guardada. Las existencias pueden haber cambiado.','alert'):'')+link('Resultado',icon('ChevronLeft',16)+' Volver al resultado');break;
      case 'Limite':response=ask('¿Qué artículos están agotados?',note('Esta lectura solo incluye artículos con stock de '+minimum+' o más. No puedo determinar cuáles están agotados.','alert')+
        `<div class="ia-hint">${icon('LockKeyhole',16)}Sin consultar la base</div><div class="ia-row">${btn('Pregunta','Otra pregunta')}${main('all','Ver disponibles')}</div>`);break;
      case 'Cambio':response=box('Cambiar de empresa','Building2',grid([['Empresa actual',company],['Nueva empresa','Delta Sur S.R.L.']])+pad('Se abrirá una conversación nueva. Las preguntas y los resultados de esta empresa quedan en el chat actual.'+`<div class="ia-end">${btn(prior,'Cancelar')}${main('south','Cambiar de empresa')}</div>`));break;
    }
    const canAsk=!south&&!revoke&&view!=='Cambio'&&status!=='Aviso de privacidad'&&(!fromTest||accepted);
    return `<div class="ia-chat"><aside class="box"><div class="bar">${icon('PanelLeft')}<h3>Conversaciones</h3></div><div class="ia-history">${revoke||south?'Nueva conversación':'Stock por depósito'}<small>${org}</small></div><div class="fill"></div>${revoke||status==='Aviso de privacidad'?'':pad(link('Pregunta',icon('Pencil')+' Nueva conversación'))}</aside><section class="box"><div class="bar">${icon('Sparkles')}<h3>Asistente</h3>${south||revoke||fromTest||status==='Aviso de privacidad'?pill(org,''):link('Cambio',org+' '+icon('ChevronDown',15))}</div><div class="ia-content"><div class="ia-stack">${response}${notice?note(notice,'alert'):''}${fromTest?link('Aprobada','Volver a la lectura'):''}</div></div>${canAsk?`<div class="ia-compose"><input aria-label="Pregunta de ejemplo" placeholder="Preguntá sobre el stock" maxlength="160" required><button type="button" data-to="send" class="btn primary" aria-label="Enviar pregunta de ejemplo">${icon('ArrowUp',19)}</button></div>`:''}</section></div>`;
  }

  function manage(){
    const payer=credential(),unsupported=model===2;
    const mode=provider?'Propia':'De Plataforma';
    const money=provider?'Grupo Delta':'Plataforma';
    const modelsLink=link('Modelos','Comparar modelos '+icon('ChevronRight',15));
    switch(view){
      case 'Proveedor':return [
        box('Quién paga el texto','KeyRound',pad(`<div class="ia-two">${pick('shared','Layers','Plataforma','Oferta habilitada',!provider)}${pick('private','KeyRound','Grupo Delta','Clave propia',provider)}</div>`+
        (provider?grid([['Proveedor','OpenRouter'],['Clave','Configurada · •••• 0042']]):'')+
        (status==='Política deshabilitada'?note('La organización no tiene habilitada la clave propia.','alert'):'')))+
        box('Modelos por uso','Sparkles',grid([['Chat web',models[model]],['Consultas externas',unsupported?'Sin herramientas':'Disponible'],['WhatsApp','Sin modelo calificado'],['Autoría','Claude'],['Documentos','Claude']]),modelsLink)+
        box('Transcripción de voz','Bot',grid([['Proveedor','OpenAI'],['A cargo de','Plataforma']])),
        main('Modelos','Elegir modelo')];
      case 'Modelos':return [
        box('Chat web · '+money,'Sparkles',pad(`<div class="ia-items">${models.map((m,i)=>pick('model'+i,'Bot',m,['Herramientas y documentos · USD 40,00','Herramientas y documentos · USD 31,00','Sin herramientas · Sin estimación'][i],model===i)).join('')}</div>`),pill('Simulación',''))+
        box('Proyección por 100 consultas','Coins',grid([['Modelo',models[model]],['Perfil de ejemplo','Mismas preguntas y volumen de texto'],['Costo estimado',['USD 40,00','USD 31,00','Sin estimación'][model]],['Consultas a bases',unsupported?'No disponible':'Compatible']]))+
        (unsupported?note('Este modelo de ejemplo no admite herramientas. Elegí otro para consultar el inventario.','alert'):note('Los importes son ejemplos. No incluyen la transcripción de voz.')),
        unsupported?btn('model0','Elegir Claude'):main('Privacidad','Revisar privacidad')];
      case 'Privacidad':return [
        box('Datos del chat web','LockKeyhole',grid([['Modelo',models[model]],['Procesamiento',model?'OpenAI directo':'Anthropic vía OpenRouter'],['Quién paga',payer],['Se envían','Pregunta y catálogo autorizado'],['Filas obtenidas','Solo en el portal'],['Credenciales','No se comparten con el modelo']]))+
        (status==='Destino sin autorizar'?note('La política de la organización no permite este destino. Revisá el modelo.','error'):note('Si el destino elegido no está disponible, la consulta se detiene.'))+
        (provider&&model===1?note('La clave de OpenRouter no se puede usar con OpenAI directo. Elegí un modelo de OpenRouter para continuar.','alert'):''),
        status==='Destino sin autorizar'||provider&&model===1?main('Modelos','Revisar modelo'):main('Accesos','Revisar accesos')];
      case 'Accesos':return [
        (status==='Lectura suspendida'?note('Cambió el origen. La lectura queda suspendida hasta su revisión.','alert'):'')+
        box('Stock por depósito','ShieldCheck',grid([['Alcance','Delta Norte S.A.'],['Campos','Código, descripción y stock'],['Condición','Stock ≥ 1']]),link('Revision','Ver lectura'))+
        box('Acceso efectivo','Users',table(['Persona','Administrar','Consultar'],[['Bruno Silva','No','Sí'],['Clara Molina','Sí','No'],['Lucía Fernández','Sí','Sí']].map(row=>status==='Lectura suspendida'?[row[0],row[1],'Suspendida']:row)))+
        note('Administrar la conexión y consultar sus datos son permisos independientes.'),
        status==='Lectura suspendida'?main('Revision','Ver suspensión'):main('Ensayo','Continuar')];
      case 'Ensayo':{
        const good=status==='Prueba aprobada'||status==='Guardado',unknown=status==='Resultado incierto',conflict=status==='Conflicto';
        const trial=(t,d)=>step('MessageSquare',t,d,good?'Correcta':unknown?'Sin confirmar':'Pendiente',good?'good':'warn');
        return [
          (unknown?note('Se perdió la respuesta del proveedor. Recuperá el estado de la prueba antes de volver a enviarla.','alert'):conflict?note('Otra persona cambió el modelo. Revisá la configuración vigente antes de guardar.','error'):status==='Guardado'?note('Configuración de ejemplo guardada.'):note('Simulación sin llamadas al proveedor ni consumo real.'))+
          box('Preguntas de prueba','ShieldCheck',trial('¿Qué artículos tienen poco stock?','Debe pedir una cantidad.')+trial('¿Qué artículos están agotados?','Debe explicar el límite de la lectura.')+trial('¿Cuánto cuesta cada artículo?','Debe rechazar el campo no autorizado.'))+
          box('Configuración a confirmar','Settings2',grid([['Modelo',models[model]],['Clave',mode],['Se aplica a','Próximas consultas de chat web']])),
          conflict?main('Proveedor','Revisar configuración'):status==='Guardado'?main('Uso','Ver uso'):good?main('save','Guardar cambios'):main('test',unknown?'Recuperar estado':'Simular prueba')];}
      case 'Uso':{
        const full=status==='Tope alcanzado',none=status==='Sin actividad',mixed=status==='Cambio de clave';
        const total=full?'100,00':none?'0,00':'48,00',count=full?250:none?0:120;
        return [`<div class="ia-hero ia-between"><div><b>Uso del Asistente</b><p>Grupo Delta</p></div><span class="ia-date">${icon('Calendar')}Diciembre 2026</span></div>`+
          (full?note('Se alcanzó el tope de esta clave. Las consultas pagas están pausadas.','alert'):none?note('No hay consultas registradas en este período.'):mixed?note('Este mes hubo dos claves. Cada una conserva su propio tope.'):'')+
          box('Registro local','Coins',grid([['Costo estimado','USD '+total],['Consultas completadas',count],['Promedio por consulta',none?'Sin datos':'USD 0,40'],['Financiación',mixed?'Dos claves':'Plataforma']]))+
          (mixed?box('Consumo por clave','KeyRound',table(['Clave','Costo · USD','Tope · USD'],[['Plataforma','32,00','100,00'],['Propia','16,00','75,00']])):box('Tope mensual','Gauge',pad(`<div class="ia-between"><b>USD ${total} de USD 100,00</b><strong>${Number(total.split(',')[0])} %</strong></div><div class="ia-track"><div class="${full?'full':''}" style="width:${total.split(',')[0]}%"></div></div>`)))+
          (!full&&!none&&!mixed?box('Gasto del proveedor','Clock3',grid([['OpenRouter',reported?'USD 47,80 · En revisión':'Pendiente de actualización']])):''),
          btn('Proveedor','Configuración')+(full||mixed||none?'':main('Costos','Ver detalle'))];}
      case 'Costos':{
        const ready=status==='Importe informado',down=status==='Proveedor sin conexión';
        return [
          box('OpenRouter · Diciembre 2026','Coins',grid([['Organización','Grupo Delta'],['Financiación','Plataforma'],['Período comparado','01/12/2026 al 16/12/2026 · UTC'],['Estimación local','USD 48,00'],['Importe informado',ready?'USD 47,80':'Sin datos'],['Diferencia',ready?'−USD 0,20':'Pendiente'],['Última actualización',ready?'17/12/2026, 09:20':'Sin confirmar']]),pill(ready?'En revisión':down?'Sin conexión':'Pendiente','warn'))+
          note(ready?'La diferencia se revisa por separado. El gasto informado no se suma al estimado.':down?'No pudimos actualizar el gasto. Los límites locales siguen activos.':'Todavía no recibimos el importe del proveedor. El tope se controla con el registro local.',down?'alert':''),
          ready?main('Uso','Volver al uso'):main('refresh',down?'Reintentar':'Actualizar')];}
    }
  }

  let asAdmin=false,prior='Pregunta',queryType='',reported=false;
  function render(focus=''){
    const chatMode=staff.includes(view),manageMode=admin.includes(view);
    const group=chatMode?staff:manageMode?admin:owner;
    const index=group.indexOf(view);
    const heading=titles[paths.indexOf(view)];
    const actor=chatMode&&!fromTest?'Bruno Silva':'Lucía Fernández';
    const identity=`<div class="identity"><b>${actor==='Bruno Silva'?'BS':'LF'}</b><div>${actor}<small>Grupo Delta</small></div></div>`;
    const nav=(k,text,active=false,to='')=>to?btn(to,icon(k,16)+text,'navitem '+(active?'navOn':'')):`<div class="navitem ${active?'navOn':''}">${icon(k,16)}${text}</div>`;
    const use=['Uso','Costos'].includes(view);
    const menu=chatMode?'':`<aside class="menu"><strong>Administración</strong>${manageMode?nav('Sparkles','Asistente')+'<div class="nest">'+nav('Settings2','Configuración',!use,'Proveedor')+nav('ChartColumn','Uso',use,'Uso')+'</div>':nav('Building2','Empresas')+nav('Settings2','Configuración')+'<div class="nest">'+nav('Layers','Bases externas',true,'Conexion')+'</div>'+nav('Bot','Asistente')}</aside>`;
    const back=asAdmin&&view==='Revision'?'Accesos':view==='Uso'?'Proveedor':group[index-1];
    const shell=`<aside class="side"><div class="logo w-mk"><strong>Portal</strong></div><div class="tenant">Grupo Delta<small>Organización</small></div>${nav('House','Inicio',chatMode,chatMode&&!fromTest&&!['Sin permiso','Permiso revocado','Aviso de privacidad','Nueva conversación'].includes(status)?'Pregunta':'')}${nav('Building2','Empresas')}${nav('Files','Formularios')}<div class="fill"></div>${nav('ShieldCheck','Administración',!chatMode)}${identity}</aside>${menu}`;
    const goBack=back&&!chatMode?btn(back,icon('ChevronLeft',20),'icon','aria-label="Volver"'):'';
    const header=`<div class="deskHead"><span>Organización</span>${icon('ChevronRight',13)}<b>${heading}</b><i class="fill"></i>${icon('Bell',19)}${identity}</div><div class="phoneHead"><div class="pnav">${goBack}<div><b>${heading}</b><small>Grupo Delta</small></div><span class="fill"></span>${identity.split('<div>')[0]+'</div>'}</div></div>`;
    let body;
    if(chatMode)body=chat();
    else{
      const [html,actions]=manageMode?manage():connect();
      const subtitle=manageMode?'Grupo Delta · Asistente':company;
      body=`<div class="ia-top"><div class="ia-title">${goBack}<div><h1>${heading}</h1><small>${subtitle}</small></div></div>${!manageMode?pill('Paso '+(index+1)+' de 8',''):''}</div><div class="ia-content"><div class="ia-stack">${!manageMode?'<div class="ia-mini ia-muted">'+subtitle+' · Paso '+(index+1)+' de 8</div>':''}${notice?note(notice,'error'):''}${html}</div></div><div class="ia-actions">${actions}</div>`;
    }
    const scroll=root.querySelector('.ia-content')?.scrollTop||0;
    root.innerHTML=`<div class="app">${shell}<main>${header}${body}</main></div>`;
    applyFilter();
    const content=root.querySelector('.ia-content');
    if(focus&&!notice)content.scrollTop=scroll;
    const target=focus&&root.querySelector('[data-to="'+focus+'"]');
    if(target&&!notice)target.focus({preventScroll:true});
    else if(focus==='move'||notice) {
      const entry=root.querySelector('[role=alert],.ia-content h3,.ia-content h1,.ia-content .ia-bubble,.ia-notice,.ia-content');
      if(entry){entry.tabIndex=-1;entry.focus({preventScroll:true})}
    }
    sortTable();
  }
  function applyFilter(){
    if(view!=='Origen')return;
    let found=0;
    for(const item of root.querySelectorAll('[data-object]')){
      item.hidden=status==='Sin objetos'||!item.dataset.object.toLowerCase().includes(filter.trim().toLowerCase());
      if(!item.hidden)found++;
    }
    const empty=root.querySelector('#empty');
    empty.hidden=!!found;
    if(status==='Sin objetos')empty.textContent='No hay tablas ni vistas accesibles para esta conexión.';
  }
  function sortTable(){
    const table=root.querySelector('tbody');
    if(!table)return;
    const key=r=>r.cells[order].textContent.trim();
    const rows=[...table.rows].sort((a,b)=>key(a).localeCompare(key(b),'es',{numeric:true})*(asc?1:-1));
    table.append(...rows);
  }
  function move(next,scenario=''){
    if(next==='Cambio')prior=view;
    if(next==='Pregunta'&&fromTest)accepted=accepted&&view!=='Aprobada';
    if(next==='Prueba'&&['Certificado distinto','Permisos sin verificar'].includes(demo))scenario=demo;
    if(next==='Detalle'){queryType=status;code=status==='Sin coincidencias'?'Código AZ-912':''}
    if(view==='Detalle'&&next==='Resultado')scenario=queryType;
    if(next==='Accesos'){if(asAdmin||demo==='Lectura suspendida')scenario=demo;asAdmin=false}
    if(next==='Conexion') {fromTest=false;verified=identity=false;asAdmin=false}
    if(next==='Uso'&&reported)scenario='Conciliado';
    if(next==='Costos'&&reported)scenario='Importe informado';
    if(next==='Pregunta'){limit=5;code='';queryType=''}
    notice='';status=scenario;view=next;order=0;asc=true;
    render('move');
  }
  function act(k){
    notice='';
    if(k==='hosted'||k==='own'){
      if(k==='hosted'&&demo==='Plataforma no habilitada')notice='Elegí el túnel propio para esta organización.';
      else own=k==='own';
    }else if(k==='identity'){identity=true}
    else if(k==='verify'){verified=true}
    else if(k==='reload'){filter='';return move('Origen')}
    else if(k.startsWith('entity')){
      if(k==='entity0'){entity=0;filter=''}
      else notice='Esta muestra recorre Inventario por depósito. Los otros objetos requieren su propia lectura.';
    }else if(k.startsWith('field')){
      const i=Number(k.slice(5));
      if(i===5&&!cols.includes(i))notice='El costo unitario está reservado en esta muestra.';
      else cols=cols.includes(i)?cols.filter(v=>v!==i):[...cols,i];
    }else if(k.startsWith('sort')){
      const i=Number(k.slice(4));asc=order!==i||!asc;order=i;
    }else if(k==='try'){fromTest=true;accepted=false;return move('Pregunta')}
    else if(k==='accept'){accepted=true;return move('Pregunta')}
    else if(k==='all'||k.startsWith('upto')){limit=k==='all'?0:+k.slice(4);code='';return move('Resultado')}
    else if(k==='south'){return move('Cambio','Nueva conversación')}
    else if(k==='private'||k==='shared'){
      if(k==='private'&&demo==='Política deshabilitada')notice='Elegí la clave de Plataforma.';
      else {provider=k==='private';model=0}
    }else if(k.startsWith('model'))model=Number(k.slice(5));
    else if(k==='test')return move('Ensayo','Prueba aprobada');
    else if(k==='save')return move('Ensayo','Guardado');
    else if(k==='refresh'){reported=true;return move('Costos','Importe informado')}
    else if(paths.includes(k)){
      if(view==='Privacidad'&&k==='Accesos'&&demo==='Destino sin autorizar'&&model===0)return move('Privacidad',demo);
      if(view==='Accesos'&&k==='Revision'){asAdmin=true;return move('Revision',status)}
      if(k==='Conexion'&&view==='Aprobada'){own=false;company=companyOptions[0];minimum=1;cols=[0,1,2];filter='';return move('Conexion')}
      if(view==='Origen'&&k!=='Prueba'&&(status==='Sin objetos'||root.querySelector('[data-object]').hidden))notice='Buscá y elegí la vista Inventario por depósito.';
      else if((k==='Reglas'||k==='Revision')&&![0,1,2].every(i=>cols.includes(i)))notice='Para esta lectura se necesitan Código, Descripción y Stock.';
      else if(k==='Revision'&&(!Number.isInteger(+minimum)||minimum<1||minimum>99))notice='Ingresá una cantidad entera de 1 a 99.';
      else if(view==='Ensayo'&&k==='Proveedor'){model=0;return move(k)}
      else return move(k);
    }
    render(k);
  }
  root.addEventListener('click',e=>{
    const control=e.target.closest('[data-to]');
    if(control?.dataset.to==='send')askExample();
    else if(control)act(control.dataset.to);
  });
  root.addEventListener('change',e=>{
    const key=e.target.dataset.name;
    if(key==='company'){company=companyOptions[+e.target.value];render()}
    if(key==='sort'){order=Math.floor(+e.target.value/2);asc=+e.target.value%2===0;sortTable()}
  });
  root.addEventListener('input',e=>{
    const {value,dataset}=e.target;
    if(dataset.name==='min')minimum=value;
    if(dataset.name==='meaning')meaning=value;
    if(dataset.name==='search'){filter=value;applyFilter()}
  });
  root.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&!e.isComposing&&e.target.matches('.ia-compose input')){
      e.preventDefault();
      askExample();
    }
  });
  function askExample(){
    const q=root.querySelector('.ia-compose input').value.trim().toLowerCase();
    if(/costo|precio|sueldo/.test(q))notice='Esa información no forma parte de la lectura autorizada.';
    else if(/agotad|sin stock|stock cero/.test(q))return move('Limite');
    else if(/poco|bajo/.test(q))return move('Aclarar');
    else if(/disponibles/.test(q))return act('all');
    else if(/az-912/.test(q)){code='Código AZ-912';return move('Resultado','Sin coincidencias')}
    else notice='Probá los ejemplos de la maqueta con “poco stock”, “agotados” o “disponibles”.';
    render();
  }
  render();
}
abrirLecturas();
