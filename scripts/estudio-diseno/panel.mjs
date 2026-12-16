import {stages,status,counts,openComments,decision} from "./seguimiento.mjs";
export function tracking({elem,button,dropdown,normalize,book,all,state,active,brandNames,brand,isPhone,open,download,tours}){
  const dialog=document.querySelector("#tracking");
  let group=active.group,scope=brand;
  const head=elem("div",undefined,"line");
  const heading=elem("div");
  heading.append(elem("small","ESTUDIO DE DISEÑO"),elem("h2","Seguimiento"));
  const close=button("Cerrar",()=>dialog.close());
  head.append(heading,close);
  const controls=elem("div",undefined,"filters");
  const query=elem("input");query.type="search";query.placeholder="Buscar pantalla o ID";query.setAttribute("aria-label",query.placeholder);
  const choose=(label,items,initial="",change=draw)=>dropdown(label,items,initial,change);
  const pages=()=>[["","Todas las páginas"],...book().find(g=>g.id===group).pages.map(p=>[p.id,p.name])];
  const page=choose("Página de seguimiento",pages());
  const project=choose("Proyecto",book().map(g=>[g.id,g.title]),group,v=>{
    group=v;page.replaceChildren(...pages().map(([id,name])=>new Option(name,id)));draw();
  });
  const palette=choose("Marca de seguimiento",brandNames,scope,v=>{scope=v;draw();});
  const size=choose("Tamaño",[["","Ambos tamaños"],["1","Teléfono"],["0","Escritorio"]]);
  const filter=choose("Estado del tablero",[["","Todos los estados"],...stages.map(x=>[x,x])]);
  const clear=button("Limpiar",()=>{page.value=size.value=filter.value=query.value="";draw();});
  controls.append(project,page,palette,size,query,filter,clear);
  const summary=elem("div",undefined,"summary");
  const rows=elem("div",undefined,"results");
  const line=elem("div",undefined,"line");
  const label=elem("strong");label.setAttribute("role","status");
  let visible=[];
  const exportList=button("Exportar selección",()=>{
    const report={proyecto:project.selectedOptions[0].text,marca:scope,fecha:new Date().toISOString(),tableros:visible.map(({b,s,stage})=>({
      id:b.id,revision:b.revision,pagina:b.page,dispositivo:isPhone(b)?"Teléfono":"Escritorio",vista:s.props||{},
      estado:stage,control:b.check,pendientes:openComments(s).map(c=>c.text),decision:decision(b,s,scope)
    }))};
    download(new Blob([JSON.stringify(report,null,2)],{type:"application/json"}),"seguimiento-"+group+"-"+scope+".json");
  });
  line.append(label,exportList);
  function draw(){
    const term=normalize(query.value.trim());
    const list=all().filter(b=>b.group===group&&(!page.value||page.value===b.page)&&
      (!size.value||Number(isPhone(b))===Number(size.value))&&normalize(b.title+" "+b.id+" "+(b.check?.control||"")).includes(term))
      .map(b=>({b,s:state(b),stage:status(b,state(b),scope)}));
    const totals=counts(list.map(o=>o.stage));
    summary.replaceChildren(...stages.map((stage,i)=>{
      const item=button(stage,()=>{filter.value=filter.value===stage?"":stage;draw();});
      item.prepend(elem("strong",String(totals[stage])));
      item.dataset.status=i;item.setAttribute("aria-pressed",String(filter.value===stage));return item;
    }));
    visible=list.filter(row=>!filter.value||row.stage===filter.value);
    const scenes=new Set(visible.map(({b})=>b.id.replace(/^M-/,"")));
    label.textContent=scenes.size+" pantallas · "+visible.length+" tableros de "+list.length;
    exportList.disabled=!visible.length;
    rows.replaceChildren();rows.scrollTop=0;
    if(!visible.length)rows.append(elem("p","Sin coincidencias. Probá otra búsqueda o limpiá los filtros."));
    for(const {b,s,stage} of visible){
      const row=elem("article");
      const info=elem("div");
      const p=book().find(g=>g.id===group).pages.find(p=>p.id===b.page);
      info.append(elem("small",(p?.name||"")+" · "+(isPhone(b)?"Teléfono":"Escritorio")),elem("b",b.title.replace(/ · (teléfono · )?para revisar$/,"")),elem("small",[b.id,...Object.values(s.props||{})].join(" · ")));
      const tag=elem("span",stage,"pill");tag.dataset.status=stages.indexOf(stage);
      const details=elem("details"),current=decision(b,s,scope);
      const comments=openComments(s);
      details.append(elem("summary",comments.length?comments.length+" observaciones abiertas":b.check?"Criterio y caso límite":"Detalle de revisión"));
      if(b.check){
        details.append(elem("p",b.check.control),elem("p",b.check.limite),elem("small",b.check.spec+" · "+b.check.ruta));
      }
      if(!current)details.append(elem("p","Sin decisión local para esta vista."));
      for(const c of comments)details.append(elem("p",c.text));
      if(current)details.append(elem("p",current.note+" · "+new Date(current.date).toLocaleDateString("es-AR")));
      const actions=elem("div",undefined,"row");
      const go=(tour=null)=>{dialog.close();open(b,scope,tour);};
      const play=tours.find(t=>t.steps.some(step=>step.id===b.id&&!Object.keys(step.props).length));
      if(play)actions.append(button("Recorrer",()=>go(play)));
      const view=button("Abrir",()=>go(),"primary");view.setAttribute("aria-label","Abrir "+b.id);actions.append(view);
      row.append(info,tag,details,actions);rows.append(row);
    }
  }
  query.oninput=draw;
  dialog.replaceChildren(head,controls,summary,line,rows,elem("small","Estados locales por marca, dispositivo y vista. Una aprobación requiere decisión humana. Los recorridos usan datos de ejemplo."));
  draw();dialog.showModal();query.focus();
}
