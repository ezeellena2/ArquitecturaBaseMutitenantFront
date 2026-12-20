import { randomUUID } from "node:crypto";
import { assistantApi } from "./assistant-real-ui.mjs";
import { catalogsApi, enableModule, formsModuleName, sessionOf } from "./recorrido-usuario-forms.mjs";
import { formsApi } from "./recorrido-usuario-formularios.mjs";

// Pruebas de tester de la integral (KAN-274, 19/12): casos que deberían fallar bien, por etapa E12–E25. Cada caso dice qué se
// espera (el error claro, el bloqueo correcto, sin perder datos) y qué pasó. No corta en el primer defecto: cada caso deja una
// línea «EXPLORA {json}» y el paso solo se aprueba cuando todos los casos de ese paso tienen resultado favorable.

const definition = (id, title, expected) => ({ id: `EXP-${id}`, title: `Tester · ${title}`, expected });
export const exploracionDefinitions = [
  definition("12", "Catálogos y campos (E12–E13)", "Nombre vacío, enorme o con emojis; la misma clave dos veces; una versión vieja; un id inventado; un campo numérico con el mínimo mayor que el máximo."),
  definition("14", "Formularios y respuestas (E14–E15)", "Sin preguntas, prefijo inválido, publicar con un borrador viejo; respuesta sin la obligatoria, demasiado larga, con número inválido, fecha imposible y la misma clave dos veces."),
  definition("17", "Ciclo de vida, archivos y condiciones (E16–E20)", "Responder un formulario dado de baja, borrar uno con respuestas, dar de baja dos veces; un texto con extensión de foto; una condición sobre una pregunta posterior; un mínimo mayor que el máximo."),
  definition("21", "Reglas, aprobación, biblioteca y documentos (E21–E25)", "Reglas con revisión vieja, aprobar sin tarea, anular dos veces y validar el motivo; consultar una plantilla, un formulario y un documento inexistentes."),
  definition("UI", "Pantallas (doble clic, dos pestañas, teléfono)", "Doble clic en «Crear» crea uno solo; dos pestañas guardando el mismo catálogo dan el aviso de conflicto; a 390 un nombre de 60 caracteres no desplaza de costado."),
];
export const exploracionManualChecks = [];

const uuid = () => randomUUID();
const long = (n) => "x".repeat(n);

/** Un caso: corre `probe`, que devuelve { real, defecto }, y lo deja en la salida. Un error del arnés no corta el resto. */
async function caso(rows, etapa, nombre, esperado, probe) {
  let row;
  try {
    const { real, defecto, gravedad = defecto ? "media" : null } = await probe();
    row = { etapa, caso: nombre, esperado, real, defecto, gravedad };
  } catch (error) {
    row = { etapa, caso: nombre, esperado, real: `Sin ejecutar: ${String(error?.message ?? error).slice(0, 200)}`, defecto: null, gravedad: null };
  }
  rows.push(row);
  console.info(`EXPLORA ${JSON.stringify(row)}`);
}

const call = (page, route, options = {}) => assistantApi(page, { route, validationFields: true, ...options });
const said = (reply) => `${reply.status}${reply.code ? ` ${reply.code}` : ""}${reply.fields?.length ? ` (${reply.fields.join(", ")})` : ""}`;
/** Rechazo limpio: 4xx con código. Un 2xx o un 5xx es defecto. */
const rejects = (reply, allowed = [400]) => ({ real: said(reply), defecto: !(allowed.includes(reply.status) && reply.code) || undefined,
  gravedad: reply.status >= 500 ? "alta" : reply.status < 300 ? "alta" : "baja" });
const clean = (verdict) => ({ ...verdict, defecto: Boolean(verdict.defecto) });

async function createCatalog(page, name, extra = {}) {
  return call(page, catalogsApi, { method: "POST", key: uuid(), body: { name, source: "Manual", fields: [],
    items: [{ localId: "A", text: "Uno", code: "A", isActive: true }], ...extra } });
}

