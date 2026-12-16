import assert from "node:assert/strict";
import {chromium} from "playwright";
import {catalog, render} from "./catalogo.mjs";

// Valida las maquetas. No confiere una aprobación ni prueba el servidor de la aplicación.
const {boards}=catalog();
const samples=boards.filter(b=>b.group==="propuesta-NT-Bandeja");
assert.equal(samples.length,122);
const requested=process.argv.slice(2);
const jobs=samples.filter(b=>!requested.length||requested.includes(b.id.replace(/^M-/,"")))
  .flatMap(b=>b.props.estado.options.map(view=>({b,view})));
assert.ok(jobs.length);
const failures=[];
const browser=await chromium.launch();
let count=0;
async function worker(){
  const page=await browser.newPage({locale:"es-AR"});
  page.setDefaultTimeout(8000);
  let task,inPage=0;
  page.on("pageerror",e=>failures.push([task,e.message]));
  await page.route("**/*",r=>r.abort());
  await page.setContent('<style>*{margin:0;border:0}</style><iframe></iframe>');
  while(jobs.length&&inPage++<60){
    const {b,view}=jobs.shift();
    task=b.id+" · "+view;
    const html=render(b,{brand:"generico",props:{estado:view}});
    const width=b.w===390?320:768;
    try{
      await page.evaluate(({html,width,h})=>{
        const el=document.createElement("iframe");
        el.sandbox="allow-scripts";el.width=width;el.height=h;el.srcdoc=html;
        document.querySelector("iframe").replaceWith(el);
      },{html,width,h:b.h});
      const frame=page.frameLocator("iframe");
      await frame.locator("body[data-ready]").first().waitFor({state:"attached"});
      const issues=await frame.locator("body").evaluate(async(body,view)=>{
        await document.fonts.ready;
        const text=body.innerText;
        const nt=body.querySelector('#nt');
        const faults=[];
        const active=s=>Array.from(body.querySelectorAll(s)).filter(el=>el.getClientRects().length&&!el.disabled&&el.getAttribute("aria-disabled")!=="true");
        const check=(ok,reason)=>{if(!ok)faults.push(reason);};
        if(nt)check(nt.dataset.view===view,"vista distinta de la solicitada");
        check(text.trim()&&!/undefined|\[object Object\]|\{\{vista/.test(text),"contenido incompleto");
        check(!active('#nt,.content,.single,.fields,dl,.table,.box,.w-bnd,.appbar,.footbar,.ap-nav,.w-co,.ap-cuerpo,.ap-bar,.w-body,#list,.rowm,.step,.w-ln,.dialogbox,.banner').some(el=>el.scrollWidth>el.clientWidth+3),"desborde");
        check(!active('a[href="null"],a[href*="undefined"]').length,"vínculo sin destino");
        const action=active(".actions .primary,.footbar .primary,.fab").length;
        if(["Mismo autor","Sin permiso","Enlace vencido","Tramos superpuestos","Mandato vencido","Falta evidencia","Identidad sin verificar","Sin simulador","Grupo pequeño","Resultado incierto","Destino no verificado","Presión de conexiones","Prueba vencida","Autorización retirada","Revisión vencida","Falta certificación","Rol retirado","Solo lectura","Ciclo detectado","Rama sin salida","Corte en preparación","Tope superado","Acceso retirado","Organización no disponible","Módulo inactivo","Autor de la revisión","Límite de solicitudes","Sin conexión"].includes(view))
          check(!action,"acción primaria todavía habilitada");
        if(["Caso revocado","Asignación retirada","Acceso perdido","Acceso retirado","Permiso retirado","Recurso revocado","Sesión cerrada","Enlace ajeno","Enlace inexistente","Sin permiso","Módulo inactivo"].includes(view))
          check(!/S-082|Delta|Grupo|Teléfono|EX-240|Noelia|Lucía|Diego|Bruno/.test(text),"referencia residual");
        if(view==="Grupo pequeño")check(!/1\.300|684|E-418|17.700/.test(text),"desglose expuesto");
        if(view==="Permiso de origen retirado")check(!/E-418|S-082/.test(text),"origen retirado");
        if(view==="Falta evidencia")check(!text.includes("Conciliación completa"),"falsa conciliación");
        if(view==="Sin casos elegibles")check(!text.includes("S-082"),"agenda contradictoria");
        if(view==="Acuse registrado")check(!text.includes("todavía no confirmó"),"acuse contradictorio");
        if(view==="Sin automatizaciones")check(!text.includes("DF-018"),"enlace de campaña residual");
        return faults;
      },view);
      if(issues.length)failures.push([task,issues]);
    }catch(error){failures.push([task,error.message.slice(0,120)]);}
    if(++count%200===0)console.log(count,"vistas ·",failures.length,"observaciones",failures.at(-1)??"");
  }
  await page.close();
  if(jobs.length)await worker();
}
try{
  await Promise.all([worker(),worker()]);
  console.log(count,"vistas ·",failures.length,"observaciones");
  if(failures.length){console.error(JSON.stringify(failures.slice(0,60)));process.exitCode=1;}
}finally{await browser.close();}
