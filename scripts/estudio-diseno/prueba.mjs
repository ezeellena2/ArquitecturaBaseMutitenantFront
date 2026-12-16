import assert from "node:assert/strict";
import { chromium } from "playwright";
import { start } from "./servidor.mjs";

const app=await start();
const browser=await chromium.launch();
try {
  const page=await browser.newPage({viewport:{width:1660,height:980},locale:"es-AR"});
  page.setDefaultTimeout(8000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("response",r=>{if(r.status()>=400)console.error(r.url(),r.status());});
  const act=action=>page.locator('[data-do="'+action+'"]').click();
  const frame=()=>page.frameLocator(".frame.active iframe");
  const snap=async name=>{
    await page.waitForTimeout(320);
    if(process.env.VIS)await page.screenshot({path:process.env.VIS+"/"+name+".png"});
  };
  await page.goto(app.url);
  await frame().locator(".w-sb").waitFor();
  await snap("Estudio");
  for(const brand of ["original","tower-travel","nexobyte","del-sud"]){
    await page.selectOption("#brand",brand);
    await frame().locator(".w-sb").waitFor();
    if(brand!=="original")await frame().locator(".studio-logo").first().waitFor();
    await snap("Estudio-"+brand);
  }
  await act("compare");
  await page.locator(".frame:not(.active) iframe").first().contentFrame().locator(".w-sb").waitFor();
  await snap("Comparar-marcas");
  await act("compare");
  const before=await page.locator("#group option").count();
  await act("create");
  await page.locator("dialog input").first().fill("Prueba temporal");
  await page.locator("dialog .primary").click();
  await frame().locator(".w-sb").waitFor();
  assert.equal(await page.locator("#boards button").count(),1);
  await page.getByText("Editar texto",{exact:true}).click();
  await frame().locator("h1").first().click();
  await page.locator("textarea").last().fill("Listado de prueba");
  await page.locator("dialog .primary").click();
  await frame().getByText("Listado de prueba",{exact:true}).first().waitFor();
  await page.getByText("Comentar",{exact:true}).click();
  await frame().locator("h1").first().click();
  await page.getByLabel("Observación").fill("Comentario de prueba");
  await page.locator("dialog .primary").click();
  await page.locator(".pin").waitFor();
  await page.reload();
  await frame().getByText("Listado de prueba",{exact:true}).first().waitFor();
  for (const label of ["JSON","HTML","PNG"]){
    console.log("Exportar",label);
    await act("export");
    const [download]=await Promise.all([page.waitForEvent("download",{timeout:45000}),page.locator("dialog button").filter({hasText:label}).click()]);
    const file=await download.path();
    assert.ok(file);
    if(label==="JSON"){
      await page.locator("#upload").setInputFiles(file);
      await page.waitForFunction(n=>document.querySelector("#group").options.length===n,before+2);
    }
  }
  await page.locator("#search").fill("Usuarios");
  await page.locator("#boards button").filter({has:page.locator("small",{hasText:/^Usuarios$/})}).click();
  await frame().locator(".ab-sidebar").first().waitFor();
  await snap("Estudio-usuarios");
  await page.locator('#details select[aria-label="estado"]').selectOption({index:1});
  await frame().locator(".ab-sidebar").first().waitFor();
  await act("tour");
  await page.locator("dialog .primary").click();
  await frame().locator("#dc-root").waitFor();
  await act("next");
  await frame().locator("#dc-root").waitFor();
  await page.goto(app.url+"/?tablero=NT-Bandeja&marca=generico");
  await act("play");
  await frame().locator("input[type=search]").fill("S-082");
  await frame().locator(".nt-title").filter({hasText:"S-082"}).first().waitFor();
  assert.equal(await frame().locator(".nt-title").count(),1);
  await page.goto(app.url+"/?tablero=M-NT-Bandeja&marca=tower-travel&comparar=M-Campana-25");
  await frame().locator(".nt-title").first().waitFor();
  await page.locator(".frame:not(.active) iframe").first().contentFrame().locator(".cp-fila").first().waitFor();
  await snap("Estudio-movil");
  assert.deepEqual(errors,[]);
  console.log("Estudio verificado");
} finally {
  await browser.close();
  await app.close();
}
