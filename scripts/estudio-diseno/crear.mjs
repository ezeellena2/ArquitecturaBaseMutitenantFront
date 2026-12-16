import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { catalog,sourceOf } from "./catalogo.mjs";

// Crear una propuesta nunca modifica el manifiesto ni los originales de Diseño.
export function prepare(boards, reference, id, title) {
  if (!/^[A-Za-z][A-Za-z0-9-]{1,63}$/.test(id)||/^M-/i.test(id)||!title?.trim()) throw Error("Revisá el identificador y el título.");
  const find = key=>boards.find(b=>b.id.toLowerCase()===key.toLowerCase());
  if(find(id)||find("M-"+id))throw Error("Nombre ocupado. Elegí otro identificador.");
  const desk=find(reference),phone=find("M-"+reference);
  if(!desk||!phone||desk.w<=500||phone.w>500)throw Error("Elegí una fuente con par de escritorio y teléfono.");
  const page="propuesta-"+id.toLowerCase();
  const manifest={v:3,title,launch:{view:"canvas",page},pages:[{id:page,name:title}],boards:{},order:[],notes:{}};
  const files=new Map();
  for(const b of [desk,phone]){
    const mobile=b===phone;
    const file=(mobile?"M-":"")+id+".dc.html";
    const label=title+(mobile?" · teléfono":"")+" · para revisar";
    manifest.boards[file]={page,w:b.w,h:b.h,x:mobile?desk.w+140:60,y:120,title:label,is_interactive:true};
    manifest.order.push(file);
    const safe=label.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
    const html=sourceOf(b)
      .replace(/<title>[^<]*<\/title>/i,()=>"<title>"+safe+"</title>")
      .replace(/src="(?:\.\/)?support\.js"/g,'src="../../lienzo/support.js"')
      .replace(/(src|href)="(?:\.\/)?ds\//g,'$1="../../lienzo/ds/')
      .replaceAll('href="'+b.id+'.dc.html"','href="'+file+'"');
    files.set(file,html);
  }
  files.set("canvas.json",JSON.stringify(manifest,null,2)+"\n");
  return files;
}

export function create(folder,files) {
  mkdirSync(path.dirname(folder),{recursive:true});
  mkdirSync(folder);
  for(const [file,text] of files) writeFileSync(path.join(folder,file),text,{flag:"wx"});
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [source,id,title]=process.argv.slice(2);
  const pair=prepare(catalog().boards,source,id,title);
  const folder=fileURLToPath(new URL("../../docs/design/estudio/"+id+"/",import.meta.url));
  create(folder,pair);
  console.log("Propuesta creada en "+folder+". Adaptá los dos tableros y reiniciá el Estudio.");
}
