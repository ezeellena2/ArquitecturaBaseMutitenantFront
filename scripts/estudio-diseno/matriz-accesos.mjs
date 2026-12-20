// V7C · Muestras aisladas sobre la entrada de galería de la aplicación.
import assert from "node:assert/strict";
import { mkdirSync, existsSync, writeFileSync, readFileSync } from "node:fs";
import { chromium } from "playwright";
import { boards, inspect, prepare, sample } from "./prueba-usuarios.mjs";
import { render, themes } from "./catalogo.mjs";

const dir = ".local/v7c";
const company = "empresa-miembros";
const tenant = "organizacion-suspendida";
const account = "cuentas-lista";
const fixtures = [
  "roles-lista", "rol-editar-el-rol-recursos-humanos", account, account, "cuenta-plat-operador-sus-permisos",
  "cuenta-plat-cambiar-permisos", "empresas-sin-dialogo", "empresas-sin-dialogo", "empresas-sin-dialogo",
  company, company, company, company, "rol-un-rol-de-una-empresa", "organizaciones-lista", "organizaciones-lista",
  tenant, tenant, tenant, tenant, tenant, "rol-lo-que-no-podes-dar", company, account, "cuenta-plat-invitacion-sin-confirmar",
];
const listIds = {1:"role-hr", 3:"account-lucia", 4:"account-laura", 7:"company-delta", 10:"member-tomas",
  13:"role-lectura-company-delta", 15:"tenant-1", 17:"history-5", 18:"owner-1", 19:"WhatsApp", 23:"member-sofia", 24:"account-julieta"};
const journeys = readFileSync("docs/design/estudio/V7A/README.md","utf8").split(/\r?\n/).filter(l=>/^\| C\d\d ·/.test(l)).map((line,i)=>{
  const [,label,area,links,total,objective] = line.split("|").map(x=>x.trim());
  const ids = Array.from(links.matchAll(/\/([^/()]+)\.dc\.html/g),m=>m[1]);
  const states=ids.map(id=>boards.find(b=>b.id===id).props?.estado?.options??["Base"]);
  const code=label.slice(0,3);
  assert.equal(code,"C"+String(i+1).padStart(2,"0"));
  assert.deepEqual(states[0],states[1]);
  assert.deepEqual(states[2],states[3]);
  const count=states[0].length+(states[2]?.length??0)+(ids[2] ? ([17,18].includes(i+1)?1:2):0);
  assert.equal(count,Number(total));
  return {code,title:label.slice(6),area,objective,id:ids[2]??ids[0],number:i+1,count};
});
assert.equal(journeys.length,25);
assert.equal(journeys.reduce((sum,c)=>sum+c.count,0),188);

function setup(n,width) {
  const stage = [1,7,8,9,15,16,17,18,19,20,21].includes(n) ? "base-12" : "base-12b";
  const entry=sample(stage,fixtures[n-1]);
  const {app}=entry;
  const get=(path,body)=>app.responses.push({path,body,method:"GET",status:200});
  if (n===6 && width<768) {
    app.actions[0].role="menuitem";
    app.actions.unshift({type:"click",role:"button",name:"Acciones de Laura Díaz",exact:true});
  }
  if(n===11) app.responses.push(sample("base-12b","empresa-agregar-miembro-lo-que-no-podes-dar").app.responses.find(r=>r.path.endsWith("/candidates/paged")));
  if(n>=17&&n<=21) app.readyTexts=["Pidió crear la organización"];
  if([3,4,17,18,19,20,21,24].includes(n)) get("/api/platform/whatsapp/untaken",{untaken:0});
  if(n===19) get("/api/platform/tenants/tenant-1/assistant/policy",{allowOwnKey:false,version:1});
  if (n===1) app.responses.push(sample("base-12b",fixtures[1]).app.responses[0]);
  if (n===7) app.responses.push(sample("base-12b",company).app.responses[0]);
  if (n===15) app.responses.push(sample("base-12",tenant).app.responses[0]);
  if (n===14) {app.actions=[];app.readyText=undefined;}
  if (n===4) {
    app.readyTexts=["Laura Díaz"];
    app.path+=encodeURIComponent("?kind=Operator");
    for (const {path,body} of app.responses) if(path==="/api/platform/accounts/paged") {
      body.items=body.items.filter(x=>x.kind==="Operator");
      Object.assign(body,{totalCount:body.items.length,totalPages:1,hasNext:false});
    }
  }
  if (n===20) get("/api/platform/tenants/tenant-1/domains/paged", {page:1,pageSize:10,totalCount:1,totalPages:1,hasNext:false,hasPrevious:false,
    items:[{id:"dom-example",domain:"delta.example",status:"Verified",createdAtUtc:"2026-06-01T10:00:00Z",verifiedAtUtc:"2026-06-02T10:00:00Z",version:1}]});
  if (n===21) get("/api/platform/tenants/tenant-1/public-site",{name:"Grupo Delta",slug:"delta",isPublished:true,publishedAtUtc:"2026-06-03T10:00:00Z",version:1});
  if ([3,4,10,11,12,13,23,24].includes(n)) {app.readyText=undefined;app.readySelector="button[data-detail-id]";}
  return entry;
}