async function createForm(page, { name = "Tester", prefix, questions }) {
  return call(page, formsApi, { method: "POST", key: uuid(), body: { name, prefix, audience: "Employees", submitLabel: "Enviar", questions } });
}

async function publishAppOnly(page, form) {
  const path = `${formsApi}/${form.id}`;
  const draft = await page.evaluate(async (detail) => {
    const { draftFromFormDetail, toUpdateDraftRequest } = await import("/src/modules/forms/lib/formDraft.ts");
    return toUpdateDraftRequest({ ...draftFromFormDetail(detail), appOnly: true }, detail.version);
  }, form);
  const saved = await call(page, `${path}/draft`, { method: "PUT", body: draft });
  if (saved.status !== 200) throw new Error(`Guardar el borrador respondió ${said(saved)}.`);
  const check = await call(page, `${path}/publication-checks`, { method: "POST" });
  const published = await call(page, `${path}/publications`, { method: "POST", key: uuid(), body: { contentHash: check.body.contentHash } });
  if (![200, 202].includes(published.status)) throw new Error(`Publicar respondió ${said(published)}.`);
  return (await call(page, path)).body;
}

function entry(page, formId, versionId, answers, key = uuid(), files = []) {
  return page.evaluate(async ({ formId, versionId, answers, key, files }) => {
    const { api } = await import("/src/shared/api/httpClient.ts");
    const body = new FormData();
    body.append("versionId", versionId);
    body.append("answers", JSON.stringify(answers));
    for (const file of files) body.append(`file.${file.fieldId}`, new File([new Uint8Array(file.bytes)], file.name, { type: file.type }));
    try {
      const response = await api.response(`/api/organization/forms/${formId}/records`, { method: "POST", body, headers: { "Idempotency-Key": key } });
      return { status: response.status, body: await response.json().catch(() => undefined) };
    } catch (error) { return { status: error.status ?? 0, code: error.code, fields: Object.keys(error.errors ?? {}) }; }
  }, { formId, versionId, answers, key, files });
}

