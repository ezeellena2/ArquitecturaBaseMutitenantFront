import {tracking} from "./panel.mjs";
import {stages,status,decision,transition} from "./seguimiento.mjs";
const $=s=>document.querySelector(s);
const elem=(tag,text,cls)=>{
  const e=document.createElement(tag);
  if(text!==undefined)e.textContent=text;
  if(cls)e.className=cls;
  return e;
};
function button(label,action,cls){
  const b=elem("button",label,cls);
  b.onclick=action;
  return b;
}
function options(select,items,value){
  select.replaceChildren(...items.map(([id,label])=>new Option(label,id)));
  select.value=value;
  return select;
}
function dropdown(name,items,value,action){
  const el=options(elem("select"),items,value);
  el.setAttribute("aria-label",name);
  el.onchange=()=>action(el.value);
  return el;
}
const {boards,groups,themes,tours}=await fetch("/catalogo").then(r=>r.json());
const original=new Map(boards.map(b=>[b.id,b]));
const KEY="estudio.multitenant.1";
const defaults={copies:[],projects:[],edits:{},brand:"generico",active:"Campana-25"};
const stored=localStorage.getItem(KEY);
let db=stored?JSON.parse(stored):structuredClone(defaults);
const small=()=>innerWidth<=880;
if(small())document.body.classList.add("no-left","no-right");
const stage=$("#stage"),world=$("#world"),library=$("#boards"),inspector=$("#details");
let mode="browse",comparison=false,otherBrand="original",against="",tour=null,step=0;
let tx=0,ty=0,zoom=1,drag=null,overview=false,toastTimer,paintId;
const frames=new Map(),undo=[],redo=[];
const all=()=>boards.concat(db.copies);
const find=id=>original.get(id)||db.copies.find(b=>b.id===id);
const state=b=>db.edits[b.id]??{};
const root=b=>original.get(b.source||b.id);
const book=()=>groups.concat(db.projects);
const currentGroup=()=>book().find(g=>g.id===active.group);
const brandNames=[["original","Original"],...themes.map(t=>[t.id,t.name])];
const brandName=k=>brandNames.find(t=>t[0]===k)?.[1];
const params=new URLSearchParams(location.search);
const qid=params.get("tablero");
if(brandName(params.get("marca")))db.brand=params.get("marca");
if(find(params.get("comparar"))){
  comparison=true;
  against=params.get("comparar");
}
let active=find(qid)||find(db.active)||boards[0];
function save(){
  db.active=active.id;
  try{localStorage.setItem(KEY,JSON.stringify(db));}
  catch{toast("Sin espacio en el navegador. Exportá el proyecto antes de salir.");}
}
function toast(text){
  const el=$("#toast");
  el.textContent=text;
  el.hidden=false;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>el.hidden=true,3600);
}
function checkpoint(){
  undo.push(structuredClone(db));
  if(undo.length>30)undo.shift();
  redo.length=0;
}
function change(patch,refresh=true){
  checkpoint();
  db.edits[active.id]={...state(active),...patch};
  save();
  if(refresh)update(false);
}
function restore(from,to){
  if(!from.length)return;
  to.push(structuredClone(db));
  db=from.pop();
  active=find(db.active)||boards[0];
  comparison=false;
  tour=null;
  update();
}
function modal(title,items=[]){
  const dialog=$("#dialog"),body=$("#form");
  const x=button("×",()=>dialog.close());
  x.setAttribute("aria-label","Cerrar");
  const top=elem("div",undefined,"line");
  top.append(elem("h2",title),x);
  body.replaceChildren(top,...items);
  dialog.showModal();
  return body;
}
function form(title,fields,submit,label="Guardar"){
  const body=modal(title);
  const controls=fields.map(([caption,initial,kind])=>{
    const input=Array.isArray(kind)?dropdown(caption,kind,initial,()=>{}):elem(kind||"input");
    input.value=initial;
    input.maxLength=kind==="textarea"?4000:140;
    const wrap=elem("label",caption);
    wrap.append(input);body.append(wrap);
    return input;
  });
  function done(){
    const values=controls.map(e=>e.value.trim());
    if(values.some(x=>!x))return;
    $("#dialog").close();
    submit(...values);
  }
  body.append(button(label,done,"primary"));
  controls[0].focus();
  controls[0].select?.();
  controls.forEach(c=>c.onkeydown=e=>{if(e.key==="Enter"&&c.localName==="input")done();});
}
function normalize(s){return s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();}
function isPhone(b){return b.w<=500||b.id.startsWith("M-");}
function available(){
  const term=normalize($("#search").value.trim()),size=$("#size").value;
  return all().filter(b=>(term?normalize(b.id+" "+b.title).includes(term):b.group===active.group&&b.page===active.page)
    && (!size || isPhone(b)===(size==="phone")));
}
function drawLibrary(scroll=false){
  options($("#group"),book().map(g=>[g.id,g.title]),active.group);
  options($("#page"),currentGroup().pages.map(p=>[p.id,p.name]),active.page);
  const filtered=available();
  $("#count").textContent=filtered.length+" de "+all().length;
  library.replaceChildren();
  for(const b of filtered){
    const row=button("",()=>select(b),b===active?"item on":"item");
    const info=elem("div",b.title);
    const review=status(b,state(b),db.brand);
    info.append(elem("small",b.id));
    if(review!=="Diseñada")info.append(elem("small",review));
    row.title=b.title;
    row.append(elem("i",undefined,"device"+(isPhone(b)?" phone":"")),info);
    library.append(row);
  }
  if(!filtered.length)library.append(elem("p","No encontramos tableros con esos filtros."));
  if(scroll)library.querySelector(".on")?.scrollIntoView({block:"nearest"});
}
function select(b,keepTour=false){
  if(!b)return;
  if(!keepTour)tour=null;
  if(!available().includes(b)){$("#search").value="";$("#size").value="";}
  active=b;
  if(small())document.body.classList.add("no-left","no-right");
  if(mode!=="play")mode="browse";
  overview=false;
  save();update();
}
function goPage(group,page){
  $("#search").value="";$("#size").value="";
  select(all().find(b=>b.group===group&&(!page||b.page===page)));
}
$("#group").onchange=e=>goPage(e.target.value);
$("#page").onchange=e=>goPage(active.group,e.target.value);
$("#search").oninput=()=>drawLibrary();
$("#size").onchange=()=>drawLibrary();
$("#brand").onchange=e=>{db.brand=e.target.value;save();update(false);};
function stepBy(delta){
  if(tour)return openStep(step+delta);
  const list=available(),i=list.indexOf(active);
  select(list[(i+delta+list.length)%list.length]);
}
function pair(b){
  const id=root(b).id;
  return original.get(id.startsWith("M-")?id.slice(2):"M-"+id);
}
function pageBoards(){
  if(comparison){
    const other=find(against)||active;
    return [{b:other,x:0,y:0,brand:otherBrand,key:"A",base:!against},
      {b:active,x:other.w+80,y:0,brand:db.brand,key:"B"}];
  }
  return all().filter(b=>b.group===active.group&&b.page===active.page).map(b=>({
    b,x:state(b).x??b.x,y:state(b).y??b.y,key:b.id,brand:db.brand
  }));
}
function fit(map=false){
  overview=map;
  const rows=pageBoards().filter(s=>comparison||map||s.b===active);
  const left=Math.min(...rows.map(s=>s.x)),top=Math.min(...rows.map(s=>s.y));
  const w=Math.max(...rows.map(s=>s.x+s.b.w))-left;
  const h=Math.max(...rows.map(s=>s.y+s.b.h))-top;
  zoom=Math.max(.002,Math.min(1,(stage.clientWidth-60)/w,(stage.clientHeight-130)/h));
  tx=(stage.clientWidth-w*zoom)/2-left*zoom;
  ty=(stage.clientHeight-h*zoom)/2-top*zoom-14;
  paint();
}
function scale(z,x=stage.clientWidth/2,y=stage.clientHeight/2){
  const next=Math.min(4,Math.max(.002,z));
  tx=x-(x-tx)*next/zoom;ty=y-(y-ty)*next/zoom;
  zoom=next;overview=false;schedule();
}
function request(b,brand,base=false){
  const {props={},changes=[]}=base?{}:state(b);
  return {id:root(b).id,brand,changes,props:tour&&active===b?tour.steps[step].props:props};
}
async function fetchBoard(payload,png=false){
  const response=await fetch(png?"/png":"/tablero",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
  if(!response.ok)throw Error(await response.json());
  return png?response.blob():(await response.json()).html;
}
function setMode(){
  $("#play").classList.toggle("on",mode==="play");
  $("#play").textContent=mode==="play"?"■ Salir":"▷ Probar";
  for(const {el,frame} of frames.values()){
    const live=mode!=="browse"&&el.classList.contains("active");
    el.classList.toggle("live",live);
    frame?.contentWindow?.postMessage({mode:live?mode:"browse"},"*");
  }
}
function fill(slot,entry){
  const {b,brand,base}=entry;
  const payload=request(b,brand,base);
  const stamp=JSON.stringify(payload);
  if(slot.stamp===stamp)return;
  slot.stamp=stamp;
  slot.frame?.remove();
  const frame=elem("iframe");
  slot.frame=frame;
  frame.setAttribute("sandbox","allow-scripts");
  frame.setAttribute("title",b.title);
  frame.width=b.w;frame.height=b.h;
  frame.onload=()=>{if(frame.srcdoc)setMode();};
  slot.el.append(frame);
  fetchBoard(payload).then(html=>{
    if(slot.frame===frame&&frame.isConnected)frame.srcdoc=html;
  }).catch(e=>toast(e.message));
}
function schedule(){cancelAnimationFrame(paintId);paintId=requestAnimationFrame(paint);}
function paint(){
  stage.style.backgroundPosition=tx+"px "+ty+"px";
  $("#scale").textContent=(zoom*100).toFixed(zoom<.1?1:0)+"%";
  const visible=pageBoards().map(s=>({...s,left:tx+s.x*zoom,top:ty+s.y*zoom}))
    .filter(s=>s.left<stage.clientWidth+40&&s.top<stage.clientHeight+50&&s.left+s.b.w*zoom>-40&&s.top+s.b.h*zoom>-40)
    .sort((a,b)=>Number(b.b===active)-Number(a.b===active));
  for(const [key,slot] of frames)if(!visible.some(s=>s.key===key)){
    slot.el.remove();frames.delete(key);
  }
  visible.forEach((entry,index)=>{
    const {key,b,brand,left,top}=entry;
    const selected=comparison?key==="B":b===active;
    let slot=frames.get(key);
    if(!slot){
      const el=elem("div",undefined,"frame"),tag=elem("button",undefined,"tag"),stub=elem("div",b.title,"stub");
      el.dataset.key=key;
      tag.title="Arrastrá el título para mover. Doble clic para centrar.";
      el.append(stub,tag);
      world.append(el);slot={el,tag,stub,b};frames.set(key,slot);
    }
    slot.b=b;
    const {el,tag,stub}=slot;
    el.classList.toggle("active",selected);
    const width=b.w*zoom,height=b.h*zoom;
    Object.assign(el.style,{left:left+"px",top:top+"px",width:width+"px",height:height+"px"});
    tag.hidden=width<70;
    tag.textContent=(comparison?key+" · "+brandName(brand)+" · ":"")+b.title;
    const full=index<8&&(width>90||selected);
    stub.hidden=full;
    stub.textContent=width<65?"":b.id;
    if(full){
      fill(slot,entry);
      slot.frame.style.transform="scale("+zoom+")";
    }else if(slot.frame){
      slot.frame.remove();slot.frame=null;slot.stamp=null;
    }
    el.querySelectorAll(".pin").forEach(p=>p.remove());
    if(selected) (state(b).comments||[]).forEach((c,i)=>{
      if(c.done || !Number.isFinite(c.x))return;
      const pin=button(String(i+1),()=>toast(c.text),"pin");
      pin.style.left=c.x*zoom+"px";pin.style.top=c.y*zoom+"px";pin.title=c.text;el.append(pin);
    });
  });
  setMode();
}
function section(title,...nodes){
  const part=elem("section",undefined,"block");
  if(title)part.append(elem("h3",title));
  part.append(...nodes);
  inspector.append(part);
  return part;
}
function line(...nodes){const row=elem("div",undefined,"row");row.append(...nodes);return row;}
function panel(){
  inspector.replaceChildren();
  const b=active,s=state(b),base=root(b);
  if(tour){
    const t=tour.steps[step];
    section("Recorrido · "+(step+1)+" / "+tour.steps.length,elem("h2",t.title),elem("small",t.actor||""),elem("p",t.detail),elem("p",t.result||""),elem("p",t.action),
      line(button("Anterior",()=>openStep(step-1)),button(step===tour.steps.length-1?"Terminar":"Siguiente",()=>openStep(step+1))),
      button("Salir del recorrido",()=>{tour=null;update(false);}));
  }
  if(comparison){
    const refs=[["","Misma fuente sin ediciones"],...all().map(t=>[t.id,t.id])];
    section("A · Referencia",dropdown("Referencia",refs,against,v=>{against=v;fit();}),
      dropdown("Marca de referencia",brandNames,otherBrand,v=>{otherBrand=v;paint();}),
      elem("p","B muestra el tablero seleccionado con tus cambios."));
  }
  const device=pair(b);
  const area=section("",elem("small",b.source?"COPIA LOCAL":"FUENTE · "+base.id),elem("h2",b.title),
    elem("p",b.w+" × "+b.h+" px · "+brandName(db.brand)),
    line(button("Duplicar",copyDialog),...(device?[button(isPhone(b)?"Escritorio":"Teléfono",()=>select(device))]:[])));
  if(db.brand!=="original")area.append(elem("p","Vista adaptada con los tokens del front. Validá las medidas en la app."));
  const props=Object.entries(base.props).filter(([,p])=>p.options);
  if(props.length&&!tour){
    const part=section("Estados");
    props.forEach(([key,p])=>{
      const label=elem("label",p.label||key);
      label.append(dropdown(key,p.options.map(x=>[x,x]),s.props?.[key]??p.default,value=>{
        change({props:{...s.props,[key]:value},review:"Borrador"});
      }));
      part.append(label);
    });
  }
  const startPick=(newMode,message)=>{
    mode=mode===newMode?"browse":newMode;
    setMode();panel();
    if(mode===newMode)toast(message);
  };
  const changes=s.changes||[];
  const part=section("Edición local",
    line(button("Editar texto",()=>startPick("edit","Tocá el texto que querés reemplazar."),mode==="edit"?"on":""),
      button("Comentar",()=>startPick("pin","Marcá un punto del tablero."),mode==="pin"?"on":"")),
    line(button("Deshacer",()=>restore(undo,redo)),button("Rehacer",()=>restore(redo,undo))));
  if(changes.length)part.append(button("Restablecer textos ("+changes.length+")",()=>change({changes:[],review:"Borrador"})));
  if(b.source)part.append(button("Renombrar copia",()=>form("Nombre de la pantalla",[["Título",b.title]],v=>{
    checkpoint();b.title=v;save();update(false);
  })));
  const current=status(b,s,db.brand);
  const review=section("Seguimiento local",elem("p",current+" · "+brandName(db.brand)));
  const last=decision(b,s,db.brand);
  if(last)review.append(elem("p",last.note+" · "+new Date(last.date).toLocaleDateString("es-AR")));
  if(!last&&s.review==="Aprobado")review.append(elem("p","Aprobación anterior sin versión registrada. Revisá esta vista."));
  if(tour)review.append(elem("p","Salí del recorrido para registrar la vista del inspector."));
  else{
    const canReview=stages.filter((_,index)=>index<4||current===stages[index-1]||current===stages[index]);
    review.append(dropdown("Estado de revisión",canReview.map(x=>[x,x]),current,v=>{
      panel();
      const apply=note=>{
        try{
          const next=transition(b,s,db.brand,v,note);
          checkpoint();db.edits[b.id]=next;save();update(false);
        }catch(e){toast(e.message);}
      };
      if(v==="Con observaciones"||stages.indexOf(v)>=4){
        const reason=v==="Aprobada"?"Decisión humana sobre esta vista":v==="Con observaciones"?"Qué hay que corregir":"Referencia de la implementación o prueba";
        form(v+" · "+b.id+" · "+brandName(db.brand),[[reason,"","textarea"]],apply,v==="Aprobada"?"Confirmar aprobación":"Registrar");
      }else apply("");
    }));
  }
  if(b.check){
    const info=elem("details");
    info.append(elem("summary","Control de diseño"),elem("p",b.check.control),elem("p",b.check.limite));
    review.append(info);
  }
  if(s.history?.length){
    const log=elem("details");log.append(elem("summary","Historial local · "+s.history.length));
    for(const r of [...s.history].reverse())log.append(elem("p",r.stage+" · "+brandName(r.brand)+" · "+new Date(r.date).toLocaleString("es-AR")+" "+r.note));
    review.append(log);
  }
  (s.comments||[]).forEach((c,i)=>{
    review.append(elem("p",(i+1)+". "+c.text),button(c.done?"Reabrir":"Resolver",()=>{
      const comments=structuredClone(s.comments);comments[i].done=!c.done;change({comments});
    }));
  });
  const notes=currentGroup().notes.filter(n=>n.page===b.page);
  if(notes.length){
    const details=elem("details");
    details.append(elem("summary","Notas de la página · "+notes.length));
    notes.forEach(n=>details.append(elem("p",n.text,"note")));section("",details);
  }
  section("Atajos",elem("p","Arrastrá el fondo para moverte y usá la rueda para acercar. Mové un tablero desde su título. Doble clic para centrar. Esc sale de Probar."));
}
function update(center=true){
  options($("#brand"),brandNames,db.brand);
  $("#swatch").style.background=themes.find(t=>t.id===db.brand)?.color||"#e7daac";
  $("#title").textContent=active.title;
  $("#compare").classList.toggle("on",comparison);
  document.title=active.title+" · Estudio";
  drawLibrary(center);panel();
  if(center)fit();else paint();
}
function copyTo(project,page,title){
  const src=root(active),id="copia-"+crypto.randomUUID();
  const siblings=db.copies.filter(b=>b.page===page);
  const x=Math.max(-100,...siblings.map(b=>(state(b).x??b.x)+b.w))+100;
  const b={id,title,group:project.id,page,source:src.id,w:src.w,h:src.h,x,y:0};
  db.copies.push(b);
  const {props,changes}=state(active);
  db.edits[id]=structuredClone({props,changes,review:"Borrador"});
  $("#search").value="";$("#size").value="";
  comparison=false;mode="browse";
  select(b);
}
function create(){
  form("Nuevo lienzo",[["Nombre",""],["Primera página","Pantallas"],["Tablero de partida",active.title]],(title,name,board)=>{
    checkpoint();
    const page={id:crypto.randomUUID(),name};
    const project={id:crypto.randomUUID(),title,pages:[page],notes:[]};
    db.projects.push(project);
    copyTo(project,page.id,board);
  },"Crear desde la selección");
}
function copyDialog(){
  if(!db.projects.length)return create();
  const pages=db.projects.flatMap(g=>g.pages.map(p=>[p.id,g.title+" / "+p.name]));
  form("Duplicar en un lienzo local",[["Página",active.source?active.page:pages[0][0],pages],["Nombre de la copia",active.title]],(page,title)=>{
    checkpoint();
    copyTo(db.projects.find(g=>g.pages.some(p=>p.id===page)),page,title);
  },"Duplicar");
}
function addPage(){
  if(!active.source)return create();
  const g=currentGroup();
  form("Nueva página",[["Nombre",""]],name=>{
    checkpoint();const p={name,id:crypto.randomUUID()};g.pages.push(p);copyTo(g,p.id,active.title);
  },"Crear con este tablero");
}
function openStep(i){
  if(!tour)return;
  if(i<0)return;
  if(i>=tour.steps.length){tour=null;update(false);return;}
  step=i;
  const t=tour.steps[i],b=original.get(t.id);
  if(!b){toast("Falta la fuente de "+t.id);panel();return;}
  const supported=Object.entries(t.props).filter(([k,v])=>b.props[k]?.options?.includes(v));
  if(supported.length!==Object.keys(t.props).length)toast("Este paso usa un estado antiguo. Se muestra el disponible.");
  t.props=Object.fromEntries(supported);
  select(b,true);
  document.body.classList.remove("no-right");
}
function chooseTour(){
  form("Recorrido guiado",[["Elegí un recorrido","0",tours.map((t,i)=>[String(i),t.title+" · "+t.steps.length])]],v=>{
    tour=tours[Number(v)];comparison=false;openStep(0);
  },"Comenzar");
}
function download(blob,file){
  const url=URL.createObjectURL(blob);
  const a=elem("a");a.href=url;a.download=file;a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}
async function exportFile(kind){
  $("#dialog").close();
  const name=active.id+"-"+db.brand;
  if(kind==="json"){
    const project=currentGroup();
    const included=all().filter(b=>b.group===project.id);
    const pages=project.pages.map(({id,name})=>({id,name}));
    const records=included.map(b=>({source:root(b).id,title:b.title,page:b.page,
      x:state(b).x??b.x,y:state(b).y??b.y,...state(b)}));
    const file={format:"multitenant-estudio-v1",title:project.title,pages,boards:records,brand:db.brand};
    return download(new Blob([JSON.stringify(file,null,2)],{type:"application/json"}),"estudio-"+project.id+".json");
  }
  try{
    toast("Preparando "+kind.toUpperCase()+"…");
    const file=await fetchBoard(request(active,db.brand),kind==="png");
    download(kind==="png"?file:new Blob([file],{type:"text/html"}),name+"."+kind);
    toast("Exportación lista");
  }catch(e){toast(e.message);}
}
function exportDialog(){
  modal("Exportar",[elem("p","La pantalla incluye el estado y la marca elegidos. El proyecto JSON conserva las referencias a los originales y las revisiones."),
    button("Pantalla · HTML autónomo",()=>exportFile("html")),button("Pantalla · PNG",()=>exportFile("png")),
    button("Lienzo editable · JSON",()=>exportFile("json"))]);
}
async function importFile(){
  try{
    const file=$("#upload").files[0];
    if(!file)return;
    if(file.size>3000000)throw Error();
    const value=JSON.parse(await file.text());
    if(value.format!=="multitenant-estudio-v1"||!value.boards.length||value.boards.length>1000||!value.pages.length)throw Error();
    const pages=new Map(value.pages.map(p=>[p.id,{id:crypto.randomUUID(),name:String(p.name)}]));
    const project={id:crypto.randomUUID(),title:String(value.title),pages:[...pages.values()],notes:[]};
    const edits={};
    const copies=value.boards.map(r=>{
      const b=original.get(r.source),page=pages.get(r.page);
      if(!b||!page||![r.x,r.y].every(n=>Number.isFinite(n)&&Math.abs(n)<1e7))throw Error();
      const id="copia-"+crypto.randomUUID();
      const changes=(r.changes||[]).map(([a,c])=>[String(a),String(c)]);
      const comments=(r.comments||[]).map(c=>({x:Number(c.x),y:Number(c.y),text:String(c.text),done:!!c.done}));
      const props=Object.fromEntries(Object.entries(r.props||{}).filter(([k,v])=>b.props[k]?.options?.includes(v)));
      edits[id]={changes,comments,props,review:"Borrador"};
      if(r.history?.length)comments.push({text:"Historial importado informativo · "+r.history.map(h=>String(h.brand)+" · "+String(h.stage)+" · "+String(h.note)).join(" / "),done:true});
      if(r.review)comments.push({text:"Revisión importada · "+String(r.review)+" · "+String(r.reviewBrand||value.brand),done:true});
      return {id,source:b.id,title:String(r.title),page:page.id,group:project.id,x:r.x,y:r.y,w:b.w,h:b.h};
    });
    checkpoint();
    db.projects.push(project);db.copies.push(...copies);Object.assign(db.edits,edits);
    if(brandName(value.brand))db.brand=value.brand;
    select(copies[0]);
  }catch{toast("No se pudo importar. Elegí un JSON del Estudio con fuentes disponibles.");}
  finally{$("#upload").value="";}
}
window.addEventListener("message",e=>{
  const b=active;
  if(!e.data?.studio||![...frames.values()].some(f=>f.b===b&&f.frame?.contentWindow===e.source&&f.el.classList.contains("live")))return;
  const {text,x,y,link}=e.data;
  if(e.data.escape){mode="browse";setMode();panel();return;}
  if(link&&mode==="play"){
    if(find(link))select(find(link));else toast("Este destino no está en la biblioteca.");
    return;
  }
  if(mode!==e.data.mode)return;
  const s=state(b);
  if(mode==="edit"&&text){
    mode="browse";setMode();panel();
    form("Editar texto",[["Texto exacto en el tablero",text,"textarea"],["Reemplazar todas sus apariciones por",text,"textarea"]],(from,to)=>{
      const changes=structuredClone(s.changes||[]);
      const prior=changes.find(pair=>pair[1]===from||pair[0]===from);
      if(prior)prior[1]=to;else changes.push([from,to]);
      change({changes,review:"Borrador"});
    });
  }else if(mode==="pin"){
    mode="browse";setMode();panel();
    form("Comentario",[["Observación","","textarea"]],value=>{
      change({comments:[...(s.comments||[]),{x,y,text:value,done:false}],review:"Observado"});
    });
  }
});
function toggle(side){
  document.body.classList.toggle("no-"+side);
  if(small())document.body.classList.add(side==="left"?"no-right":"no-left");
  fit(overview);
}
function showTracking(){
  tracking({elem,button,dropdown,normalize,book,all,state,active,brandNames,brand:db.brand,isPhone,download,tours,
    open:(b,brand,guide)=>{
      comparison=false;db.brand=brand;mode="browse";
      if(guide){tour=guide;openStep(guide.steps.findIndex(t=>t.id===b.id));}
      else select(b);
    }});
}
const actions={
  tracking:showTracking,
  create,page:addPage,export:exportDialog,import:()=>$("#upload").click(),tour:chooseTour,
  library:()=>toggle("left"),details:()=>toggle("right"),
  compare:()=>{comparison=!comparison;against="";otherBrand=db.brand==="original"?"generico":"original";update();},
  play:()=>{mode=mode==="play"?"browse":"play";setMode();panel();},
  prev:()=>stepBy(-1),next:()=>stepBy(1),all:()=>{comparison=false;update(false);fit(true);},
  actual:()=>{fit();scale(1);},fit:()=>fit(),out:()=>scale(zoom/1.25),in:()=>scale(zoom*1.25)
};
document.querySelectorAll("[data-do]").forEach(el=>el.onclick=actions[el.dataset.do]);
$("#upload").onchange=importFile;
stage.onwheel=e=>{
  e.preventDefault();
  const rect=stage.getBoundingClientRect();
  scale(zoom*Math.exp(-e.deltaY*.0015),e.clientX-rect.left,e.clientY-rect.top);
};
stage.onpointerdown=e=>{
  if(e.target.closest("#tools,.pin")||e.button===2)return;
  const el=e.target.closest(".frame"),b=el&&frames.get(el.dataset.key).b;
  const move=!!e.target.closest(".tag")&&!comparison;
  drag={b,x:e.clientX,y:e.clientY,move,tx,ty,el,dx:b&&(state(b).x??b.x),dy:b&&(state(b).y??b.y)};
  stage.setPointerCapture(e.pointerId);
  stage.classList.add("grab");
};
stage.onpointermove=e=>{
  if(!drag)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.moved&&Math.abs(dx)+Math.abs(dy)<4)return;
  if(drag.move){
    if(!drag.moved)checkpoint();
    const b=drag.b;
    db.edits[b.id]={...state(b),x:Math.round(drag.dx+dx/zoom),y:Math.round(drag.dy+dy/zoom)};
  }else{tx=drag.tx+dx;ty=drag.ty+dy;}
  drag.moved=true;
  schedule();
};
stage.onpointerup=stage.onpointercancel=e=>{
  if(!drag)return;
  const {b,moved,move}=drag;
  drag=null;stage.classList.remove("grab");
  if(moved&&move)save();
  if(b&&!moved&&!comparison){
    if(b!==active){active=b;tour=null;save();update(false);}
    if(overview||e.detail===2)fit();
  }
};
stage.ondblclick=e=>{if(e.target.closest(".frame"))fit();};
document.addEventListener("keydown",e=>{
  if($("#tracking").open||$("#dialog").open||e.target.closest("input,select,textarea"))return;
  if(e.key==="Escape"){mode="browse";setMode();panel();}
  if(e.key==="ArrowRight")stepBy(1);
  if(e.key==="ArrowLeft")stepBy(-1);
  if(e.key==="0")fit();
  if(e.key==="+"||e.key==="=")scale(zoom*1.25);
  if(e.key==="-")scale(zoom/1.25);
  if(e.ctrlKey&&e.key==="z")restore(undo,redo);
});
new ResizeObserver(()=>fit(overview)).observe(stage);
update();
if(params.get("panel")==="seguimiento")showTracking();