const tabNames={13:"Roles",18:"Dueños",19:"Módulos",20:"Dominio verificado",21:"Página pública"};
async function exercise(n,page) {
  const tab=tabNames[n];
  if (tab) await page.getByRole("tab",{name:new RegExp(tab)}).click();
  const row=id=>page.locator('button[data-detail-id="'+id+'"]');
  const menu=id=>row(id).locator("xpath=ancestor::*[self::tr or self::li][1]").locator('[data-slot="row-actions"]');
  const create={8:"Crear empresa",11:"Agregar miembro",16:"Crear organización"}[n];
  if(create) await page.getByRole("button",{name:create,exact:true}).click();
  if(n===9||n===12) {
    await menu(n===9?"company-delta":"member-tomas").click();
    await page.getByText(n===9?"Editar":"Cambiar roles",{exact:true}).last().click();
  }
  if(create||n===9||n===12) await page.getByRole("dialog").waitFor();
  if(n===20) await page.getByText("delta.example",{exact:true}).first().waitFor();
  if(n===21) await page.getByText(/Publicada el/).first().waitFor();
  if(n===14) await page.locator("input").first().waitFor({state:"attached"});
  if(listIds[n]) {
    const id=listIds[n];
    const button=row(id);
    await button.waitFor();
    assert.equal(await button.getAttribute("aria-haspopup"),"dialog");
    if ([17,18].includes(n)) assert.equal(await menu(id).count(),0);
    return {button,actions:menu(id)};
  }
}

async function capture(browser, journey, brand, width) {
  const {code,number:n,id}=journey;
  const key=[code,brand,width].join("-");
  const entry=setup(n,width);
  await inspect(browser,entry,brand,width,async(page,context)=>{
    const changes=[];
    page.on("request",r=>{if (!["GET","HEAD","OPTIONS"].includes(r.method())) changes.push(r.method());});
    const take=async(suffix="")=>{
      await page.evaluate(()=>document.fonts.ready);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      await page.screenshot({path:dir+"/"+key+suffix+".jpg",quality:82,animations:"disabled"});
    };
    const row=await exercise(n,page);
    await take();
    if (row) {
      await row.button.click();
      const dialog=page.getByRole("dialog");
      await dialog.waitFor();
      await dialog.locator("dl").first().waitFor();
      await take("-detalle");
      await page.keyboard.press("Escape");
      await dialog.waitFor({state:"hidden"});
      await page.waitForFunction(()=>document.activeElement?.hasAttribute("data-detail-id"));
      if (![17,18].includes(n)) {
        await row.actions.click();
        await page.locator('[role="menu"],[role="dialog"]').last().waitFor();
        await take("-menu");
        await page.keyboard.press("Escape");
      }
    }
    assert.deepEqual(changes,[]);
    if(width===1440||width===390) {
      const ref=boards.find(item=>item.id===(width===390?"M-":"")+id);
      const canvas=await context.newPage();
      const estado = ({22:"Lo que no podés dar",25:"Invitación: sin confirmar"})[n];
      if (estado) assert.ok(ref.props.estado.options.includes(estado));
      await canvas.setContent(render(ref,{brand, props:estado ? {estado} : {}}),{waitUntil:"domcontentloaded"});
      await canvas.waitForFunction(()=>document.body.innerText.trim().length>20);
      await canvas.evaluate(()=>document.fonts.ready);
      await canvas.screenshot({path:dir+"/"+key+"-ref.jpg",quality:82,animations:"disabled"});
    }
  });
  writeFileSync(dir+"/"+key+".ok",key);
}

if(import.meta.main) {
  mkdirSync(dir,{recursive:true});
  const args=process.argv.slice(2);
  if(!args.includes("--no-build")) await prepare();
  const browser=await chromium.launch({args:["--disable-background-networking"]});
  const errors=[];
  const tasks=themes.flatMap(({id})=>[1440,390,768,320].flatMap(width=>journeys.map(j=>({j,id,width,key:[j.code,id,width].join("-")}))));
  writeFileSync(dir+"/casos.json",JSON.stringify({journeys,themes}));
  const select=args.filter(x=>!x.startsWith("--"));
  const queue=tasks.filter(({key})=>(!select.length||select.some(s=>key.includes(s)))&&!(args.includes("--resume")&&existsSync(dir+"/"+key+".ok")));
  async function next(){
    while(queue.length) {
      const {j,id,width,key}=queue.shift();
      try{await capture(browser,j,id,width);console.log("OK",key);}
      catch(error){errors.push(key);console.error("ERROR",key,error.message.slice(0,350));}
    }
  }
  try {await Promise.all([next(),next(),next()]);} finally {await browser.close();}
  assert.deepEqual(errors,[]);
}
