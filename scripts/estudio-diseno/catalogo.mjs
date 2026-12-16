import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { conectar } from "./puente.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const read = file => readFileSync(path.resolve(root, file), "utf8");
const json = file => JSON.parse(read(file));
const design = "docs/design/lienzo";
const proposals = "docs/design/estudio";
const locations = new WeakMap();
// Los tableros del Estudio pueden compartir estas dos piezas de su propia carpeta.
// El exportador y el duplicador reciben siempre el documento autosuficiente.
function documentSource(location){
  const folder=path.dirname(location);
  return read(location)
    .replace('<link rel="stylesheet" href="./escenas.css">',()=>"<style>"+read(folder+"/escenas.css")+"</style>")
    .replace('<script src="./escenas.js"></script>',()=>"<script>"+read(folder+"/escenas.js")+"</script>");
}
export const sourceOf = board => documentSource(locations.get(board));
const entries = folder => readdirSync(path.resolve(root, folder));
const idOf = file => file.replace(/\.dc\.html$/, "");
const pattern = /data-props='([^']+)'/;
export const parseProps = html => JSON.parse(html.match(pattern)?.[1] ?? "{}");

function manifests() {
  const files = entries(design).filter(f => /^canvas(?:-[\w-]+)?\.json$/.test(f));
  return files.sort((a,b) => Number(b === "canvas.json") - Number(a === "canvas.json"));
}

export function catalog() {
  const groups = [], boards = [], seen = new Set();
  function add(file, info, group,folder=design,check) {
    const id = idOf(file);
    if (!/^[\w-]+$/.test(id) || seen.has(id)) throw Error("Nombre de tablero inválido o repetido " + file);
    seen.add(id);
    const location=folder+"/"+file;
    const content=documentSource(location);
    const revision=createHash("sha256").update(content.replaceAll("\r","")).update(appearance).update(JSON.stringify([info.w,info.h])).digest("hex");
    const { $preview, ...props } = parseProps(content);
    const { w, h, title, page, x, y } = info;
    const audit=check&&{...check,lista:check.revisiones?.[id]===revision};
    boards.push({id, revision, check:audit, group, page, title: title || id, x, y, props,
      w: w || $preview?.width || 1440, h: h || $preview?.height || 900});
    locations.set(boards.at(-1),location);
  }
  for (const file of manifests()) {
    const data = json(design + "/" + file);
    const id = file.slice(0,-5);
    groups.push({id, title:data.title, pages:data.pages, notes:Object.values(data.notes || {})});
    for (const key of new Set([...data.order, ...Object.keys(data.boards)])) {
      if (data.boards[key]) add(key, data.boards[key], id);
    }
  }
  groups.push({id:"archivo",title:"Archivo",pages:[{id:"archivo",name:"Fuera de los índices"}],notes:[]});
  let n = 0;
  for (const file of entries(design).filter(f => f.endsWith(".dc.html"))) {
    if (seen.has(idOf(file))) continue;
    add(file, {page:"archivo", x:n%4*1620, y:Math.floor(n/4)*1420}, "archivo");
    n++;
  }
  if(existsSync(path.resolve(root,proposals))){
    for(const sub of entries(proposals).filter(s=>/^[\w-]+$/.test(s))){
      const folder=proposals+"/"+sub;
      if(!existsSync(path.resolve(root,folder,"canvas.json")))continue;
      const data=json(folder+"/canvas.json");
      const id="propuesta-"+sub;
      groups.push({id,title:data.title,pages:data.pages,notes:Object.values(data.notes||{})});
      for(const file of Object.keys(data.boards)){
        if(!/^[\w-]+\.dc\.html$/.test(file))throw Error("Referencia inválida en "+sub);
        add(file,data.boards[file],id,folder,data.controles?.[idOf(file).replace(/^M-/,"")]);
      }
    }
  }
  const folder = "docs/design/recorridos";
  const tours = entries(folder).filter(f => f.endsWith(".json")).map(f => json(folder+"/"+f))
    .filter(t => t.pasos?.length).map(t => ({title:t.titulo, steps:t.pasos.map(p => ({
      id:idOf(p.tablero || ""), props:p.tweaks || {}, title:p.titulo, detail:p.texto, action:p.avanzar, actor:p.actor, result:p.resultado, route:p.ruta
    }))}));
  return { groups, boards, tours, themes };
}

