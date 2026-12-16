import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, unlinkSync, rmdirSync } from "node:fs";
import { join, resolve } from "node:path";

// Solo puntos de entrada probados. Roles cubre los dos recorridos con un único archivo.
const prueba = (caso, archivo, ...fuentes) => ({
  caso, prueba: "src/"+archivo, fuentes: fuentes.map(ruta=>"src/"+ruta),
});
export const catalogo = [
  prueba(7, "shared/hooks/useEditForm.test.tsx", "shared/hooks/useEditForm.ts"),
  prueba(7, "shared/hooks/useEditPage.test.tsx", "shared/hooks/useEditPage.tsx"),
  prueba(14, "shared/api/useIdempotentMutation.test.ts", "shared/api/useIdempotentMutation.ts", "shared/api/requestUuid.ts"),
  prueba("7 y 14", "areas/business/roles/pages/RoleEditorPage.test.tsx", "areas/business/roles/pages/RoleEditorPage.tsx", "areas/business/roles/api/roles.ts"),
  prueba(18, "shared/ui/fields/PercentField.test.tsx", "shared/ui/fields/PercentField.tsx", "shared/format/parsers.ts"),
  prueba(18, "shared/ui/format/PercentText.test.tsx", "shared/ui/format/PercentText.tsx"),
  prueba(18, "shared/format/parsers.test.ts", "shared/format/parsers.ts"),
  prueba(18, "shared/format/formatters.test.ts", "shared/format/formatters.ts"),
];

export function seleccionar(rutas) {
  const cambios = new Set(rutas);
  return catalogo.filter(p => p.fuentes.some(f => cambios.has(f)));
}

// El código sin preparar, incluso en un archivo parcialmente preparado, queda fuera de Vitest.
export function conIndice(raiz, ejecutar) {
  const git = (...args) => execFileSync("git",args,{cwd:raiz,maxBuffer:16*1024*1024});
  const entradas = ["src","public","package.json","tsconfig*.json","vite*.ts","index.html","scripts/reglas/criterios.mjs"];
  if (!git("ls-files","--modified","--others","--exclude-standard","-z","--",...entradas).length)
    return ejecutar(raiz);
  mkdirSync(join(raiz,".local"),{recursive:true});
  const dir = mkdtempSync(join(raiz,".local","pruebas-"));
  const copia = join(dir,"front");
  const hermano = "ArquitecturaBaseMutitenant";
  const back = resolve(raiz,"..",hermano);
  const enlace = join(dir,hermano);
  try {
    execFileSync("git",["checkout-index","--prefix="+copia.replaceAll("\\","/")+"/","-z","--stdin"],
      {cwd:raiz,input:git("ls-files","-z","--",...entradas)});
    // Vitest resuelve node_modules en el directorio padre. La paridad busca el back al lado.
    if (existsSync(back)) symlinkSync(back,enlace,"junction");
    return ejecutar(copia);
  } finally {
    if (existsSync(enlace)) (process.platform==="win32" ? rmdirSync : unlinkSync)(enlace);
    rmSync(dir,{recursive:true,force:true,maxRetries:3});
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const rutas = execFileSync("git", ["diff","--cached","--no-renames","--name-only","-z","--","src"],
    { encoding:"utf8" }).split("\0");
  const plan = seleccionar(rutas);
  for (const p of plan) console.log("Comportamiento · "+p.caso+" · "+p.prueba);
  if (plan.length && !process.argv.includes("--listar")) {
    conIndice(process.cwd(),cwd =>
      execFileSync(process.execPath, [resolve("node_modules/vitest/vitest.mjs"),"run",...plan.map(p=>p.prueba)],
        { cwd, stdio:"inherit", timeout:180_000 }));
  }
}
