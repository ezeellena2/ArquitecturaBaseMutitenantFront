import assert from "node:assert/strict";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { build } from "vite";
import { installApiMocks } from "./capturar-etapa.mjs";
import { currentUsers } from "../src/test/mocks/currentUsers.ts";

const visualEntry = "src/test/etapa8VisualApp.html";
const headersSource = new URL("../../ArquitecturaBaseMutitenant/src/ArquitecturaBaseMultitenant.Api/Hosting/SecurityHeadersExtensions.cs", import.meta.url);

async function productionCsp() {
  const source = await readFile(headersSource, "utf8");
  const directives = [...source.matchAll(/\("([a-z-]+)", \[([^\]]+)\]\)/g)];
  const csp = directives.map(([, name, values]) =>
    [name, ...Array.from(values.matchAll(/"([^"]+)"/g), ([, value]) => value)].join(" ")).join("; ");
  assert.match(csp, /(?:^|; )object-src 'none'(?:;|$)/);
  assert.match(csp, /(?:^|; )script-src 'self'(?:;|$)/);
  return csp;
}

function samplePdf() {
  const page = (content) => `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 100 100] /Resources << >> /Contents ${content} 0 R >>`;
  const stream = (color) => {
    const commands = `${color} rg 0 0 100 100 re f\n`;
    return `<< /Length ${commands.length} >>\nstream\n${commands}endstream`;
  };
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 2 /Kids [3 0 R 5 0 R] >>",
    page(4), stream("1 0 0"), page(6), stream("0 0 1"),
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((body, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
    return `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  return pdf + `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.join("")}`
    + `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF\n`;
}

async function startFixture() {
  const built = await build({
    logLevel: "error",
    build: { write: false, rolldownOptions: {
      input: { main: fileURLToPath(new URL(`../${visualEntry}`, import.meta.url)) },
    } },
  });
  const files = new Map([built].flat().flatMap((bundle) => bundle.output.map((file) => [`/${file.fileName}`, file])));
  const csp = await productionCsp();
  const mime = new Map([["html", "text/html"], ["js", "text/javascript"], ["mjs", "text/javascript"],
    ["css", "text/css"], ["woff2", "font/woff2"]]);
  const server = createServer((request, response) => {
    const file = files.get(new URL(request.url, "http://localhost").pathname);
    if (!file) return response.writeHead(404).end();
    const type = mime.get(file.fileName.split(".").at(-1)) ?? "application/octet-stream";
    response.writeHead(200, { "Content-Security-Policy": csp, "X-Content-Type-Options": "nosniff", "Content-Type": type });
    return response.end(file.type === "asset" ? file.source : file.code);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return { server, origin: `http://127.0.0.1:${server.address().port}` };
}

test("la vista previa muestra y pagina el PDF con la CSP de producción y permite descargar los bytes", { timeout: 60_000 }, async (context) => {
  const { server, origin } = await startFixture();
  context.after(() => server.close());
  const browser = await chromium.launch({ headless: true });
  context.after(() => browser.close());
  const session = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await session.addInitScript(() => {
    globalThis.pdfCspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => globalThis.pdfCspViolations.push({
      directive: event.violatedDirective, blocked: event.blockedURI, source: event.sourceFile, line: event.lineNumber,
    }));
  });
  const member = currentUsers["visual-owner"];
  const permissions = [...member.effectivePermissions.organization, "formrules.manage"];
  const root = "/api/organization/forms/f-visita";
  const design = { name: "Comprobante", style: "Classic", includeOrganizationHeader: true,
    sections: [], includePhotos: false, includeApprover: false, signatures: [] };
  const pdf = samplePdf();
  await installApiMocks(session, [
    { method: "GET", path: "/api/me", status: 200, body: { ...member, features: ["forms"], permissions,
      effectivePermissions: { ...member.effectivePermissions, organization: permissions },
    } },
    { method: "GET", path: `${root}/pdf-design`, status: 200, body: { design, revision: 1, organization: { name: "Grupo Delta" } } },
    { method: "GET", path: `${root}/rules`, status: 200, body: { name: "Visita", revision: 1, hasPublishedVersion: true,
      rules: [], questions: [], selectedOptions: { roles: [], members: [], templates: [], questionOptions: [] } } },
    { method: "POST", path: `${root}/pdf-design/preview`, status: 200, rawBody: pdf, contentType: "application/pdf" },
  ]);
  const page = await session.newPage();
  const workers = [];
  page.on("worker", (worker) => workers.push(worker.url()));
  await page.goto(`${origin}/${visualEntry}?as=visual-owner&route=/org/formularios/f-visita/pdf`);
  const preview = page.getByRole("region", { name: "Vista previa", exact: true });
  const openPreview = preview.getByRole("button", { name: "Vista previa", exact: true });
  await openPreview.waitFor();
  // Zod, al leer los datos de referencia, comprueba si puede usar eval y vuelve al intérprete bajo CSP.
  const startupViolations = await page.evaluate(() => globalThis.pdfCspViolations.length);
  await openPreview.click();
  const canvas = preview.locator("canvas:visible");
  const pixel = () => canvas.evaluate((element) => Array.from(element.getContext("2d").getImageData(0, 0, 1, 1).data), undefined, { timeout: 8_000 });
  assert.deepEqual(await pixel(), [255, 0, 0, 255]);
  assert.ok(workers.some((url) => url.startsWith(`${origin}/assets/pdf.worker`)), "El worker se carga del mismo origen");
  await preview.getByRole("button", { name: "Página siguiente" }).click();
  assert.deepEqual(await pixel(), [0, 0, 255, 255]);
  await preview.getByRole("button", { name: "Página anterior" }).click();
  assert.deepEqual(await pixel(), [255, 0, 0, 255]);
  const download = page.waitForEvent("download");
  await preview.getByRole("button", { name: /Bajar PDF|Descargar PDF/ }).click();
  const file = await download;
  assert.equal(file.suggestedFilename(), "Comprobante.pdf");
  assert.equal(await readFile(await file.path(), "utf8"), pdf);
  assert.deepEqual(await page.evaluate((previous) => globalThis.pdfCspViolations.slice(previous), startupViolations), []);
});
