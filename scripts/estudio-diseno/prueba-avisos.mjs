import assert from "node:assert/strict";
import {chromium} from "playwright";
import {start} from "./servidor.mjs";

// Pruebas de interacción del lienzo con perfiles ficticios, sin proveedores.
const app=await start();
const browser=await chromium.launch();
try{
  const page=await browser.newPage({viewport:{width:1610,height:980},locale:"es-AR"});
  const errors=[];
  page.setDefaultTimeout(8000);
  page.on("pageerror",error=>errors.push(error.message));
  const frame=page.frameLocator(".frame.active iframe");
  async function visit(id,view){
    console.log(id,view||"Principal");
    await page.goto(app.url+"/?tablero="+id+"&marca=del-sud");
    await frame.locator("body[data-ready]").waitFor();
    if(view){
      await page.getByLabel("estado",{exact:true}).selectOption(view);
      await frame.locator('body[data-ready] #nt[data-view="'+view+'"]').waitFor();
    }
    await page.locator("#play").click();
  }
  const press=action=>frame.locator('[data-act="'+action+'"]:visible').first().click();
  const content=()=>frame.locator("body").innerText();
  await visit("NT-Bandeja");
  await frame.locator("input[type=search]").fill("S-082");
  await frame.locator(".nt-title").click();
  await frame.getByText("Abrir aviso",{exact:true}).click();
  await frame.getByText("Cerrar",{exact:true}).click();
  assert.equal(await frame.locator(".nt-title").count(),1);
  await visit("NT-Preferencias");
  await frame.locator("label").filter({hasText:/^Acceso/}).locator("select").selectOption("Personal");
  assert.doesNotMatch(await content(),/S-082|preferencias de Grupo Delta/);
  assert.equal(await frame.locator(".w-bnd small").first().innerText(),"Personal");
  await visit("NT-Reglas");
  await frame.locator("input[type=search]").fill("Escalar");
  assert.equal(await frame.locator("tr[data-index]:visible").count(),1);
  await frame.locator("tr:visible [data-row='0']").click();
  await press("Pausar regla");
  const confirm=frame.locator("[data-confirm]");
  assert.ok(await confirm.isDisabled());
  await frame.locator("dialog textarea").fill("Prueba de pausa");
  await confirm.click();
  await frame.locator("#snack").waitFor();
  await page.getByRole("button",{name:"Teléfono",exact:true}).click();
  await press("Filtros");
  await frame.locator("dialog select[aria-label=Estado]").selectOption("Pausada");
  await press("Aplicar");
  assert.equal(await frame.locator(".rowm:visible").count(),1);
  const row=frame.locator(".rowm:visible [data-row]");
  await row.click();
  await frame.locator("dialog").waitFor();
  await page.keyboard.press("Escape");
  await frame.locator("dialog").waitFor({state:"hidden"});
  assert.ok(await row.evaluate(el=>el===el.ownerDocument.activeElement&&el.offsetHeight>=44&&el.offsetWidth>=44));
  await visit("M-NT-Reglas","Sin conexión");
  assert.equal(await frame.locator(".fab:visible").count(),0);
  await visit("NT-Entregas","Permiso de origen retirado");
  assert.doesNotMatch(await content(),/E-418/);
  await visit("M-NT-Aprobaciones","Mismo autor");
  assert.equal(await frame.locator(".footbar:visible,[data-act=Acciones]:visible").count(),0);
  await visit("NT-Suscripciones-Organizaciones");
  await frame.locator("label").filter({hasText:/^Emisor/}).locator("select").selectOption("Bosque");
  assert.doesNotMatch(await content(),/ejemplo.test|Retirar autorización/);
  await visit("M-NT-Campana");
  await frame.getByText("Revisar",{exact:true}).last().click();
  await page.locator("#details small").filter({hasText:"M-NT-Campana-Revision"}).first().waitFor();
  await visit("NT-Secuencia");
  const first=()=>frame.locator(".sortable .step span").first().innerText();
  const prior=await first();
  await frame.locator('[data-shift="1"]').first().press("Enter");
  assert.notEqual(await first(),prior);
  await visit("M-NT-Asistente","Referencia ambigua");
  assert.equal(await frame.locator(".footbar a[href]").count(),0);
  await press("Turnos de diciembre");
  await frame.getByText("Abrir borrador",{exact:true}).last().waitFor();
  await visit("M-NT-Canal","Resultado incierto");
  await press("Acciones");
  assert.doesNotMatch(await frame.locator("dialog").innerText(),/Probar destino|Guardar cambios/);
  await visit("NT-Resultados","Grupo pequeño");
  assert.doesNotMatch(await content(),/684|E-418|Exportar resultados/);
  await visit("NT-Baja");
  await press("Confirmar baja");
  await frame.getByText(/Registramos tu solicitud/).first().waitFor();
  assert.deepEqual(errors,[]);
  console.log("Interacciones de Avisos verificadas");
}catch(e){console.error(e.message);process.exitCode=1;}finally{await browser.close();await app.close();}
