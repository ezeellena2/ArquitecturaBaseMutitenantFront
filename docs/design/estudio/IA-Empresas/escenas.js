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
  const owner='Conexion Tunel Prueba Origen Campos Reglas Revision Aprobada Estructura Conocimiento Alcance Definicion DatosIA'.split(' ');
  const staff='Pregunta Aclarar Resultado Detalle Limite Cambio Corregir Clientes Proponer Productos Dialogo'.split(' ');
  const admin='Proveedor Modelos Privacidad Accesos Ensayo Uso Costos Claves Evaluacion Plataforma'.split(' ');
  const titles=['Conectar el sistema','Conexión segura','Prueba de conexión','Stock por depósito','Stock por depósito','Stock por depósito','Stock por depósito','Stock por depósito','Cambios en el origen','Revisar definición','Datos por empresa','Cliente activo','Privacidad de la lectura','Asistente','Asistente','Asistente','Asistente','Asistente','Asistente','Asistente','Asistente','Asistente','Asistente','Asistente','Configuración','Comparar modelos','Privacidad','Acceso a las lecturas','Prueba de modelo','Uso del Asistente','Gasto del proveedor','Clave propia','Calidad y costo','Saldo de Plataforma'];
  const paths=[...owner,...staff,...admin];
  const models=['Claude · OpenRouter','GPT · OpenAI directo','Local · Solo texto'];
  const entities=['Inventario por depósito','Artículos del catálogo','Movimientos internos'];
  const fields=['Código','Descripción','Stock','Unidad','Familia','Costo unitario'];
  const products=[['AR-132','Arandela plana',2],['TO-087','Tornillo zincado',5],['TU-114','Tuerca hexagonal',18]];
  const tabs=owner.slice(3,7);
  const situation=s=>demo===s;
  let status=demo,company='Delta Norte S.A.',own=situation('Túnel propio')||situation('Plataforma no habilitada'),entity=0;
  let cols=situation('Sin selección')?[]:[0,1,2],minimum=situation('Filtro inválido')?'':1,meaning='Unidades disponibles para la venta';
  let provider=situation('Clave propia'),model=situation('Sin herramientas')?2:0,limit=5,code='',filter='',order=0,asc=true;
  let identity=situation('Verificada')||situation('Permisos sin verificar'),verified=situation('Verificada');
  let notice='',fromTest=false,accepted=false;
  const strictLabel='Privacidad estricta',chatLabel='Conversacional';
  const destinationChanged=situation('Destino modificado');
  let orgChat=!situation(strictLabel),shareFields=orgChat&&!destinationChanged&&['Aprobada','Revision','DatosIA','Conocimiento','Accesos'].includes(view)?[0,1,2]:[];
  let askMore=false,showSource=false,dialogCase=demo,sharingDraft=null;
  const modeName=()=>orgChat?chatLabel:strictLabel;
  const resetShare=()=>{shareFields=[]};
  const sharing=()=>!orgChat?strictLabel+' · Sin resultados al modelo':shareFields.length?chatLabel+' · '+fields.filter((_,i)=>shareFields.includes(i)).join(', '):'Falta autorizar campos para el modelo';
  let lastStep=Math.max(0,tabs.indexOf(view)),dirty=situation('Cambios sin guardar'),exit=situation('Cambios sin guardar')?'Conexion':'',invalidObject=situation('Objeto no disponible');
  let blocked=['Cambió el esquema','Conflicto'].includes(demo)&&view==='Revision'?demo:'';
  let changed=false,definition='Stock entre 1 y 3 unidades',review='',historical=situation('Consulta anterior'),page=0;
  let previousCase='',pending=situation('Resultado incierto'),billing=view==='Uso'?demo:'',keyState=situation('Clave revocada')?'revoked':'';
  let suggested=false,modelRejected=situation('Falta un filtro');
  const usageOnly=situation('Solo consumo');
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
  const [north,shared]=companyOptions,southName='Delta Sur S.R.L.';
  if(view==='Alcance'||situation('Base compartida'))company=shared;
  let northId=1,southId=situation('Falta una empresa')?0:situation('Código repetido')?1:2;
  let partition=situation('Sin partición')?0:1,validated=view!=='Alcance'&&company===shared&&view!=='Conexion';
  let common=situation('Datos comunes'),otherCompany=situation('Delta Sur');
  let decision=situation('Publicada')||situation('Activo aprobado')?'Publicada':situation('Descartada')?'Descartada':'';
  let submitted=situation('Pendiente de revisión'),singleUse=situation('Solo esta pregunta'),showPreview=false;
  let stateCode=0,proposedCode=0,accessSouth=false,commonApproved=false;
  const companyNow=()=>otherCompany?southName:north;
  const policy=()=>company===shared?'Por empresa · Campo EmpresaId':'Base exclusiva de '+north;
  const scopeError=()=>!partition?'Falta un campo verificable. La lectura sigue bloqueada.':!northId||!southId?'Completá el vínculo de cada empresa. Nunca se asignan filas sin código.':northId===southId?'El mismo código no puede representar a dos empresas.':'';
  const scopeSummary=()=>company===shared?[['Separación',policy()],['Delta Norte','Código '+northId],['Delta Sur','Código '+southId]]:[['Separación',policy()]];
  const dbName=()=>company===shared?'GrupoDelta_ERP':'Deposito_2026';
  function connect(){
    const bad=status==='Plataforma no habilitada',fail=status==='Certificado distinto'||status==='Permisos sin verificar';

    const track=`<nav class="ia-tab" aria-label="Pasos de la lectura">${tabs.map((k,i)=>btn(k,['Origen','Columnas','Filtros','Revisión'][i],'',view===k?'aria-current="step"':i>lastStep+1?'aria-disabled="true"':'')).join('')}</nav>`;
    const summary=()=>grid([['Alcance',company],['Conexión',name()],['Vista',entities[entity]],...scopeSummary(),['Columnas',fields.filter((_,i)=>cols.includes(i)).join(', ')||'Sin selección'],['Filtro obligatorio',where()],['Datos para la IA',sharing()],['Stock',esc(meaning)||'Sin descripción']]);
    if(exit)return [box('Cambios sin guardar','Pencil',pad('Si salís ahora se pierden los cambios de esta lectura.')),btn('discard','Descartar y salir')+main('stay','Seguir editando')];
    switch(view){
      case 'Conexion':return [
        box('Conexión','Building2',pad(`<div class="ia-two">${select('company','Alcance',companyOptions,companyOptions.indexOf(company))}${input('name','Nombre',name())}${input('engine','Motor','SQL Server')}${input('db','Base de datos',dbName())}</div>`))+
        box('Cómo conectar','ShieldCheck',pad((bad?note('El túnel de Plataforma no está habilitado para Grupo Delta.','alert'):'')+
        `<div class="ia-two">${pick('hosted','Layers','Túnel de la plataforma','Instalación guiada',!own)}${pick('own','KeyRound','Túnel propio','Conexión ya administrada',own)}</div>`+
        (company===companyOptions[1]?note('Base compartida. Elegí para cada tabla si contiene datos comunes o separados por empresa. Cada lectura requiere autorización.','alert'):'')+
        (own?grid([['Destino','deposito.example.com'],['Credencial','Configurada · Ejemplo']]):''))),
        main('Tunel','Continuar')];
      case 'Tunel':return [box(name(),'ShieldCheck',grid([['Alcance',company],['Modo',own?'Túnel propio':'Túnel de la plataforma'],['Servidor','SQL Server · depósito'],['Alternativa local','DAB junto a la base · En evaluación']]))+
        box('Preparación','Layers',
        step('CircleCheck','Origen seleccionado',dbName(),'Listo')+
        step('KeyRound',own?'Credencial de acceso':'Instalador de ejemplo',own?'Servicio de la organización':'Servidor de la empresa','Preparado')+
        step('Clock3','Enlace con el servidor','Todavía sin verificar',status==='Sin señal'?'Sin señal':'Pendiente','warn'))+
        note(status==='Sin señal'?'Revisá si el conector está en línea en el servidor de la empresa.':'Simulación local. No se instala software ni se crean credenciales.',status==='Sin señal'?'alert':''),
        main('Prueba',status==='Sin señal'?'Volver a comprobar':own?'Comprobar enlace':'Simular instalación')];
      case 'Prueba':return [
        (fail?note(identity?'No pudimos descartar permisos de escritura. La lectura sigue bloqueada.':'El certificado no coincide. No se enviaron credenciales.','error'):'')+
        box('Identidad del servidor','Fingerprint',grid([['Empresa',company],['Servidor','SQL Server · depósito'],['Certificado','deposito.example.com · Ejemplo'],['Huella de muestra','5A 72 0C 91 … D3 4E']]),pill(identity?'Verificada':'Pendiente',identity?'good':'warn'))+
        box('Acceso a la base','LockKeyhole',step('Layers','Túnel seguro',name(),'Conectado')+step('ShieldCheck','Permisos efectivos',dbName(),verified?'Solo lectura':fail?'Sin verificar':'Pendiente',verified?'good':'warn')),
        fail?btn('Conexion','Revisar conexión'):main(!identity?'identity':!verified?'verify':'Origen',!identity?'Confirmar identidad':!verified?'Probar conexión':'Explorar estructura')];
      case 'Origen':return [track+(invalidObject?note('Este objeto requiere otra lectura. Seleccioná Inventario por depósito para continuar.','alert'):'')+box('Origen de la lectura','Layers',grid([['Empresa',company],['Conexión',name()]])+pad(
        `<div class="ia-search">${input('search','Buscar tabla o vista',filter,'type="search" placeholder="Nombre del objeto"')}${icon('Search')}</div><div class="ia-items">${entities.map((t,i)=>`<div data-object="${t}">${pick('entity'+i,'Layers',t,[company===shared?'Vista · 6 columnas y clave de empresa':'Vista · 6 columnas','Tabla · 12 columnas','Vista · 8 columnas'][i],!invalidObject&&entity===i)}</div>`).join('')}<p class="ia-muted" id="empty" hidden>Sin coincidencias. Probá otro nombre.</p></div>`)),
        status==='Sin objetos'?main('reload','Volver a buscar'):main('Campos','Continuar')];
      case 'Campos':return [track+(changed?note('Esquema actualizado. Confirmá Stock de nuevo. El campo nuevo queda excluido.'):'')+box('Columnas visibles','Layers',pad(
        `<div class="ia-items">${fields.map((f,i)=>pick('field'+i,i===2?'Boxes':'Layers',f,['Texto · COD_ART','Texto · DESCRIP',changed?'Entero · STOCK':'Número · STOCK','Texto · UM','Texto · FAMILIA','Importe · COSTO'][i],cols.includes(i))).join('')}</div>`),pill(cols.length+' autorizadas','')),
        company===shared?main('Alcance','Revisar separación'):main('Reglas','Continuar')];
      case 'Alcance':{
        const warning=scopeError(),codes=['Sin vincular','1','2'];
        return [box('ERP central','Layers',pad(select('objectScope','Tabla o vista',['Inventario por depósito','Catálogo de productos'],common?1:0))+
          (common?grid([['Uso',commonApproved?'Datos comunes · Aprobado':'Datos comunes · En revisión'],['Columnas','Código y descripción'],['Acceso','Solo con permiso de consulta']]):grid([['Uso','Filas por empresa'],['Otras filas','Sin acceso']])) ,pill(common?'Común':'Separada',''))+
          (common?note(commonApproved?'Catálogo disponible para ambas empresas con permiso de consulta. El inventario conserva su filtro.':'Revisá que el catálogo solo contenga información común a Norte y Sur. No incluye existencias, clientes ni precios.',''):
          box('Separar las filas','ShieldCheck',pad(select('partition','Campo de empresa',['Sin campo verificado','EmpresaId · Entero'],partition)+
          `<div class="ia-two">${select('northId','Delta Norte S.A.',codes,northId)}${select('southId','Delta Sur S.R.L.',codes,southId)}</div>`+
          (warning?note(warning,'error'):note('El sistema aplica el código de la empresa activa antes de listar o contar. La IA no puede cambiarlo.'))))),
          common?btn('inventory','Volver al inventario')+(commonApproved?'':main('approveCommon','Aprobar datos comunes')):btn('Campos','Columnas')+btn('validateScope','Verificar y seguir','btn primary',warning?'disabled':'')];}
      case 'Reglas':return [track+(company===shared?box('Datos por empresa','Building2',grid(scopeSummary()),link('Alcance','Revisar')):'')+(status==='Filtro inválido'&&!notice?note('Ingresá una cantidad entera de 1 a 99.','error'):'')+box('Restricción de este inventario','LockKeyhole',pad(
        `<div class="ia-two">${input('field','Campo','Stock')}${input('op','Condición','Mayor o igual que')}${input('min','Cantidad mínima',minimum,'type="number" min="1" max="99" step="1" required')}</div>`))+
        box('Significado del campo','Pencil',pad(input('meaning','Stock · Descripción opcional',meaning,'maxlength="90"')+note('El mínimo ya rige para este inventario. Otras tablas pueden consultarse sin cargar filtros de negocio.'))),
        main('Revision','Revisar lectura')];
      case 'DatosIA':{
        const allowed=cols.filter(i=>i!==5);
        return [box('Stock por depósito','LockKeyhole',grid([['Alcance',company],['Destino','Anthropic vía OpenRouter']]))+
          (destinationChanged?note('Cambió el destino. La aprobación anterior ya no vale. Revisá los campos.','alert'):'')+
          box('Modalidad de Grupo Delta','ShieldCheck',pad(orgChat?'El modelo puede consultar de nuevo en esta lectura. Elegí qué resultados puede recibir.':'Solo se envían la pregunta y la estructura autorizada. Los resultados se muestran en el portal.'),pill(modeName(),''))+
          (orgChat?box('Campos para el modelo','Layers',pad(allowed.map(i=>pick('shareField'+i,'Layers',fields[i],shareFields.includes(i)?'Autorizado':'Solo en el portal',shareFields.includes(i))).join('')+
            note('Autorizar estos campos no publica una herramienta para clientes externos.'))):''),
          btn('Revision','Cancelar')+btn('confirmSharing','Confirmar para revisión','btn primary',orgChat&&!shareFields.length?'disabled':'')];}
      case 'Revision':{
        if(status==='Comparar')return [box('Otra versión guardada','Pencil',grid([['Tu borrador',where()],['Versión vigente','Stock ≥ 2'],['Empresa',company]]))+note('Revisá la definición vigente y volvé a aprobar. Podés conservar tu borrador para compararlo.'),btn('Revision','Volver')+main('current','Usar la vigente')];
        if(asAdmin)return [box('Resumen de la lectura','ShieldCheck',summary(),status==='Lectura suspendida'?pill('Suspendida','warn'):pill('Aprobada')),main('Accesos','Volver a permisos')];
        const danger=blocked;
        return [track+(danger?note(blocked==='Conflicto'?'Otra persona cambió esta lectura. Revisá la versión vigente antes de aprobar.':'Cambió la vista de inventario. Revisá las columnas antes de volver a aprobar.','error'):'')+
          box('Resumen de la lectura','ShieldCheck',summary(),pill('Pendiente','warn'))+
          (danger?'':link('DatosIA','Revisar qué recibe la IA '+icon('ChevronRight',16)))+
          note('Al aprobar, quienes tengan permiso de lectura podrán consultar estos datos desde Inicio.'),
          orgChat&&!shareFields.length&&!danger?main('DatosIA','Autorizar campos'):danger?main(blocked==='Conflicto'?'compare':'Estructura',blocked==='Conflicto'?'Comparar versiones':'Revisar origen'):main('Aprobada',company===shared?'Aprobar con separación por empresa':'Aprobar lectura')];}
      case 'Estructura':return [box('Lectura suspendida','Layers',grid([['Empresa',company],['Origen',name()],['Versión','3 → 4'],['Stock',status==='Campo eliminado'?'Eliminado · Falta reemplazo':'Número → Entero'],['Precio de lista','Nuevo · Excluido']]),pill('Sin acceso','warn'))+
        note('La definición anterior queda en pausa. Revisá las columnas y los filtros antes de aprobar de nuevo.','alert'),
        status==='Campo eliminado'?main('Conexion','Revisar conexión'):main('schema','Revalidar origen')];
      case 'Definicion':{
        const stale=status==='Versión anterior';
        const approved=decision==='Publicada';
        return [box('Cliente activo','MessageSquare',grid([['Propuesta de','Bruno Silva'],['Empresa',north],['Origen','ERP central · Clientes'],['Lectura','Clientes autorizados · v3'],['Condición propuesta','Estado = A']]),pill(decision||'Pendiente',approved?'good':'warn'))+
          (stale?note('Cambió el origen. La propuesta anterior ya no se puede aprobar.','alert'):decision?
          note(approved?'Versión 4 publicada en Norte. Se aplica a preguntas nuevas de quienes ya pueden consultar Clientes.':'La propuesta se descartó. Las próximas preguntas siguen pidiendo una aclaración.'):
          box('Significado en Norte','Pencil',pad(select('stateCode','Condición que se va a publicar',['Estado = A','Estado = V'],stateCode)+
          note('Revisá el código con la empresa. Esta definición no cambia los permisos ni se aplica a Delta Sur.'))))+
          (showPreview?box('Próxima pregunta · Clientes activos','Users',grid([['Delta Norte',approved?(stateCode?'Estado = V · 8 clientes':'Estado = A · 31 clientes'):'Pide aclaración'],['Delta Sur','Pide aclaración']]),pill('Simulación','')):''),
          stale?main('dismiss','Descartar propuesta'):decision?main('preview',showPreview?'Ocultar comparación':'Comparar empresas'):btn('dismiss','Descartar')+main('approveTerm','Aprobar en Norte')];}
      case 'Conocimiento':return [box('Poco stock','MessageSquare',grid([['Empresa',north],['Conexión',name()],['Lectura','Stock por depósito · v3'],['Condición fija',where()],['Regla propuesta','Stock ≤ 3 · Solo con el mínimo vigente']]),pill(review||'Propuesta',review?'good':'warn'))+
        (review?note(review==='Descartada'?'No cambió la definición vigente.':'Versión 4. Se usará en preguntas nuevas de esta lectura en Delta Norte.'):
        box('Definición propuesta','Pencil',pad(input('definition','Significado para esta lectura',definition,'maxlength="90"')+note('Solo se comparte la definición, sin filas ni conversaciones. Los permisos y la condición fija se mantienen.'))))+
        (status==='Versión anterior'?note('La lectura cambió. Volvé a revisar antes de aceptar.','alert'):''),
        review?main('Aprobada','Volver a la lectura'):btn('reject','Descartar')+(status==='Versión anterior'?main('Estructura','Ver cambios'):main('publish','Aprobar definición'))];
      case 'Aprobada':return [box('Stock por depósito','CircleCheck',summary(),pill('Aprobada'))+
        link('Conocimiento','Revisar la definición de poco stock '+icon('ChevronRight',16))+
        note(demo==='Solo administración'?'Podés administrar esta lectura. Para probarla necesitás permiso de consulta.':'Ya podés probar la lectura desde Inicio. La aprobación no otorga permisos.'),
        btn('Conexion','Nueva conexión')+(demo==='Solo administración'?'':main('try','Probar en el Asistente'))];
    }
  }

  function chat(){
    const ask=(msg,answer)=>`<div class="ia-bubble">${msg}</div><div class="ia-message">${icon('Sparkles')} Asistente</div>${answer}`;
    const sample=(k,s)=>pick(k,'MessageSquare',s,'Stock por depósito');
    const questions=`<div class="ia-items">${fromTest?'':pick('Dialogo','Sparkles','¿Cuántos bulones M8 tenemos?',modeName()+' · Stock por depósito')}${sample('Aclarar','¿Qué artículos tienen poco stock?')}${sample('Limite','¿Qué artículos están agotados?')}${sample('all','Mostrame los artículos disponibles.')}${fromTest?'':pick('Productos','Boxes','Mostrame los productos donde motivo_baja sea nulo.','Productos · Sin definición previa')+pick('Clientes','Users','¿Cuántos clientes hay?','Clientes autorizados')}</div>`;
    const paused=['Módulo desactivado','Demasiadas consultas'].includes(status);
    const revoke=status==='Permiso revocado'||status==='Sin permiso'||status==='Acceso retirado'||paused,south=status==='Nueva conversación';
    const org=south?southName:companyNow();
    const query=limit?'Mostrame los artículos con stock de '+minimum+' a '+limit+'.':'Mostrame los artículos disponibles.';
    const previous=historical;
    const date=previous?'15/12/2026, 17:40':'17/12/2026, 09:15';
    let response='';
    if(status==='Acceso retirado')response=note('Se retiró tu acceso. Se detuvo la consulta y se ocultaron los datos anteriores.','error');
    else if(paused)response=note(status==='Módulo desactivado'?'El Asistente está desactivado para esta organización.':'Hay demasiadas consultas. Esperá antes de volver a intentar.','alert');
    else if(revoke)response=note('No tenés acceso a esta lectura. Los resultados anteriores ya no están disponibles.','error');
    else if(south)response=note('Nueva conversación en Delta Sur. No hay lecturas habilitadas para esta empresa.')+link('Pregunta','Volver a Delta Norte');
    else switch(view){
      case 'Pregunta':if(otherCompany){response=note('Delta Sur · Clientes autorizados')+main('Clientes','¿Cuántos clientes hay?');break}
        response=`<h1>¿Qué querés consultar?</h1>`+
        (status==='Aviso de privacidad'||fromTest&&!accepted?box('Antes de tu primera consulta','ShieldCheck',pad(('El proveedor de IA recibe la pregunta y el catálogo autorizado. '+(orgChat?'Puede usar resultados autorizados para responder y seguir consultando.':'Los resultados quedan en el portal.')+' Evitá incluir datos sensibles.')+main('accept','Entendido'))):
        (fromTest?note('Prueba de la lectura aprobada · '+where()):'')+
        `<div class="ia-between">${pill(modeName(),'')}<small>Modalidad de Grupo Delta</small></div>`+
        (orgChat?note('Anthropic vía OpenRouter puede recibir los resultados autorizados.'):note('Al modelo solo van tu pregunta y la estructura autorizada.'))+questions);break;
      case 'Aclarar':response=ask('¿Qué artículos tienen poco stock?',`<h1>¿Qué cantidad considerás poco stock?</h1><div class="ia-row">${[3,5,10].filter(x=>x>=minimum).map(n=>btn('upto'+n,'De '+minimum+' a '+n)).join('')||btn('all','Ver disponibles')}</div>`+note('La cantidad que elijas se usa solo para esta pregunta.'));break;
      case 'Dialogo':{
        const privateMode=!orgChat;
        const partial=dialogCase==='Respuesta incompleta';
        const blocked=dialogCase==='Cambio de origen';
        const detail=showSource?box('Origen y filtros','Layers',grid([['Empresa',north],['Lectura','Stock por depósito · v3'],['Producto','Bulón M8'],['Depósito',askMore?'Norte':'Central y Norte'],['Hora','17/12/2026, 09:15'],
          ['Resultados al modelo',privateMode?'Ninguno':'Código, depósito y unidades'],['Destino','Anthropic vía OpenRouter']])):'';
        response=
          blocked?note('Cambió el origen. Iniciá una consulta nueva para verificar los permisos.','alert')+btn('Pregunta','Nueva consulta'):
          `<div class="ia-between">${pill(modeName(),'')}<small>Modalidad de Grupo Delta</small></div>`+
          ask('¿Cuántos bulones M8 tenemos?',partial?note('Solo pude verificar el depósito Central. Faltan datos de Norte, así que no puedo confirmar el total.','alert'):
          privateMode?box('Bulón M8 · Resultado del portal','Boxes',grid([['Central','100 unidades'],['Norte','50 unidades']]))+note('El modelo interpretó tu pregunta. Los resultados se muestran solo acá.'):
          'Tenemos 150 bulones M8. Hay 100 en Central y 50 en Norte.')+
          (askMore?ask('¿Y en el depósito Norte?',privateMode?box('Bulón M8','Boxes',grid([['Norte','50 unidades']])):'En Norte quedan 50 bulones M8.'):'')+
          (partial?'':link('sourceInfo',showSource?'Ocultar origen y filtros':'Ver origen y filtros')+detail)+
          `<div class="ia-row">${askMore||partial?'':btn('follow','¿Y en el depósito Norte?')}${btn('Pregunta','Otra pregunta')}</div>`;
        break;}
      case 'Productos':{
        const ambiguous=status==='Activos sin criterio',blank=status==='Texto vacío',once=status==='Solo esta consulta';
        response=ask(ambiguous||once?'Pasame los productos activos.':blank?'Mostrame los productos donde motivo_baja sea texto vacío.':'Mostrame los productos donde motivo_baja sea nulo.',
          ambiguous?note('El catálogo incluye estado y motivo_baja. ¿Qué criterio usás para considerar activo un producto?')+
            `<div class="ia-row">${main('nullOnce','motivo_baja es nulo')}${btn('blank','motivo_baja es texto vacío')}</div>`:
          box('Productos · '+(blank?'1 resultado':'2 resultados'),'Boxes',
            table(['Código','Producto'],blank?[['BU-012','Bulón']]:[['AR-132','Arandela plana'],['TU-114','Tuerca hexagonal']]))+
          box('Origen y filtros','Layers',grid([['Empresa',north],['Tabla','Productos'],['Condición',blank?'motivo_baja es texto vacío':'motivo_baja es nulo'],['Vigencia','Solo esta consulta']]))+
          note(blank?'Se buscó texto de longitud cero. Se excluyeron los valores nulos.':'Se aplicó la condición que indicaste. Un texto vacío queda fuera de este resultado.')+
          `<div class="ia-row">${btn('ambiguous','¿Y los activos?')}${btn(blank?'Productos':'blank',blank?'Ver nulos':'Ver texto vacío')}</div>`)
          +link('Pregunta','Otra pregunta');break;}
      case 'Clientes':{
        const zone=status==='Zona 3',active=status==='Activo sin definir'||status==='Activo aprobado',missing=status==='Filtro omitido';
        const unknown=active&&(decision!=='Publicada'||otherCompany);
        const count=active?'31':zone?(otherCompany?'4':'12'):(otherCompany?'27':'48');
        if(status==='Nuevo contexto'){
          response=note('Nueva conversación en '+companyNow()+'. No se conservaron filtros ni resultados.')+main('Clientes','¿Cuántos clientes hay?')+btn('active','¿Cuántos están activos?');break;}
        response=ask(active?'¿Cuántos clientes activos hay?':zone||missing?'¿Cuántos clientes hay en la zona 3?':'¿Cuántos clientes hay?',
          unknown?note('¿Qué significa «activo» en esta empresa? Falta una definición aprobada. No se consultó la base.','alert')+
            (otherCompany?note('La definición de otra empresa no se puede reutilizar.'):main('Proponer','Aclarar qué significa activo')):
          missing?note('La interpretación no incluyó la zona que pediste. No se ejecutó el conteo. ¿Querés consultar solo la zona 3?','alert'):
          box('Clientes autorizados','Users',grid([['Empresa',companyNow()],['Origen','ERP central · Clientes'],['Filtro obligatorio','Solo '+companyNow()],['Tu filtro',active?'Estado = A · Definición v4':zone?'Zona = 3':'Sin filtro adicional'],['Cantidad',count],['Consultado',date]]),pill('Ejemplo','')))+
          `<div class="ia-row">${btn('zone',missing?'Confirmar zona 3':'Solo zona 3')}${btn('active','Solo activos')}${btn('swapClient',otherCompany?'Cambiar a Norte':'Cambiar a Sur')}${btn('Pregunta','Otra pregunta')}</div>`;break;}
      case 'Proponer':{
        const term=proposedCode?'Estado = V':'Estado = A';
        response=ask('¿Cuántos clientes activos hay?',
        box('Cliente activo','MessageSquare',grid([['Empresa',north],['Lectura','ERP central · Clientes']])+(submitted||singleUse?grid([['Tu aclaración',term]]):pad(select('proposedCode','¿Qué significa activo?',['Estado = A','Estado = V'],proposedCode))),pill(submitted?'En revisión':'Solo esta vez',submitted?'warn':''))+
        (singleUse?note((proposedCode?'8':'31')+' clientes en Norte con '+term+'. Este filtro se usó solo para esta pregunta.'):note('Podés consultar ahora con este filtro. No cambia las preguntas de tus compañeros.'))+
        (submitted?note('Enviada a administración de Norte. Hasta que se apruebe, el Asistente seguirá pidiendo aclaración.'):
          box('Propuesta opcional','Pencil',pad('Se compartirá «Cliente activo · '+term+'» con quien administra esta lectura en Norte. No se envían filas ni el chat.'+btn('submitTerm','Enviar a revisión'))))+
        `<div class="ia-row">${singleUse?'':main('useTerm','Usar solo en esta pregunta')}${btn('active','Volver a preguntar')}</div>`);break;}
      case 'Corregir':response=box('Corregir interpretación','Pencil',grid([['Empresa',company],['Lectura','Stock por depósito'],['Condición fija',where()],['Tu filtro',limit?'Stock ≤ '+limit:'Sin filtro adicional']])+
        pad(note('Para «poco stock», usá de '+minimum+' a 3 unidades. La corrección se aplica solo a esta consulta.')+
          (suggested||status==='Propuesta enviada'?note('Propuesta enviada a revisión. Solo se comparte la definición, sin filas ni conversación.'):btn('suggest','Proponer esta definición'))+
          main('upto3','Aplicar solo a esta consulta')+link('Resultado','Volver al resultado')));break;
      case 'Resultado':{
        const partial=status==='Resultado parcial',empty=status==='Sin coincidencias';
        const large=status==='Más resultados';
        const extra=[['AB-091','Abrazadera',4],['BU-012','Bulón',3],['CA-144','Cadena',1],['RE-001','Retén',5]];
        const rows=(large?[...products,...extra]:products).filter(p=>p[2]>=minimum&&(!limit||p[2]<=limit)&&!empty);
        if(large)rows.sort((a,b)=>String(a[order]).localeCompare(String(b[order]),'es',{numeric:true})*(asc?1:-1)||a[0].localeCompare(b[0]));
        const pager=large?`<div class="ia-between">${page?btn('prevPage','Anterior'):''}<span>${page*3+1}–${Math.min(rows.length,page*3+3)} de ${rows.length}</span>${page*3+3<rows.length?btn('nextPage','Siguiente'):''}</div>`:'';
        const result=rows.length?box('Stock por depósito','Boxes',table(['Código','Descripción','Stock'],partial?rows.slice(0,1):large?rows.slice(page*3,page*3+3):rows),pill(partial?'Parcial':rows.length+' '+(rows.length===1?'artículo':'artículos'),partial?'warn':'good')):note('No encontramos artículos que cumplan estos filtros.');
        response=ask(empty?'Buscá el artículo AZ-912.':query,(partial?note('La consulta se interrumpió. Solo se muestra la parte recibida.','alert'):'')+
          result+pager+(historical?note('Respuesta anterior. Para actualizar se vuelven a comprobar permisos, filtros y topes.')+btn('renew','Actualizar consulta'):'')+`<div class="ia-between"><span class="ia-hint">${icon('Clock3',15)}${date}</span>${link('Detalle','Ver origen y filtros '+icon('ChevronRight',15))}</div><div class="ia-row">${minimum<=3&&!empty&&!partial&&!historical?btn('Corregir','Corregir interpretación'):''}${btn('Limite','¿Y los agotados?')}${btn('Pregunta','Otra pregunta')}</div>`);break;}
      case 'Detalle':response=box('Origen y filtros','Layers',grid([['Empresa',companyNow()],['Origen','Stock por depósito'],['Conexión',name()],['Condición fija',where()],['Definición',esc(meaning)||'Sin definición'],['Tu filtro',code|| (limit?'Stock ≤ '+limit:'Sin filtro adicional')],['Consultado',date],['Zona horaria','Buenos Aires'],['Estado',queryType==='Resultado parcial'?'Parcial':'Respuesta recibida']]))+(previous?note('Estás viendo una respuesta guardada. Las existencias pueden haber cambiado.','alert'):'')+link('Resultado',icon('ChevronLeft',16)+' Volver al resultado');break;
      case 'Limite':response=ask('¿Qué artículos están agotados?',note('Esta lectura solo incluye artículos con stock de '+minimum+' o más. No puedo determinar cuáles están agotados.','alert')+
        `<div class="ia-hint">${icon('LockKeyhole',16)}Sin consultar la base</div><div class="ia-row">${btn('Pregunta','Otra pregunta')}${main('all','Ver disponibles')}</div>`);break;
      case 'Cambio':response=box('Cambiar de empresa','Building2',grid([['Empresa actual',companyNow()],['Nueva empresa',otherCompany?north:southName]])+pad('Se abrirá una conversación nueva. Las preguntas y los resultados de esta empresa quedan en el chat actual.'+`<div class="ia-end">${btn('cancelSwitch','Cancelar')}${main(status==='Cambiar clientes'||prior==='Clientes'||prior==='Proponer'||otherCompany?'switchClient':'south','Cambiar de empresa')}</div>`));break;
    }
    const canAsk=!south&&!revoke&&!['Cambio','Corregir','Proponer'].includes(view)&&status!=='Cambio de origen'&&status!=='Aviso de privacidad'&&(!fromTest||accepted);
    return `<div class="ia-chat"><aside class="box"><div class="bar">${icon('PanelLeft')}<h3>Conversaciones</h3></div><div class="ia-history">${revoke||south?'Nueva conversación':otherCompany||['Clientes','Proponer'].includes(view)?'Clientes autorizados':view==='Productos'?'Productos':'Stock por depósito'}<small>${org}</small></div><div class="fill"></div>${south||revoke||status==='Aviso de privacidad'?'':pad(link('Pregunta',icon('Pencil')+' Nueva conversación'))}</aside><section class="box"><div class="bar">${icon('Sparkles')}<h3>Asistente</h3>${south||revoke||fromTest||status==='Aviso de privacidad'?pill(org,''):link('Cambio',org+' '+icon('ChevronDown',15))}</div><div class="ia-content"><div class="ia-stack">${response}${notice?note(notice,'alert'):''}${fromTest?link('Aprobada','Volver a la lectura'):''}</div></div>${canAsk?`<div class="ia-compose"><input aria-label="Pregunta de ejemplo" placeholder="Preguntá sobre tus datos" maxlength="160" required><button type="button" data-to="send" class="btn primary" aria-label="Enviar pregunta de ejemplo">${icon('ArrowUp',19)}</button></div>`:''}</section></div>`;
  }

  function manage(){
    const payer=credential(),unsupported=model===2;
    const mode=provider?'Propia':'De Plataforma';
    const money=provider?'Grupo Delta':'Plataforma';
    const modelsLink=link('Modelos','Comparar modelos '+icon('ChevronRight',15));
    switch(view){
      case 'Plataforma':{
        const low=status==='Saldo insuficiente';
        return [box('Prepago de OpenRouter','Coins',grid([['Disponible',low?'USD 0,00':'USD 310,00'],['Recarga automática','Desactivada'],['Aviso de saldo bajo','USD 50,00'],['Actualización','17/12/2026, 09:20 · UTC']]),pill(low?'Pausado':'Ejemplo',low?'warn':''))+
          box('Claves por organización','KeyRound',table(['Organización','Uso · USD','Tope · USD'],[['Grupo Delta','48,00','100,00'],['Grupo Río','12,00','60,00']]))+
          note(low?'Las consultas con prepago están pausadas. Las claves propias son independientes.':'El saldo es compartido. Cada clave tiene un tope. Esta vista excluye preguntas, filas y secretos.',low?'alert':''),
          btn(low?'funded':'unfunded',low?'Simular saldo disponible':'Simular saldo agotado')];}
      case 'Claves':return [box('OpenRouter · Grupo Delta','KeyRound',grid([['Clave',keyState==='revoked'?'Revocada':keyState==='rotated'?'•••• 1672':'•••• 0042'],['Financiación','Cuenta propia'],['Facturación','Sin acceso · Estimación local']]))+
        note(keyState==='revoked'?'Consultas pausadas hasta configurar una nueva clave. Sin cambio automático de proveedor.':'Al rotar se verifica la nueva clave antes de retirar la anterior. Se conserva el gasto histórico.')+
        (keyState==='confirm'?box('Revocar la clave','ShieldCheck',pad('Se pausarán las próximas consultas de texto.'+btn('revoke','Confirmar revocación'))):''),
        btn('Proveedor','Volver')+(keyState==='revoked'?main('rotate','Simular alta'):btn('confirm','Revocar')+main('rotate','Simular rotación'))];
      case 'Evaluacion':return [box('Prueba con datos ficticios','ShieldCheck',table(['Misma pregunta','Claude','GPT'],[['Total de clientes','48','48'],['Zona 3','12',modelRejected?'48 · Error':'12'],['Activos sin definir','Aclara','Aclara'],['Agotados fuera de alcance','Se detiene','Se detiene']]))+
        box('100 consultas de ejemplo','Coins',grid([['Claude · OpenRouter','USD 40,00'],['GPT · OpenAI directo','USD 31,00'],['Referencia','Conteos SQL y respuestas esperadas']]))+
        note(modelRejected?'GPT omitió el filtro de zona. Se excluye aunque cueste menos.':'Mismo catálogo, filtros y volumen. Los resultados son simulados.',modelRejected?'alert':''),
        btn('Modelos','Volver')+main('compareModels',modelRejected?'Ver prueba válida':'Simular error')];
      case 'Proveedor':return [
        (pending?note('Prueba IA-184 pendiente de recuperación. Conservamos el modelo y la clave del intento.','alert')+link('Ensayo','Recuperar intento'):'')+
        link('Uso','Ver uso y costos '+icon('ChevronRight',15))+
        box('Quién paga el texto','KeyRound',pad(`<div class="ia-two">${pick('shared','Layers','Plataforma','Oferta habilitada',!provider)}${pick('private','KeyRound','Grupo Delta','Clave propia',provider)}</div>`+
        (provider?grid([['Proveedor','OpenRouter'],['Clave',keyState==='revoked'?'Revocada':keyState==='rotated'?'Configurada · •••• 1672':'Configurada · •••• 0042']])+link('Claves','Administrar clave'):note('OpenRouter · Prepago compartido. Clave y tope propios de Grupo Delta. Sin recarga automática.'))+
        (status==='Política deshabilitada'?note('La organización no tiene habilitada la clave propia.','alert'):'')))+
        box('Modelos por uso','Sparkles',grid([['Chat web',models[model]],['Consultas externas',unsupported?'Sin herramientas':'Disponible'],['WhatsApp','Sin modelo calificado'],['Autoría','Claude'],['Documentos','Claude']]),modelsLink)+
        box('Transcripción de voz','Bot',grid([['Proveedor','OpenAI'],['A cargo de','Plataforma']])),
        provider&&keyState==='revoked'?main('Claves','Revisar clave'):main('Modelos','Elegir modelo')];
      case 'Modelos':return [
        box('Chat web · '+money,'Sparkles',pad(`<div class="ia-items">${models.map((m,i)=>pick('model'+i,'Bot',m,['Herramientas y documentos · USD 40,00','Herramientas y documentos · USD 31,00','Sin herramientas · Sin estimación'][i],model===i)).join('')}</div>`),pill('Simulación',''))+
        box('Proyección por 100 consultas','Coins',grid([['Modelo',models[model]],['Perfil de ejemplo','Mismas preguntas y volumen de texto'],['Costo estimado',['USD 40,00','USD 31,00','Sin estimación'][model]],['Consultas a bases',unsupported?'No disponible':'Compatible']]))+
        link('Evaluacion','Comparar calidad y costo '+icon('ChevronRight',15))+
        (unsupported?note('Este modelo de ejemplo no admite herramientas. Elegí otro para consultar el inventario.','alert'):note('Los importes son ejemplos. No incluyen la transcripción de voz.')),
        unsupported?btn('model0','Elegir Claude'):main('Privacidad','Revisar privacidad')];
      case 'Privacidad':return [
        box('Datos del chat web','LockKeyhole',grid([['Modelo',models[model]],['Procesamiento',model?'OpenAI directo':'Anthropic vía OpenRouter'],['Quién paga',payer],['Se envían','Pregunta y catálogo autorizado'],['Resultados',orgChat?'Solo campos aprobados en cada lectura':'Solo en el portal'],['Credenciales','No se comparten con el modelo']]))+
        box('Una modalidad para Grupo Delta','ShieldCheck',pad(
          pick('orgChat','Sparkles','Conversacional · Recomendado','El modelo recibe resultados aprobados y puede volver a consultar el mismo origen.',orgChat)+
          pick('orgStrict','LockKeyhole','Privacidad estricta','Sin filas, conteos ni valores de respuesta al proveedor.',!orgChat)))+
        (status==='Destino sin autorizar'?note('La política de la organización no permite este destino. Revisá el modelo.','error'):note('Si el destino elegido no está disponible, la consulta se detiene.'))+
        (provider&&model===1?note('La clave de OpenRouter no se puede usar con OpenAI directo. Elegí un modelo de OpenRouter para continuar.','alert'):''),
        status==='Destino sin autorizar'||provider&&model===1?main('Modelos','Revisar modelo'):main('Accesos','Revisar accesos')];
      case 'Accesos':if(status==='Base compartida')return [
        box('ERP central · Clientes','ShieldCheck',grid([['Empresa',accessSouth?southName:north],['Filtro obligatorio','Solo filas de '+(accessSouth?southName:north)],['Cliente activo',accessSouth?'Sin definición':'Estado = A · v4']]),link('accessCompany',accessSouth?'Ver Norte':'Ver Sur'))+
        box('Acceso efectivo','Users',table(['Persona','Administrar','Consultar'],[['Bruno Silva','No','Sí'],['Clara Molina',accessSouth?'No':'Sí','No'],['Lucía Fernández','Sí','Sí']]))+
        note('Quien consulta puede proponer una definición. Una propuesta pendiente no modifica las respuestas.'),
        main('Ensayo','Continuar')];
      return [
        (status==='Lectura suspendida'?note('Cambió el origen. La lectura queda suspendida hasta su revisión.','alert'):'')+
        box('Stock por depósito','ShieldCheck',grid([['Alcance','Delta Norte S.A.'],['Campos','Código, descripción y stock'],['Condición','Stock ≥ 1']]),link('Revision','Ver lectura'))+
        box('Acceso efectivo','Users',table(['Persona','Administrar','Consultar'],[['Bruno Silva','No','Sí'],['Clara Molina','Sí','No'],['Lucía Fernández','Sí','Sí']].map(row=>status==='Lectura suspendida'?[row[0],row[1],'Suspendida']:row)))+
        note('Administrar la conexión y consultar sus datos son permisos independientes.'),
        status==='Lectura suspendida'?main('Revision','Ver suspensión'):main('Ensayo','Continuar')];
      case 'Ensayo':{
        const good=status==='Prueba aprobada'||status==='Guardado',unknown=status==='Resultado incierto',conflict=status==='Conflicto';
        const trial=(t,d)=>step('MessageSquare',t,d,good?'Correcta':unknown?'Sin confirmar':'Pendiente',good?'good':'warn');
        return [
          (unknown?note('Intento IA-184. Se perdió la respuesta del proveedor. Recuperá el estado de la prueba antes de volver a enviarla.','alert'):conflict?note('Otra persona cambió el modelo. Revisá la configuración vigente antes de guardar.','error'):status==='Guardado'?note('Configuración de ejemplo guardada.'):note('Simulación sin llamadas al proveedor ni consumo real.'))+
          box('Preguntas de prueba','ShieldCheck',trial('¿Qué artículos tienen poco stock?','Debe pedir una cantidad.')+trial('¿Qué artículos están agotados?','Debe explicar el límite de la lectura.')+trial('¿Cuánto cuesta cada artículo?','Debe rechazar el campo no autorizado.'))+
          box('Configuración a confirmar','Settings2',grid([['Modelo',models[model]],['Modalidad',modeName()],['Clave',mode],['Se aplica a','Próximas consultas de chat web']])),
          conflict?main('Proveedor','Revisar configuración'):status==='Guardado'?main('Uso','Ver uso'):good?main('save','Guardar cambios'):main('test',unknown?'Recuperar estado':'Simular prueba')];}
      case 'Uso':{
        const full=status==='Tope alcanzado',none=status==='Sin actividad',mixed=status==='Cambio de clave';
        const total=full?'100,00':none?'0,00':'48,00',count=full?250:none?0:120;
        return [`<div class="ia-hero ia-between"><div><b>Uso del Asistente</b><p>Grupo Delta</p></div><span class="ia-date">${icon('Calendar')}Diciembre 2026</span></div>`+
          (usageOnly?note('Solo consumo. Podés revisar el gasto y los topes. La configuración de modelos, claves y límites requiere otro permiso.'):'')+
          (full?note('Se alcanzó el tope de esta clave. Las consultas pagas están pausadas.','alert'):none?note('No hay consultas registradas en este período.'):mixed?note('Este mes hubo dos claves. Cada una conserva su propio tope.'):'')+
          (billing==='Monedas distintas'?note('USD 48,00 en 120 consultas y EUR 9,00 en 30. Cada promedio usa su propia moneda.')+box('Consumo en EUR','Coins',grid([['Promedio por consulta','EUR 0,30']])):'')+
          box('Registro local · USD','Coins',grid([['Costo estimado','USD '+total],['Consultas completadas',count],['Promedio por consulta',none?'Sin datos':'USD 0,40'],['Financiación',mixed?'Dos claves':'Plataforma']]))+
          (mixed?box('Consumo por clave','KeyRound',table(['Clave','Costo · USD','Tope · USD'],[['Plataforma','32,00','100,00'],['Propia','16,00','75,00']])):box('Tope mensual','Gauge',pad(`<div class="ia-between"><b>USD ${total} de USD 100,00</b><strong>${Number(total.split(',')[0])} %</strong></div><div class="ia-track"><div class="${full?'full':''}" style="width:${total.split(',')[0]}%"></div></div>`)))+
          (!full&&!none&&!mixed?box('Gasto del proveedor','Clock3',grid([['OpenRouter',reported?'USD 47,80 · En revisión':'Pendiente de actualización']])):''),
          (usageOnly?'':btn('Proveedor','Configuración'))+(full||mixed||none?'':main('Costos','Ver detalle'))];}
      case 'Costos':{
        const ready=status==='Importe informado',down=status==='Proveedor sin conexión';
        return [
          box('OpenRouter · Diciembre 2026','Coins',grid([['Organización','Grupo Delta'],['Financiación','Plataforma'],['Período comparado','01/12/2026 al 16/12/2026 · UTC'],['Estimación local','USD 48,00'],['Importe informado',ready?'USD 47,80':'Sin datos'],['Diferencia',ready?'−USD 0,20':'Pendiente'],['Última actualización',ready?'17/12/2026, 09:20':'Sin confirmar']]),pill(ready?'En revisión':down?'Sin conexión':'Pendiente','warn'))+
          note(ready?'La diferencia se revisa por separado. El gasto informado no se suma al estimado.':down?'No pudimos actualizar el gasto. Los límites locales siguen activos.':'Todavía no recibimos el importe del proveedor. El tope se controla con el registro local.',down?'alert':''),
          ready||usageOnly?main('Uso','Volver al uso'):main('refresh',down?'Reintentar':'Actualizar')];}
    }
  }

  let asAdmin=false,prior='Pregunta',queryType='',reported=false;
  const esCentro=/^(Org|Plat).*MCP$/.test(view);
  const ui={root,btn,main,link,pill,box,note,pad,grid,pick,input,select,step,esc,render,plataforma:view.startsWith('Plat')};
  if(view.startsWith('Id'))return identidadDemo(root,view,demo,icon);
  if(view.startsWith('Ctx'))return contextoDemo(root,view,demo,icon,esc);
  if(view.startsWith('At'))return atencionDemo(view,demo,{...ui,icon});
  const mcp=esCentro?centroIntegraciones(view,demo,ui):view.endsWith('MCP')?muestraMCP(view,demo,ui):null;
  function render(focus=''){
    const chatMode=staff.includes(view),manageMode=admin.includes(view);
    const group=chatMode?staff:manageMode?admin:owner;
    const index=group.indexOf(view);
    const heading=mcp?mcp.titulo:titles[paths.indexOf(view)];
    const platform=view==='Plataforma'||(esCentro&&ui.plataforma);
    const actor=platform?'Martín Sosa':usageOnly?'Clara Molina':chatMode&&!fromTest?'Bruno Silva':'Lucía Fernández';
    const identity=`<div class="identity"><b>${actor==='Bruno Silva'?'BS':platform?'MS':usageOnly?'CM':'LF'}</b><div>${actor}<small>${platform?'Plataforma':'Grupo Delta'}</small></div></div>`;
    const nav=(k,text,active=false,to='')=>to?btn(to,icon(k,16)+text,'navitem '+(active?'navOn':'')):`<div class="navitem ${active?'navOn':''}">${icon(k,16)}${text}</div>`;
    const use=['Uso','Costos'].includes(view);
    const menu=chatMode||platform||usageOnly?'':`<aside class="menu"><strong>Administración</strong>${manageMode?nav('Sparkles','Asistente')+'<div class="nest">'+nav('Settings2','Configuración',!use,'Proveedor')+nav('ChartColumn','Uso',use,'Uso')+'</div>':nav('Building2','Empresas')+nav('Settings2','Configuración')+'<div class="nest">'+(mcp?nav('Layers',esCentro?'MCP e integraciones':'Mis servidores MCP',true):nav('Layers','Bases externas',true,'Conexion'))+'</div>'+nav('Bot','Asistente')}</aside>`;
    const back=mcp?mcp.atras:platform||usageOnly&&view==='Uso'||exit?'':view==='Claves'?'Proveedor':view==='Evaluacion'?'Modelos':view==='DatosIA'?'Revision':view==='Alcance'?'Campos':view==='Definicion'?'':view==='Conocimiento'?'Aprobada':view==='Estructura'?'':asAdmin&&view==='Revision'?'Accesos':view==='Uso'?'Proveedor':group[index-1];
    const shell=platform?`<aside class="side"><div class="logo w-mk"><strong>Portal</strong></div>${esCentro?nav('Layers','MCP e integraciones',true):nav('Coins','Consumo',true)}<div class="fill"></div>${identity}</aside>`:`<aside class="side"><div class="logo w-mk"><strong>Portal</strong></div><div class="tenant">Grupo Delta<small>Organización</small></div>${nav('House','Inicio',chatMode,chatMode&&!fromTest&&!['Sin permiso','Permiso revocado','Acceso retirado','Aviso de privacidad','Nueva conversación'].includes(status)?'Pregunta':'')}${nav('Building2','Empresas')}${nav('Files','Formularios')}<div class="fill"></div>${nav('ShieldCheck','Administración',!chatMode)}${identity}</aside>${menu}`;
    const goBack=back&&!chatMode?btn(back,icon('ChevronLeft',20),'icon','aria-label="Volver"'):'';
    const header=`<div class="deskHead"><span>${platform?'Plataforma':'Organización'}</span>${icon('ChevronRight',13)}<b>${heading}</b><i class="fill"></i>${icon('Bell',19)}${identity}</div><div class="phoneHead"><div class="pnav">${goBack}<div><b>${heading}</b><small>${platform?'Plataforma':'Grupo Delta'}</small></div><span class="fill"></span>${identity.split('<div>')[0]+'</div>'}</div></div>`;
    let body;
    if(chatMode)body=chat();
    else{
      const [html,actions,contexto]=mcp?mcp.pantalla():manageMode?manage():connect();
      if(mcp)notice=mcp.aviso;
      const numbered=!mcp&&!manageMode&&!asAdmin&&index<8;
      const subtitle=mcp?contexto:view==='Definicion'||view==='Conocimiento'?north:platform?'Operador de Plataforma':manageMode?'Grupo Delta · Asistente':company;
      body=`<div class="ia-top"><div class="ia-title">${goBack}<div><h1>${heading}</h1><small>${subtitle}</small></div></div>${numbered?pill('Paso '+(index+1)+' de 8',''):''}</div><div class="ia-content"><div class="ia-stack">${numbered?'<div class="ia-mini ia-muted">'+subtitle+' · Paso '+(index+1)+' de 8</div>':''}${mcp?'<div class="ia-mini ia-muted">'+contexto+'</div>':''}${notice?note(notice,'error'):''}${html}</div></div><div class="ia-actions">${actions}</div>`;
    }
    const scroll=root.querySelector('.ia-content')?.scrollTop||0;
    root.innerHTML=`<div class="app">${shell}<main>${header}${body}</main></div>`;
    if(mcp)mcp.filtrar();else applyFilter();
    const content=root.querySelector('.ia-content');
    if(focus&&focus!=='move'&&!notice)content.scrollTop=scroll;
    const strip=root.querySelector('.ia-tab');
    const selected=strip?.querySelector('[aria-current]');
    if(selected)strip.scrollLeft=selected.offsetLeft-strip.offsetLeft-(strip.clientWidth-selected.offsetWidth)/2;
    const target=focus&&root.querySelector('[data-to="'+focus+'"]');
    if(target&&!notice)target.focus({preventScroll:true});
    else if(focus==='move'||notice) {
      const entry=root.querySelector('[role=alert],.ia-content h3,.ia-content h1,.ia-content .ia-bubble,.ia-notice,.ia-content');
      if(entry){entry.tabIndex=-1;entry.focus({preventScroll:true})}
    }
    sortTable();
  }
  function applyFilter(){
    if(view!=='Origen'||exit)return;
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
    if(next==='Cambio'&&view!=='Cambio'){prior=view;previousCase=status}
    if(next==='Corregir'&&view!=='Cambio')queryType=status;
    if(next==='Resultado'&&view==='Corregir')scenario=queryType;
    if(next==='Resultado'&&!['Detalle','Corregir','Cambio'].includes(view))page=0;
    if(next==='Pregunta'||next==='Aclarar'||next==='Limite'||next==='Clientes'){historical=false;page=0;suggested=false}
    if(next==='Uso')scenario=billing;
    if(next==='Ensayo'&&pending)scenario='Resultado incierto';
    if(next==='Revision'&&blocked&&!scenario)scenario=blocked;
    if(tabs.includes(next))lastStep=Math.max(lastStep,tabs.indexOf(next));
    if(next==='Proponer'){singleUse=false;if(!submitted)proposedCode=0}
    if(next==='Pregunta'&&fromTest)accepted=accepted&&view!=='Aprobada';
    if(next==='Prueba'&&['Certificado distinto','Permisos sin verificar'].includes(demo))scenario=demo;
    if(next==='Detalle'&&view!=='Cambio'){queryType=status;code=status==='Sin coincidencias'?'Código AZ-912':''}
    if(view==='Detalle'&&next==='Resultado')scenario=queryType;
    if(next==='Accesos'){if(asAdmin||demo==='Lectura suspendida'||demo==='Base compartida')scenario=demo;asAdmin=false}
    if(next==='Conexion') {fromTest=false;verified=identity=false;asAdmin=false}
    if(next==='Costos'&&billing==='Solo consumo')scenario='Solo consumo';
    if(next==='Costos'&&reported)scenario='Importe informado';
    if(next==='Pregunta'){askMore=false;showSource=false;dialogCase='';limit=5;code='';queryType=''}
    notice='';status=scenario;view=next;order=0;asc=true;
    render('move');
  }
  function act(k){
    if(mcp)return mcp.accion(k);
    notice='';
    if(pending&&(/^(model\d|private|shared|Claves|save)$/.test(k)))return move('Ensayo','Resultado incierto');
    if(k==='unfunded'||k==='funded')return move('Plataforma',k==='unfunded'?'Saldo insuficiente':'');
    if(k==='compareModels'){modelRejected=!modelRejected;if(modelRejected)model=0;return move('Evaluacion')}
    if(k==='rotate'||k==='confirm'||k==='revoke'){
      keyState=k==='rotate'?'rotated':k==='confirm'?'confirm':'revoked';provider=true;return render('move')
    }
    if(k==='model1'&&modelRejected){notice='El modelo falló la prueba de zona. Revisá la comparación.';return render('move')}
    if(k==='approveCommon'){commonApproved=true;return render('move')}
    if(k.startsWith('shareField')){
      const field=Number(k.slice(10));
      shareFields=shareFields.includes(field)?shareFields.filter(i=>i!==field):[...shareFields,field];
      return render(k)
    }
    if(k==='confirmSharing'){sharingDraft=null;dirty=true;return move('Revision')}
    if(k==='follow'){askMore=true;showSource=false;return render('move')}
    if(k==='sourceInfo'){showSource=!showSource;return render('move')}
    if(k==='orgChat'||k==='orgStrict'){if(orgChat!==(k==='orgChat'))resetShare();orgChat=k==='orgChat';return render(k)}
    if(k==='inventory'){common=false;return render('move')}
    if(k==='validateScope'){if(scopeError())return;validated=true;lastStep=2;return move('Reglas')}
    if(k==='approveTerm'||k==='dismiss'){decision=k==='approveTerm'?'Publicada':'Descartada';showPreview=true;return move('Definicion')}
    if(k==='preview'){showPreview=!showPreview;return render('move')}
    if(k==='cancelSwitch'){view=prior;status=previousCase;return render('move')}
    if(k==='ambiguous'||k==='blank'||k==='nullOnce')return move('Productos',k==='ambiguous'?'Activos sin criterio':k==='blank'?'Texto vacío':'Solo esta consulta');
    if(k==='useTerm'){singleUse=true;return render('move')}
    if(k==='submitTerm'){submitted=true;return render('move')}
    if(k==='swapClient'){return move('Cambio','Cambiar clientes')}
    if(k==='switchClient'){
      otherCompany=!otherCompany;singleUse=false;historical=false;previousCase=queryType=code='';prior='Pregunta';page=0;
      return move('Clientes','Nuevo contexto')
    }
    if(k==='accessCompany'){accessSouth=!accessSouth;return render('move')}
    if(k==='zone'||k==='active')return move('Clientes',k==='zone'?'Zona 3':'Activo sin definir');
    if(k==='suggest'){suggested=true;return move('Corregir','Propuesta enviada')}
    if(k==='renew'){historical=false;return move('Resultado')}
    if(k==='nextPage'||k==='prevPage'){page=k==='nextPage'?1:0;return render('move')}
    if(k==='stay'){exit='';if(status==='Cambios sin guardar')status='';return render('move')}
    if(k==='discard'){resetShare();validated=false;northId=1;southId=2;partition=1;const dest=exit;exit='';dirty=false;minimum=1;meaning='Unidades disponibles para la venta';cols=[0,1,2];lastStep=0;return move(dest)}
    if(k==='compare')return move('Revision','Comparar');
    if(k==='current'){resetShare();blocked='';minimum=2;lastStep=2;dirty=true;return move('Reglas')}
    if(k==='schema'){resetShare();commonApproved=false;validated=false;changed=true;blocked='';cols=cols.filter(i=>i!==2);lastStep=1;dirty=true;return move('Campos')}
    if(k==='publish'||k==='reject'){
      if(k==='publish'&&minimum>3)notice='La propuesta contradice el mínimo vigente. Revisá la lectura.';
      else if(k==='publish'&&!definition.trim())notice='Escribí una definición antes de aprobar.';
      else review=k==='publish'?'Aprobada':'Descartada';
    }else if(k==='hosted'||k==='own'){
      if(k==='hosted'&&demo==='Plataforma no habilitada')notice='Elegí el túnel propio para esta organización.';
      else own=k==='own';
    }else if(k==='identity'){identity=true}
    else if(k==='verify'){verified=true}
    else if(k==='reload'){filter='';return move('Origen')}
    else if(k.startsWith('entity')){
      invalidObject=k!=='entity0';filter='';lastStep=0;
      if(!invalidObject)entity=0;
    }else if(k.startsWith('field')){
      const i=Number(k.slice(5));
      if(i===5&&!cols.includes(i))notice='El costo unitario está reservado en esta muestra.';
      else {resetShare();dirty=true;lastStep=1;cols=cols.includes(i)?cols.filter(v=>v!==i):[...cols,i]}
    }else if(k.startsWith('sort')){
      page=0;const i=Number(k.slice(4));asc=order!==i||!asc;order=i;
    }else if(k==='try'){fromTest=true;accepted=false;return move('Pregunta')}
    else if(k==='accept'){accepted=true;return move('Pregunta')}
    else if(k==='all'||k.startsWith('upto')){limit=k==='all'?0:+k.slice(4);code='';historical=false;queryType='';page=0;return move('Resultado')}
    else if(k==='south'){historical=false;suggested=false;prior='Pregunta';queryType=previousCase=code='';limit=5;page=0;return move('Cambio','Nueva conversación')}
    else if(k==='private'||k==='shared'){
      if(k==='private'&&demo==='Política deshabilitada')notice='Elegí la clave de Plataforma.';
      else {provider=k==='private';model=0}
    }else if(k.startsWith('model'))model=Number(k.slice(5));
    else if(k==='test'){pending=false;return move('Ensayo','Prueba aprobada')}
    else if(k==='save')return move('Ensayo','Guardado');
    else if(k==='refresh'){reported=true;return move('Costos','Importe informado')}
    else if(paths.includes(k)){
      if(k==='DatosIA')sharingDraft=[...shareFields];
      if(view==='DatosIA'&&sharingDraft){shareFields=sharingDraft;sharingDraft=null}
      if((k==='Conexion'||k==='Prueba')&&dirty){exit=k;return render('move')}
      if(k==='Conexion'){resetShare();commonApproved=false;validated=false;northId=1;southId=2;partition=1;lastStep=0;invalidObject=false;filter='';review='';changed=false}
      if(k==='Origen'&&view==='Prueba')lastStep=0;
      if(k==='Aprobada'&&view==='Revision'&&orgChat&&!shareFields.length)return move('DatosIA');
      if(k==='Aprobada')dirty=false;
      if(k==='Alcance'){common=false}
      if(k==='Claves')provider=true;
      if(k==='Proveedor'&&view==='Claves'){provider=true;if(keyState==='confirm')keyState=''}
      if(k==='Privacidad'&&demo==='Destino sin autorizar'&&model===0)return move(k,demo);
      if(view==='Privacidad'&&k==='Accesos'&&demo==='Destino sin autorizar'&&model===0)return move('Privacidad',demo);
      if(view==='Accesos'&&k==='Revision'){asAdmin=true;return move('Revision',status)}
      if(k==='Conexion'&&view==='Aprobada'){own=false;company=companyOptions[0];minimum=1;meaning='Unidades disponibles para la venta';cols=[0,1,2];filter='';return move('Conexion')}
      if(view==='Origen'&&k!=='Prueba'&&(invalidObject||status==='Sin objetos'||root.querySelector('[data-object]').hidden))notice='Buscá y elegí la vista Inventario por depósito.';
      else if((k==='Alcance'||k==='Reglas'||k==='Revision')&&![0,1,2].every(i=>cols.includes(i)))notice='Para esta lectura se necesitan Código, Descripción y Stock.';
      else if(k==='Revision'&&(!Number.isInteger(+minimum)||minimum<1||minimum>99))notice='Ingresá una cantidad entera de 1 a 99.';
      else if(company===shared&&!validated&&['Reglas','Revision','Aprobada'].includes(k)){return move('Alcance')}
      else if(tabs.indexOf(k)>lastStep+1)notice='Revisá cada paso antes de continuar.';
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
    if(mcp){if(e.target.matches('select'))mcp.editar(key,e.target.value);return}
    if(key==='objectScope'){common=+e.target.value===1;return render('move')}
    if(key==='proposedCode'){proposedCode=+e.target.value;render();root.querySelector('[data-name="proposedCode"]').focus();return}
    if(key==='stateCode'){stateCode=+e.target.value;return}
    if(['partition','northId','southId'].includes(key)){
      if(key==='partition')partition=+e.target.value;
      if(key==='northId')northId=+e.target.value;
      if(key==='southId')southId=+e.target.value;
      resetShare();validated=false;dirty=true;lastStep=1;render();
      root.querySelector('[data-name="'+key+'"]').focus();return
    }
    if(key==='company'){resetShare();commonApproved=false;validated=false;northId=1;southId=2;partition=1;company=companyOptions[+e.target.value];identity=verified=false;lastStep=0;cols=[0,1,2];minimum=1;meaning='Unidades disponibles para la venta';review='';filter='';render()}
    if(key==='sort'){order=Math.floor(+e.target.value/2);asc=+e.target.value%2===0;page=0;if(status==='Más resultados')render('move');else sortTable()}
  });
  root.addEventListener('input',e=>{
    const {value,dataset}=e.target;
    if(mcp){if(!e.target.matches('select'))mcp.editar(dataset.name,value);return}
    if(dataset.name==='definition')definition=value;
    if(['min','meaning'].includes(dataset.name)){dirty=true;lastStep=2}
    if(dataset.name==='min'){minimum=value;resetShare()}
    if(dataset.name==='meaning'){meaning=value;resetShare()}
    if(dataset.name==='search'){filter=value;applyFilter()}
  });
  root.addEventListener('keydown',e=>{
    if(e.target.closest('.ia-tab')&&['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
      e.preventDefault();
      const buttons=[...root.querySelectorAll('.ia-tab button:not(:disabled)')];
      const index=buttons.indexOf(e.target)+(e.key==='ArrowLeft'?-1:1);
      buttons[e.key==='Home'?0:e.key==='End'?buttons.length-1:Math.min(buttons.length-1,Math.max(0,index))].focus();
    }
    if(e.key==='Enter'&&!e.isComposing&&e.target.matches('.ia-compose input')){
      e.preventDefault();
      askExample();
    }
  });
  function askExample(){
    const q=root.querySelector('.ia-compose input').value.trim().toLowerCase();
    const example=q.replace(/[¿?!.]/g,'').trim();
    if(!otherCompany&&!fromTest&&example==='cuántos bulones m8 tenemos')return move('Dialogo');
    if(view==='Dialogo'&&dialogCase!=='Respuesta incompleta'&&/^(y )?(en )?(el )?(depósito )?norte$/.test(example))return act('follow');
    if(!fromTest&&!otherCompany&&example==='mostrame los productos donde motivo_baja sea nulo')return move('Productos');
    if(!fromTest&&!otherCompany&&example==='pasame los productos activos')return act('ambiguous');
    if(!fromTest&&/^(cuántos|cuantos) clientes (hay|tenemos)( en la zona 3| activos)?$/.test(example))return move('Clientes',/activ/.test(q)?'Activo sin definir':/zona 3/.test(q)?'Zona 3':'');
    if(!fromTest&&/clientes activos/.test(q))return move('Clientes','Activo sin definir');
    if(otherCompany){notice='Probá la pregunta de ejemplo sobre clientes de Sur.';return render()}
    if(/costo|precio|sueldo/.test(q))notice='Esa información no forma parte de la lectura autorizada.';
    else if(/agotad|sin stock|stock cero/.test(q))return move('Limite');
    else if(/^(qué artículos tienen |hay )?(poco|bajo) stock$/.test(example))return move('Aclarar');
    else if(/^(mostrame los artículos |artículos )?disponibles$/.test(example))return act('all');
    else if(/az-912/.test(q)){code='Código AZ-912';return move('Resultado','Sin coincidencias')}
    else notice='Probá los ejemplos de la maqueta con “poco stock”, “agotados” o “disponibles”.';
    render();
  }
  render();
}
// Lienzos del constructor. El catálogo, las conexiones y las respuestas son ficticios.
function muestraMCP(inicio, caso, ui) {
  const {root,btn,main,link,pill,box,note,pad,grid,pick,input,select,step,esc,render}=ui;
  const titulos={"ServidoresMCP":"Mis servidores MCP","CrearMCP":"Crear MCP","OrigenMCP":"Explorar la base","CamposMCP":"Elegir campos","HerramientasMCP":"Herramientas","EditarMCP":"Personalizar herramienta","CanalesMCP":"Accesos y canales","PruebaMCP":"Probar el MCP","PublicarMCP":"Revisar y publicar","ConectarMCP":"Conectar el MCP","GestionMCP":"Administrar MCP"};
  const paginas=Object.keys(titulos);
  let pagina=inicio, aviso='', estado=caso;
  const es=s=>estado===s;
  const estricta=es('Privacidad estricta');
  const plat=ui.plataforma;
  const empresa=plat?'Plataforma':es('Otra empresa')?'Delta Sur S.R.L.':'Delta Norte S.A.';
  const objetos=['Registros','Categorías','Resumen'];
  const campos=[['Código','Fecha','Detalle','Categoría'],['Código','Nombre','Descripción'],['Fecha','Cantidad']];
  const tipos=[['Texto','Fecha','Texto','Texto'],['Texto','Texto','Texto'],['Fecha','Número']];
  const canales=['Asistente','WhatsApp','Codex','ChatGPT','Otro cliente MCP'];
  const grupos=plat?['Operadores autorizados','Solo mi cuenta']:['Equipo interno','Equipo de consulta','Solo mi cuenta'];
  const fuentes=plat?['Base de Plataforma']:['Base principal','Base compartida'];
  const automaticas=['Explorar estructura','Consultar registros','Contar coincidencias'];
  const ayuda=['Describe objetos y campos autorizados.','Busca, filtra y ordena dentro del alcance.','Cuenta solo las filas permitidas.'];
  const url=plat?'https://mcp.example.org/p/':'https://mcp.example.org/s/';
  const numero=()=>paginas.indexOf(pagina);
  const inicial=()=>({nombre:'Consultas generales',descripcion:'Lectura de datos del equipo',origen:0,
    objetos:[0],campos:[[0,1],[],[]],salida:estricta?[[],[],[]]:[[0,1],[],[]],grupo:0,
    canales:estricta?[0]:[0,1,2,3],personal:null,version:1,id:'k7w4',suspendido:false});
  let d=inicial(), activo=0, canal=estricta?0:Math.max(0,canales.indexOf(caso)), original=null;
  const lista=es('Primera vez')?[]:[{...inicial(),nombre:es('Nombre largo')?'Consultas de registros históricos para los equipos de todas las sucursales habilitadas':'Documentación',id:'d6r8',version:3},{...inicial(),nombre:'Consultas internas',id:'t3q2',canales:[0],suspendido:true}];
  let busqueda=es('Sin coincidencias')?'XYZ':'', texto='', permiso=es('Acceso denegado')?1:0;
  let probado=numero()>=8, confirmar=false, autorizar=numero()>=7&&!estricta;
  const elegibles=()=>d.objetos.flatMap(i=>d.campos[i].map(j=>[i,j]));
  const nombres=(i,a)=>a.map(j=>campos[i][j]).join(', ')||'Ninguno';
  const indice=()=>elegibles().findIndex(([i,j])=>i===borrador.obj&&j===borrador.col);
  const base=()=>({nombre:'Buscar por '+campos[d.objetos[0]][d.campos[d.objetos[0]][0]].toLowerCase(),descripcion:'Devuelve coincidencias exactas',parametro:'valor',obj:d.objetos[0],col:d.campos[d.objetos[0]][0]});
  let borrador=base();
  if(es('Personalizada'))d.personal=base();
  if(es('Parámetro inválido'))borrador.parametro='';
  if(es('Nombre repetido'))d.nombre='Documentación';
  if(es('Sin campos'))d.campos[0]=d.salida[0]=[];
  if(es('Sin canales'))d.canales=[];
  if(es('Sin partición'))d.origen=1;
  if(es('Suspendido'))d.suspendido=true;
  if(es('WhatsApp'))canal=1;
  if(inicio==='ConectarMCP'&&canal===0&&!estricta&&!es('Asistente'))canal=2;
  if(numero()>=9)lista.unshift(d);
  const textoCampos=tipo=>d.objetos.map(i=>objetos[i]+' · '+nombres(i,d[tipo][i])).join('<br>');
  const resumen=()=>grid([[plat?'Ámbito':'Empresa',empresa],['Conexión',fuentes[d.origen]+' · SQL Server'],['Filas',d.origen?'Separadas por empresa':'Base exclusiva'],['Visibles',textoCampos('campos')],['Al modelo',estricta?'Ningún resultado':textoCampos('salida')]]);
  const enlace=()=>url+d.id;
  const destinos=()=>d.canales.map(i=>canales[i]).join(' · ');
  const externas=()=>d.canales.some(i=>i>=2);
  const herramientas=()=>automaticas.concat(d.personal?[d.personal.nombre]:[]);
  const personalizado=()=>d.personal?grid([['Herramienta',esc(d.personal.nombre)],['Descripción',esc(d.personal.descripcion)],['Entrada',esc(d.personal.parametro)+' · '+tipos[d.personal.obj][d.personal.col]],['Condición',objetos[d.personal.obj]+' · '+campos[d.personal.obj][d.personal.col]+' igual al valor recibido'],['Devuelve',nombres(d.personal.obj,d.campos[d.personal.obj])]]):'';
  const navegacion=['Base','Campos','Herramientas','Accesos','Prueba','Revisión'];
  const orden=[2,3,4,6,7,8];
  let maximo=numero();
  const banda=()=>'<nav class="ia-tab" aria-label="Pasos del MCP">'+navegacion.map((n,i)=>btn('mcPaso'+i,n,'',orden[i]===(numero()===5?4:numero())?'aria-current="step"':orden[i]>maximo?'disabled':'')).join('')+'</nav>';
  const comprobacion=()=>d.objetos.some(i=>!d.campos[i].length)?'Elegí al menos un campo en cada objeto.':!estricta&&d.objetos.some(i=>!d.salida[i].length)?'Elegí qué campos podrá recibir el modelo en cada objeto.':'';
  const listaObjetos=()=>objetos.map((n,i)=>pick('mcObjeto'+i,i===2?'Layers':'Boxes',n,(i===2?'Vista':'Tabla')+' · '+campos[i].length+' campos',d.objetos.includes(i))).join('');
  function pantalla(){
    const n=numero();
    const volver=btn('mcAtras','Volver');
    const sig=(t)=>main('mcSiguiente',t);
    let html='',acciones='',sub=empresa;
    if(n>1&&n<9)sub=esc(d.nombre)+' · Borrador v'+d.version;
    if(n>=9)sub=esc(d.nombre)+' · v'+d.version;
    switch(n){
      case 0:
        if(es('Sin permiso'))return [note('Necesitás permiso para administrar los MCP de este ámbito.','alert'),'',sub];
        if(es('Cargando'))return [note('Buscando servidores…'),btn('mcListo','Simular carga completa'),sub];
        html=box(plat?'Servidores de Plataforma':'Servidores de la empresa','Layers',pad((lista.length?input('mcBuscar','Buscar servidor',busqueda,'type="search" placeholder="Nombre del MCP"'):'')+
          '<div class="ia-items" data-lista>'+lista.map((x,i)=>pick('mcAbrir'+i,'Bot',esc(x.nombre),(x.suspendido?'Suspendido':'Publicado')+' · v'+x.version+' · '+x.canales.length+' canal'+(x.canales.length>1?'es':''))).join('')+'</div>'+
          '<div data-nada>'+note(lista.length?'No hay servidores con ese nombre.':'Creá tu primer MCP. Elegí una base y decidí qué pueden consultar las personas autorizadas.')+'</div>'),pill(empresa.split(' ').slice(0,2).join(' '),''))+
          note('Podés crear varios MCP para una misma base. Cada uno tiene su propia dirección, sus herramientas y sus accesos.');
        acciones=main('mcNuevo','Crear MCP');break;
      case 1:
        html=box('Identidad del servidor','Bot',pad(input('mcNombre','Nombre del MCP',d.nombre,'maxlength="80" placeholder="Elegí un nombre"')+
          input('mcDescripcion','Descripción opcional',d.descripcion,'maxlength="150"')+grid([[plat?'Ámbito':'Empresa',empresa],['Operaciones','Solo lectura']])))+
          box('Conexión SQL Server','Layers',es('Sin conexión')?pad(note('Todavía no hay una conexión verificada. Vinculá la base antes de continuar.','alert')+btn('mcAlta','Simular conexión verificada')):pad(
          fuentes.map((f,i)=>pick('mcBase'+i,'ShieldCheck',f,i?'Partición por empresa verificada':'Exclusiva de '+empresa,d.origen===i)).join('')));
        acciones=btn('mcSalir','Cancelar')+(es('Sin conexión')?'':sig('Explorar base'));break;
      case 2:
        if(['Sin objetos','Sin conexión segura','Sin partición'].includes(estado)){
          html=note(es('Sin partición')?'No se pudo verificar la separación de filas. Revisá el vínculo con la empresa.':es('Sin objetos')?'La cuenta de lectura no ve tablas ni vistas.':'No se pudo verificar la identidad del servidor. No se consultaron datos.','alert');
          acciones=volver+main('mcListo','Simular corrección');break;
        }
        html=box('Tablas y vistas','Layers',pad(input('mcFiltrar','Buscar en '+fuentes[d.origen],texto,'type="search"')+'<div class="ia-items" data-lista>'+listaObjetos()+'</div><div data-nada>'+note('No encontramos ese objeto.')+'</div>'),pill('SQL Server',''))+
          box('Relaciones detectadas','Boxes',pad('Registros · Categoría → Categorías · Código'+note('La relación orienta la selección. No habilita tablas adicionales ni cruces automáticos.')));
        acciones=sig('Elegir campos');break;
      case 3:
        html=(d.objetos.length>1?select('mcActivo','Objeto',d.objetos.map(i=>objetos[i]),d.objetos.indexOf(activo)):'')+
          '<div class="ia-two">'+box(objetos[activo]+' · Visibles','Layers',pad(campos[activo].map((c,i)=>pick('mcCampo'+i,'Check',c,tipos[activo][i],d.campos[activo].includes(i))).join('')))+
          box('Resultados para la IA','ShieldCheck',pad(estricta?note('Privacidad estricta. Solo se comparte la pregunta y la estructura permitida.'):(d.campos[activo].length?d.campos[activo].map(i=>pick('mcSale'+i,'ShieldCheck',campos[activo][i],d.salida[activo].includes(i)?'Puede salir':'Solo en el portal',d.salida[activo].includes(i))).join(''):note('Primero elegí los campos visibles.'))))+'</div>'+
          note(plat?'Solo fuentes propias de Plataforma. Los campos nuevos requieren revisión.':'La empresa se filtra en el servidor. Los campos nuevos requieren una revisión.');
        acciones=sig('Ver herramientas');break;
      case 4:
        html=box('Generadas automáticamente','Sparkles',automaticas.map((a,i)=>step(['Layers','Search','ChartColumn'][i],a,ayuda[i],'Lectura','')).join(''))+
          box('Personalizadas','Pencil',pad((d.personal?personalizado():note('Ya podés hacer preguntas. Agregá una herramienta solo si querés darle nombre y parámetros propios.'))+
          btn('mcEditar',d.personal?'Editar herramienta':'Agregar herramienta')+(d.personal?link('mcQuitar','Quitar del borrador'):'')));
        acciones=sig('Elegir accesos');break;
      case 5:{
        const e=elegibles(),a=e[indice()]||e[0];
        html=box('Nueva lectura','Pencil',pad(input('mcAlias','Nombre',borrador.nombre,'maxlength="64"')+
          input('mcAyuda','Qué hace',borrador.descripcion,'maxlength="120"')+
          select('mcCondicion','Buscar coincidencia exacta en',e.map(([i,j])=>objetos[i]+' · '+campos[i][j]),indice())+
          input('mcParam','Nombre del parámetro',borrador.parametro,'maxlength="36"')+
          grid([['Tipo de entrada',tipos[a[0]][a[1]]],['Devuelve',nombres(a[0],d.campos[a[0]])],['Comparte con IA',nombres(a[0],d.salida[a[0]])]])));
        acciones=btn('mcCancelar','Cancelar')+main('mcGuardar','Guardar herramienta');break;}
      case 6:
        html=box('Quién puede consultar','Users',pad(select('mcGrupo','Acceso en '+empresa,grupos,d.grupo)+
          note('Cada persona conserva sus permisos. Publicar no habilita el acceso anónimo.')))+
          box('Dónde se puede usar','MessageSquare',pad(canales.map((c,i)=>estricta&&i?step('LockKeyhole',c,'Resultados solo en el portal','Bloqueado',''):
          pick('mcCanal'+i,['Sparkles','MessageSquare','Boxes','Bot','Layers'][i],c,['Con la sesión activa','Solo cuentas internas verificadas','Conexión individual','Conexión individual','Cliente autorizado'][i],d.canales.includes(i))).join('')),pill(estricta?'Estricta':'Conversacional',''))+
          (d.canales.some(i=>i>0)?pick('mcAutorizar','ShieldCheck','Autorizar entrega fuera del portal','Solo los campos aprobados para la IA. El destino puede conservar la respuesta.',autorizar):'');
        acciones=es('Permiso insuficiente')?'':sig('Probar MCP');
        if(!acciones)html=note('Tu acceso permite revisar el borrador. Necesitás autorización para probarlo y publicarlo.','alert');
        break;
      case 7:{
        const i=d.objetos[0],pregunta='¿Qué datos hay en '+objetos[i]+'?';
        html=box('Vista previa','Bot',pad(select('mcIdentidad','Simular acceso',['Usuario autorizado','Usuario sin permiso'],permiso)+
          '<div class="ia-bubble">'+pregunta+'</div>'+
          (permiso?note('Acceso denegado. Sin herramientas visibles y sin consulta a la base.','alert'):es('Límite alcanzado')?note('Se alcanzó el límite de la prueba. El resultado quedó pendiente.','alert'):
          grid([['Herramienta',automaticas[1]],['En el portal',nombres(i,d.campos[i])],['Al modelo',nombres(i,d.salida[i])],['Otros canales',d.canales.some(c=>c>0)?nombres(i,d.salida[i]):'Deshabilitados']])+
          note('Respuesta simulada · '+d.campos[i].map(j=>campos[i][j]+' · '+[['R-018','17/12/2026','Ejemplo','A'],['A','Grupo 1','Ejemplo'],['17/12/2026','12']][i][j]).join(' / ')))),'<small>Datos ficticios</small>')+
          box('Alcance de la prueba','ShieldCheck',grid([['Acceso',grupos[d.grupo]],['Canales',destinos()],[plat?'Ámbito':'Empresa',empresa]]));
        acciones=permiso?btn('mcPermitido','Probar con permiso'):es('Límite alcanzado')?btn('mcListo','Simular nuevo cupo'):sig('Revisar publicación');break;}
      case 8:
        if(es('Cambió el esquema')||es('Conflicto')){
          html=note(es('Conflicto')?'Alguien guardó otra versión. No se modificó la publicación.':'Cambió la estructura de la base. Revisá los campos antes de repetir la prueba.','alert');acciones=btn('mcRevisar','Revisar de nuevo');break;
        }
        html=box(esc(d.nombre),'Bot',resumen(),pill('v'+d.version,''))+
          box('Al publicar','ShieldCheck',grid([['Herramientas',herramientas().map(esc).join(' · ')],['Acceso',grupos[d.grupo]],['Canales',destinos()],['Dirección',externas()?enlace():'Uso interno']])+personalizado())+
          pick('mcAcepto','Check','Confirmo el alcance y los destinos',d.version>1?'La revisión reemplazará la versión anterior.':'Se habilitará el acceso a las personas autorizadas.',confirmar);
        acciones=main('mcPublicar',d.version>1?'Publicar revisión':'Publicar MCP');break;
      case 9:
        html=box(esc(d.nombre),'CircleCheck',grid([[plat?'Ámbito':'Empresa',empresa],['Versión','v'+d.version+' · Solo lectura']]),pill('Publicado'))+
          box('Elegí dónde conectarlo','Layers',pad('<div class="ia-row">'+d.canales.map(i=>btn('mcDestino'+i,canales[i],i===canal?'btn primary':'btn','aria-pressed="'+(i===canal)+'"')).join('')+'</div>'+
          (canal>=2?input('mcUrl','URL del MCP · Ejemplo',enlace())+btn('mcSeleccionar','Seleccionar URL')+
          note('En '+canales[canal]+', agregá un servidor MCP remoto, pegá la URL e iniciá sesión. Revisá las herramientas disponibles. La URL sola no da acceso.'):
          note(canal?'Usá el chat interno de WhatsApp con una cuenta vinculada y verificada. Los contactos externos quedan excluidos.':'Abrí Inicio con tu cuenta autorizada. El Asistente ofrece las herramientas según tus permisos.'))))+
          note('Esta demostración no crea conexiones ni envía datos.');
        acciones=main('mcGestion','Administrar MCP');break;
      case 10:
        if(es('Acceso revocado'))return [note('Ya no tenés permiso para administrar este MCP.','alert'),'',empresa];
        if(es('Confirmar suspensión'))return [box('¿Suspender este MCP?','ShieldAlert',pad('Se interrumpe el acceso a '+esc(d.nombre)+' en todos los canales. Las demás publicaciones siguen activas.')),btn('mcGestion','Cancelar')+main('mcSuspender','Suspender'),sub];
        html=box(esc(d.nombre),'Bot',resumen()+grid([['Versión','v'+d.version],['Canales',destinos()],['Acceso',grupos[d.grupo]],['Herramientas',herramientas().map(esc).join(' · ')]]),pill(d.suspendido?'Suspendido':'Publicado',d.suspendido?'':'good'))+
        (d.suspendido?note('Se canceló el acceso en todos los canales. Revisá y probá una nueva versión para reactivar.','alert'):pad(link('mcConectar','Instrucciones de conexión')+link('mcPausa','Suspender en todos los canales')));
        acciones=btn('mcLista','Mis MCP')+main('mcRevision','Nueva revisión');break;
    }
    return [(n>1&&n<9&&n!==5?banda():'')+html,acciones,sub];
  }
  const ir=(p,estadoNuevo='')=>{pagina=paginas[p];estado=estadoNuevo;aviso='';maximo=Math.max(maximo,p);render('move')};
  function invalidar(){probado=confirmar=false;maximo=numero();autorizar=false}
  function alternar(a,i){if(a.includes(i))a.splice(a.indexOf(i),1);else a.push(i);a.sort((x,y)=>x-y)}
  function accion(k){
    aviso='';
    const n=numero(),i=Number(k.slice(-1));
    if(k==='mcNuevo'){permiso=0;d=inicial();d.nombre=d.descripcion='';d.objetos=[];d.salida=[[],[],[]];d.campos=[[],[],[]];d.canales=[0];d.id='p'+(lista.length+1)+'z8';original=null;maximo=1;texto='';invalidar();return ir(1)}
    if(k==='mcSalir'||k==='mcLista'){busqueda='';return ir(0)}
    if(k.startsWith('mcAbrir')){d=lista[+k.slice(7)];return ir(10)}
    if(k==='mcAtras')return ir(es('Confirmar suspensión')?10:n===5?4:n===6?4:n===9?10:n===10?0:n-1);
    if(k==='mcListo'||k==='mcAlta')return ir(n);
    if(k==='mcRevisar'){invalidar();maximo=2;return ir(2)}
    if(k.startsWith('mcPaso')){
      if(es('Conflicto')||es('Cambió el esquema'))maximo=2;
      const paso=orden[i];if(paso>maximo||paso===n)return;
      return ir(paso);
    }
    if(k.startsWith('mcBase')&&i!==d.origen){d.origen=i;d.objetos=[];d.campos=[[],[],[]];d.salida=[[],[],[]];d.personal=null;invalidar()}
    if(k.startsWith('mcObjeto')){alternar(d.objetos,i);d.campos[i]=[];d.salida[i]=[];d.personal=null;invalidar()}
    if(k.startsWith('mcCampo')){alternar(d.campos[activo],i);d.salida[activo]=d.salida[activo].filter(j=>d.campos[activo].includes(j));d.personal=null;invalidar()}
    if(k.startsWith('mcSale')){alternar(d.salida[activo],i);d.personal=null;invalidar()}
    if(k==='mcEditar'){borrador={...(d.personal||base())};return ir(5)}
    if(k==='mcCancelar')return ir(4);
    if(k==='mcGuardar'){
      if(!borrador.nombre.trim()||!borrador.descripcion.trim()||!borrador.parametro.trim())aviso='Completá el nombre, la descripción y el parámetro.';
      else if(automaticas.some(a=>a.toLowerCase()===borrador.nombre.trim().toLowerCase()))aviso='Ese nombre ya identifica otra herramienta.';
      else{d.personal={...borrador};invalidar();return ir(4)}
    }
    if(k==='mcQuitar'){d.personal=null;invalidar()}
    if(k.startsWith('mcCanal')){alternar(d.canales,i);invalidar()}
    if(k==='mcAutorizar'){autorizar=!autorizar;confirmar=probado=false;maximo=6}
    if(k==='mcPermitido'){permiso=0;return ir(7)}
    if(k==='mcAcepto')confirmar=!confirmar;
    if(k==='mcSiguiente'){
      if(n===1&&!d.nombre.trim())aviso='Ingresá un nombre para tu MCP.';
      else if(n===1&&lista.some(x=>x!==original&&x.nombre.toLowerCase()===d.nombre.trim().toLowerCase()))aviso='Ya existe un servidor con ese nombre en este ámbito.';
      else if(n===2&&!d.objetos.length)aviso='Elegí una tabla o vista para continuar.';
      else if(n===3&&comprobacion())aviso=comprobacion();
      else if(n===6&&!d.canales.length)aviso='Elegí al menos un canal.';
      else if(n===6&&d.canales.some(c=>c>0)&&!autorizar)aviso='Confirmá la entrega fuera del portal o dejá solo el Asistente.';
      else{
        if(n===2)activo=d.objetos[0];
        if(n===7)probado=true;
        return ir(n===4?6:n+1)
      }
    }
    if(k==='mcPublicar'){
      if(!probado||!confirmar)aviso='Revisá la prueba y confirmá el alcance antes de publicar.';
      else{d.suspendido=false;if(original)lista.splice(lista.indexOf(original),1,d);else lista.unshift(d);canal=d.canales.find(c=>c>=2)??d.canales[0];return ir(9)}
    }
    if(k.startsWith('mcDestino'))canal=i;
    if(k==='mcSeleccionar'){root.querySelector('[data-name=mcUrl]').select();return}
    if(k==='mcConectar'){canal=d.canales[0];return ir(9)}
    if(k==='mcGestion')return ir(10);
    if(k==='mcPausa')return ir(10,'Confirmar suspensión');
    if(k==='mcSuspender'){d.suspendido=true;return ir(10)}
    if(k==='mcRevision'){permiso=0;original=d;d=JSON.parse(JSON.stringify(d));d.version++;maximo=1;invalidar();texto='';return ir(1)}
    render(aviso?'move':k)
  }
  function filtrar(){
    const cont=root.querySelector('[data-lista]');if(!cont)return;
    let visibles=0;
    for(const item of cont.children){
      const ver=item.querySelector('b').textContent.toLowerCase().includes((numero()?texto:busqueda).toLowerCase().trim());
      item.style.display=ver?'':'none';if(ver)visibles++;
    }
    root.querySelector('[data-nada]').hidden=!!visibles;
  }
  function editar(k,v){
    if(k==='mcBuscar'){busqueda=v;return filtrar()}
    if(k==='mcFiltrar'){texto=v;return filtrar()}
    if(k==='mcNombre'){d.nombre=v;invalidar()}
    if(k==='mcDescripcion'){d.descripcion=v;invalidar()}
    if(k==='mcAlias')borrador.nombre=v;
    if(k==='mcAyuda')borrador.descripcion=v;
    if(k==='mcParam')borrador.parametro=v;
    if(k==='mcGrupo'){d.grupo=+v;invalidar();render()}
    if(k==='mcIdentidad'){permiso=+v;probado=confirmar=false;maximo=7;render()}
    if(k==='mcActivo'){activo=d.objetos[+v];render()}
    if(k==='mcCondicion'){[borrador.obj,borrador.col]=elegibles()[+v];render()}
  }
  return {pantalla,accion,editar,filtrar,get aviso(){return aviso},get titulo(){return titulos[pagina]},get atras(){return numero()&&!es('Sin permiso')&&!es('Acceso revocado')?'mcAtras':''}};
}
// Muestra del Estudio. Una conexión de ejemplo, uso directo y publicaciones independientes.
function conectoresDatos(inicio, caso, ui) {
  const {btn,main,link,pill,box,note,pad,grid,pick,input,step,esc,render,plataforma:plat}=ui;
  const titulos={Conectores:'Conectores',EnlaceBD:'Conectar base',PermisosBD:'Quién puede consultar',Publicaciones:'MCP personalizados',Personalizar:'Personalizar MCP'};
  const motores=['SQL Server','PostgreSQL','MySQL'];
  const perfiles=plat?['Ana · Operaciones','Luis · Control']:['Ventas','Administración'];
  const contexto=plat?'Plataforma':'Grupo Delta';
  const origen=plat?'Registro central':'Sistema de gestión';
  const columnas=plat?['Código','Zona','Responsable']:['Código','Zona','Vendedor'];
  const tabs=['Destinatarios','Herramientas','Campos y filas','Prueba'];
  let pagina=inicio,estado=caso,aviso='',motor=Math.max(0,motores.indexOf(caso)),propio=caso==='Túnel propio';
  let asignados=['Sin destinatarios','Varias empresas'].includes(caso)?[]:[1],sede=caso==='Varias empresas'?-1:0;
  let activo=['Conectores','Publicaciones','Personalizar'].includes(inicio)||caso==='Acceso habilitado';
  let sinDatos=caso==='Sin conexiones',soloConfig=caso==='Solo configuración',sinPublicar=caso==='Sin permiso para publicar';
  let pruebaDirecta=false,whatsapp=false,limitado=false;
  const estricta=caso==='Privacidad estricta';
  const alcance=()=>plat?'Plataforma':sede<0?'Elegí una empresa':sede?'Delta Sur':'Delta Norte';
  const ficha=()=>origen+' · '+alcance();
  const formato=(r,id)=>({id,rol:r,nombre:(plat?['Operaciones','Control']:['Comercial','Administración'])[r],extra:!!r,contar:true,listar:true,zona:!r,pausa:false,revision:1});
  let publicaciones=caso==='Sin publicaciones'?[]:[formato(0,1),formato(1,2)];
  if(caso==='Publicación en pausa')publicaciones[0].pausa=true;
  let borrador={...formato(0,3),nombre:'Consultas de zona',revision:0};
  let tab=Math.max(0,tabs.indexOf(caso)),actor=0,ensayado=false;
  if(['Vista previa','Sin permiso de lectura','Permiso revocado','Privacidad estricta'].includes(caso))tab=3;
  if(caso==='Sin permiso de lectura')actor=2;
  const ayuda=()=>plat?'Permiso individual de consulta':'Permiso de consulta en '+alcance();
  const espacio=(h)=>'<div class="ia-two">'+h+'</div>';
  const elegir=(id,nombres,elegido)=>'<div class="ia-row">'+nombres.map((n,i)=>btn(id+i,n,i===elegido?'btn primary':'btn','aria-pressed="'+(i===elegido)+'"')).join('')+'</div>';
  const listaCampos=x=>columnas.slice(0,x?3:2).join(' · ');
  const url=p=>'https://portal.example.org/'+(plat?'platform/':'')+'mcp/s/demo-'+p.id;
  const perfil=p=>perfiles[p.rol]+' · '+(p.zona?'Zona 3':'Todas las zonas permitidas');
  const selector=()=>plat?'Permisos individuales':'Roles de '+alcance();
  const botonesRol=()=>perfiles.map((r,i)=>pick('bdDirecto'+i,'Users',r,ayuda(),asignados.includes(i))).join('');
  const destino=()=>plat?'Operador':'Rol';
  const volver=()=>({Conectores:'cxCentro',EnlaceBD:'bdLista',PermisosBD:'bdLista',Publicaciones:'bdFicha',Personalizar:'bdCancelar'})[pagina];
  function pantalla(){
    let h='',a='',sub=ficha();
    if(pagina==='Conectores'){
      sub=contexto;
      h=box('Bases de datos','Layers',pad('<div class="ia-connectors">'+motores.map((n,i)=>pick('bdMotor'+i,'Boxes',n,i?'Lecturas · En evaluación':'Conexión por túnel')).join('')+'</div>'))+
        box('Servidores MCP','ArrowRight',pad(espacio(pick('bdRemoto','Layers','MCP remoto','Dirección HTTPS')+pick('bdLocal','Fingerprint','MCP local','Equipo vinculado'))))+
        box('Conexiones guardadas','History',pad(sinDatos?'Todavía no conectaste una base.':pick('bdAbrir','ShieldCheck',origen,'SQL Server · '+alcance()+' · Acceso verificado')));
      a=btn('cxCentro','Volver al centro');
    }
    if(pagina==='EnlaceBD'){
      sub=motores[motor]+' · '+contexto;
      h=box('Datos de conexión','Boxes',pad(espacio(input('bdBase','Base de datos','Registros')+input('bdCuenta','Cuenta de lectura','lector_portal'))+
        grid([['Servidor','datos.interno'],['Credencial','Ejemplo protegido'],[plat?'Titular':'Empresa',alcance()]])))+
        box('Túnel seguro','ShieldCheck',pad(elegir('bdTunel',['De Plataforma','Propio'],+propio)+
        (propio?'Usá el túnel que ya administra tu equipo.':'El cliente instala el túnel una sola vez. El conector se administra desde Plataforma.')))+
        (motor?note('Esta tecnología está en evaluación. Hay que verificar las operaciones disponibles antes de habilitarla.'):
        estado==='Sin señal'?note('No se pudo verificar el túnel. Revisá el servicio y volvé a probar.','alert'):
        estado==='Cuenta amplia'?note('La cuenta tiene permisos de escritura. Elegí una cuenta de solo lectura antes de continuar.','alert'):
        note('La prueba verifica identidad y permisos sin mostrar registros. Datos de ejemplo.'));
      a=btn('bdLista','Cancelar')+(motor?main('bdSQL','Ver SQL Server'):main('bdProbar',estado==='Sin señal'?'Reintentar':estado==='Cuenta amplia'?'Cambiar cuenta':'Probar conexión'));
    }
    if(pagina==='PermisosBD'){
      h=box(origen,'ShieldCheck',grid([['Conector','SQL Server · Solo lectura'],['Origen','1 vista · '+listaCampos(true)],['Acceso directo',pill(activo?'Habilitado':'Sin habilitar',activo?'good':'')]]))+
        (sede<0?box('Empresa de esta consulta','Building2',pad(elegir('bdSede',['Delta Norte','Delta Sur'],sede))):'')+
        (estado==='Cambio de esquema'?note('Cambió la vista. La lectura quedó suspendida hasta que revises el acceso.','alert'):
        sede<0?'':box(selector(),'Users',pad(botonesRol()+note(soloConfig?'Podés configurar el acceso. Tu cuenta no puede consultar registros.':'Solo las personas elegidas con permiso vigente pueden consultar. El acceso directo no publica un MCP.'))))+
        (sede<0||estado==='Cambio de esquema'?'':box('Uso en el asistente','Bot',pad(
          step('MessageSquare','Inicio','Cuenta autorizada','Incluido','good')+
          pick('bdWA','MessageSquare','WhatsApp interno','Solo cuentas vinculadas y autorizadas',whatsapp)+
          link('bdLimitar',limitado?'Mostrar los tres campos permitidos':'Restringir campos · Opcional')+
          (limitado?note('Solo se ofrecen Código y Zona. El tercer campo se excluye de consultas y filtros.'):'')+
          link('bdPublicaciones',activo?'MCP personalizados · Opcional':'Crear MCP sin habilitar acceso directo')+
          (pruebaDirecta?grid([['Pregunta','¿Cuántos registros hay en zona 3?'],['Respuesta',plat?'11 registros':sede?'4 registros':'12 registros'],['Acceso',asignados.map(i=>perfiles[i]).join(', ')],['Origen',ficha()]]):''))));
      a=estado==='Cambio de esquema'?main('bdRevisar','Revisar conexión'):activo?
        btn('bdPublicaciones','Ver MCP')+(soloConfig?'':main('bdPreguntar','Probar consulta')):
        btn('bdLista','Cancelar')+main('bdActivar','Habilitar acceso');
    }
    if(pagina==='Publicaciones'){
      h=box('Conexión compartida','Layers',grid([['Fuente',ficha()],['Acceso directo',activo?'Habilitado':'Sin habilitar'],['Campos disponibles',listaCampos(!limitado)]]))+
        box('Publicaciones','Boxes',pad(publicaciones.map((p,i)=>'<div class="ia-stack">'+pick('bdEditar'+i,'Layers',esc(p.nombre),perfil(p)+' · v'+p.revision+' · '+(p.pausa?'En pausa':'Publicada'))+
          (p.pausa?'':input('bdURL'+i,'Dirección de ejemplo',url(p)))+
          (sinPublicar?'':link('bdPausa'+i,p.pausa?'Revisar antes de reactivar':'Pausar '+esc(p.nombre)))+'</div>').join('')||'Esta conexión todavía no tiene publicaciones.'))+
        (sinPublicar?note('Podés revisar el catálogo. Para publicar o pausar necesitás permiso de publicación.'):note('Cada dirección exige autenticación. Pausar un MCP conserva el acceso de los otros.')+link('cxConstructor','Ver ejemplo de diseño avanzado'));
      a=btn('bdFicha','Volver')+(sinPublicar?'':main('bdNuevo','Crear MCP'));
    }
    if(pagina==='Personalizar'){
      const p=borrador;
      const puede=actor===p.rol&&estado!=='Permiso revocado';
      const mayor=activo&&asignados.includes(p.rol)&&(p.zona||!p.extra&&!limitado||!p.listar||!p.contar);
      h='<nav class="ia-tab" aria-label="Configurar publicación">'+tabs.map((t,i)=>btn('bdTab'+i,t,'',tab===i?'aria-current="step"':'')).join('')+'</nav>';
      if(tab===0)h+=box('Datos del MCP','Layers',pad(input('bdNombre','Nombre',p.nombre,'maxlength="42" autocomplete="off"')+grid([['Fuente',ficha()],['Destino','Clientes MCP autenticados']])) )+
        box(selector(),'Users',pad(perfiles.map((r,i)=>pick('bdRol'+i,'Users',r,ayuda(),p.rol===i)).join('')+
        note('Se respetan los permisos de cada persona. Quien configura la conexión no recibe acceso por hacerlo.')));
      if(tab===1)h+=box('Herramientas de lectura','Boxes',pad(
        pick('bdListar','Files','Listar registros','Buscar y paginar dentro del alcance autorizado.',p.listar)+
        pick('bdContar','ChartColumn','Contar registros','Aplicar las mismas condiciones al total.',p.contar)))+
        note('Las preguntas pueden variar. No hace falta guardar cada consulta.');
      if(tab===2)h+=box('Campos visibles','ShieldCheck',pad(
        step('Check','Código y Zona','De la vista autorizada','Incluidos','good')+
        (limitado?note('La conexión excluye '+columnas[2]+'.'):pick('bdExtra','Plus',columnas[2],'También permite filtrar por este dato.',p.extra))))+
        box('Filas permitidas','Layers',pad(elegir('bdFiltro',['Alcance completo','Solo zona 3'],+p.zona)+
        note('Siempre dentro de '+alcance()+'. La pregunta no puede quitar esta condición.')));
      if(tab===3)h+=box('Revisión de '+esc(p.nombre||'borrador'),'ShieldCheck',grid([[destino(),perfiles[p.rol]],['Herramientas',[p.listar?'Listar':'',p.contar?'Contar':''].filter(Boolean).join(' · ')||'Ninguna'],['Campos',listaCampos(p.extra&&!limitado)],['Filas',perfil(p)],['Revisión','v'+(p.revision+1)+' · '+alcance()]]))+
        (mayor?note('Este destinatario tiene acceso directo más amplio. Publicar este MCP conserva ese permiso.','alert'):'')+
        box('Simular permisos','Users',pad(elegir('bdActor',[...perfiles,'Solo configuración'],actor)+
        (estricta?note('Privacidad estricta. Esta lectura solo está disponible en el portal.','alert'):
        !puede?note(estado==='Permiso revocado'?'Se retiró el permiso. Se bloqueó la consulta y se descartó el resultado.':'Esta cuenta no puede descubrir ni consultar esta publicación.','alert'):
        ensayado?step('CircleCheck','Prueba correcta','El perfil elegido accede. Una cuenta sin permiso queda bloqueada.','Verificada','good'):
        note('Probá el acceso permitido y el denegado con información ficticia.'))));
      a=btn('bdCancelar','Cancelar')+(tab<3?main('bdSeguir','Continuar'):estricta||!puede?'':ensayado?main('bdPublicar','Publicar MCP'):main('bdEnsayar','Probar acceso'));
    }
    return [h,a,sub];
  }
  const ir=(t,s='')=>{pagina=t;estado=s;aviso='';render('move')};
  function accion(k){
    aviso='';
    const i=Number(k.match(/\d+$/)?.[0]||0);
    if(k==='bdLista')return ir('Conectores');
    if(k==='bdAbrir'||k==='bdFicha'){
      if(k==='bdAbrir'){motor=0;pruebaDirecta=false}
      return ir('PermisosBD');
    }
    if(k.startsWith('bdMotor')||k==='bdSQL'||k==='bdRevisar'){
      motor=i;propio=false;return ir('EnlaceBD');
    }
    if(k.startsWith('bdTunel'))propio=!!i;
    if(k==='bdProbar'){
      if(estado==='Cuenta amplia')return ir('EnlaceBD');
      activo=pruebaDirecta=limitado=whatsapp=sinDatos=false;sede=0;asignados=[];publicaciones=[];
      return ir('PermisosBD');
    }
    if(k==='bdPublicaciones'||k==='bdCancelar')return ir('Publicaciones');
    if(k.startsWith('bdDirecto')||k.startsWith('bdSede')||k==='bdWA'||k==='bdLimitar'){
      activo=pruebaDirecta=false;
      if(k.startsWith('bdSede'))sede=i;
      if(k.startsWith('bdDirecto'))asignados.includes(i)?asignados.splice(asignados.indexOf(i),1):asignados.push(i);
      if(k==='bdWA')whatsapp=!whatsapp;
      if(k==='bdLimitar'){limitado=!limitado;if(limitado)publicaciones.forEach(p=>{if(p.extra)p.pausa=true})}
    }
    if(k==='bdActivar'){
      if(sede<0)aviso='Elegí la empresa antes de habilitar la lectura.';
      else if(!asignados.length)aviso='Elegí al menos un destinatario.';
      else activo=true;
    }
    if(k==='bdPreguntar'&&!soloConfig&&activo)pruebaDirecta=true;
    if(k==='bdNuevo'||k.startsWith('bdEditar')||k.startsWith('bdPausa')){
      if(sinPublicar)aviso='No tenés permiso para editar esta publicación.';
      else if(k.startsWith('bdPausa')&&!publicaciones[i].pausa){publicaciones[i].pausa=true;return render('move')}
      else{
        borrador=k==='bdNuevo'?{...formato(0,publicaciones.length+1),nombre:'Consultas de zona',revision:0}:{...publicaciones[i]};
        if(limitado)borrador.extra=false;
        ensayado=false;tab=0;actor=borrador.rol;
        return ir('Personalizar');
      }
    }
    if(k.startsWith('bdTab')){tab=i;return render('move')}
    if(k.startsWith('bdRol')||k.startsWith('bdFiltro')||['bdListar','bdContar','bdExtra'].includes(k)){
      ensayado=false;
      if(k.startsWith('bdRol'))actor=borrador.rol=i;
      if(k.startsWith('bdFiltro'))borrador.zona=!!i;
      if(k==='bdListar')borrador.listar=!borrador.listar;
      if(k==='bdContar')borrador.contar=!borrador.contar;
      if(k==='bdExtra')borrador.extra=!borrador.extra;
    }
    if(k.startsWith('bdActor')){actor=i;ensayado=false}
    if(['bdSeguir','bdEnsayar','bdPublicar'].includes(k)){
      if(!borrador.nombre.trim()||publicaciones.some(p=>p.id!==borrador.id&&p.nombre.toLowerCase()===borrador.nombre.trim().toLowerCase())){tab=0;aviso='Escribí un nombre único para el MCP.'}
      else if(tab>0&&!borrador.contar&&!borrador.listar){tab=1;aviso='Elegí al menos una herramienta.'}
      else if(k==='bdSeguir'){tab++;return render('move')}
      else if(!estricta&&!sinPublicar&&actor===borrador.rol&&estado!=='Permiso revocado'){
        if(k==='bdEnsayar')ensayado=true;
        else if(ensayado){publicaciones[borrador.id-1]={...borrador,nombre:borrador.nombre.trim(),pausa:false,revision:borrador.revision+1};return ir('Publicaciones')}
      }
    }
    render(k==='bdPreguntar'||k==='bdActivar'?'move':k);
    if(k==='bdPreguntar')ui.root.querySelector('.ia-content').scrollTop=ui.root.querySelector('.ia-content').scrollHeight;
  }
  return {pantalla,accion,editar(k,v){if(k==='bdNombre'){borrador.nombre=v;ensayado=false}},filtrar(){},get aviso(){return aviso},get titulo(){return titulos[pagina]},get atras(){return volver()}};
}

