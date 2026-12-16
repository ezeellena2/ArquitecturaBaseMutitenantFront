import { chromium } from "playwright";
import { catalog,render } from "./catalogo.mjs";

// Comprobación optativa del montaje. La revisión visual sigue siendo por tablero.
const {boards}=catalog();
const selection=process.argv.slice(2);
const queue=boards.filter(b=>!selection.length||selection.includes(b.id));
if(!queue.length)throw Error("No se encontraron los tableros pedidos.");
const browser=await chromium.launch();
const failures=[];
try{
  const p=await browser.newPage();
  await p.route("**/*",r=>r.abort());
  await p.setContent('<iframe sandbox="allow-scripts"></iframe>');
  let done=0;
  for(const b of queue){
    const html=render(b,{});
    const ok=await p.evaluate(({html,w,h})=>new Promise(resolve=>{
      const frame=document.createElement("iframe");
      frame.sandbox="allow-scripts";frame.width=w;frame.height=h;
      const timer=setTimeout(()=>finish(false),3000);
      function finish(result){
        clearTimeout(timer);
        window.removeEventListener("message",check);
        resolve(result);
      }
      function check(e){
        if(e.source===frame.contentWindow&&e.data?.mounted)finish(true);
      }
      window.addEventListener("message",check);
      const test='<script>function mounted(){if(document.querySelector("#dc-root .sc-host > :not(style)"))parent.postMessage({mounted:true},"*");else setTimeout(mounted,30)}mounted()</script>';
      frame.srcdoc=html+test;
      document.querySelector("iframe").replaceWith(frame);
    }),{html,w:b.w,h:b.h});
    if(!ok){failures.push(b.id);console.error("Sin contenido",b.id);}
    done++;
    if(done%100===0)console.log(done,"tableros procesados");
  }
  console.log("Montados",done-failures.length,"de",done);
  if(failures.length)process.exitCode=1;
}finally{await browser.close();}