// La única paleta vigente está en el front. Leemos propiedades, no importamos Tailwind en los tableros.
const css = read("src/index.css").replace(/\/\*[\s\S]*?\*\//g, "");
const names = json("src/locales/es/common.json").branding;
function tokens(block) {
  return Object.fromEntries([...block.matchAll(/(--[\w-]+)\s*:\s*([^;{}]+);/g)].map(m => [m[1],m[2]]));
}
const base = tokens(css.match(/:root\s*\{([^}]+)\}/)[1]);
const common = tokens(css.match(/:root\[data-brand\]\s*\{([^}]+)\}/)[1]);
const palettes = new Map();
export const themes = [...css.matchAll(/:root\[data-brand="([\w-]+)"\]\s*\{([^}]+)\}/g)].map(([,id,block]) => {
  const values = { ...base, ...tokens(block), ...common };
  palettes.set(id,Object.entries(values).map(([k,v]) => k+":"+v+"!important").join(";"));
  return { id, name:id==="del-sud"?names.shortSouth:names[id].name, color:values["--marca"], accent:values["--detalle"] };
});
function uri(file, type) {
  return "data:"+type+";base64,"+readFileSync(path.resolve(root,file)).toString("base64");
}
const font = uri("node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2","font/woff2");
const inter = "<style>@font-face{font-family:Inter;src:url("+font+");font-weight:100 900}</style>";
const nativeCSS = read(here+"/marcas.css");
const runtime = conectar.toString();
const script = file => '<script src="'+uri(design+"/"+file,"text/javascript")+'"></script>';
const resources = {support:script("support.js"),bundle:script("ds/ab/components/bundle.js"),
  styles:"<style>"+read(design+"/ds/ab/components/bundle.css")+"</style>"};
const portal = read("src/layouts/components/BrandLogo.tsx").match(/<svg[\s\S]+?<\/svg>/)[0]+names.portal;
function logo(id) {
  if (id==="generico") return portal;
  for (const ext of ["svg","png"]) {
    const file = "public/brands/"+id+"."+ext;
    if (existsSync(path.resolve(root,file))) return '<img alt="'+names[id].name+'" src="'+uri(file,ext==="svg"?"image/svg+xml":"image/png")+'">';
  }
  return names[id].name;
}
// La misma fuente conserva identidad al clonar en Windows o Linux.
const shared=["support.js","ds/ab/components/bundle.js","ds/ab/components/bundle.css"].map(f=>read(design+"/"+f));
const appearance=createHash("sha256").update([css,nativeCSS,runtime,...shared,...themes.map(t=>logo(t.id))]
  .join("\n").replaceAll("\r","")).digest("hex");
const safe = value => JSON.stringify(value).replaceAll("<","\\u003c");

export function render(board, {brand="original", props={}, changes=[]}) {
  if (brand!=="original" && !palettes.has(brand)) throw Error("Marca desconocida");
  if (!Array.isArray(changes) || changes.length>300 || changes.some(pair => !Array.isArray(pair) ||
    pair.length!==2 || pair.some(s=>typeof s!=="string" || s.length>4000) || !pair[0].trim())) throw Error("Edición inválida");
  const source = sourceOf(board).replaceAll("../../lienzo/support.js","./support.js")
    .replaceAll("../../lienzo/ds/","ds/");
  const schema = parseProps(source);
  for(const [key,value] of Object.entries(props)) {
    if (!schema[key]?.options?.includes(value)) throw Error("Estado desconocido");
    schema[key].default=value;
  }
  const themed = brand !== "original";
  const bridge = "<script>("+runtime+")("+safe({brand,changes,logo:themed?logo(brand):""})+")</script>";
  let cover="";
  if(themed && source.includes('class="auth-marca"')){
    const ext=brand==="del-sud"||brand==="nexobyte"?"png":"svg";
    const image=uri("public/brands/"+brand+"-cover."+ext,ext==="png"?"image/png":"image/svg+xml");
    cover=':root[data-brand] .auth .auth-marca{background:linear-gradient(0deg,var(--portada),color-mix(in srgb,var(--portada) 32%,transparent)),url("'+image+'") center/cover!important}';
  }
  const theme = themed ? '<style data-estudio-tema>:root[data-brand]{'+palettes.get(brand)+'}'+nativeCSS+cover+"</style>" : "";
  const csp = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\' \'unsafe-eval\' data:; style-src \'unsafe-inline\'; img-src data: blob:; font-src data:; base-uri \'none\'; form-action \'none\'">';
  return source.replace(/<head>/i,()=>"<head>"+csp+inter+bridge)
    .replace(pattern,()=>"data-props='"+JSON.stringify(schema).replaceAll("'","&#39;")+"'")
    .replace(/<link[^>]*fonts\.googleapis[^>]*>/g,"")
    .replace(/<script src="(?:\.\/)?support\.js"><\/script>/g,()=>resources.support)
    .replace(/<script src="(?:\.\/)?ds\/ab\/components\/bundle\.js"><\/script>/g,()=>resources.bundle)
    .replace(/<link[^>]+bundle\.css"[^>]*>/g,()=>resources.styles)
    .replace(/<link[^>]+tinta-compacta\.css"[^>]*>/g,()=>"<style>"+read(design+"/ds/tinta-compacta.css")+"</style>")
    .replace(/<\/helmet>/i,()=>theme+"</helmet>");
}
