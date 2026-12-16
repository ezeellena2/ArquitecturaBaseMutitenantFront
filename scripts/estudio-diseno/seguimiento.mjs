// El historial es local. Una decisión solo cubre la variante que se mostró.
export const stages=["Diseñada","En revisión","Con observaciones","Lista para presentar","Aprobada","Implementada","Verificada"];
export const counts=values=>Object.fromEntries(stages.map(s=>[s,values.filter(v=>v===s).length]));
export const openComments=s=>(s.comments??[]).filter(c=>!c.done);
export function variant(b,s,brand){
  const props=Object.keys(b.props||{}).sort().map(k=>[k,s.props?.[k]??b.props[k].default]);
  return JSON.stringify([b.id,b.revision,brand,props,s.changes??[],s.comments?.length??0]);
}
export function decision(b,s,brand){
  const key=variant(b,s,brand);
  return s.history?.findLast(r=>r.key===key);
}
export function status(b,s,brand){
  if(openComments(s).length)return stages[2];
  const latest=decision(b,s,brand);
  if(latest)return latest.stage;
  if(s.review||s.changes?.length||s.history?.some(e=>e.brand===brand))return stages[1];
  return b.check?.lista&&!b.source&&brand!=="original"?stages[3]:stages[0];
}
export function transition(b,s,brand,stage,note=""){
  const prev=status(b,s,brand),at=stages.indexOf(stage);
  if(at<0||at>=3&&openComments(s).length)throw Error("Resolvé primero los comentarios pendientes.");
  if(at>=4&&prev!==stages[at-1])throw Error("Antes debe estar en «"+stages[at-1]+"».");
  if((at===2||at>=4)&&!note.trim())throw Error("Indicá la decisión o evidencia.");
  const entry={key:variant(b,s,brand),brand,stage,note:note.trim(),date:new Date().toISOString()};
  const next={...s,history:[...(s.history||[]),entry]};
  delete next.review;
  delete next.reviewBrand;
  delete next.reviewDate;
  return next;
}