// Propuesta de navegación. Todos los datos y efectos son de muestra, sin red ni credenciales.
function centroIntegraciones(inicio, caso, ui) {
  const {root,btn,main,link,pill,box,note,pad,grid,pick,input,select,step,esc,render,plataforma}=ui;
  const secciones={"Centro":"MCP e integraciones","Sistema":"MCP del sistema","Autorizar":"Autorizar cliente","Externos":"Conexiones externas","Destino":"Agregar conexión","Metodo":"Autenticación","Identidad":"Vincular acceso","Catalogo":"Aprobar herramientas","Asistentes":"Asignar asistentes","Simular":"Probar y habilitar","Estado":"Administrar conexión","Cliente":"Conectar un cliente","Via":"Origen de la conexión","Puente":"Conector local","Inferencia":"OpenRouter","Seleccion":"Modelo del asistente","Conversar":"Un solo asistente","DetalleUso":"Cómo se respondió"};
  const paginas=Object.keys(secciones);
  const clientes=['Codex','Claude','Otro cliente'],sistemas=['Servicio remoto','Registros locales'];
  let cliente=caso==='Claude'?1:0,local=caso==='MCP local'||inicio.endsWith('PuenteMCP'),confio=false;
  let prepago=!plataforma&&caso==='Prepago de Plataforma',vinculada=false,modeloIA=0,asistenteIA=0,ensayo=false,guardado=false;
  let porWhatsApp=caso.startsWith('WhatsApp'),fuente=caso==='Origen ambiguo'?-1:0,interna=false;
  const origen=inicio.replace(/^(Org|Plat)/,'').replace(/MCP$/,'');
  const ambito=plataforma?'Plataforma':'Grupo Delta';
  const titular=plataforma?'Martín Sosa':'Lucía Fernández';
  const alcance=plataforma?['Plataforma · Uso propio']:['Delta Norte S.A.','Delta Sur S.R.L.','Grupo Delta · Organización'];
  const asistentes=plataforma?['Operaciones de Plataforma','Soporte interno']:['Asistente de Inicio','Asistente del equipo'];
  const metodos=['OAuth personal','Cuenta técnica','Token Bearer','Clave de API','HTTP Basic','Servicio público','Método especial'];
  const detalle=['Cada persona vincula su cuenta con el proveedor.','OAuth de aplicación, sin sesión humana.','Token emitido por el proveedor.','Clave en un encabezado permitido.','Usuario técnico y contraseña por HTTPS.','Sin credenciales. Requiere aprobación.','Certificado, firma del proveedor u otro método.'];
  const permisos=plataforma?['Ver consumo de Plataforma','Revisar configuración']:['Consultar miembros','Invitar usuarios'];
  const herramientas=['Buscar registros','Ver detalle'];
  const urlSistema=plataforma?'https://portal.example.org/platform/mcp':'https://portal.example.org/mcp';
  let seccion=paginas.includes(origen)?origen:'Centro', estado=caso, aviso='', constructor=null;
  let nivel=0, nombre=local?'Registros locales':'Servicio de consulta', url='https://servicio.example.org/mcp';
  let metodo=Math.max(0,metodos.indexOf(caso)),registro=0,cabecera=0,propietario=0,credencial=false,cuenta=false;
  let elegidas=paginas.indexOf(seccion)>=8?[0]:[],destinos=caso==='Sin asignación'?[]:[0];
  let externo=caso==='Conexión pausada'||caso==='En pausa'?'En pausa':'Activa';
  let wa=false,confirmado=false,tecnica=false,autorizado=false,adicional=false;
  let prueba=paginas.indexOf(seccion)>=9,soloLectura=caso==='Acceso limitado';
  cuenta=paginas.indexOf(seccion)>=7;
  if(caso==='Destino bloqueado')url='http://destino.example.org';
  const es=s=>estado===s;
  const indice=()=>paginas.indexOf(seccion);
  const donde=()=>alcance[nivel];
  const agente=()=>destinos.map(i=>asistentes[i]).join(' · ');
  const lista=()=>elegidas.map(i=>herramientas[i]).join(' · ');
  const individual=()=>metodo===0||([2,3].includes(metodo)&&propietario===0);
  const quien=()=>local?'Técnica local':individual()?'Cada persona':metodo===5?'Sin credencial remota':'Identidad técnica';
  const botones=(items,seleccion,accion)=>'<div class="ia-row">'+items.map((s,i)=>btn(accion+i,s,i===seleccion?'btn primary':'btn','aria-pressed="'+(seleccion===i)+'"')).join('')+'</div>';
  const acceso=()=>grid([['Responsable',ambito],['Alcance',donde()],['Identidad',quien()],['Método',local?'Conector local · stdio':metodos[metodo]]]);
  const ir=(destino,s='')=>{seccion=destino;estado=s;aviso='';render('move')};
  function abrirConstructor(pantalla,estado){
    constructor=muestraMCP(pantalla,estado,ui);
  }
  if(['Conectores','EnlaceBD','PermisosBD','Publicaciones','Personalizar'].includes(origen))constructor=conectoresDatos(origen,caso,ui);
  else if(!paginas.includes(origen))abrirConstructor(origen+'MCP',caso);
  function pantalla(){
    if(constructor)return constructor.pantalla();
    let contenido='',acciones='',sub=ambito+(plataforma?' · Acceso propio':' · Organización');
    if(indice()>=5)sub=esc(nombre)+' · '+donde();
    const pasos=local?['Puente','Catalogo','Asistentes','Simular']:['Destino','Metodo','Identidad','Catalogo','Asistentes','Simular'];
    const etiquetas=local?['Equipo','Herramientas','Asistentes','Prueba']:['Destino','Método','Identidad','Herramientas','Asistentes','Prueba'];
    const ubicacion=pasos.indexOf(seccion);
    const banda=ubicacion<0?'':'<nav class="ia-tab" aria-label="Conectar un servidor">'+pasos.map((s,i)=>btn('cxPaso'+i,etiquetas[i],'',i===ubicacion?'aria-current="step"':i>ubicacion?'disabled':'')).join('')+'</nav>';
    switch(seccion){
      case 'Cliente':
        sub=ambito;
        contenido=box('Usar el sistema desde afuera','Layers',pad(botones(clientes,cliente,'nxCliente')+
          input('nxUrl','Dirección MCP de ejemplo',urlSistema)+btn('nxSeleccionar','Seleccionar dirección')+
          note('En '+clientes[cliente]+', agregá un servidor MCP remoto, pegá esta dirección y autorizá el acceso con tu cuenta.')))+
          box('Lo que vas a autorizar','ShieldCheck',grid([['Cuenta',titular],['Ámbito',ambito],['Cliente',clientes[cliente]],['Acceso','Solo tus permisos vigentes']]))+
          (es('Sin acceso externo')?note('Este cliente no está habilitado para tu cuenta.','alert'):note('La URL sola no da acceso. El cliente usa su propio modelo. Nunca recibe tu clave de OpenRouter.'));
        acciones=es('Sin acceso externo')?btn('cxSistema','Volver al sistema'):main('nxConsentir','Revisar autorización');break;
      case 'Via':
        sub=ambito;
        contenido=box('¿Dónde funciona el servidor?','Layers',pad(
          pick('nxRemoto','ArrowRight','MCP remoto','El proveedor te dio una URL HTTPS.',!local)+
          pick('nxLocal','Boxes','MCP local','Se ejecuta en un equipo autorizado de tu red.',local)))+
          box(local?'Equipo de confianza':'Servicio remoto',local?'Fingerprint':'ShieldCheck',pad(
          local?'El conector instalado en el equipo se comunica con el programa local. Los comandos y las claves quedan en ese equipo.':'Verificá la dirección y el método que anuncia el proveedor. Después elegí las herramientas disponibles.'))+
          note('En ambos casos podés limitar el uso a determinados asistentes y canales.');
        acciones=main('nxSeguir',local?'Elegir conector':'Configurar dirección');break;
      case 'Puente':{
        const error=['Equipo desconectado','Huella distinta','Sin conector'].includes(estado);
        sub=ambito;
        contenido=box('Conexión en tu red','Boxes',pad(input('cxNombre','Nombre de la conexión',nombre,'maxlength="75"')+
          (plataforma?grid([['Alcance',ambito]]):select('cxAmbito','Para quién',alcance,nivel))+
          (es('Sin conector')?note('Instalá el conector autorizado en el equipo que ejecuta el MCP. No pegues comandos en el portal.','alert'):
          grid([['Equipo',plataforma?'Operaciones · 02':'Equipo interno · 01'],['Servicio','Registros · stdio'],['Huella',es('Huella distinta')?'Cambió · revisar':'A3 · 42 · E8 · 71'],['Cuenta','Técnica local']]))))+
          (error?note(es('Huella distinta')?'El equipo no coincide con el aprobado. Verificá su identidad antes de vincularlo otra vez.':es('Equipo desconectado')?'El conector está sin conexión. No se usará otro equipo.':'Vinculá el equipo desde la instalación guiada.','alert'):
          pick('nxConfio','Fingerprint','Verifiqué el equipo y el servicio','El conector solo ofrece las lecturas que apruebes en el próximo paso.',confio))+
          note('El vínculo se inicia desde el equipo hacia el servicio seguro. No se abre un puerto de tu red.');
        acciones=error?btn('nxRestablecer','Simular vínculo verificado'):main('nxProbar','Probar conector');break;}
      case 'Inferencia':{
        sub=ambito+' · Configuración de IA';
        const lectura=es('Solo consumo'),error=es('Clave inválida')||es('Clave revocada');
        contenido=box('Cómo se paga el modelo','Coins',pad((plataforma?note('Clave propia de Plataforma para sus asistentes. La gestión del prepago de clientes queda separada.'):lectura?'':botones(['Clave propia','Prepago de Plataforma'],+prepago,'nxPago'))+
          grid([['Titular',prepago?'Plataforma':ambito],['Uso',ambito],['Proveedor','OpenRouter'],['Estado',error?estado:lectura?'Solo consulta':prepago?'Sin recarga automática':vinculada?'Clave de prueba lista':'Falta vincular']])) )+
          (lectura?note('Tu permiso te permite consultar el gasto sin administrar modelos ni claves.'):
          prepago?note('Se usa una clave exclusiva de esta organización. La consulta se detiene si falta saldo.'):
          box('Clave de API','KeyRound',pad(input('nxSecreto','Clave de inferencia · Solo ejemplo',vinculada?'•••• •••• · 72':'Sin clave')+
          btn('nxClave',vinculada?'Simular rotación':'Usar clave de prueba')+(vinculada?link('nxRevocar','Simular revocación'):'')+
          note('No ingreses una clave real. La clave de inferencia se usa para el modelo y nunca se entrega al MCP.'))))+
          (error?note('No se puede usar esta clave. Reemplazala para continuar. Se mantiene el titular elegido.','alert'):'');
        acciones=lectura?btn('cxCentro','Volver'):main('nxVerificar','Verificar y elegir modelo');break;}
      case 'Seleccion':{
        sub=ambito+' · OpenRouter';
        const error=es('Modelo incompatible')||es('Tope alcanzado');
        contenido=box('Modelo para este asistente','Bot',pad(select('nxAsistente','Asistente',asistentes,asistenteIA)+
          select('nxModelo','Modelo habilitado',['Claude · Anthropic','GPT · OpenAI'],modeloIA)+
          grid([['Procesamiento',modeloIA?'OpenAI vía OpenRouter':'Anthropic vía OpenRouter'],['Paga',prepago?'Plataforma':ambito],['Tope de ejemplo','USD 30 por mes'],['Herramientas',es('Modelo incompatible')?'No admitidas':'Admitidas']])) )+
          (error?note(es('Tope alcanzado')?'Se alcanzó el tope. La prueba no se envió.':'El modelo no admite herramientas. Elegí un modelo compatible.','alert'):
          guardado?note('Configuración de ejemplo guardada. Se aplicaría a los próximos turnos.'):ensayo?note('Prueba ficticia correcta. Se conserva el destino elegido.'):note('Probá con datos ficticios. Si falla, no se cambia de proveedor ni de cuenta.'))+
          note('Cambiar el modelo no modifica los permisos ni las conexiones MCP.');
        acciones=guardado?main('nxChat','Ver conversación'):error?btn('nxIA','Revisar configuración'):ensayo?main('nxGuardar','Guardar cambios'):main('nxEnsayo','Probar modelo');break;}
      case 'Conversar':{
        sub=donde()+' · '+asistentes[asistenteIA];
        const bloqueado=['Permiso revocado','Sin herramientas','WhatsApp sin vincular'].includes(estado);
        const interno=plataforma?'¿Cuánto consumimos este mes?':'Invitá a Sol al equipo.';
        const respuesta=plataforma?'El gasto estimado es de USD 12 este mes.':'Preparé la invitación. Revisá los datos y confirmala en el portal.';
        const burbuja=s=>'<div class="ia-bubble">'+s+'</div>';
        contenido=box('Asistente','Sparkles',pad(botones(['Inicio','WhatsApp interno'],+porWhatsApp,'nxChatCanal')+
          (bloqueado?note(es('WhatsApp sin vincular')?'Vinculá tu cuenta desde el portal para continuar.':es('Sin herramientas')?'No tengo una herramienta habilitada para ese pedido.':'Se retiró el permiso. No se entregaron resultados.','alert'):
          burbuja(interno)+respuesta+link('nxInterna',plataforma?'Ver origen interno':'Revisar invitación')+
          burbuja('¿Y qué registros cambiaron ayer?')+
          (fuente<0?'Puedo consultarlo en dos sistemas. ¿Cuál querés usar?':es('Sin coincidencias')?'No encontré registros.':'Encontré '+(fuente?'dos':'tres')+' registros modificados ayer en '+sistemas[fuente]+'.')+
          botones(sistemas,fuente,'nxFuente')+(fuente<0?'':link('nxDetalle','Ver origen y permisos')))))+
          note('Conversación ficticia. Cada pregunta se autoriza por separado.');
        acciones=btn('cxCentro','Volver al centro');break;}
      case 'DetalleUso':
        sub=donde()+' · '+(porWhatsApp?'WhatsApp interno':'Inicio');
        contenido=es('Sin acceso')||es('Conector sin conexión')?note(es('Sin acceso')?'Ya no tenés permiso para ver el detalle.':'El equipo quedó sin conexión. No se intentó otra fuente.','alert'):
          box(interna?'Sistema propio':sistemas[fuente],'ShieldCheck',grid([['Origen',interna?'Servicios del sistema':fuente?'Conector local':'MCP remoto'],['Acceso',donde()],['Canal',porWhatsApp?'WhatsApp interno':'Inicio'],['Cuenta',interna||!fuente?titular:'Técnica local'],['Operación',interna?permisos[plataforma?0:1]:'Buscar registros'],['Alcance',interna&&!plataforma?'Borrador sin enviar':'Solo lectura']]))+
          (interna&&!plataforma?note('Sol · Invitación pendiente. Confirmala con tus permisos desde la pantalla de usuarios.'):note('Se comprobó el permiso al consultar y al entregar la respuesta.'));
        acciones=btn('nxChat','Volver al chat');break;

      case 'Centro':
        if(es('Sin permiso'))return [note('Tu cuenta no tiene permiso para administrar integraciones.','alert'),'',sub];
        contenido=box('MCP e integraciones','Layers',pad(
          pick('bdCatalogo','Layers','Conectores','Usá una base de datos o vinculá un servidor MCP.')+
          pick('cxSistema','ShieldCheck','MCP del sistema','Usá las funciones permitidas desde un cliente externo.')+
          pick('cxExternos','ArrowRight','Conexiones externas','Traé herramientas de otros servicios a tus asistentes.')+
          pick('bdGestion','Boxes','MCP personalizados','Publicá distintas herramientas sobre la misma conexión.')))+
          note(plataforma?'Estás configurando las herramientas del equipo de Plataforma. La asistencia a una organización se realiza desde su ficha.':'Administrás los accesos de Grupo Delta. Podés limitar una conexión a una empresa.');
        contenido+=box('Asistente e IA','Bot',pad(link('nxIA','Configurar OpenRouter')+link('nxChat','Probar una conversación')));
        acciones=btn('cxNuevo','Otro MCP')+main('bdCatalogo','Conectar');break;
      case 'Sistema':
        contenido=box('Acceso desde otros clientes','Layers',pad(input('cxDireccion','Dirección de ejemplo',urlSistema)+
          (plataforma?note('El operador usa su propia cuenta. Solo se ofrecen funciones de Plataforma.'):botones(['Mi cuenta','Integración'],+tecnica,'cxTipo'))+
          grid([['Identidad',tecnica?'Sistema autorizado':titular],['Acceso',tecnica?'Roles de la credencial':'Permisos personales'],['Ámbito',ambito]])))+
          box('Herramientas disponibles','ShieldCheck',step('Search',permisos[0],'Permiso vigente','Lectura','')+
          (soloLectura||tecnica?'':step(plataforma?'Settings2':'Users',permisos[1],plataforma?'Sin datos de organizaciones':'Requiere confirmación',plataforma?'Lectura':'Acción','')))+
          note('La URL identifica el servicio. Cada cliente necesita su propia autorización.');
        acciones=tecnica?main('cxAutorizar','Revisar credencial'):main('nxClienteAbrir','Conectar cliente');break;
      case 'Autorizar':
        contenido=box(tecnica?'Integración de ejemplo':'Permisos solicitados','KeyRound',grid([['Cliente',tecnica?'Proceso interno':clientes[cliente]],['Identidad',tecnica?'Credencial de integración':titular],['Acceso',ambito],['Estado',es('Cliente revocado')?'Revocado':autorizado?'Autorizado':'Por confirmar']]))+
          (autorizado||es('Cliente revocado')?note(es('Cliente revocado')?'Se retiró el acceso de este cliente. Los demás conservan sus permisos.':'El cliente tiene acceso solo a las herramientas confirmadas.'):pad(
          step('ShieldCheck',permisos[0],'Lectura solicitada','Incluida','')+
          (soloLectura||tecnica?'':pick('cxExtra','Plus',permisos[1],plataforma?'Solo consulta':'Confirmar antes de enviar cada invitación',adicional))+
          note(tecnica?'Usá una credencial con roles propios. La rotación y la baja se administran en Integraciones.':'Si perdés un permiso, el cliente también deja de poder usarlo.')));
        acciones=es('Cliente revocado')?btn('cxCentro','Volver al inicio'):autorizado?btn('cxRetirar','Revocar acceso'):btn('cxSistema','Cancelar')+main('cxPermitir','Autorizar ejemplo');break;
      case 'Externos':
        contenido=box('Servidores conectados','Layers',pad(es('Sin conexiones')||externo==='Eliminada'?note('Agregá una conexión para ofrecer herramientas a un asistente.'):
          pick('cxEstado','Bot',esc(nombre),externo+' · '+donde()+' · '+(local?'Conector local':metodos[metodo]))))+
          note('Agregar un servidor no habilita sus herramientas. Primero verificá la identidad, elegí las lecturas y asigná los asistentes.');
        acciones=main('cxNuevo','Agregar conexión');break;
      case 'Destino':
        contenido=box('Servidor remoto','Layers',pad(input('cxNombre','Nombre de la conexión',nombre,'maxlength="75"')+input('cxUrl','URL HTTPS de ejemplo',url,'type="url" autocomplete="off"')+
          (plataforma?grid([['Alcance',donde()]]):select('cxAmbito','Para quién',alcance,nivel))))+
          (es('Destino bloqueado')?note('Dirección no permitida. Revisá el dominio y quitá credenciales o parámetros de la URL.','alert'):es('Sin respuesta')?note('El servidor no respondió. Ninguna herramienta se habilitó.','alert'):
          note('La detección revisa la dirección y el método anunciado sin enviar credenciales. Esta maqueta solo simula el resultado.'));
        acciones=es('Sin respuesta')?btn('cxReintentar','Reintentar'):main('cxDetectar','Detectar acceso');break;
      case 'Metodo':
        contenido=box('Cómo se identifica el asistente','KeyRound',pad(
          note(es('Sin detección')?'No se anunció un método compatible. Consultá la documentación del proveedor.':'El ejemplo anuncia OAuth personal. Revisá las alternativas admitidas por tu proveedor.')+
          '<div class="ia-items">'+metodos.map((s,i)=>pick('cxMetodo'+i,['Users','Bot','KeyRound','KeyRound','LockKeyhole','Layers','Settings2'][i],s,detalle[i],metodo===i)).join('')+'</div>'))+
          (metodo===6?note('Este método requiere un conector revisado. La conexión queda sin habilitar. No pegues claves ni comandos.','alert'):'');
        acciones=metodo===6?btn('cxVolver','Revisar destino'):main('cxIdentidad','Configurar acceso');break;
      case 'Identidad':{
        const registroPrevio=registro===1||metodo===1;
        const oauth=metodo<=1;
        const campos=metodo===0?select('cxRegistro','Registro de la aplicación',['Automático si está disponible','Aplicación registrada'],registro):metodo===3?select('cxHeader','Encabezado permitido',['X-API-Key','Api-Key'],cabecera):'';
        contenido=box(metodos[metodo],'KeyRound',pad(([2,3].includes(metodo)?select('cxPropietario','Quién aporta la credencial',['Cada persona','Cuenta técnica compartida'],propietario):'')+campos+
          grid([['Servidor',esc(url)],['Cuenta',quien()],...(oauth?[['Emisor','login.example.org'],['Permiso solicitado','Leer registros']]:[]),
            ...(registroPrevio&&oauth?[['ID de aplicación','app-•••72']]:[]),...(metodo===4?[['Identificador','cuenta-•••']]:[]),
            ...(metodo===0?[['Retorno','portal.example.org']]:[])])+
          (es('Consentimiento cancelado')?note('No se concedió acceso. Volvé a vincular tu cuenta.','alert'):'')+
          (metodo===0?note('Vinculá tu cuenta para revisar el catálogo. Después cada persona deberá autorizar la suya.'):
          metodo===5?note('El proveedor no pide credenciales. Se conservan los permisos locales. Solo se permiten consultas aprobadas.','alert'):
          pick('cxCredencial','LockKeyhole',credencial?'Credencial de prueba vinculada':'Usar credencial de prueba','Muestra sin valor real. El secreto queda oculto.',credencial))))+
          ([2,3].includes(metodo)&&individual()?note('Cada persona vincula su propia credencial. La tuya no se comparte con el equipo.'):metodo!==0&&metodo!==5?note('Quienes usen esta conexión compartirán los permisos de la cuenta técnica, limitados por las reglas locales.','alert'):'');
        acciones=main('cxProbar',metodo===0?'Simular inicio de sesión':'Probar conexión');break;}
      case 'Catalogo':
        contenido=box('Prueba de conexión','ShieldCheck',acceso(),pill('Verificada'))+
          (es('Sin herramientas')?note('La cuenta no tiene lecturas disponibles. Revisá sus permisos.','alert'):
          box('Permitir herramientas de lectura','Layers',pad(
            (es('Esquema modificado')?note('Cambió la entrada de Buscar registros. Su aprobación anterior ya no vale. Revisá la nueva versión.','alert'):'')+
            herramientas.map((s,i)=>pick('cxLectura'+i,'Search',s,i?'Recibe código · Devuelve fecha y estado':es('Esquema modificado')?'Ahora requiere fecha · Devuelve códigos':'Recibe texto · Devuelve códigos',elegidas.includes(i))).join('')+
            step('LockKeyhole','Eliminar registro','Escritura no habilitada','Excluida',''))));
        acciones=es('Sin herramientas')?btn('cxVolver','Revisar acceso'):main('cxAsignar','Asignar asistentes');break;
      case 'Asistentes':
        contenido=box('Quién puede usar la conexión','Bot',pad(
          asistentes.map((s,i)=>pick('cxAgente'+i,'Bot',s,(i?'Asistente personalizado':'Asistente principal')+' · '+donde(),destinos.includes(i))).join('')+
          pick('cxWa','MessageSquare','WhatsApp interno','Solo cuentas verificadas y vinculadas',wa)))+
          box('Permisos efectivos','ShieldCheck',grid([['Herramientas',lista()],['Identidad',quien()],['Canales',wa?'Inicio y WhatsApp interno':'Inicio']]))+
          (es('Acceso personal pendiente')?note('Falta vincular la cuenta de la persona. No se usará la del administrador.','alert'):
          note('El asistente respeta los permisos locales de quien pregunta y las restricciones del proveedor.'));
        acciones=es('Acceso personal pendiente')?btn('cxIdentidad','Vincular cuenta'):main('cxSimular','Probar asignación');break;
      case 'Simular':
        contenido=box(esc(nombre),'ShieldCheck',acceso()+grid([['Asistentes',agente()],['Herramientas',lista()],['Canales',wa?'Inicio y WhatsApp interno':'Inicio']]))+
          (es('Espera incierta')?note('No se confirmó el resultado. Comprobá el estado antes de repetir la prueba.','alert'):es('Permiso retirado')?note('La persona ya no tiene acceso. No se entregaron datos.','alert'):
          box('Prueba con datos ficticios','Bot',step('Check',herramientas[elegidas[0]],'Acceso verificado','Permitida')+
            step('LockKeyhole','Eliminar registro','Sin llamada al proveedor','Denegada',''))+
          pick('cxConfirmar','ShieldCheck','Confirmo los accesos y destinos','Las herramientas solo estarán disponibles en esta asignación.',confirmado));
        acciones=es('Espera incierta')?btn('cxResolver','Verificar estado'):es('Permiso retirado')?btn('cxVolver','Revisar accesos'):main('cxHabilitar','Habilitar conexión');break;
      case 'Estado':{
        const revisar=es('Revisión necesaria'),vencida=es('Volver a vincular'),pausa=externo==='En pausa';
        contenido=box(esc(nombre),'Layers',acceso()+grid([['Asistentes',agente()],['Herramientas',lista()],['Canales',wa?'Inicio y WhatsApp interno':'Inicio']]),pill(revisar?'En revisión':vencida?'Vencida':externo,pausa||revisar||vencida?'':'good'))+
          (revisar?note('El proveedor cambió una herramienta. Se bloqueó hasta revisar el esquema.','alert'):vencida?note('Venció la autorización. Volvé a vincular la identidad sin cambiar de cuenta automáticamente.','alert'):pausa?note('Todos los asistentes de esta conexión perdieron acceso. Probala antes de reactivar.'):note('La conexión está disponible para los asistentes seleccionados. No se publica en el MCP del sistema.'))+
          (es('Quitar')?note('¿Quitar el acceso local de todos los asistentes? Revisá también la autorización en el proveedor.','alert'):pad(link('cxRenovar',metodo===0?'Volver a vincular':'Actualizar acceso')+link('cxQuitar','Quitar conexión')));
        acciones=es('Quitar')?btn('cxEstado','Cancelar')+main('cxBorrar','Quitar'):vencida?main('cxRenovar','Vincular cuenta'):revisar?main('cxRevision','Revisar cambios'):pausa?main('cxRenovar','Volver a probar'):btn('cxPausa','Pausar conexión');break;}
    }
    return [banda+contenido,acciones,sub];
  }
  function limpiar(){elegidas=[];destinos=[];wa=confirmado=credencial=cuenta=prueba=false}
  function alternar(a,i){a.includes(i)?a.splice(a.indexOf(i),1):a.push(i)}
  function accion(k){
    if(k==='cxCentro'){constructor=null;return ir('Centro')}
    if(k==='bdCatalogo'||k==='bdGestion'){constructor=conectoresDatos(k==='bdGestion'?'Publicaciones':'Conectores','',ui);return render('move')}
    if(k==='bdRemoto'||k==='bdLocal'){constructor=null;limpiar();local=k==='bdLocal';confio=false;nivel=metodo=registro=cabecera=propietario=0;nombre=local?'Registros locales':'Servicio de consulta';url='https://servicio.example.org/mcp';return ir(local?'Puente':'Destino')}
    if(constructor&&k!=='cxConstructor')return constructor.accion(k);
    aviso='';
    const i=Number(k.slice(-1));
    if(k==='nxClienteAbrir')return ir('Cliente');
    if(/^nxCliente\d$/.test(k)){cliente=i;autorizado=adicional=false}
    if(k==='nxSeleccionar'){root.querySelector('[data-name=nxUrl]').select();return}
    if(k==='nxConsentir')return ir('Autorizar');
    if(k==='nxLocal'||k==='nxRemoto'){local=k==='nxLocal';confio=false;limpiar()}
    if(k==='nxSeguir'){nombre=local?'Registros locales':'Servicio de consulta';return ir(local?'Puente':'Destino')}
    if(k==='nxRestablecer'){confio=false;return ir('Puente')}
    if(k==='nxConfio')confio=!confio;
    if(k==='nxProbar'){
      if(!nombre.trim())aviso='Ingresá un nombre para la conexión.';
      else if(!confio)aviso='Verificá la identidad del equipo antes de continuar.';
      else{limpiar();cuenta=true;return ir('Catalogo')}
    }
    if(k==='nxIA'){ensayo=guardado=false;return ir('Inferencia')}
    if(k.startsWith('nxPago')){prepago=!!i;vinculada=ensayo=guardado=false;estado=''}
    if(k==='nxClave'){vinculada=true;estado='';ensayo=guardado=false}
    if(k==='nxRevocar'){vinculada=false;return ir('Inferencia','Clave revocada')}
    if(k==='nxVerificar'){
      if(!vinculada&&!prepago)aviso='Vinculá una clave de prueba para seguir.';
      else{ensayo=guardado=false;return ir('Seleccion')}
    }
    if(k==='nxEnsayo')ensayo=true;
    if(k==='nxGuardar'&&ensayo)guardado=true;
    if(k==='nxChat')return ir('Conversar');
    if(k.startsWith('nxChatCanal')){porWhatsApp=!!i;fuente=-1;estado=''}
    if(k.startsWith('nxFuente'))fuente=i;
    if(k==='nxDetalle'||k==='nxInterna'){interna=k==='nxInterna';return ir('DetalleUso')}
    if(k==='cxVolver'){
      if(seccion==='Catalogo'&&local){confio=false;return ir('Puente')}
      if(seccion==='Autorizar'&&!tecnica)return ir('Cliente');
      if(['Cliente','Via','Puente','Inferencia','Seleccion','Conversar','DetalleUso','Destino'].includes(seccion))
        return ir(({Cliente:'Sistema',Via:'Externos',Puente:'Via',Destino:'Via',Inferencia:'Centro',Seleccion:'Inferencia',Conversar:'Centro',DetalleUso:'Conversar'})[seccion]);
      if(es('Quitar'))return ir('Estado');
      return ir(({Sistema:'Centro',Autorizar:'Sistema',Externos:'Centro',Destino:'Externos',Estado:'Externos'})[seccion]||paginas[indice()-1]);
    }
    if(k.startsWith('cxPaso')){
      const paso=local?['Puente','Catalogo','Asistentes','Simular'][i]:paginas[i+4];
      if(paso==='Puente')confio=false;
      if(paginas.indexOf(paso)<indice())return ir(paso);
      return
    }
    if(k==='cxConstructor'){abrirConstructor('ServidoresMCP','');return render('move')}
    if(k==='cxSistema'||k==='cxExternos'||k==='cxEstado'||k==='cxAutorizar')return ir(k.slice(2));
    if(k.startsWith('cxTipo')){tecnica=!!i;autorizado=adicional=false}
    if(k==='cxExtra')adicional=!adicional;
    if(k==='cxPermitir'){autorizado=true;estado=''}
    if(k==='cxRetirar'){autorizado=adicional=false;return ir('Autorizar','Cliente revocado')}
    if(k==='cxNuevo'){limpiar();local=confio=false;nivel=metodo=registro=cabecera=propietario=0;nombre='Servicio de consulta';url='https://servicio.example.org/mcp';return ir('Via')}
    if(k==='cxReintentar')return ir('Destino');
    if(k==='cxDetectar'){
      if(!nombre.trim())aviso='Ingresá un nombre.';
      else if(!/^https:\/\/[a-z0-9-]+\.example\.org(\/[\w/-]*)?$/i.test(url))aviso='Usá una URL ficticia HTTPS como https://servicio.example.org/mcp, sin secretos.';
      else{limpiar();return ir('Metodo')}
    }
    if(k.startsWith('cxMetodo')){metodo=i;propietario=0;limpiar()}
    if(k==='cxIdentidad'||k==='cxRenovar'){limpiar();confio=false;return ir(local?'Puente':'Identidad')}
    if(k==='cxCredencial')credencial=!credencial;
    if(k==='cxProbar'){
      if(metodo>0&&metodo<5&&!credencial)aviso='Vinculá primero la credencial de prueba.';
      else{cuenta=true;elegidas=[];return ir('Catalogo')}
    }
    if(k.startsWith('cxLectura')){confirmado=prueba=false;alternar(elegidas,i)}
    if(k==='cxAsignar'){
      if(!elegidas.length)aviso='Aprobá al menos una lectura.';
      else return ir('Asistentes')
    }
    if(k.startsWith('cxAgente'))alternar(destinos,i);
    if(k==='cxWa')wa=!wa;
    if(k==='cxSimular'){
      if(!destinos.length)aviso='Elegí al menos un asistente.';
      else{prueba=true;confirmado=false;return ir('Simular')}
    }
    if(k==='cxResolver'){prueba=true;return ir('Simular')}
    if(k==='cxConfirmar')confirmado=!confirmado;
    if(k==='cxHabilitar'){
      if(!prueba||!cuenta)aviso='Revisá la identidad y repetí la prueba.';
      else if(!confirmado)aviso='Confirmá el alcance de la conexión.';
      else{externo='Activa';return ir('Estado')}
    }
    if(k==='cxPausa'){externo='En pausa';return ir('Estado')}
    if(k==='cxQuitar')return ir('Estado','Quitar');
    if(k==='cxBorrar'){limpiar();externo='Eliminada';return ir('Externos','Sin conexiones')}
    if(k==='cxRevision'){confirmado=prueba=false;elegidas=[];return ir('Catalogo','Esquema modificado')}
    render(aviso?'move':k)
  }
  function editar(k,v){
    if(constructor)return constructor.editar(k,v);
    if(k==='cxNombre')nombre=v;
    if(k==='cxUrl'){url=v;estado=''}
    if(k==='cxRegistro')registro=+v;
    if(k==='cxHeader')cabecera=+v;
    if(k==='cxPropietario')propietario=+v;
    if(k==='cxAmbito'){nivel=+v;confio=false}
    if(k==='nxAsistente'||k==='nxModelo'){if(k==='nxModelo')modeloIA=+v;else asistenteIA=+v;ensayo=guardado=false;render()}
    if(['cxRegistro','cxHeader','cxAmbito','cxPropietario'].includes(k)){limpiar();render()}
  }
  return {pantalla,accion,editar,filtrar(){constructor?.filtrar()},get aviso(){return constructor?constructor.aviso:aviso},
    get titulo(){return constructor?constructor.titulo:secciones[seccion]},
    get atras(){return constructor?constructor.atras||'cxCentro':indice()?'cxVolver':''}};
}
// Muestra local de atención. Las sesiones de cliente, operador y administración son independientes.
function atencionDemo(inicio, caso, ui) {
  const {root,icon,btn,main,link,pill,box,note,pad,grid,pick,input,select,step,esc}=ui;
  const titulos={Saludo:'Conversar',Identidad:'Verificar identidad',Consulta:'Mi solicitud',Motivo:'Hablar con alguien',Espera:'Atención al cliente',
    Cola:'Clientes',Resumen:'Recibir conversación',Atender:'Atención manual',Ayuda:'Ayuda privada',Pasar:'Pasar conversación',Volver:'Devolver al asistente',
    Perfil:'Asistente de atención',Proceso:'Proceso de atención',Ensayo:'Probar la atención',Web:'Asistente en Inicio'};
  let vista=inicio.slice(2), estado=caso;
  const es=(...nombres)=>nombres.includes(estado);
  const cliente=['Saludo','Identidad','Consulta','Motivo','Espera'].includes(vista);
  const admin=['Perfil','Proceso','Ensayo','Web'].includes(vista);
  const equipos=['Gestiones','Ventas','Atención general'];
  const borrador='¡Hola, Camila! Soy Lucía. Te acompaño con la solicitud. ¿Querés que revisemos juntas el acceso al portal?';
  let frase='',ultima='';
  let confirmado=(vista==='Consulta'&&!es('Acceso retirado'))||es('Identidad verificada'),motivo=es('Otra consulta')?2:0,asesor=es('A otra persona','Ya no disponible');
  let texto=es('Revisar borrador')?borrador:'',aviso='',equipo=0,confirmar=false,autorizado=!es('Acceso sin configurar');
  let nombre='Sofía',tono=0,proceso=0,publicado=false,editado=es('Cambio sin guardar');
  let canal=es('Persona')?1:es('Internos por WhatsApp','Sin vínculo','Privacidad estricta')?2:0;
  let opcion=es('Dato privado')?1:es('Derivación')?2:0;
  const fila=h=>'<div class="ia-row">'+h+'</div>';
  const par=(a,b)=>'<div class="at-par">'+a+b+'</div>';
  const opciones=(key,items,v)=>fila(items.map((x,i)=>btn(key+i,x,i===v?'btn primary':'btn','aria-pressed="'+(i===v)+'"')).join(''));
  const mensaje=(autor,t,propio=false)=>'<div class="at-msg'+(propio?' propio':'')+'"><strong>'+autor+'</strong><p>'+t+'</p></div>';
  const deCliente=t=>mensaje(cliente?'Vos':'Camila',t,cliente);
  const ia=t=>mensaje('Sofía · Asistente virtual',t);
  const dialogo=(titulo,h)=>box(titulo,'MessageSquare','<div class="at-hilo">'+h+'</div>');
  const interno=t=>'<div class="at-privado">'+icon('LockKeyhole')+'<b>Solo para el equipo</b></div>'+t;
  const ficha=()=>grid([['Motivo','Seguimiento de solicitud'],['Identidad',confirmado?'Verificada para esta gestión':'Sin verificar'],['Equipo','Gestiones'],['Origen','WhatsApp · Clientes']]);
  const saludo=deCliente('Hola, ¿cómo estás?')+ia('¡Hola! Muy bien, gracias. Soy Sofía, el asistente virtual de Grupo Delta. ¿En qué te puedo ayudar?');
  const consulta=deCliente('¿Cómo va mi solicitud?');
  const pase=ia('¿Querés que te comunique con una persona?')+deCliente('Sí, por favor.');
  const entrada=()=>dialogo('Camila Ríos',consulta+(confirmado?ia('Verificamos tu cuenta.'):ia('No pudimos verificar tu cuenta.'))+pase);
  const nombreEquipo=()=>equipos[motivo];
  const gestiones=['Estado de solicitud','Seguimiento de entrega'];
  const lector=()=>proceso?'Mis entregas':'Mis solicitudes';
  const retroceso={Identidad:'Saludo',Consulta:'Saludo',Motivo:'Saludo',Resumen:'Cola',Ayuda:'Atender',Pasar:'Atender',Volver:'Atender',Proceso:'Perfil',Ensayo:'Proceso',Web:'Ensayo'};
  function recorridoCliente(){
    let h='',a='';
    if(vista==='Saludo'){
      h=dialogo('Grupo Delta',saludo+(ultima?deCliente(esc(ultima))+ia('Gracias por escribirme. ¿Me contás un poco más así te puedo orientar?'):es('Horario confirmado')?deCliente('¿A qué hora abren?')+ia('De lunes a viernes abrimos de 9 a 17. ¿Querés consultar algo más?'):
        es('Sin respuesta confirmada')?deCliente('¿Abren el feriado?')+ia('Todavía no tengo confirmado el horario del feriado. ¿Te comunico con el equipo?'):
        es('Audio sin transcribir')?deCliente('Audio · 0:16')+ia('No pude escuchar el audio. ¿Podés escribirme o preferís hablar con alguien?'):''))+
        box('Probar otro mensaje','ArrowRight',pad(pick('horario','Clock3','¿A qué hora abren?','Información general')+pick('Identidad','History','¿Cómo va mi solicitud?','Verificar mi cuenta en el portal')+pick('Motivo','Users','Quiero hablar con alguien','Continuar en este chat')));
      a='<div class="at-compose">'+input('ejemplo','Usá datos ficticios',frase,'placeholder="Escribí acá" maxlength="160"')+main('decir','Simular envío')+'</div>';
    }
    if(vista==='Identidad'){
      const fallo=es('Verificación fallida','Enlace vencido','Verificación cancelada'),pendiente=es('Verificación pendiente');
      h=dialogo('Grupo Delta',consulta+ia('Para mostrarte tu solicitud necesito verificar tu cuenta de Grupo Delta. Hacelo desde el portal. No me envíes claves ni documentos por chat.'))+
        box('Acceso a tu solicitud','ShieldCheck',grid([['Cuenta','Tu cuenta personal'],['Uso','Solo esta gestión'],['Estado',fallo?estado:pendiente?'Esperando al portal':'Sin verificar']])+
        pad(fallo?note('No se mostró información privada. Podés volver a intentarlo o pedir ayuda.','alert'):pendiente?fila(btn('fallar','Simular rechazo')+btn('cancelar','Cancelar')):note('Ejemplo de verificación. No ingreses datos reales.')));
      a=btn('Motivo','Pedir ayuda')+main(pendiente?'validar':'portal',pendiente?'Simular validación':fallo?'Reintentar':'Ir al portal');
    }
    if(vista==='Consulta'){
      const bloqueada=es('Acceso retirado','Servicio no disponible');
      h=dialogo('Grupo Delta',consulta+(bloqueada?ia('No puedo consultar tu solicitud ahora. ¿Querés hablar con alguien?'):
        ia('Tu solicitud de cambio está en revisión. La recibimos el martes.')+(es('Segunda pregunta')?deCliente('¿Y tengo que enviar algo más?')+ia('No hay documentación pendiente para esta solicitud.'):'')))+
        (bloqueada?note('Lectura detenida. '+estado+'.','alert'):box('Origen','ShieldCheck',grid([['Cuenta','Personal verificada'],['Fuente','Mis solicitudes'],['Actualizado','Hoy · 11:08']])));
      a=btn('Motivo','Hablar con alguien')+(bloqueada||es('Segunda pregunta')?main('Saludo','Volver al inicio'):main('otra','Repreguntar'));
    }
    if(vista==='Motivo'){
      h=dialogo('Grupo Delta',pase+ia('¿Con qué te ayudamos?'))+
        box('Motivo de la consulta','Users',pad(['Seguir una solicitud','Consultar un producto','Otra consulta'].map((x,i)=>pick('razon'+i,'MessageSquare',x,equipos[i],motivo===i)).join('')))+
        note(confirmado?'El equipo verá el estado de la verificación.':'Podés pedir atención sin verificarte. Para acceder a datos privados habrá que verificar tu cuenta.');
      a=btn('Saludo','Cancelar')+main('Espera','Confirmar pase');
    }
    if(vista==='Espera'){
      const unido=es('Ya en atención','Cambio de asesor');
      h=dialogo('Grupo Delta',deCliente(['Quiero seguir mi solicitud.','Quiero consultar un producto.','Tengo otra consulta.'][motivo])+
        ia('Recibimos tu consulta. La pasé al equipo de '+nombreEquipo()+'. '+(es('Fuera de horario')?'Te responderán en horario de atención, de lunes a viernes de 9 a 17.':'Te van a responder en este chat.'))+
        (unido?mensaje('Lucía · Asesora','¡Hola! Soy Lucía. Ya tengo el motivo de tu consulta. '+(es('Cambio de asesor')?'Te paso con mi compañero Bruno.':'Seguimos por acá.')):'')+
        (es('Cambio de asesor')?mensaje('Bruno · Asesor','Hola, soy Bruno. Ya leí la conversación. Sigamos desde donde quedamos.'):''));
      h+=box('Tu atención','Users',grid([['Equipo',nombreEquipo()],['Responsable',unido?es('Cambio de asesor')?'Bruno':'Lucía':'En espera']]));
      a=es('Cambio de asesor')?main('Saludo','Reiniciar ejemplo'):main(unido?'segundo':'unir',unido?'Simular otro asesor':'Simular atención');
    }
    return [h,a];
  }
  let filtro=es('Sin coincidencias')?1:0, enviado='',manual=es('Solo manual'),devuelta=false,cedida=false;
  const redactar=()=>'<label class="ia-field">Mensaje para Camila<textarea data-name="texto" rows="3" maxlength="500">'+esc(texto)+'</textarea></label>';
  function operador(){
    let h='',a='';
    if(vista==='Cola'){
      const sin=es('Sin pendientes')||devuelta||cedida;
      h=es('Sin permiso')?note('No tenés acceso a esta bandeja.','alert'):es('Cargando')?note('Buscando conversaciones…'):es('Error de carga')?note('No se pudo abrir la bandeja.','alert'):
        box('Necesita una persona','Users',pad(opciones('ver',['Todos','Ventas','Gestiones'],filtro)+(sin?note('No hay chats pendientes.'):filtro===1?note('Ninguna conversación en Ventas.')+link('ver0','Limpiar filtro'):
        pick('Resumen','MessageSquare','Camila Ríos','Gestiones · Hace 2 min · Solicitó una persona'))))+
        (!sin&&filtro!==1?box('Actividad','History',pad(step('Bot','Sofía','Atención automática pausada','En espera','')+step('Clock3','11:09','Ingreso a la cola de Gestiones','Sin tomar',''))):'');
      if(es('Error de carga','Cargando'))a=main('Cola','Volver a cargar');
    }
    if(vista==='Resumen'){
      const ocupada=es('Otra persona lo tomó');
      h=(ocupada?note('Bruno tomó el chat. Actualizá la bandeja antes de continuar.','alert'):'')+par(entrada(),
        box('Resumen del pase','History',ficha()+pad(interno(es('Sin resumen')?note('Resumen no disponible. Revisá el historial.'):
          '<p>'+ (confirmado?'Camila consultó por una solicitud y pidió hablar con el equipo.':'Camila quiere consultar una solicitud. Falló la verificación y pidió hablar con una persona.')+'</p>')+note('La respuesta automática está pausada.'))));
      a=btn('Cola','Bandeja')+(ocupada?'':main('tomar','Tomar conversación'));
    }
    if(vista==='Atender'){
      const cerrado=es('Ventana cerrada');
      h=(es('Turno pendiente')?note('Tomaste el chat. La respuesta automática pendiente quedó detenida.'):cerrado?note('La ventana de respuesta cerró. Solo se puede iniciar el contacto con una plantilla permitida.','alert'):'')+
        par(dialogo('Camila Ríos',consulta+pase+(es('Audio transcripto')?deCliente('Audio · 0:16 · «Quiero consultar un cambio pendiente».'):'')+(enviado?mensaje('Lucía · Vos',esc(enviado),true):'')),
        box('Tu atención','Users',grid([['Responsable','Lucía · Vos'],['Identidad',confirmado?'Verificada':'Sin verificar'],['Respuesta automática','Pausada']])+pad(
        (cerrado?'':redactar()+fila(main('enviar','Enviar mensaje')+(manual?'':btn('Ayuda','Ayuda de IA'))))+
        link('alternar',manual?'Mostrar ayuda privada':'Trabajar sin IA'))));
      a=btn('Volver','Devolver a IA')+main('Pasar','Pasar chat');
    }
    if(vista==='Ayuda'){
      const revisar=es('Revisar borrador'),cambio=es('Nuevo mensaje'),sin=es('Sin fuente');
      if(es('Permiso retirado'))return [note('Ya no podés atender esta conversación. Se ocultaron los mensajes y la sugerencia.','alert'),''];
      h=par(dialogo('Camila Ríos',consulta+pase+(cambio?deCliente('Ya pude entrar, gracias.') :'')),
        box('Ayuda de IA','Sparkles',pad(interno(cambio?note('Hay un mensaje nuevo. Descartamos la sugerencia anterior.','alert'):sin?note('Falta una fuente confirmada. Podés escribir la respuesta manualmente.'):
        revisar?redactar():'<p>'+esc(borrador)+'</p>')+
        (sin||cambio?'':grid([['Fuente','Guía de acceso al portal'],['Entrega','Solo si la enviás']])))));
      a=btn('Atender','Descartar')+(sin?'':cambio?main('Ayuda','Actualizar'):revisar?main('enviar','Enviar mensaje'):main('adoptar','Usar borrador'));
    }
    if(vista==='Pasar'){
      const fin=es('Transferencia realizada'),bloqueo=asesor&&es('Ya no disponible');
      if(fin)return [box('Pase registrado','CircleCheck',grid([['Chat','Camila Ríos'],['Destino',asesor?'Bruno · Gestiones':equipos[equipo]],['Responsable',asesor?'Bruno':'Sin tomar'],['Atención','Manual']])+pad(note('Se conserva el historial. Tus borradores privados no se enviaron.'))),main('Cola','Volver a la bandeja')];
      h=box('Destino del chat','Users',pad(opciones('paso',['Equipo','Persona'],+asesor)+
        (asesor?step('Users','Bruno','Gestiones · Clientes',bloqueo?'Sin acceso':'Elegido',bloqueo?'':'good'):equipos.map((x,i)=>pick('equipo'+i,'Users',x,'Bandeja de Clientes',equipo===i)).join(''))+
        (bloqueo?note('El destino perdió acceso. El chat sigue a tu cargo. Elegí otro destino.','alert'):note(asesor?'Bruno quedará a cargo.':'El chat quedará sin tomar en '+equipos[equipo]+'.'))));
      a=btn('Atender','Cancelar')+(bloqueo?'':main('transferir','Confirmar pase'));
    }
    if(vista==='Volver'){
      const fin=es('Devuelta al asistente'),bloqueo=es('Sin autorización','Gestión pendiente');
      h=box('Sofía · Gestiones','Bot',grid([['Chat','Camila Ríos'],['Equipo','Gestiones'],['Atención',fin?'Automática':'Manual']])+pad(
        bloqueo?note(es('Sin autorización')?'Necesitás permiso para administrar WhatsApp.':'Resolvé la gestión pendiente antes de devolver el chat.','alert'):
        note(fin?'Sofía atenderá el próximo mensaje.':'Vas a dejar de atender este chat. Sofía responderá a partir del próximo mensaje.')));
      a=fin?main('Cola','Volver a la bandeja'):btn('Atender','Cancelar')+(bloqueo?'':main('devolver','Confirmar devolución'));
    }
    return [h,a];
  }
  let canalWA=!es('Sin WhatsApp'),origen='',otro=false;
  function configurar(){
    let h='',a='';
    if(vista==='Perfil'){
      const lectura=es('Solo lectura');
      h=par(box('Perfil','Bot',pad(input('nombre','Nombre del asistente',nombre,lectura?'readonly':'maxlength="32"')+(lectura?note('Podés revisar el perfil. Para modificarlo necesitás administrar WhatsApp.'):opciones('tono',['Cercano','Formal'],tono))+
        grid([['Equipo','Gestiones'],['Conocimiento','Guías confirmadas de Grupo Delta'],['Modelo','Configuración de la organización']]))),
        box('Canales de atención','MessageSquare',pad(step('House','Inicio','Permisos de la sesión','Activo')+
        (lectura?step('Users','WhatsApp','Bandeja de Clientes','Activo'):pick('wa','MessageSquare','WhatsApp','Bandeja de Clientes',canalWA))+
        note('Cada canal conserva sus permisos y su historial. El perfil no concede acceso a datos.'))));
      a=lectura?'':main('Proceso','Configurar gestión');
    }
    if(vista==='Proceso'){
      const conflicto=es('Conflicto de versión');
      h=box('Gestión del cliente','Layers',pad(opciones('gestion',gestiones,proceso)+
        step('MessageSquare','1 · Entender el pedido',gestiones[proceso],'Conversar')+
        step('ShieldCheck','2 · Verificar la cuenta','Portal de la organización','Obligatorio')+
        pick('autorizar','LockKeyhole','3 · '+lector(),'Lectura preautorizada de la cuenta verificada',autorizado)+
        select('derivar','4 · Si no se puede resolver, pasar a',equipos,equipo)))+
        (conflicto?note('Otra persona modificó la configuración. El borrador se conserva sin publicar.','alert'):!autorizado?note('Elegí una lectura autorizada antes de probar.','alert'):editado?note('Cambios sin guardar. La versión publicada sigue activa.'):note('Los saludos y las preguntas generales quedan fuera de este proceso.'));
      a=btn('Perfil','Volver')+(conflicto?main('recargar','Revisar versión'):autorizado?main('Ensayo','Probar gestión'):'');
    }
    if(vista==='Ensayo'){
      const falta=es('Permiso vencido','Sin presupuesto'),deriva=opcion===2||falta;
      h=box('Simular una conversación','Bot',pad(opciones('ensayo',['Saludo','Dato privado','Derivación'],opcion)+
        (falta?note(estado+'. La ayuda automática se detiene.','alert'):'')+
        mensaje('Cliente',opcion===0?'Hola, ¿cómo estás?':opcion===1?gestiones[proceso]:'Quiero hablar con alguien',true)+
        mensaje(deriva?'Atención':esc(nombre),deriva?'Te comunico con '+equipos[equipo]+'.':opcion===1?'Primero verificá tu cuenta en el portal.':tono?'Hola, ¿en qué puedo ayudarle?':'¡Hola! Muy bien, gracias. ¿En qué te ayudo?')))+
        box('Detalle de la prueba','ShieldCheck',grid([['Canales',canalWA?'Inicio y WhatsApp':'Inicio'],['Acción',deriva?'Pase a '+equipos[equipo]:opcion?'Pedir verificación':'Conversar sin herramientas'],['Lecturas privadas','Ninguna'],['Costo','Simulación local']]))+
        (publicado?note('Configuración guardada en el ejemplo.'):confirmar?note('Vas a guardar la gestión de '+esc(nombre)+' en los canales indicados. Los permisos se mantienen.'):note('Esta prueba usa datos ficticios y no envía mensajes.'));
      a=btn('Proceso','Editar')+(falta?'':confirmar?main('guardar','Confirmar'):publicado?'':btn('previo','Guardar ejemplo'))+main('Web','Ver en Inicio');
    }
    if(vista==='Web'){
      const personal=canal===1,interno=canal===2,bloqueado=es('Sin vínculo','Privacidad estricta');
      const pregunta=personal?'¿Cómo va mi solicitud?':es('Cambio con confirmación')?'Invitá a una persona a Ventas.':'¿Cuántas solicitudes abiertas hay en Norte?';
      const aclarar=es('Origen ambiguo','Filtro dudoso');
      h=box('Elegir sesión de ejemplo','Users',pad(opciones('sesion',['Empresa','Persona','Internos'],canal)+
        note(personal?'Cuenta personal · Inicio':interno?'WhatsApp interno · '+(es('Sin vínculo')?'Sin vincular':'Delta Norte'):'Inicio · Grupo Delta · Delta Norte')))+
        dialogo(personal?'Camila · Persona':'Bruno · Empresa',mensaje('Vos',pregunta,true)+ia(
        bloqueado?es('Sin vínculo')?'Vinculá tu cuenta en el portal para continuar.':'Esta consulta solo está disponible en el portal.':
        es('Origen ambiguo')?'Tengo dos fuentes habilitadas. ¿Cuál querés consultar?':
        es('Filtro dudoso')?'¿Con abiertas te referís a las pendientes de revisión o a todas las que siguen en curso?':
        es('Cambio con confirmación')?'Preparé una invitación para revisar en la web. Todavía no se envió.':
        personal?'Tu solicitud de cambio sigue en revisión.':otro?'De las 12 solicitudes abiertas, 4 ingresaron hoy.':origen==='Pendientes'?'Hay 5 solicitudes pendientes de revisión en Norte.':origen==='Mesa externa'?'Hay 8 solicitudes abiertas en la mesa externa de Norte.':'Hay 12 solicitudes abiertas en Norte.'))+
        (aclarar?fila(es('Origen ambiguo')?btn('propia','Sistema propio')+btn('externa','Mesa externa'):btn('propia','Pendientes de revisión')):bloqueado?'':es('Cambio con confirmación')?note('Solo una persona con permiso puede confirmar en la pantalla de invitación.'):
        box('Origen y alcance','ShieldCheck',grid([['Fuente',personal?'Mis solicitudes':origen==='Mesa externa'?origen:'Sistema propio'],['Alcance',personal?'Solo mi cuenta':'Delta Norte · '+(origen==='Pendientes'?'Pendientes de revisión':'Abiertas')],['Actualizado','Hoy · 11:08']])));
      a=btn('Ensayo','Volver al ensayo')+(!bloqueado&&!personal&&!aclarar&&!otro&&!origen&&!es('Cambio con confirmación')?main('mas','¿Y de hoy?'):'');
    }
    return [h,a];
  }
  function dibujar(foco=''){
    const [h,a]=cliente?recorridoCliente():admin?configurar():operador();
    const volver=es('Permiso retirado','Transferencia realizada','Devuelta al asistente')?'':retroceso[vista],titulo=titulos[vista];
    const area=cliente?'WhatsApp · Grupo Delta':admin?'Prueba de atención':'WhatsApp · Clientes';
    const contexto=cliente?'Vista del cliente':admin?'Administración':'Atención';
    const barra=cliente?'':'<aside class="side"><div class="logo w-mk"><strong>Portal</strong></div><div class="tenant">Grupo Delta<small>Organización</small></div><div class="navitem">'+icon('House')+'Inicio</div><div class="navitem navOn">'+icon('MessageSquare')+'WhatsApp</div><div class="navitem">'+icon('Users')+(admin?'Asistentes':'Clientes')+'</div><div class="fill"></div><div class="identity"><b>LF</b><div>Lucía Fernández<small>'+contexto+'</small></div></div></aside>';
    const cabecera='<div class="at-cab">'+(volver?btn(volver,icon('ChevronLeft',18),'icon','aria-label="Volver"'):'')+'<div class="at-avatar">'+icon(cliente?'MessageSquare':admin?'Bot':'Users',21)+'</div><div class="fill"><small>'+area+'</small><h1>'+titulo+'</h1></div>'+pill(cliente?'Ejemplo':admin?'Prueba':'Clientes','')+'</div>';
    root.innerHTML='<div class="app at-app'+(cliente?' at-cliente':'')+'">'+barra+'<main>'+cabecera+'<div class="ia-content"><div class="ia-stack at-cuerpo">'+(aviso?note(aviso,'alert'):'')+h+'</div></div>'+(a?'<div class="ia-actions">'+a+'</div>':'')+'</main></div>';
    const destino=root.querySelector('[data-to="'+foco+'"]')||root.querySelector('[role="alert"],h1');
    if(destino){if(!destino.matches('button'))destino.tabIndex=-1;destino.focus({preventScroll:!foco})}
  }
  function ir(v,s=''){vista=v;estado=s;aviso='';confirmar=false;dibujar()}
  function accionar(k){
    const i=Number(k.slice(-1));
    aviso='';
    if(k in titulos){
      if(k==='Atender'&&vista==='Resumen'&&es('Otra persona lo tomó'))return;
      if(k==='Proceso'&&!nombre.trim()){aviso='Ingresá un nombre para continuar.';return dibujar()}
      if(k==='Saludo'){confirmado=false;motivo=0;ultima=frase=''}
      if(k==='Ensayo')opcion=0;
      if(k==='Web'){canal=0;origen='';otro=false}
      if(k==='Atender'&&vista==='Ayuda')texto='';
      if(k==='Ayuda'&&texto.trim()){aviso='Conservamos tu mensaje. Para usar una sugerencia dejá el editor vacío.';return dibujar()}
      if(k==='Pasar'){equipo=2;asesor=false}
      return ir(k);
    }
    if(k==='decir'){
      if(!frase.trim()){aviso='Escribí un mensaje de ejemplo.';return dibujar()}
      ultima=frase.trim();frase='';return ir('Saludo');
    }
    if(k==='horario'){ultima='';return ir('Saludo','Horario confirmado')}
    if(k==='portal'||k==='fallar'||k==='cancelar')return ir('Identidad',k==='portal'?'Verificación pendiente':k==='fallar'?'Verificación fallida':'Verificación cancelada');
    if(k==='validar'){confirmado=true;return ir('Consulta')}
    if(k==='otra')return ir('Consulta','Segunda pregunta');
    if(k.startsWith('razon'))motivo=i;
    if(k==='unir'||k==='segundo')return ir('Espera',k==='unir'?'Ya en atención':'Cambio de asesor');
    if(k.startsWith('ver'))filtro=i;
    if(k==='tomar')return ir('Atender','Turno pendiente');
    if(k==='adoptar'){texto=borrador;return ir('Ayuda','Revisar borrador')}
    if(k==='enviar'){
      if(!texto.trim()){aviso='Escribí un mensaje antes de enviar.';return dibujar()}
      enviado=texto.trim();texto='';return ir('Atender');
    }
    if(k==='alternar')manual=!manual;
    if(k.startsWith('paso'))asesor=!!i;
    if(k.startsWith('equipo'))equipo=i;
    if(k==='transferir'){cedida=true;texto='';return ir('Pasar','Transferencia realizada')}
    if(k==='devolver'){devuelta=true;texto='';return ir('Volver','Devuelta al asistente')}
    if(k==='wa'||k.startsWith('tono')||k==='autorizar'||k.startsWith('gestion')||k==='recargar'){
      if(k==='wa')canalWA=!canalWA;
      if(k==='autorizar')autorizado=!autorizado;
      if(k.startsWith('tono'))tono=i;
      if(k.startsWith('gestion')){proceso=i;autorizado=false}
      estado='';editado=true;publicado=false;
    }
    if(k.startsWith('ensayo')){opcion=i;confirmar=false}
    if(k==='previo')confirmar=true;
    if(k==='guardar'){publicado=true;editado=false;confirmar=false}
    if(k.startsWith('sesion')){canal=i;otro=false;origen='';estado=''}
    if(k==='mas')otro=true;
    if(k==='propia'||k==='externa'){origen=es('Filtro dudoso')?'Pendientes':k==='propia'?'Sistema propio':'Mesa externa';return ir('Web')}
    dibujar(k);
  }
  root.addEventListener('click',e=>{const k=e.target.closest('[data-to]')?.dataset.to;if(k)accionar(k)});
  root.addEventListener('keydown',e=>{if(e.target.dataset.name==='ejemplo'&&e.key==='Enter'&&!e.isComposing){e.preventDefault();accionar('decir')}});
  root.addEventListener('input',e=>{
    const key=e.target.dataset.name;
    if(key==='texto')texto=e.target.value;
    if(key==='ejemplo')frase=e.target.value;
    if(key==='nombre'){nombre=e.target.value;editado=true;publicado=false}
    if(key==='derivar'){equipo=Number(e.target.value);editado=true;publicado=false}
  });
  dibujar();
}

