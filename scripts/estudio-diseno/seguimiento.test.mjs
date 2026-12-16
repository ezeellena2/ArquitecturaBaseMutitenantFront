import {test} from "node:test";
import assert from "node:assert/strict";
import {catalog} from "./catalogo.mjs";
import {status,transition,stages,counts} from "./seguimiento.mjs";

test("la revisión es de la fuente exacta, estado, dispositivo y marca",()=>{
  const b={id:"NT-Prueba",revision:"1",props:{estado:{default:"Principal"}}};
  const s={review:"Aprobado",reviewBrand:"generico"};
  assert.equal(status(b,s,"generico"),"En revisión");
  const ready=transition(b,s,"generico","Lista para presentar");
  assert.throws(()=>transition(b,ready,"generico","Aprobada"));
  const accepted=transition(b,ready,"generico","Aprobada","Visto bueno explícito");
  assert.equal(status(b,accepted,"generico"),"Aprobada");
  assert.notEqual(status(b,accepted,"del-sud"),"Aprobada");
  assert.notEqual(status({...b,id:"M-NT-Prueba"},accepted,"generico"),"Aprobada");
  assert.notEqual(status({...b,revision:"2"},accepted,"generico"),"Aprobada");
  assert.notEqual(status(b,{...accepted,changes:[["A","B"]]},"generico"),"Aprobada");
  assert.notEqual(status(b,{...accepted,props:{estado:"Error"}},"generico"),"Aprobada");
  assert.throws(()=>transition(b,accepted,"generico","Verificada","sin implementación"));
  const done=transition(b,accepted,"generico","Implementada","Versión 22");
  assert.equal(status(b,transition(b,done,"generico","Verificada","Prueba 23"),"generico"),"Verificada");
  const open={...done,comments:[{text:"pendiente",done:false}]};
  assert.equal(status(b,open,"generico"),"Con observaciones");
  assert.throws(()=>transition(b,open,"generico","Verificada","prueba"));
  const solved={...open,comments:[{text:"pendiente",done:true}]};
  assert.equal(status(b,solved,"generico"),"En revisión");
  assert.notEqual(status(b,{...accepted,props:{estado:"Error"}},"del-sud"),"Aprobada");
  assert.equal(stages.length,7);
  assert.equal(counts(["Diseñada","Diseñada"]).Diseñada,2);
});
test("las 61 parejas tienen fuente, caso límite, recorrido y control específico",()=>{
 const {boards,tours}=catalog();
 const group=boards.filter(b=>b.group==="propuesta-NT-Bandeja");
 assert.equal(group.length,122);
 const steps=tours.filter(t=>t.title.startsWith("Avisos · N")).flatMap(t=>t.steps);
 assert.equal(steps.length,244);
 for(const b of group){
   assert.ok(b.revision && b.check?.control && b.check?.spec,b.id);
   // Una edición posterior puede legítimamente devolver el tablero a revisión.
   assert.equal(status(b,{},"generico"),b.check.lista?"Lista para presentar":"Diseñada");
   assert.equal(status(b,{},"original"),"Diseñada");
   assert.ok(group.some(c=>c.id===(b.id.startsWith("M-")?b.id.slice(2):"M-"+b.id)));
   const path=steps.filter(s=>s.id===b.id);
   assert.equal(path.length,2);
   assert.ok(path.every(s=>s.actor&&s.result&&s.route),b.id);
   assert.ok(b.props.estado.options.includes(path[1].props.estado));
 }
});
