import assert from "node:assert/strict";
import {chromium} from "playwright";
import {start} from "./servidor.mjs";

const server=await start();
const browser=await chromium.launch();
try{
  const page=await browser.newPage({viewport:{width:1480,height:940},locale:"es-AR"});
  page.setDefaultTimeout(9000);
  const errors=[];
  page.on("pageerror",e=>{console.error(e.message);errors.push(e.message);});
  const panel=page.locator("#tracking");
  const visit=()=>page.goto(server.url+"/?tablero=NT-Bandeja&marca=generico&panel=seguimiento");
  const snap=async name=>{
    if(process.env.VIS)await page.screenshot({path:process.env.VIS+"/"+name+".png"});
  };
  await visit();
  await panel.locator("article").first().waitFor();
  assert.equal(await panel.locator("article").count(),122);
  await snap("Seguimiento");
  await panel.getByLabel("Página de seguimiento").selectOption("n6");
  await panel.getByLabel("Tamaño").selectOption("1");
  assert.equal(await panel.locator("article").count(),8);
  await panel.locator("input").fill("Campana-Revision");
  assert.equal(await panel.locator("article").count(),1);
  await panel.locator("summary").click();
  await page.setViewportSize({width:390,height:844});
  await snap("Seguimiento-celular");
  for(const width of [390,320]){
    await page.setViewportSize({width,height:844});
    assert.ok(await panel.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  }
  await panel.getByRole("button",{name:"Recorrer"}).click();
  await page.locator("#details").getByText("Revisión de campaña",{exact:true}).first().waitFor();
  await page.setViewportSize({width:1480,height:940});
  await page.getByText("Salir del recorrido",{exact:true}).click();
  const status=page.getByLabel("Estado de revisión");
  if(await status.inputValue()!=="Lista para presentar")await status.selectOption("Lista para presentar");
  await status.selectOption("Aprobada");
  await page.locator("#dialog textarea").fill("Prueba local descartable");
  await page.locator("#dialog .primary").click();
  assert.equal(await status.inputValue(),"Aprobada");
  await page.locator("#brand").selectOption("del-sud");
  assert.notEqual(await status.inputValue(),"Aprobada");
  await page.locator("#brand").selectOption("generico");
  assert.equal(await status.inputValue(),"Aprobada");
  await page.locator('[data-do=tracking]').click();
  await panel.getByLabel("Estado del tablero").selectOption("Aprobada");
  assert.equal(await panel.locator("article").count(),1);
  const [download]=await Promise.all([page.waitForEvent("download"),panel.getByText("Exportar selección").click()]);
  assert.ok(await download.path());
  await page.keyboard.press("Escape");
  assert.equal(await panel.isVisible(),false);
  assert.deepEqual(errors,[]);
  console.log("Seguimiento, recorrido, exportación y aislamiento de marcas correctos");
}finally{await browser.close();await server.close();}