// Mapa y escenas de identidad. Las decisiones se simulan en memoria dentro del tablero.
function identidadDemo(root, inicio, caso, icon) {
  const vistas={
    Mapa:["Mapa de la aplicación","Guía visual",[
      ["Quién es quién","Plataforma administra el servicio. Cada organización conserva sus propios datos.","","","Áreas de la aplicación","Mapa1","Seguir una pregunta","Mapa2"],
      ["Áreas de la aplicación","Explorá las áreas por acceso. Las capacidades propuestas figuran por separado.","","","Seguir una pregunta","Mapa2","Quién es quién","Mapa0"],
      ["Recorrido de una pregunta","Bruno pide por audio las invitaciones pendientes de Norte.","","","Probar WhatsApp","WhatsApp0","Ver conexiones","Cuenta0"]
    ]],
    Cuenta:["Aplicaciones conectadas","Bruno · Mi cuenta",[
      ["Mis conexiones","Tus accesos personales","Elegí una conexión para revisar su alcance.","WhatsApp|Verificado · ••• 0142|WhatsApp7;Claude|Grupo Delta · Norte|Cuenta1;Codex|Sin conectar|Autorizar0;Gemini|Por validar|Cuenta2","Conectar aplicación","Autorizar0","Ver actividad","Corte3"],
      ["Detalle de Claude","Claude","Esta aplicación puede consultar el inventario de Norte en tu nombre.","Organización|Grupo Delta;Empresa|Norte;Permiso|Consultar inventario;Último uso|Hoy · 10:24","Revocar acceso","Corte0","Volver","Cuenta0"],
      ["Cliente sin validar","Compatibilidad pendiente","Todavía no está habilitado el ingreso personal para este cliente de ejemplo. No se solicitaron claves.","Método|Por validar;Acceso concedido|Ninguno","Volver a conexiones","Cuenta0"]
    ]],
    Autorizar:["Conectar una aplicación","Bruno · Autorización personal",[
      ["Ingreso al portal","Codex pide conectarse","Ingresá en el portal con tu cuenta habitual. El cliente no recibe tu contraseña ni tu sesión.","Método del portal|Correo, WhatsApp o Google;Destino|MCP de la aplicación","Simular ingreso","Autorizar1","Cancelar","Autorizar5"],
      ["Elegir acceso","¿Con qué acceso querés seguir?","Solo se muestran accesos vigentes y admitidos por esta conexión.","Organización|Grupo Delta|Autorizar2;Otra organización|Grupo Río|Autorizar6","Cancelar","Autorizar5"],
      ["Elegir empresa","Elegí una empresa","La autorización queda limitada a la empresa elegida.","Norte|Consultar inventario|Autorizar3;Sur|Solo ver solicitudes|Autorizar6","Cambiar organización","Autorizar1"],
      ["Consentimiento","¿Autorizar a Codex?","Podrá consultar el inventario en tu nombre. Podés revocarlo desde Mi cuenta.","Organización|Grupo Delta;Empresa|Norte;Consultar inventario|Permitido;Modificar costos|Excluido;Vigencia|Hasta el 31/12/2026","Autorizar consulta","Autorizar4","Rechazar","Autorizar5"],
      ["Autorizada","Conexión autorizada","Volvé al cliente para continuar. Cada consulta requiere permisos vigentes.","Aplicación|Codex;Alcance|Grupo Delta · Norte;Permiso|Consultar inventario","Revocar esta conexión","Corte4","Finalizar","fin"],
      ["Cancelada","No se concedió acceso","La aplicación no recibió autorización. Podés intentarlo de nuevo.","Solicitud|Cerrada","Volver a Mi cuenta","Cuenta0"],
      ["Acceso insuficiente","La consulta no está habilitada","El acceso elegido no permite esta operación. No cambiaste de empresa automáticamente.","Acceso concedido|Ninguno","Elegir otro acceso","Autorizar1","Cancelar","Autorizar5"]
    ]],
    WhatsApp:["WhatsApp interno","Bruno · Empleado",[
      ["Audio recibido","«¿Cuántas invitaciones pendientes tenemos?»","El número está verificado y tu cuenta pertenece a Grupo Delta. ¿Qué empresa querés consultar?","Norte|Invitaciones habilitadas|WhatsApp1;Sur|Sin este permiso|WhatsApp2","Simular contacto sin verificar","WhatsApp3"],
      ["Consulta autorizada","12 invitaciones pendientes","Consulté todas las invitaciones pendientes de Norte. No envié los nombres.","Organización|Grupo Delta;Empresa|Norte;Fuente|Usuarios · Invitaciones","Preparar una invitación","WhatsApp4","Cambiar empresa","WhatsApp0"],
      ["Empresa sin permiso","Consulta no disponible","No puedo mostrarte invitaciones de esta empresa. No consulté otra en su lugar.","Acción realizada|Ninguna","Cambiar empresa","WhatsApp0"],
      ["Número agendado","Verificá tu cuenta","Para usar funciones internas, ingresá al portal y vinculá un teléfono verificado. Podés pedir ayuda.","Datos internos visibles|Ninguno","Abrir Mi cuenta","WhatsApp5","Cancelar","fin"],
      ["Acción sensible","Revisá la invitación en Usuarios","Para continuar, volvé a identificarte en el portal y revisá el destinatario. No envié la invitación.","Empresa|Norte;Invitación|Sin enviar","Simular referencia vencida","WhatsApp6","Cancelar","WhatsApp1"],
      ["Vincular mi teléfono","Confirmá tu teléfono en Mi cuenta","Se requiere una sesión válida y verificar el control del número. El vínculo de historial se gestiona por separado.","Destino|••• 0142;Uso|Asistente interno;Organización|Grupo Delta","Simular validación","WhatsApp0","Cancelar","fin"],
      ["Vínculo vencido","Volvé a identificarte","El acceso venció o cambió el teléfono. No se recuperaron datos del mensaje anterior.","Operación|Interrumpida","Volver al portal","WhatsApp5","Cancelar","fin"],
      ["Desvincular teléfono","¿Desvincular WhatsApp interno?","Se cerrará el acceso del asistente en este número. Los otros canales siguen disponibles. Quitar el teléfono como método de ingreso es otra acción.","Teléfono|••• 0142;Organización|Grupo Delta","Desvincular","WhatsApp8","Cancelar","Cuenta0"],
      ["Acceso desvinculado","Se cerró el acceso interno","Para volver a usar el asistente interno necesitás renovar el vínculo. Los datos privados no se entregan.","WhatsApp interno|Desvinculado","Finalizar","fin"]
    ]],
    Persona:["WhatsApp de clientes","Camila · Persona",[
      ["Consulta pública","«Hola, ¿a qué hora abren?»","Hoy abrimos de 9 a 18. ¿Querés consultar algo más?","Fuente|Horario publicado","Consultar mi solicitud","Persona1","Hablar con alguien","Persona4"],
      ["Dato privado","Confirmá tu identidad","Ingresá en el portal como Persona para consultar tu solicitud. No envíes documentos ni códigos por el chat.","Destino|Portal personal;Alcance|Una consulta","Simular verificación","Persona2","Probar otra cuenta","Persona3"],
      ["Titular verificada","Tu solicitud está en revisión","El detalle queda en tu portal personal. Esta autorización no habilita otras consultas.","Acceso|Persona;Alcance|Solo esta solicitud","Pedir ayuda","Persona4","Volver","Persona0"],
      ["Verificación fallida","No se pudo completar la consulta","Podés volver a intentarlo o pedir ayuda. El chat no muestra datos privados.","Acción realizada|Ninguna","Volver a intentar","Persona1","Pedir ayuda","Persona4"],
      ["Pase humano","Esperando a una persona","La respuesta automática está en pausa. El equipo recibe el motivo sin documentos ni resultados privados.","Motivo|Ayuda con el acceso","Finalizar","fin"]
    ]],
    Politica:["Canales habilitados","Lucía · Administración",[
      ["Política de la organización","Grupo Delta","Cada persona conserva los permisos que tiene en la aplicación. El canal puede reducirlos.","Portal|Habilitado;WhatsApp interno|Solo verificados;MCP personal|Solo clientes admitidos|Politica1;Automatizaciones|Credencial propia|Conexion2","Ver alcance efectivo","Politica2"],
      ["Revisar suspensión","¿Suspender Claude en Grupo Delta?","Corta nuevas llamadas y respuestas pendientes en todas sus empresas. No afecta a otras organizaciones.","Solicitudes en curso|Se interrumpen;Conexiones personales|2 afectadas","Suspender en el ejemplo","Politica3","Cancelar","Politica0"],
      ["Permiso efectivo","Bruno · Norte","Puede consultar inventario desde Claude. No puede editar costos, aunque la aplicación lo solicite.","Rol asignado|Ventas · Norte;Permiso vigente|Consultar inventario;Canal|Solo lectura;Consentimiento|Solo Norte","Revisar suspensión","Politica1","Volver","Politica0"],
      ["Canal suspendido","Claude quedó suspendido","El portal sigue disponible. Rehabilitar el canal requerirá una nueva revisión del acceso.","Organización|Grupo Delta;Respuesta pendiente|Descartada","Volver al mapa","Mapa0"]
    ]],
    Conexion:["Conexiones externas","Lucía · Integraciones",[
      ["Elegir identidad","Mesa externa","Este servidor recibe consultas de nuestro asistente. Elegí qué identidad permite el proveedor.","Cuenta personal|Cada usuario se vincula|Conexion1;Cuenta técnica|Solo tareas autorizadas|Conexion2","Simular vínculo ausente","Conexion3"],
      ["Vínculo individual","Conectar mi cuenta externa","Vas a identificarte en el proveedor. No se reenvía la sesión del portal.","Aplicación|Mesa externa;Cuenta local|Lucía;Empresa|Norte;Operación|Mis tareas","Simular consentimiento","Conexion4","Cancelar","Conexion0"],
      ["Servicio técnico","Sin representación personal","Solo puede leer el catálogo común autorizado. No puede responder «mis tareas» ni actuar como el administrador.","Titular|Servicio de catálogo;Empresa|Norte;Finalidad|Sincronización;Acceso personal|Excluido","Probar consulta personal","Conexion3","Volver","Conexion0"],
      ["Falta vinculación","Vinculá tu propia cuenta","No usé la credencial del equipo para consultar tus tareas. El resto del asistente sigue disponible.","Consulta externa|Sin enviar","Vincular cuenta","Conexion1","Cancelar","Conexion0"],
      ["Vinculada","Cuenta externa vinculada","Solo podés consultar tus tareas dentro del alcance autorizado por ambos sistemas.","Proveedor|Mesa externa;Acceso|Personal","Desvincular","Conexion5","Finalizar","fin"],
      ["Desvinculada","Acceso local retirado","El proveedor no respondió. La revocación remota sigue pendiente. No se permite otra llamada.","Estado local|Bloqueado","Finalizar","fin"]
    ]],
    Corte:["Revocar acceso","Bruno · Seguridad",[
      ["Confirmar revocación","¿Revocar el acceso de Claude?","Se bloquean nuevas consultas y se descarta la respuesta pendiente. Lo ya entregado al cliente no puede retirarse.","Organización|Grupo Delta;Empresa|Norte;Consulta en curso|1","Revocar acceso","Corte1","Cancelar","Cuenta1"],
      ["Acceso revocado","Claude quedó desconectado","La sesión del portal y las demás aplicaciones autorizadas siguen disponibles.","Nueva consulta|Denegada;Respuesta pendiente|Descartada","Ver actividad","Corte2","Finalizar","fin"],
      ["Actividad de revocación","Actividad de Claude","No se guardaron preguntas, filas ni credenciales en el registro.","Actor|Bruno;Empresa|Norte;Hora|10:26;Resultado|Revocado;Operación|Consulta interrumpida","Finalizar","fin"],
      ["Actividad de la cuenta","Actividad reciente","Se muestran decisiones de acceso de esta cuenta, sin el contenido de las consultas.","Hoy · 10:24|Claude · Consulta;Hoy · 09:18|Portal · Ingreso","Finalizar","fin"],
      ["Revocar Codex","¿Revocar el acceso de Codex?","Las consultas pendientes no se entregarán. No se modifica la sesión de otras aplicaciones.","Empresa|Norte;Aplicación|Codex","Revocar acceso","Corte5","Cancelar","Autorizar4"],
      ["Codex revocado","Conexión retirada","Codex necesita una autorización nueva para volver a consultar.","Aplicación|Codex;Acceso|Revocado","Finalizar","fin"]
    ]],
    Operador:["Operación de Plataforma","Martín · Operador",[
      ["Acceso exclusivo","Plataforma","Operás con cuenta exclusiva, segundo factor y permisos individuales.","Administrar organizaciones|Permitido;Ver operación del servicio|Permitido;Leer inventario de Norte|Sin acceso","Probar consulta ajena","Operador1","Revisar soporte","Operador2"],
      ["Sin acceso comercial","No se puede consultar ese recurso","Tu cuenta de Plataforma no representa a una persona de la organización.","Acción realizada|Ninguna","Volver","Operador0"],
      ["Asistencia excepcional","Soporte con alcance limitado","Solo mediante una operación administrativa prevista, permiso específico y registro de seguridad previo. No crea una sesión de empleado.","Alcance|Acción de soporte;Lecturas comerciales|Excluidas","Volver","Operador0"]
    ]]
  };
  const areas=[
    ['Building2','Plataforma','Dueños del sistema','Organizaciones y módulos|Alta, aprobación, planes y estado del servicio;Operadores y cuentas|Segundo factor, permisos individuales y recuperaciones;Operación|Configuración, seguridad, auditoría, legales y avisos','Operador0','Ver al operador'],
    ['Users','Organización','Cliente del servicio','Administración|Empresas, miembros, roles, permisos e invitaciones;Experiencia|Inicio, página pública, notificaciones y configuración;Canales|Bandejas, equipos, WhatsApp y atención humana','Politica0','Ver política de canales'],
    ['Layers','Empresas','Norte y Sur','Datos|Cada una tiene sus recursos y permisos aplicables;Trabajo|Formularios, catálogos, respuestas, adjuntos y reportes según el alcance del módulo;Integraciones|Fuentes y publicaciones limitadas por empresa cuando corresponda','Politica2','Ver permisos en Norte'],
    ['House','Persona y visitante','Acceso independiente','Sin sesión|Directorio, páginas públicas, consultas generales y contacto;Mi cuenta|Identidad, seguridad, mensajes y avisos;Mis gestiones|Formularios, solicitudes y datos propios con titularidad comprobada','Persona0','Probar atención'],
    ['Sparkles','Asistente e integraciones','Capacidades compartidas','Disponible según módulo|Inicio, turnos, atención y MCP técnico;Propuesta|Panel contextual, voz entre canales, autorización personal y conexiones MCP externas;Datos externos en evaluación|Conectores genéricos, lecturas y publicaciones personalizadas','Cuenta0','Ver aplicaciones conectadas'],
    ['ShieldCheck','Servicios transversales','Controles del sistema','Identidad|Cuenta, ingreso, membresía, permisos, límites y privacidad;Persistencia|Transacciones, aislamiento por organización, auditoría y archivos;Continuidad|Eventos, colas, recuperación, caché y control de consumo','Corte0','Probar revocación']
  ];
  const original=inicio.slice(2);
  const primero=Math.max(0,vistas[original][2].findIndex(x=>x[0]===caso));
  let key=original,num=primero,area=0,fin=false;
  const b=(to,html,cls='')=>'<button type="button" data-idto="'+to+'" class="id-btn '+cls+'">'+html+'</button>';
  const linea=(a,v,to)=>{const html='<span>'+a+'</span><b>'+v+'</b>'+(to?icon('ChevronRight',16):'');return to?b(to,html,'id-line'):'<div class="id-line">'+html+'</div>'};
  const lista=items=>'<div class="id-list">'+items.split(';').map(x=>linea(...x.split('|'))).join('')+'</div>';
  const tile=(k,t,d,dest)=>b(dest,icon(k,21)+'<span><strong>'+t+'</strong><small>'+d+'</small></span>'+icon('ChevronRight',16),'id-tile');
  const card=(h,c)=>'<section class="id-card"><h3>'+h+'</h3>'+c+'</section>';
  function mapa(){
    if(num===0)return '<div class="id-tree">'+
      '<div class="id-top">'+tile('Building2','Plataforma · Nosotros','Administramos el servicio','Operador0')+'</div>'+
      '<div class="id-stem"></div><div class="id-fork">'+
      '<div class="id-org">'+tile('Users','Grupo Delta','Organización cliente','Politica0')+'<div class="id-branch"><span>Empresa <b>Norte</b></span><span>Empresa <b>Sur</b></span></div></div>'+
      '<div class="id-org">'+tile('Users','Grupo Río','Otra organización cliente','area1')+'<div class="id-branch"><span>Empresa <b>Centro</b></span></div></div></div>'+
      '<div class="id-account">'+icon('Fingerprint',22)+'<div><strong>Una cuenta, dos accesos separados</strong><p>Bruno puede entrar como persona o trabajar en las organizaciones que lo invitaron. En Delta tiene permisos distintos en Norte y Sur.</p></div></div></div>';
    if(num===1){
      const [ic,t,d,items,to,action]=areas[area];
      return '<div class="id-areas"><div class="id-choices">'+areas.map(([i,label],j)=>b('area'+j,icon(i,17)+label+(area===j?icon('Check',16):''),area===j?'id-sel':'')).join('')+'</div><div class="id-current">'+card(t,lista(items))+b(to,action+icon('ArrowRight',16),'id-primary')+'</div></div>'
    }
    return '<div class="id-stages">'+[
      ['MessageSquare','Canal','WhatsApp interno recibe el audio. En la web se admite texto o voz.'],
      ['Fingerprint','Identidad','Se confirma la cuenta de Bruno, el número y la membresía activa.'],
      ['Building2','Ámbito','Grupo Delta · Norte. Si hay dos empresas posibles, preguntamos.'],
      ['ShieldCheck','Permiso','La cuenta y el canal permiten consultar invitaciones de Norte.'],
      ['Layers','Herramienta','Usuarios resuelve la lectura con los filtros y límites vigentes.'],
      ['CircleCheck','Entrega','Se vuelve a comprobar el permiso y se informa el total de 12.']
    ].map(([i,t,v],j)=>'<div><b>'+(j+1)+'</b><section><strong>'+icon(i,16)+t+'</strong><p>'+v+'</p></section></div>').join('')+'</div>';
  }
  function render(focus){
    const [title,actor,steps]=vistas[key], [estado,h,d,rows,a,to,alt,other]=steps[num],map=key==='Mapa';
    const links=map?'<div class="id-tabs">'+steps.map(([label],j)=>b('Mapa'+j,(j+1)+' · '+label,j===num?'id-sel':'')).join('')+'</div>':'';
    const sidebar='<aside class="side"><div class="logo w-mk"><strong>Portal</strong></div><div class="tenant">'+(map?'Guía del sistema':actor.split(' · ')[0])+'<small>'+(map?'Ejemplos ficticios':actor.split(' · ')[1])+'</small></div>'+
      (map?['Estructura','Áreas','Una pregunta'].map((t,j)=>b('Mapa'+j,icon(['Building2','Layers','MessageSquare'][j])+t,'navitem '+(num===j?'navOn':''))).join(''):'<div class="navitem navOn">'+icon('ShieldCheck')+'Identidad y acceso</div>')+
      '<div class="fill"></div><div class="tenant"><small>Estudio · Sin operaciones reales</small></div></aside>';
    const old=fin?'<div class="id-result">'+icon('CircleCheck',24)+'<strong>Ejemplo finalizado</strong><p>No se guardó ningún cambio real.</p></div>':
      '<div class="id-label">'+(map?'Mapa interactivo':actor)+'</div><h1 tabindex="-1">'+(map?estado:h)+'</h1><p class="id-intro">'+(map?h:d)+'</p>'+links+
      (map?mapa():card(title,lista(rows)));
    const primary=fin?b('inicio','Reiniciar ejemplo','id-primary'):b(to,a+icon('ArrowRight',16),'id-primary');
    const aside=map?(num===0?card('Explorá el mapa',tile('KeyRound','Mi cuenta','Aplicaciones y permisos','Cuenta0')+tile('MessageSquare','WhatsApp','Teléfono y titular','WhatsApp0')+tile('Layers','Integraciones','Identidad personal o técnica','Conexion0')+tile('House','Persona','Atención pública y privada','Persona0')):num===1?card('Cómo leerlo','<p>Elegí un área para ver sus responsabilidades. Las funciones del asistente en propuesta todavía requieren validación.</p>'):card('¿Y desde un cliente MCP?','<p>Con su propia autorización, el cliente pide la misma operación al servicio. No hereda la sesión web ni recibe permisos nuevos.</p>'+b('Autorizar0','Probar autorización','id-soft'))):
      card('Alcance de este ejemplo','<p>'+({
        Cuenta:'Revisá o revocá cada conexión desde tu cuenta. La organización también puede limitarla.',
        Autorizar:'El ingreso lo resuelve el portal. El acceso concedido queda limitado al cliente, al destino y a la empresa elegida.',
        WhatsApp:'Agendar un número no le da permisos. La cuenta y la membresía deben seguir activas.',
        Persona:'La atención pública permite pedir ayuda. Los datos propios requieren verificar a la persona y el trámite.',
        Politica:'La política puede restringir permisos. No habilita operaciones que el rol no conceda.',
        Conexion:'Una credencial técnica tiene una finalidad propia. Nunca reemplaza una autorización personal ausente.',
        Corte:'La revocación impide usos posteriores. La actividad registra la decisión sin conservar datos de la consulta.',
        Operador:'La cuenta de operador es exclusiva de Plataforma y requiere segundo factor. No hereda roles de los clientes.'
      })[key]+'</p>');
    root.innerHTML='<div class="app cx-app id-app">'+sidebar+'<main><header class="id-head">'+icon('ShieldCheck',19)+'<strong>'+title+'</strong><span class="fill"></span>'+(!map?b('Mapa0',icon('Layers',16)+'Mapa','id-plain'):'<span>Guía visual</span>')+'</header>'+
      '<div class="id-scroll"><div class="id-wrap"><article>'+old+'<div class="id-actions">'+primary+(!fin&&alt?b(other,alt):'')+'</div></article><aside>'+aside+'</aside></div></div>'+
      '<div class="id-bottom">'+b('inicio',icon('RefreshCw',15)+'Reiniciar','id-plain')+'<span>Simulación · Sin efectos reales</span></div></main></div>';
    root.querySelectorAll('.id-sel').forEach(el=>el.setAttribute('aria-pressed','true'));
    if(focus){const target=root.querySelector(focus==='area'?'.id-current h3':'h1')||root.querySelector('.id-result');target.tabIndex=-1;target.focus()}
  }
  function ir(to){
    fin=to==='fin';
    if(to==='inicio'){key=original;num=primero;area=0}
    else if(to.startsWith('area')){key='Mapa';num=1;area=Number(to.slice(4))}
    else if(!fin){key=to.slice(0,-1);num=Number(to.slice(-1))}
    render(to.startsWith('area')?'area':'titulo')
  }
  root.addEventListener('click',e=>{const el=e.target.closest('[data-idto]');if(el)ir(el.dataset.idto)});
  root.addEventListener('keydown',e=>{if(e.key==='Escape')ir('inicio')});
  render();
}

