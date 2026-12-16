import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { catalog, render } from "./catalogo.mjs";

const assets = new Map([["/","index.html"],["/estudio.css","estudio.css"],["/estudio.js","estudio.js"],["/seguimiento.mjs","seguimiento.mjs"],["/panel.mjs","panel.mjs"]]);
const mime = {html:"text/html",css:"text/css",js:"text/javascript",mjs:"text/javascript",json:"application/json",png:"image/png"};
const local = "127.0.0.1";

async function screenshot(html,board) {
  const {chromium} = await import("playwright");
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport:{width:board.w,height:board.h},locale:"es-AR" });
    const localUrl="http://estudio.invalid/"+board.id+".dc.html";
    await page.route("**/*",r=>r.request().url()===localUrl
      ?r.fulfill({contentType:"text/html; charset=utf-8",body:html}):r.abort());
    await page.goto(localUrl,{timeout:15000});
    await page.waitForSelector("#dc-root .sc-host > *:not(style)",{state:"attached",timeout:6000});
    await page.evaluate(()=>document.fonts.ready);
    return await page.screenshot({animations:"disabled",timeout:10000});
  } finally { void browser.close().catch(()=>{}); }
}

export async function start(port=0) {
  const data=catalog();
  const index=new Map(data.boards.map(b=>[b.id,b]));
  let busy=false;
  const server=createServer(async(req,res)=>{
    function send(code,value,type="json"){
      res.writeHead(code,{"Content-Type":mime[type]+(type==="png"?"":"; charset=utf-8"),
        "Cache-Control":"no-store","X-Content-Type-Options":"nosniff","X-Frame-Options":"DENY",
        "Content-Security-Policy":"default-src 'self'; script-src 'self' data: 'unsafe-inline' 'unsafe-eval'; font-src 'self' data:; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"});
      res.end(type==="json"?JSON.stringify(value):value);
    }
    const host=local+":"+server.address().port;
    if(req.headers.host!==host || (req.headers.origin && req.headers.origin!=="http://"+host)) return send(403,"Origen inválido");
    const route=req.url.split("?")[0];
    try {
      if(req.method==="GET" && assets.has(route)){
        const file=assets.get(route);
        return send(200,readFileSync(new URL(file,import.meta.url)),file.split(".").at(-1));
      }
      if(req.method==="GET" && route==="/catalogo")return send(200,data);
      if(req.method!=="POST" || !["/tablero","/png"].includes(route))return send(404,"Ruta desconocida");
      if(req.headers.origin!=="http://"+host || req.headers["content-type"]!=="application/json")return send(403,"Pedido inválido");
      let input="";
      req.setEncoding("utf8");
      for await(const chunk of req){
        input+=chunk;
        if(input.length>200000)return send(413,"Demasiados cambios");
      }
      const params=JSON.parse(input);
      const board=index.get(params.id);
      if(!board)return send(404,"Tablero desconocido");
      const html=render(board,params);
      if(route==="/tablero")return send(200,{html});
      if(busy)return send(409,"Hay una captura en curso");
      busy=true;
      try{send(200,await screenshot(html,board),"png");}
      catch{send(500,"No se pudo capturar. Revisá Chromium en Playwright y el estado del tablero.");}
      finally{busy=false;}
    }catch{send(400,"Revisá la fuente y los estados seleccionados");}
  });
  await new Promise((resolve,reject)=>server.once("error",reject).listen(port,local,resolve));
  return {url:"http://"+local+":"+server.address().port,close:()=>new Promise(resolve=>server.close(resolve))};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const server=await start(Number(process.argv[2]||4179));
  console.log("Estudio de diseño · "+server.url);
}