export async function runExploracionJourney({ page, platformPage, width, base, record: recordStep, login, owner, operator }) {
  const rows = [];
  const record = (id, size, capture, run) => recordStep(id, size, capture, async () => {
    const start = rows.length;
    await run();
    const cases = rows.slice(start);
    const pending = cases.filter((item) => item.defecto !== false);
    if (!cases.length || pending.length) {
      throw new Error(`${id} sin aprobar. ${pending.length} de ${cases.length} casos requieren revisión.`);
    }
    return `${cases.length} casos comprobados.`;
  });
  const shot = () => page;
  await login(owner, "business");
  const { tenantId } = await sessionOf(page);
  await enableModule(platformPage, base, tenantId, formsModuleName, "Pruebas de tester de la integral", operator);
  const mark = randomUUID().slice(0, 6);
  let catalog; let form; let record_;

  await record("EXP-12", width, shot, async () => {
    await caso(rows, "E12", "Catálogo con nombre vacío", "400 con el campo «name», sin crear nada", async () => clean(rejects(await createCatalog(page, ""))));
    await caso(rows, "E12", "Catálogo con nombre de 5.000 caracteres", "400 por largo, sin 500", async () => clean(rejects(await createCatalog(page, long(5000)))));
    await caso(rows, "E12", "Catálogo con emojis en el nombre", "201 y se relee igual", async () => {
      const name = `Repuestos 🔧🚚 ${mark}`;
      const created = await createCatalog(page, name);
      if (created.status !== 201) return { real: said(created), defecto: true };
      catalog = created.body.catalog;
      const read = await call(page, `${catalogsApi}/${catalog.id}`);
      return { real: `201; relee «${read.body?.name}»`, defecto: read.body?.name !== name, gravedad: "media" };
    });
    await caso(rows, "E12", "La misma Idempotency-Key dos veces, con otro cuerpo la segunda", "La primera crea; la repetición idéntica devuelve lo mismo; con otro cuerpo, 422", async () => {
      const key = uuid();
      const body = { name: `Clave ${mark}`, source: "Manual", fields: [], items: [{ localId: "A", text: "Uno", code: "A", isActive: true }] };
      const first = await call(page, catalogsApi, { method: "POST", key, body });
      const again = await call(page, catalogsApi, { method: "POST", key, body });
      const other = await call(page, catalogsApi, { method: "POST", key, body: { ...body, name: `Otra ${mark}` } });
      const list = await call(page, `${catalogsApi}?search=${encodeURIComponent(`Clave ${mark}`)}`);
      const count = list.body?.items?.length ?? list.body?.total;
      const same = first.body?.catalog?.id && first.body?.catalog?.id === again.body?.catalog?.id;
      return { real: `${said(first)}, repetida ${said(again)}${same ? " (mismo id)" : ""}, otro cuerpo ${said(other)}; en la lista ${count}`,
        defecto: !(same && other.status === 422 && count === 1), gravedad: "alta" };
    });
    await caso(rows, "E12", "Guardar el catálogo con una versión vieja (otra pestaña ya guardó)", "409 de versión, sin pisar lo guardado", async () => {
      const read = (await call(page, `${catalogsApi}/${catalog.id}`)).body;
      const first = await call(page, `${catalogsApi}/${catalog.id}`, { method: "PUT", body: { name: `${read.name} A`, isActive: true, version: read.version } });
      const stale = await call(page, `${catalogsApi}/${catalog.id}`, { method: "PUT", body: { name: `${read.name} B`, isActive: true, version: read.version } });
      const after = (await call(page, `${catalogsApi}/${catalog.id}`)).body;
      return { real: `primero ${said(first)}, viejo ${said(stale)}; queda «${after.name.slice(-2)}»`,
        defecto: !(stale.status === 409 && after.name.endsWith(" A")), gravedad: "alta" };
    });
    await caso(rows, "E12", "Abrir un catálogo con id inventado", "404 con código", async () => clean(rejects(await call(page, `${catalogsApi}/${uuid()}`), [404])));
    // Los campos nacen sin valores (CreateFormCatalogRequest): lo hostil del alta es el rango del campo.
    await caso(rows, "E13", "Campo numérico con mínimo 10 y máximo 1", "400 en el campo, sin crear el catálogo", async () => clean(rejects(await createCatalog(page, `Precios ${mark}`, {
      fields: [{ localId: "precio", key: "precio", name: "Precio", type: "DecimalNumber", required: false, unique: false, min: "10", max: "1" }] }))));
  });

  await record("EXP-14", width, shot, async () => {
    await caso(rows, "E14", "Formulario sin preguntas", "400 o un borrador que no se puede publicar, con su motivo", async () => {
      const created = await createForm(page, { prefix: `V${mark.slice(0, 2).toUpperCase()}`, questions: [] });
      if (created.status !== 201) return clean(rejects(created));
      const check = await call(page, `${formsApi}/${created.body.id}/publication-checks`, { method: "POST" });
      const blocked = (check.status === 200 && check.body?.issues?.some((issue) => issue.code === "Forms.Publication.Incomplete")) || (check.status === 400 && Boolean(check.code));
      return { real: `alta ${said(created)}; comprobar ${said(check)} con ${(check.body?.issues ?? []).map((issue) => issue.code).join(", ") || "sin problemas"}`, defecto: !blocked, gravedad: "media" };
    });
    await caso(rows, "E14", "Prefijo vacío", "201 con un prefijo libre propuesto por el servidor (CreateFormRequest, E14 K1)", async () => {
      const reply = await createForm(page, { prefix: "", questions: [{ type: "ShortText", label: "Nota", required: true }] });
      return { real: `${said(reply)} con «${reply.body?.prefix ?? ""}»`, defecto: !(reply.status === 201 && reply.body?.prefix), gravedad: "media" };
    });
    for (const prefix of ["pe d", "ÑANDÚ", long(30)])
      await caso(rows, "E14", `Prefijo «${prefix.slice(0, 12)}»`, "400 en «prefix»", async () => clean(rejects(await createForm(page, { prefix,
        questions: [{ type: "ShortText", label: "Nota", required: true }] }))));
    await caso(rows, "E14", "Publicar con el hash de un borrador viejo", "409, sin publicar lo que no se comprobó", async () => {
      const created = await createForm(page, { prefix: "TST", questions: [{ type: "ShortText", label: "Nota", required: true, maxLength: 10 },
        { type: "Number", label: "Monto", required: false, decimals: 2 }, { type: "Date", label: "Fecha", required: false }] });
      if (created.status !== 201) throw new Error(`Alta ${said(created)}`);
      form = await publishAppOnly(page, created.body);
      const path = `${formsApi}/${form.id}`;
      const oldCheck = await call(page, `${path}/publication-checks`, { method: "POST" });
      const draft = await page.evaluate(async (detail) => {
        const { draftFromFormDetail, toUpdateDraftRequest } = await import("/src/modules/forms/lib/formDraft.ts");
        const current = draftFromFormDetail(detail);
        return toUpdateDraftRequest({ ...current, submitLabel: "Mandar" }, detail.version);
      }, form);
      const changed = await call(page, `${path}/draft`, { method: "PUT", body: draft });
      if (changed.status !== 200 || !oldCheck.body?.contentHash) throw new Error("No se preparó una versión anterior del borrador.");
      const reply = await call(page, `${path}/publications`, { method: "POST", key: uuid(), body: { contentHash: oldCheck.body.contentHash } });
      form = (await call(page, path)).body;
      return { real: said(reply), defecto: reply.status !== 409 || reply.code !== "Forms.Publication.DraftChanged", gravedad: "alta" };
    });
    if (!form?.questions) throw new Error("No se pudo preparar el formulario de prueba.");
    const [nota, monto, fecha] = form.questions.map((question) => question.fieldId);
    const versionId = form.activeVersion?.id ?? form.activeVersionId;
    await caso(rows, "E15", "Respuesta sin la obligatoria", "400 nombrando «Nota», sin número", async () => clean(rejects(await entry(page, form.id, versionId, []))));
    await caso(rows, "E15", "Texto más largo que el máximo (10)", "400", async () => clean(rejects(await entry(page, form.id, versionId, [{ fieldId: nota, value: long(11) }]))));
    await caso(rows, "E15", "Monto con letras", "400", async () => clean(rejects(await entry(page, form.id, versionId, [{ fieldId: nota, value: "ok" }, { fieldId: monto, value: "doce" }]))));
    await caso(rows, "E15", "Monto con 5 decimales donde van 2", "400 o redondeo explícito; nunca guardar 5 decimales", async () => {
      const reply = await entry(page, form.id, versionId, [{ fieldId: nota, value: "ok" }, { fieldId: monto, value: "10.12345" }]);
      return { real: said(reply), defecto: reply.status === 201 ? "revisar" : reply.status !== 400 || !reply.code, gravedad: reply.status >= 500 ? "alta" : "baja" };
    });
    await caso(rows, "E15", "Fecha imposible 2026-02-30", "400", async () => clean(rejects(await entry(page, form.id, versionId, [{ fieldId: nota, value: "ok" }, { fieldId: fecha, value: "2026-02-30" }]))));
    await caso(rows, "E15", "Texto con emojis y caracteres de control", "201 y se relee el emoji sin el carácter nulo, o 400 con código", async () => {
      const reply = await entry(page, form.id, versionId, [{ fieldId: nota, value: "🙂\u0000a" }]);
      if (reply.status !== 201) return clean(rejects(reply));
      const read = await call(page, `${formsApi}/${form.id}/records/${reply.body.recordId}`);
      return { real: `201, relectura ${said(read)}`, defecto: read.status !== 200 || read.body?.values?.[nota]?.text !== "🙂a", gravedad: "alta" };
    });
    await caso(rows, "E15", "Enviar la misma respuesta dos veces (misma clave)", "Una sola respuesta con un solo número", async () => {
      const key = uuid();
      const first = await entry(page, form.id, versionId, [{ fieldId: nota, value: "doble" }], key);
      const again = await entry(page, form.id, versionId, [{ fieldId: nota, value: "doble" }], key);
      record_ = first.body;
      return { real: `${first.status} ${first.body?.displayNumber ?? ""}, repetida ${again.status} ${again.body?.displayNumber ?? ""}`,
        defecto: !(first.status === 201 && again.status === 201 && first.body?.recordId && first.body.recordId === again.body?.recordId &&
          first.body.displayNumber && first.body.displayNumber === again.body?.displayNumber), gravedad: "alta" };
    });
    await caso(rows, "E15", "Responder con una versión inventada", "409 por versión incorrecta", async () => clean(rejects(await entry(page, form.id, uuid(), [{ fieldId: nota, value: "x" }]), [409])));
  });

  await record("EXP-17", width, shot, async () => {
    await caso(rows, "E16", "Datos de una persona inventada", "404", async () => clean(rejects(await call(page, `/api/organization/forms/person-data/members/${uuid()}`), [404])));
    await caso(rows, "E18", "Un texto con extensión .png en una pregunta de foto", "400 por el contenido, sin guardar el archivo", async () => {
      const created = await createForm(page, { prefix: "FOT", questions: [{ type: "Photo", label: "Foto", required: true, photoSource: "CameraOrGallery", minFiles: 1, maxFiles: 1 }] });
      if (created.status !== 201) throw new Error(`Alta ${said(created)}`);
      const photoForm = await publishAppOnly(page, created.body);
      const photo = photoForm.questions[0].fieldId;
      const reply = await entry(page, photoForm.id, photoForm.activeVersion?.id ?? photoForm.activeVersionId, [], uuid(),
        [{ fieldId: photo, bytes: [...Buffer.from("no soy una imagen")], name: "foto.png", type: "image/png" }]);
      const empty = await entry(page, photoForm.id, photoForm.activeVersion?.id ?? photoForm.activeVersionId, [], uuid(),
        [{ fieldId: photo, bytes: [], name: "vacia.png", type: "image/png" }]);
      return { real: `renombrado ${said(reply)}; vacío ${said(empty)}`, defecto: !(reply.status === 400 && empty.status === 400), gravedad: "alta" };
    });
    await caso(rows, "E19", "Condición sobre una pregunta que viene después", "400 en la condición", async () => clean(rejects(await createForm(page, { prefix: "CND",
      questions: [{ localId: "a", type: "ShortText", label: "Primera", required: false, visibleIf: [{ fieldLocalId: "b", operator: "answered", values: [] }] },
        { localId: "b", type: "ShortText", label: "Segunda", required: false }] }))));
    await caso(rows, "E19", "Bloque con mínimo 5 y máximo 2", "400 en «rows»", async () => clean(rejects(await createForm(page, { prefix: "BLQ",
      questions: [{ localId: "blk", type: "Rows", label: "Ítems", required: true, rows: { minRows: 5, maxRows: 2 } },
        { type: "ShortText", label: "Producto", required: true, rowsOfLocalId: "blk" }] }))));
    await caso(rows, "E17", "Dar de baja dos veces y responder el formulario dado de baja", "La segunda baja no rompe; responder da 409 sin número", async () => {
      const path = `${formsApi}/${form.id}`;
      const first = await call(page, `${path}/deactivation`, { method: "POST", key: uuid() });
      const second = await call(page, `${path}/deactivation`, { method: "POST", key: uuid() });
      const versionId = form.activeVersion?.id ?? form.activeVersionId;
      const answered = await entry(page, form.id, versionId, [{ fieldId: form.questions[0].fieldId, value: "tarde" }]);
      return { real: `baja ${said(first)}, otra vez ${said(second)}, responder ${said(answered)}`,
        defecto: first.status !== 200 || second.status !== 409 || second.code !== "Forms.Definition.AlreadyDeactivated" ||
          answered.status !== 409 || answered.code !== "Forms.Entry.Deactivated", gravedad: answered.status < 300 ? "alta" : "media" };
    });
    await caso(rows, "E17", "Borrar un formulario con respuestas", "409 con su motivo; las respuestas siguen", async () => {
      const read = (await call(page, `${formsApi}/${form.id}`)).body;
      return clean(rejects(await call(page, `${formsApi}/${form.id}?version=${read.version}`, { method: "DELETE" }), [409]));
    });
    await caso(rows, "E20", "Opciones de una pregunta de otro formulario", "404", async () => clean(rejects(await call(page, `${formsApi}/${uuid()}/entry/questions/${form.questions[0].fieldId}/options`), [404])));
  });

  await record("EXP-21", width, shot, async () => {
    const path = `${formsApi}/${form.id}`;
    // Guardar las mismas reglas no crea revisión (FormRuleService), así que el conflicto se prueba con una revisión que no es la vigente.
    await caso(rows, "E21", "Guardar reglas con una revisión que no es la vigente", "409, sin pisar la revisión guardada", async () => {
      const { revision } = (await call(page, `${path}/rules`)).body;
      if (!Number.isInteger(revision)) throw new Error("No se pudo leer la revisión vigente.");
      const stale = await call(page, `${path}/rules`, { method: "PUT", body: { revision: revision + 5, rules: [] } });
      return { real: `vigente ${revision}, con ${revision + 5}: ${said(stale)}`, defecto: stale.status !== 409, gravedad: "alta" };
    });
    await caso(rows, "E21", "Aprobar una respuesta que no pidió aprobación", "404 Forms.Approval.NotFound, sin cambiar su estado", async () => {
      const reply = await call(page, `${path}/records/${record_.recordId}/decision`, { method: "POST", key: uuid(), body: { decision: "Approve", reason: null, version: 1 } });
      return { real: said(reply), defecto: reply.status !== 404 || reply.code !== "Forms.Approval.NotFound" };
    });
    await caso(rows, "E21", "Anular dos veces la misma respuesta", "La segunda da 409, sin otro movimiento", async () => {
      const read = (await call(page, `${path}/records/${record_.recordId}`)).body;
      const first = await call(page, `${path}/records/${record_.recordId}/void`, { method: "POST", key: uuid(), body: { reason: "Prueba", version: read.version } });
      const second = await call(page, `${path}/records/${record_.recordId}/void`, { method: "POST", key: uuid(), body: { reason: "Prueba", version: read.version } });
      return { real: `primera ${said(first)}, segunda ${said(second)}`, defecto: !(first.status === 200 && second.status === 409), gravedad: "media" };
    });
    await caso(rows, "E21", "Anular con un motivo de 600 caracteres", "400 por largo (máximo 500)", async () =>
      clean(rejects(await call(page, `${path}/records/${uuid()}/void`, { method: "POST", key: uuid(), body: { reason: long(600), version: 1 } }), [400])));
    await caso(rows, "E22", "Usar una plantilla inventada", "404", async () => clean(rejects(await call(page, `/api/organization/forms/templates/${uuid()}/use`, { method: "POST", key: uuid(), body: { name: `Plantilla ${mark}` } }), [404])));
    await caso(rows, "E25", "Buscar documentos de un formulario inventado", "404 o una lista vacía, nunca 500", async () => {
      const reply = await call(page, "/api/organization/forms/documents/search", { method: "POST", body: { form: uuid() } });
      if (reply.status !== 200) return clean(rejects(reply, [404]));
      return { real: said(reply), defecto: reply.body?.items?.length !== 0 || reply.body?.totalCount !== 0, gravedad: "alta" };
    });
    await caso(rows, "E25", "Abrir un documento inventado", "404", async () => clean(rejects(await call(page, `/api/organization/forms/documents/${uuid()}`), [404])));
  });

  await record("EXP-UI", width, shot, async () => {
    await caso(rows, "E12", "Doble clic en «Crear» de un catálogo nuevo", "Un solo catálogo creado", async () => {
      const name = `Doble ${mark}`;
      await page.goto(new URL("/org/formularios/catalogos/nuevo", base).href);
      await page.getByRole("textbox", { name: /^Nombre/u }).first().fill(name);
      const posts = [];
      page.on("request", (request) => { if (request.method() === "POST" && new URL(request.url()).pathname === catalogsApi) posts.push(request); });
      const create = page.getByRole("button", { name: /^(Crear|Guardar)/u }).filter({ visible: true }).first();
      await create.dblclick();
      await page.waitForTimeout(3_000);
      const list = await call(page, `${catalogsApi}?search=${encodeURIComponent(name)}`);
      if (list.status !== 200) throw new Error("No se pudo consultar el catálogo después del doble clic.");
      const count = list.body?.items?.filter((item) => item.name === name).length;
      return { real: `${posts.length} POST, ${count} catálogo(s)`, defecto: count !== 1 || posts.length === 0, gravedad: "alta" };
    });
    await caso(rows, "E12", "Dos pestañas guardan el mismo catálogo", "La segunda ve el aviso de conflicto y no pisa", async () => {
      const route = new URL(`/org/formularios/catalogos/${catalog.id}`, base).href;
      const other = await page.context().newPage();
      try {
        await page.goto(route); await other.goto(route);
        const nameA = page.getByRole("textbox", { name: /^Nombre/u }).first();
        const nameB = other.getByRole("textbox", { name: /^Nombre/u }).first();
        await nameA.fill(`Pestaña A ${mark}`); await nameB.fill(`Pestaña B ${mark}`);
        await page.getByRole("button", { name: "Guardar cambios", exact: true }).filter({ visible: true }).first().click();
        await page.waitForTimeout(2_000);
        await other.getByRole("button", { name: "Guardar cambios", exact: true }).filter({ visible: true }).first().click();
        const notice = other.getByText(/otra persona|cambi(ó|aron)|conflicto/iu).first();
        const conflict = await notice.waitFor({ timeout: 10_000 }).then(() => true, () => false);
        const said409 = conflict ? (await notice.innerText()).trim() : "";
        const saved = (await call(page, `${catalogsApi}/${catalog.id}`)).body?.name;
        return { real: `aviso ${conflict ? `«${said409}»` : "no"}; queda «${saved}»`, defecto: saved !== `Pestaña A ${mark}` ? true : conflict ? false : "revisar", gravedad: "alta" };
      } finally { await other.close(); }
    });
    await caso(rows, "E12", "A 390, un catálogo con nombre de 60 caracteres", "La lista no se desplaza de costado", async () => {
      const name = `${long(54)}${mark}`;
      const created = await createCatalog(page, name);
      if (created.status !== 201) throw new Error(`Alta del catálogo largo: ${said(created)}`);
      const size = page.viewportSize();
      await page.setViewportSize({ width: 390, height: 844 });
      try {
        await page.goto(new URL("/org/formularios/catalogos", base).href);
        await page.getByText(name, { exact: true }).first().waitFor();
        const overflow = await page.evaluate(() => document.scrollingElement.scrollWidth - window.innerWidth);
        return { real: `sobra ${overflow}px de ancho`, defecto: overflow > 1, gravedad: "baja" };
      } finally { await page.setViewportSize(size); }
    });
    await caso(rows, "E14", "Formulario de 10 preguntas con títulos de 100 caracteres sin espacios a 390", "El editor no se desplaza de costado", async () => {
      const created = await createForm(page, { prefix: "LRG", questions: Array.from({ length: 10 }, (_, index) => ({ type: "ShortText", label: `${long(99)}${index}`, required: false })) });
      if (created.status !== 201) throw new Error(`Alta del formulario largo: ${said(created)}`);
      const size = page.viewportSize();
      await page.setViewportSize({ width: 390, height: 844 });
      try {
        await page.goto(new URL(`/org/formularios/${created.body.id}`, base).href);
        await page.getByText(`${long(99)}0`, { exact: true }).or(page.locator('input[value="' + long(99) + '0"]')).first().waitFor();
        const overflow = await page.evaluate(() => document.scrollingElement.scrollWidth - window.innerWidth);
        return { real: `sobra ${overflow}px de ancho`, defecto: overflow > 1, gravedad: "baja" };
      } finally { await page.setViewportSize(size); }
    });
  });
}