abrirLecturas();

// Propuesta del Estudio. Cada caso es local y reproducible desde el selector de estados.
function contextoDemo(root, inicio, caso, icon, esc) {
  const ejemplos=[
    ["Rol","Rol Vendedores","Lucía · Administración",[
      ["Explicar permiso","¿Por qué este rol no puede consultar costos?","Vendedores puede consultar productos y precios. El permiso «Consultar costos» está desactivado.","Revisar cambio","Ver ayuda"],
      ["Panel cerrado","","",""],
      ["Revisar propuesta","Habilitá la consulta de costos.","Preparé un cambio para Vendedores. Revisá el permiso en la ficha. Afecta a las 8 personas con este rol.","Confirmar en la ficha","Cancelar"],
      ["Versión desactualizada","¿Puedo guardar la propuesta?","Otra persona modificó este rol. Volvé a leer los permisos antes de preparar el cambio.","Actualizar ficha"],
      ["Permiso retirado","¿Qué permisos tiene?","Tu acceso cambió. Se descartaron los datos y la propuesta de esta consulta.","Cerrar"],
      ["Sin referencia","¿Qué podés hacer?","Puedo explicar un permiso o ayudarte a preparar un cambio. Elegí una referencia para consultar datos.","Usar esta pantalla"],
      ["Asistente apagado","","",""]
    ]],
    ["Lista","Invitaciones","Lucía · Administración",[
      ["Todas las coincidencias","¿Cuántas de estas invitaciones están pendientes?","Hay 12 invitaciones pendientes en Norte. Conté todas las que coinciden con los filtros, incluidas las de otras páginas.","Solo las seleccionadas","Cambiar filtro"],
      ["Solo selección","¿Y entre las que marqué?","Las 2 invitaciones seleccionadas están pendientes. El total del filtro sigue siendo 12.","Usar todo el filtro"],
      ["Filtro cambiado","¿Y ahora?","Cambiaste de Pendientes a Vencidas. La respuesta anterior quedó fuera de contexto.","Consultar vencidas"],
      ["Sin coincidencias","¿Queda alguna vencida?","Ninguna invitación coincide con el filtro Vencidas en Norte.","Volver a pendientes"],
      ["Cargando","¿Cuántas hay?","Consultando las invitaciones de Norte…","Cancelar consulta"],
      ["Error de lectura","¿Cuántas hay?","No pude verificar el total. El filtro y la selección se conservaron.","Reintentar"]
    ]],
    ["Borrador","Formulario de alta","Lucía · Diseño",[
      ["Borrador privado","¿Cómo puedo pedir un teléfono de contacto?","Podés marcar una pregunta de tipo Teléfono como obligatoria. Para revisar tu borrador, compartí solo la pregunta seleccionada.","Compartir pregunta","Ver guía"],
      ["Campo compartido","Hacé obligatoria esta pregunta.","Recibí solo el tipo y el título de «Teléfono de contacto». Puedo preparar el cambio sin recibir respuestas de clientes.","Revisar cambio","Dejar de compartir"],
      ["Revisión del campo","¿Cómo quedaría?","La pregunta pasaría de opcional a obligatoria. Aplicar el cambio mantiene el formulario en borrador.","Aplicar al borrador","Cancelar"],
      ["Ayuda del manual","¿Cómo se publica un formulario?","En Formularios abrí el borrador, revisá las preguntas y elegí Publicar cuando esté listo. La guía se puede consultar sin compartir tu edición.","Volver al borrador"]
    ]],
    ["Costo","Uso de IA","Clara · Solo consumo",[
      ["Solo consumo","¿En qué gastamos más este mes?","WhatsApp representa USD 32 de los USD 48 estimados en diciembre. Inicio suma USD 16. El informe del proveedor sigue pendiente.","Modificar tope","Ver fuente"],
      ["Sin permiso de edición","Aumentá el tope.","Tu permiso permite ver consumo y fuentes. Para cambiar el tope necesitás que lo revise quien configura IA.","Volver al consumo"],
      ["Plataforma","¿Cuánto lleva Plataforma este mes?","El agregado autorizado de Plataforma es de USD 120 estimados. Incluye sus operaciones propias.","Ver fuente"],
      ["Saldo sin confirmar","¿Cuánto queda en la cuenta?","El proveedor aún no confirmó el saldo. El tope local y el gasto estimado se muestran por separado.","Volver al consumo"]
    ]],
    ["Canal","WhatsApp interno","Bruno · Empresa",[
      ["Audio recibido","🎙  Invitá a Martín al equipo de Ventas.","Entendí el pedido del audio. Tenés acceso a dos empresas. Necesito que elijas dónde preparar la invitación.","Elegir empresa"],
      ["Elegir empresa","Quiero invitarlo a Ventas.","¿En qué empresa? Cuando elijas una, te voy a pedir su correo y vas a poder revisar la invitación en Usuarios.","Delta Norte","Delta Sur"],
      ["Continuar en WhatsApp","Quiero continuar desde WhatsApp.","Se compartirá una referencia temporal a la tarea. Para recuperarla tendrás que verificar tu cuenta y empresa. Tu conversación web queda acá.","Simular verificación","Cancelar"],
      ["Vínculo vencido","Continuar con la invitación.","Venció la referencia. No se realizó ningún cambio. Podés volver al portal o solicitar ayuda.","Volver al portal","Pedir ayuda"],
      ["Pase humano","Quiero hablar con una persona.","Pausé las respuestas automáticas. El equipo recibe el motivo de la consulta. Tus borradores quedan privados.","Ver espera"]
    ]],
    ["Origen","Herramientas conectadas","Lucía · Integraciones",[
      ["Elegir origen","Buscá las tareas abiertas.","Hay dos fuentes autorizadas con tareas. ¿Dónde querés buscar? El pedido todavía no salió de la aplicación.","Sistema propio","MCP externo"],
      ["Sistema propio","En nuestro sistema.","Encontré 3 tareas abiertas de Norte. Se consultó el servicio de tareas con tus permisos, sin contactar al proveedor.","Cambiar origen"],
      ["MCP externo","En la mesa externa.","Hay 2 tareas abiertas. La consulta se limitó al conector Mesa externa de Norte.","Cambiar origen"],
      ["MCP personalizado","¿Quién puede consultar este MCP?","La publicación Comercial permite leer código y stock en Norte. Solo está habilitada para Ventas. No incluye costos ni el catálogo completo.","Ver permisos"],
      ["Origen desconectado","¿Cuántas quedan?","Mesa externa está desconectada. No consulté el sistema propio en su lugar.","Elegir otro origen"]
    ]],
    ["Datos","Stock por depósito","Bruno · Norte",[
      ["Pedido combinado","Consultá el stock de TO-087 en Norte, revisá si tiene tareas y prepará una solicitud.","Primero voy a consultar el inventario. Para la mesa externa voy a pedirte autorización por separado.","Consultar stock"],
      ["Stock del ERP","¿Cuántas unidades hay?","Hay 5 unidades de TO-087 en el depósito Norte. Para buscar tareas en Mesa externa se enviará solo el código TO-087 que escribiste.","Consultar Mesa externa","Terminar aquí"],
      ["Tarea externa","Buscá TO-087 en Mesa externa.","Encontré la tarea abierta T-204. La mesa recibió solo el código. Podés iniciar un borrador interno para TO-087 sin copiar datos externos.","Preparar solicitud","Terminar aquí"],
      ["Preparar formulario","Prepará el borrador para TO-087.","El formulario interno tiene el código que ingresaste. Falta la cantidad. Revisalo en Formularios antes de guardar.","Abrir borrador"],
      ["Privacidad estricta","¿Qué stock tengo?","El resultado está en la tabla privada del portal. El modelo no recibió filas ni cantidades.","Ver tabla privada"],
      ["Criterio omitido","Solo en el depósito Norte.","La consulta propuesta omitió el depósito. Se detuvo antes de consultar. ¿Querés limitarla a Norte?","Incluir depósito Norte"]
    ]],
    ["Persona","Mis solicitudes","Camila · Persona",[
      ["Mi solicitud","¿Cómo va esta solicitud?","Tu solicitud sigue en revisión. No tenés que volver a enviarla.","Pedir ayuda"],
      ["Verificar identidad","¿Cómo va mi solicitud?","Confirmá tu identidad en el portal para consultar el estado. Podés pedir atención humana sin verificarte.","Verificar en el portal","Pedir ayuda"],
      ["Cambio de acceso","¿Puedo seguir como empresa?","Al cambiar de acceso se inicia otro contexto. No se trasladan los mensajes ni los datos de tu cuenta personal.","Seguir como persona"],
      ["Atención humana","Quiero que me atienda una persona.","El pedido quedó en espera. El equipo recibe el motivo sin el contenido privado del trámite.","Ver espera"]
    ]]
  ];
  const [key,title,actor,estados]=ejemplos.find(x=>'Ctx'+x[0]===inicio);
  const initial=Math.max(0,estados.findIndex(e=>e[0]===caso));
  let pos=initial, panel=!(key==='Rol'&&[1,6].includes(pos)), quitado=false, detalle=false, mensaje='', cambio=false, texto='';
  const ruta={
    Rol:[[2,'ayuda'],[],['ficha',0],[0],['cerrar'],[0],[]],
    Lista:[[1,2],[0],[3],[0],[0],[0]],
    Borrador:[[1,3],[2,0],['ficha',0],[0]],
    Costo:[[1,'detalle'],[0],['detalle'],[0]],
    Canal:[[1],['norte','sur'],['verificar','cerrar'],['cerrar',4],['espera']],
    Origen:[[1,2],[0],[0],['detalle'],[0]],
    Datos:[[1],[2,'cerrar'],[3,'cerrar'],['ficha'],['cerrar'],[0]],
    Persona:[[3],['verificar',3],[0],['espera']]
  };
  const b=(k,t,c='')=>'<button type="button" class="cx-btn '+c+'" data-cx="'+k+'">'+t+'</button>';
  const area=['Roles','Usuarios','Formularios','Asistente','WhatsApp','MCP e integraciones','Inventario','Mis gestiones'][ejemplos.findIndex(x=>x[0]===key)];
  const fila=(a,v,on=false)=>'<div class="cx-line"><span>'+a+'</span><b class="'+(on?'cx-ok':'')+'">'+(on?icon('Check',15):'')+v+'</b></div>';
  const seccion=(t,contenido)=>'<section class="cx-card"><h3>'+t+'</h3>'+contenido+'</section>';
  const pausa=()=>{texto=root.querySelector('input')?.value??texto};
  function dibujar(foco=''){
    const [estado,pregunta,respuesta,primaria,secundaria]=estados[pos];
    const persona=key==='Persona',plat=key==='Costo'&&pos===2,privado=key==='Rol'&&pos===4,apagado=key==='Rol'&&pos===6;
    const nombre=plat?'Martín':actor.split(' ')[0],acceso=plat?'Plataforma':persona?'Persona':'Grupo Delta';
    const sin=quitado||privado||key==='Rol'&&pos===5||key==='Persona'&&pos===2;
    const actual=privado?'Roles':title;
    const filtro=pos===2||pos===3?'Vencidas':'Pendientes';
    const referencia={Rol:'Rol · Vendedores',Lista:'Norte · '+filtro+(pos===1?' · 2 elegidas':''),Borrador:pos===1||pos===2?'Campo · Teléfono de contacto':'Formularios · Solo ayuda',Costo:acceso+' · Diciembre',Canal:pos===0||pos===1?'Internos · Sin empresa':'Internos · Invitación',Origen:pos===3?'Publicación · Comercial':'Tareas · Norte',Datos:'TO-087 · Depósito Norte',Persona:pos===1?'Portal personal':'Solicitud 1042'}[key];
    const origen={Rol:'Permisos del rol',Lista:'Usuarios · Invitaciones',Borrador:pos===1||pos===2?'Pregunta compartida':'Manual · Formularios',Costo:'Consumo · Registro local',Canal:'WhatsApp · Internos',Origen:['Catálogo autorizado','Herramienta interna','MCP · Mesa externa','MCP propio · Comercial','Mesa externa'][pos],Datos:['Pedido original','ERP · Inventario','MCP · Mesa externa','Formularios · Interno','Portal · Vista privada','ERP · Revisión'][pos],Persona:'Portal personal'}[key];
    let body='';
    if(key==='Rol') body=privado?seccion('Acceso retirado',fila('Permisos','Sin acceso')):seccion('Información del rol',fila('Nombre','Vendedores')+fila('Personas asignadas','8'))+
      seccion('Permisos de productos',fila('Consultar productos','Habilitado',true)+fila('Consultar precios','Habilitado',true)+fila('Consultar costos',cambio?'Habilitado':pos===2?'Cambio propuesto':'Desactivado',cambio)+fila('Editar precios','Desactivado'));
    if(key==='Lista')body=seccion('Empresa Norte',fila('Estado',filtro)+fila('Seleccionadas',pos<2?'2':'0'))+
      seccion('Invitaciones',pos===3?fila('Sin coincidencias','0'):pos===2?fila('Filtro nuevo','Sin consultar'):fila('Ana Ruiz',filtro,pos<2)+fila('Luis Gil',filtro,pos<2)+fila('Inés Mora',filtro)+fila('Página','1 de 4'));
    if(key==='Borrador')body=seccion('Nueva solicitud · Borrador',fila('Nombre completo','Obligatoria')+fila('Correo','Obligatoria')+fila('Teléfono de contacto',cambio?'Obligatoria':pos===2?'Cambio propuesto':'Opcional',cambio))+seccion('Visibilidad',fila('Publicación','Sin publicar')+fila('Contenido compartido',pos===1||pos===2?'1 pregunta':'Ninguno'));
    if(key==='Costo')body=seccion('Diciembre 2026',fila('Titular',acceso)+fila('Estimación local',plat?'USD 120,00':'USD 48,00')+fila('WhatsApp',plat?'USD 90,00':'USD 32,00')+fila('Inicio',plat?'USD 30,00':'USD 16,00'))+seccion('Fuente',fila('Proveedor','Pendiente')+fila('Último cálculo','18/12/2026 · 10:30'));
    if(key==='Canal')body=seccion('Conversación interna',fila('Cuenta','Bruno Silva')+fila('Empresa',pos<2?'Sin elegir':'Requiere verificación')+fila('Acción','Invitar a Ventas'))+seccion('Continuidad',fila('Mensajes web','Privados')+fila('Invitación','Sin enviar'));
    if(key==='Origen')body=seccion('Herramientas en Norte',fila('Tareas','Sistema propio',pos===1)+fila('Mesa externa',pos===4?'Sin conexión':'MCP externo',pos===2)+fila('Comercial','MCP publicado',pos===3))+seccion('Alcance de la consulta',fila('Empresa','Delta Norte')+fila('Operación','Solo lectura'));
    if(key==='Datos')body=seccion('Artículo · TO-087',fila('Descripción','Tornillo zincado')+fila('Depósito','Norte')+fila('Stock',pos===0||pos===5?'Sin consultar':'5 unidades'))+
      seccion('Solicitud de reposición',fila('1. Inventario',pos===5?'Falta un filtro':pos===0?'Pendiente':'Consultado',pos>0&&pos<5)+fila('2. Mesa externa',[2,3].includes(pos)?'T-204':'Sin enviar',[2,3].includes(pos))+fila('3. Formulario',pos===3?'Borrador':'Sin crear'));
    if(persona)body=seccion('Portal personal',fila('Acceso','Persona')+fila('Estado',pos===1?'Verificá tu identidad':pos===2?'Sesión cerrada':'En revisión'));
    const sidebar='<aside class="side"><div class="logo w-mk"><strong>Portal</strong></div><div class="tenant">'+acceso+'<small>'+(plat?'Operación propia':persona?'Mi cuenta':'Organización')+'</small></div><div class="navitem">'+icon('House')+'Inicio</div><div class="navitem navOn">'+icon(persona?'Files':plat?'Coins':'Layers')+area+'</div><div class="fill"></div><div class="identity"><b>'+nombre[0]+'</b><div>'+nombre+'<small>'+acceso+'</small></div></div></aside>';
    const head='<div class="cx-head">'+icon('PanelLeft')+'<span>'+acceso+'</span>'+icon('ChevronRight',14)+'<b>'+area+'</b><i class="fill"></i>'+(!panel&&!apagado&&!privado?b('abrir',icon('Sparkles')+'Asistente','cx-primary'):'')+'</div>';
    const review=!panel&&!cambio&&(key==='Rol'&&pos===2||key==='Borrador'&&pos===2);
    const task='<main class="cx-task">'+head+'<div class="cx-doc"><h1>'+actual+'</h1>'+body+(review?'<div class="cx-review"><strong>'+(key==='Rol'?'Habilitar «Consultar costos» para Vendedores':'Marcar «Teléfono de contacto» como obligatoria')+'</strong><div>'+b('cancelar','Cancelar')+b('guardar',key==='Rol'?'Guardar cambio':'Aplicar al borrador','cx-primary')+'</div></div>':'')+
      (mensaje&&!panel?'<p role="status" class="cx-nota">'+mensaje+'</p>':'')+'</div></main>';
    const extra=detalle?'<div class="cx-nota">'+({Rol:'Manual · Roles y permisos. Los permisos del rol se aplican a todas las personas asignadas.',Costo:'Cálculo local del 18/12/2026 a las 10:30. El importe informado por el proveedor sigue pendiente.',Origen:'Comercial · Ventas · Norte. Lectura de código y stock. Sin acceso directo a la base.'}[key]||origen)+'</div>':'';
    const chip=sin?'<span>Sin referencia</span>':icon('Layers',16)+'<b>'+referencia+'</b>';
    const ask=cambio&&!quitado?'¿Se aplicó el cambio?':quitado?'¿Cómo puedo consultar una pantalla?':pregunta;
    const reply=cambio&&!quitado?'Ya aplicaste el cambio en la ficha de ejemplo.':quitado?'Elegí una referencia para hacer una consulta sobre la pantalla. También podés seguir con una pregunta general.':respuesta;
    const opciones=cambio&&!quitado?b('cerrar','Volver a la ficha','cx-primary'):quitado?b('restaurar','Usar esta pantalla','cx-primary'):(primaria?b('primaria',primaria,'cx-primary'):'')+(secundaria?b('secundaria',secundaria):'');
    const hilo=key==='Datos'&&!sin&&pos<4?'<ol class="cx-steps">'+['Stock · ERP','Tareas · Mesa externa','Solicitud · Formularios'].map((nombre,i)=>'<li class="'+(pos>i?'cx-done':i===pos?'cx-active':'')+'"><b>'+(pos>i?icon('Check',15):i+1)+'</b>'+nombre+'<span>'+(pos>i?['5 unidades','T-204','Borrador'][i]:i===pos?'Ahora':'Después')+'</span></li>').join('')+'</ol>':'';
    const chat='<section class="cx-panel" aria-label="Asistente contextual"><header>'+icon('Sparkles',21)+'<h2>Asistente</h2><i class="fill"></i>'+b('cerrar',icon('ChevronLeft')+'Volver','cx-plain')+'</header>'+
      '<div class="cx-ref">'+chip+'<i class="fill"></i>'+(!sin?b('quitar','Quitar','cx-plain'):'')+'</div>'+
      '<div class="cx-log"><div class="cx-q">'+ask+'</div><div class="cx-by">'+icon('Sparkles',16)+' Asistente</div><p>'+reply+'</p>'+
      (!sin?'<div class="cx-source">'+icon('ShieldCheck',15)+origen+'</div>':'')+hilo+extra+
      '<div class="cx-actions">'+opciones+'</div>'+(mensaje?'<p role="status" class="cx-nota">'+mensaje+'</p>':'')+'</div>'+
      '<div class="cx-foot"><div>'+b('audio','<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5"/></svg><span class="cx-sr">Probar audio de ejemplo</span>','cx-round')+
      '<input type="text" placeholder="Preguntá algo…" aria-label="Mensaje de ejemplo" value="'+esc(texto)+'">'+b('enviar',icon('ArrowUp',19)+'<span class="cx-sr">Enviar ejemplo</span>','cx-primary cx-round')+'</div><small>Simulación · Sin envíos ni consumo</small></div></section>';
    root.innerHTML='<div class="app cx-app '+(panel?'cx-open':'')+'">'+sidebar+task+(panel?chat:'')+'</div>';
    if(foco){
      const target=root.querySelector(foco)||root.querySelector('.cx-log p, h1');
      if(target){if(!target.matches('input,button'))target.tabIndex=-1;target.focus()}
    }
  }
  function act(k){
    pausa();mensaje='';detalle=false;
    if(k==='primaria'||k==='secundaria') k=ruta[key][pos][k==='primaria'?0:1];
    if(typeof k==='number'){pos=k;texto=''}
    else if(k==='abrir'){panel=true;if(key==='Rol'&&pos===1)pos=0}
    else if(k==='cerrar'||k==='ficha'){panel=false;if(k==='ficha'&&key==='Datos')mensaje='Borrador de ejemplo · TO-087 · Falta completar la cantidad en Formularios.'}
    else if(k==='cancelar'){pos=0;mensaje='Propuesta descartada.'}
    else if(k==='guardar'){cambio=true;pos=0;mensaje=key==='Rol'?'Ejemplo guardado. Se habilitó Consultar costos.':'Ejemplo aplicado al borrador. Sigue sin publicar.'}
    else if(k==='quitar'||k==='restaurar'){quitado=k==='quitar';texto='';if(key==='Rol'&&pos===2||key==='Borrador'&&pos<3)pos=0}
    else if(k==='ayuda'||k==='detalle')detalle=true;
    else if(k==='audio'){texto=estados[pos][1].replace('🎙  ','');mensaje='Transcripción de ejemplo. No se usó el micrófono.'}
    else if(k==='enviar'){mensaje=texto.trim()?'Esta muestra responde con las opciones del ejemplo. Elegí una para continuar.':'Escribí una pregunta o probá el audio de ejemplo.'}
    else if(k==='verificar'){if(key==='Persona'){pos=0}else{pos=1;mensaje='Cuenta verificada en el ejemplo. Elegí la empresa.'}}
    else if(k==='espera')mensaje='En espera de una persona. No se envió otro mensaje automático.';
    else if(k==='norte'||k==='sur')mensaje='Delta '+(k==='norte'?'Norte':'Sur')+' · Falta el correo de Martín. No se envió la invitación.';
    dibujar(k==='audio'?'input':mensaje?'[role=status]':!panel?'[data-cx=abrir]':'.cx-log p');
  }
  root.addEventListener('click',e=>{const button=e.target.closest('[data-cx]');if(button)act(button.dataset.cx)});
  root.addEventListener('keydown',e=>{if(e.key==='Escape'&&panel)act('cerrar');if(e.key==='Enter'&&e.target.matches('input')&&!e.isComposing)act('enviar')});
  dibujar();
}
