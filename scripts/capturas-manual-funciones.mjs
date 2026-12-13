// Fotos de la SPA real con los casos locales de las galerías, sin lienzos ni proveedores.
// node scripts/capturas-manual-funciones.mjs [área/tarea ...] [--salida=directorio]
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { chromium } from "playwright";
import { createServer } from "vite";
import { appContextOptions, openApp, sideScroll } from "./capturar-etapa.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
export const cases = [
  ["identidad/aceptar-una-invitacion", "base-12", "invitacion-sin-cuenta"],
  ["organizacion/index", "base-12", "inicio-org-con-pendientes"],
  ["organizacion/usuarios", "base-12b", "usuarios-lista"],
  ["organizacion/roles", "base-12", "roles-lista"],
  ["organizacion/pagina-publica", "base-12", "inicio-org-con-pendientes"],
  ["organizacion/integraciones", "mcp", "mcp-integraciones-org-con-integraciones"],
  ["formularios/index", "21", "frm-formularios-21-activos"],
  ["formularios/catalogos", "13", "frm-catalogo-13-campos"],
  ["formularios/publicar", "20", "frm-editor-20-en-la-app-y-por-whatsapp"],
  ["formularios/cargar", "20", "frm-cargar-respuesta-nueva-respuesta"],
  ["formularios/aprobar", "21", "frm-respuesta-aprobacion-por-aprobar"],
  ["formularios/respuestas", "15", "frm-respuestas-planilla"],
  ["formularios/documentos", "25", "frm-documentos-un-propuesto"],
  ["whatsapp/index", "11", "wa-admin-lista"],
  ["whatsapp/chats", "11", "wa-chats-clientes"],
  ["whatsapp/difusiones", "11", "wa-difusiones-lista"],
  ["asistente/index", "25", "asistente-org-25-inicio-vacio"],
  ["asistente/acciones", "acciones-del-asistente", "asistente-org-acciones-invitacion-de-usuario"],
  ["asistente/reportes", "catalogo-y-reportes", "asistente-org-reporte-reporte-listo"],
  ["plataforma/index", "base-12", "organizaciones-lista"],
  ["plataforma/organizaciones", "mcp", "organizacion-mcp-modulos"],
  ["plataforma/recuperaciones", "base-12", "recuperaciones-pedidos"],
];
export function selectCases(names) {
  const pages = new Set(names);
  for (const p of pages) if (!cases.some(([name]) => name === p)) throw new Error("Tarea desconocida: " + p);
  return cases.filter(([name]) => !pages.size || pages.has(name));
}

async function main(args) {
  const selected = selectCases(args.filter(a => !a.startsWith("--salida=")));
  const output = path.resolve(args.find(a => a.startsWith("--salida="))?.slice(9)
    ?? path.join(root, "../ArquitecturaBaseMutitenant/docs/manual"));
  const server = await createServer({ root, logLevel: "error", cacheDir: ".local/vite-manual",
    server: { host: "127.0.0.1", port: 5198, strictPort: true, hmr: false, open: false } });
  let browser;
  try {
    await server.listen();
    const origin = new URL(server.resolvedUrls.local[0]).origin;
    browser = await chromium.launch({ headless: true });
    for (const [name, stage, id] of selected) {
      const manifest = JSON.parse(await readFile(path.join(root, "scripts/capturas/etapa-" + stage + ".json"), "utf8"));
      const entry = manifest.cases.find(c => c.id === id && c.viewport.width === 1440);
      if (!entry?.app?.path.startsWith("/src/test/") || !entry.app.readySelector) throw new Error("Revisá el caso " + id);
      // El menú de la SPA actual consulta contadores que todavía no existían en las galerías más viejas.
      entry.app.responses.push(
        { method: "POST", path: "/api/organization/forms/documents/facets", status: 200, body: { total: 0, states: [], forms: [], companies: [] } },
        { method: "GET", path: "/api/platform/whatsapp/untaken", status: 200, body: { untaken: 0 } },
      );
      if (name === "organizacion/index") entry.app.readyTexts = ["Para resolver", "Invitaciones vencidas"];
      if (name === "organizacion/pagina-publica") {
        entry.app.path = "/src/test/etapa8VisualApp.html?as=visual-owner&route=%2Forg%2Fpagina";
        entry.app.readyTexts = ["Publicada", "Ver página", "Correo de contacto"];
        entry.app.responses.push({ method: "GET", path: "/api/organization/public-page", status: 200, body: {
          slug: "grupo-delta", name: "Grupo Delta", description: "Servicios del grupo", logoDataUri: null,
          contactEmail: "contacto@example.test", contactPhone: null, address: null, website: null,
          isPublished: true, publishBlockedAtUtc: null, publishBlockedReason: null, version: 8,
        } });
      }
      const context = await browser.newContext({ ...appContextOptions(entry.viewport), locale: "es-AR", serviceWorkers: "block" });
      context.setDefaultNavigationTimeout(150000);
      // En frío, Vite transforma los módulos de la primera ruta antes de que aparezca el contenido.
      context.setDefaultTimeout(90000);
      const errors = [];
      try {
        await context.route("**/*", route => {
          const url = new URL(route.request().url());
          return url.origin === origin && !url.pathname.startsWith("/api/") ? route.continue() : route.abort();
        });
        context.on("page", page => page.on("pageerror", e => errors.push(e.message)));
        context.on("response", r => { if (r.status() >= 400 && r.status() !== 304) errors.push(r.status() + " " + new URL(r.url()).pathname); });
        const page = await openApp(context, origin, entry);
        if (await sideScroll(page)) errors.push("desborde horizontal");
        if (errors.length) throw new Error(errors.join(", "));
        const [area, file] = name.split("/");
        const folder = path.join(output, area, "img");
        const shot = await page.screenshot({ type: "jpeg", quality: 86, animations: "disabled" });
        await mkdir(folder, { recursive: true });
        await writeFile(path.join(folder, file + ".jpg"), shot);
        console.log("ok", name);
      } catch (e) {
        console.error("FALLÓ", name, e.message.split("\n").slice(0, 4).join(" "), errors.slice(0, 3));
        process.exitCode = 1;
      } finally { await context.close(); }
    }
  } finally {
    await browser?.close();
    await server.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main(process.argv.slice(2));
