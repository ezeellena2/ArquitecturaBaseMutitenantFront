import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import formsTexts from "../src/modules/forms/locales/es/forms.json" with { type: "json" };
import { assistantApi } from "./assistant-real-ui.mjs";
import { catalogsApi, enableModule, formsModuleName, pick, sessionOf } from "./recorrido-usuario-forms.mjs";
import {
  answerForm, chatLog, conversationOf, customerWrites, deliverForm, flowKey, formDetail,
  formsApi, offeredIds, openChat, openForm, publishForm, questionsByLabel, recordNumber, saveForm, savedForm,
  sendFormFromChat, signOutOwnerFromHome, takeChat,
} from "./recorrido-usuario-formularios.mjs";
import { expectRows, openDashboard, openRecord, openRecords, rowsByNumber } from "./recorrido-usuario-respuestas.mjs";

const journey = "un-pedido-con-renglones";
export const e19Phones = Object.freeze({ e2e: "+5491134567826", 1440: "+5491134567827", 390: "+5491134567828" });
export const order = Object.freeze({
  name: "Pedido de materiales", prefix: "PED", submitLabel: "Enviar pedido", audience: "Customers",
  gate: "¿Se concretó la venta?", amount: "Monto", block: "Productos", product: "Producto",
  quantity: "Cantidad", subtotal: "Importe", total: "Total", remarks: "Observaciones",
});
export const products = Object.freeze([
  { name: "Caño de 1/2 pulgada", code: "CAN", price: "10", quantity: "2" },
  { name: "Codo", code: "COD", price: "20", quantity: "3" },
  { name: "Unión", code: "UNI", price: "30", quantity: "1" },
]);
const priceName = "Precio";
const previewTitle = "Así lo ve quien lo recibe";
const money = (value) => value?.kind === "money" ? { amount: value.amount, currency: value.currency } : null;
const visibleFirst = (locator) => locator.filter({ visible: true }).first();
const def = (n, action, title, expected, controlled = false) => Object.freeze({
  id: "E19-0" + n, recorrido: journey, action, title, expected, controlled,
});
export const condicionesCalculosLineasDefinitions = Object.freeze([
  def(1, "condicion", "Mostrar si", "Monto aparece en la vista previa con Sí y se oculta con No."),
  def(2, "bloque", "Un bloque", "Productos reúne sus preguntas y la vista previa abre el primer ítem."),
  def(3, "formula", "El total", "La fórmula guarda la suma de Importe como un monto y no aparece en la vista previa de WhatsApp."),
  def(4, "chat", "La respuesta en el chat", "El webhook firmado guarda tres ítems, y la tarjeta muestra los productos, la cantidad y el total.", true),
  def(5, "planilla", "En la planilla", "Hay tres ítems y el monto oculto dice «No se mostró»."),
  def(6, "detalle", "Los ítems", "En la respuesta están los importes, los tres ítems y el total en su moneda."),
  def(7, "tablero", "En el tablero", "El total de los cálculos se suma en ARS por período."),
]);
export const condicionesCalculosLineasManualChecks = Object.freeze([
  "I1 de E10: usar Meta y el número de una organización de prueba para el bloque final, una respuesta de unos 40 KB, la pregunta condicional en celular y el salto de una pantalla de archivo. Este recorrido usa el Meta simulado.",
]);

export function orderQuestions({ catalogId, priceId, minimum = 1, maximum = 3, blockLast = false, assembleInEditor = false }) {
  const gateId = randomUUID();
  const blockId = randomUUID();
  const productId = randomUUID();
  const quantityId = randomUUID();
  const subtotalId = randomUUID();
  const defaultQuestion = (type, label, extra = {}) => ({ type, label, required: false, ...extra });
  const calculation = (label, tokens, extra = {}) =>
    defaultQuestion("Calculation", label, { calculation: { tokens, currency: "ARS", decimals: 2 }, ...extra });
  return [
    defaultQuestion("YesNo", order.gate, { required: true, clientFieldId: gateId }),
    defaultQuestion("Number", order.amount, { decimals: 2, ...(!assembleInEditor
      ? { visibleIf: [{ fieldId: gateId, operator: "in", values: ["true"] }] } : {}) }),
    defaultQuestion("Rows", order.block, { clientFieldId: blockId, rows: { minRows: minimum, maxRows: maximum } }),
    defaultQuestion("Choice", order.product, { required: true, catalogId, clientFieldId: productId, rowsOf: blockId }),
    defaultQuestion("Number", order.quantity, { required: true, decimals: 0, clientFieldId: quantityId, rowsOf: blockId }),
    calculation(order.subtotal, [
      { kind: "question", fieldId: quantityId }, { kind: "op", op: "*" },
      { kind: "catalogField", fieldId: productId, catalogFieldId: priceId },
    ], { clientFieldId: subtotalId, rowsOf: blockId }),
    ...(!blockLast ? [defaultQuestion("ShortText", order.remarks)] : []),
    ...(!assembleInEditor ? [calculation(order.total, [{ kind: "rowSum", fieldId: subtotalId }])]
      : [defaultQuestion("Calculation", order.total, { calculation: { tokens: [{ kind: "number", value: "0" }], decimals: 0 } })]),
  ];
}

/** Las claves de ítem son las del contrato r11, separadas de los ids del borrador y de la oferta numerada de Meta. */
export const itemKey = (fieldId, number) => flowKey(fieldId) + "_r" + number;

export function orderReply(questions, { offered = [], quantities = [], minimum = 1, maximum = 3, sold = false, amount } = {}) {
  assert.equal(offered.length, quantities.length);
  assert.ok(quantities.length >= minimum && quantities.length <= maximum);
  assert.ok(sold || amount === undefined, "Una respuesta desde el teléfono omite la pregunta que quedó oculta.");
  const field = (label) => questions[label].fieldId;
  const answers = { [field(order.gate)]: String(sold) };
  if (amount !== undefined) answers[field(order.amount)] = amount;
  if (minimum === 0) answers[itemKey(field(order.block), 0)] = String(quantities.length > 0);
  for (const [offset, quantity] of quantities.entries()) {
    const index = offset + 1;
    answers[itemKey(field(order.product), index)] = offered[offset];
    answers[itemKey(field(order.quantity), index)] = quantity;
    if (index >= minimum && index < maximum) answers[itemKey(field(order.block), index)] = String(index < quantities.length);
  }
  return answers;
}

async function readApi(page, route, options = {}) {
  const { method = "GET" } = options;
  const result = await assistantApi(page, { route, ...options, validationFields: true });
  const path = route.replace(/\b[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/giu, "{id}");
  const fields = result.fields?.length ? " · campos: " + result.fields.join(", ") : "";
  assert.equal(result.status, options.method === "POST" && options.key ? 201 : 200,
    method + " " + path + " devolvió " + result.status + (result.code ? " · " + result.code : "") + fields);
  return result.body;
}

async function seedCatalog(page) {
  const name = "Materiales del pedido";
  const created = await readApi(page, catalogsApi, {
    method: "POST", key: randomUUID(), body: { name, source: "Manual",
      items: products.map(({ name: text, code }, index) => ({ localId: "product-" + index, text, code, isActive: true })),
      fields: [{ localId: "price", name: priceName, type: "DecimalNumber", required: false, unique: false }],
    },
  });
  const { catalog } = created;
  const price = catalog.fields.find(({ name: fieldName }) => fieldName === priceName);
  assert.ok(price, "El catálogo tiene identidad para Precio.");
  const listed = await readApi(page, catalogsApi + "/" + catalog.id + "/items");
  const items = products.map((product) => {
    const saved = listed.items.find((item) => item.code === product.code);
    assert.ok(saved, "La opción de catálogo está guardada.");
    return { itemId: saved.id, code: product.code, text: product.name, isActive: true, fields: { [price.id]: product.price } };
  });
  await readApi(page, catalogsApi + "/" + catalog.id, {
    method: "PUT", body: { name, isActive: true, version: catalog.version, items },
  });
  return { catalogId: catalog.id, priceId: price.id };
}

export async function seedOrder(page, { identity, form = order, ...options }) {
  const detail = await readApi(page, formsApi, { method: "POST", key: randomUUID(), body: {
    name: form.name, prefix: form.prefix, submitLabel: form.submitLabel, audience: form.audience,
    questions: orderQuestions({ ...identity, ...options }),
  } });
  assert.equal(detail.name, form.name);
  return detail;
}

function edgeLocator(page, phone, title) {
  return phone ? page.getByRole("dialog", { name: title, exact: true })
    : page.getByRole("group", { name: title, exact: true });
}
async function preview(page, phone) {
  if (phone) await page.getByRole("button", { name: previewTitle, exact: true }).click();
  const section = edgeLocator(page, phone, previewTitle);
  await section.waitFor();
  return section;
}
async function finishQuestion(page, form, phone) {
  if (phone) await page.getByRole("dialog", { name: "Editar pregunta", exact: true }).getByRole("button", { name: "Listo", exact: true }).click();
  await saveForm(page, form);
}
const edit = (page, label) => page.getByRole("button", { name: "Editar " + label, exact: true }).click();

export function condicionesCalculosLineasSteps(ctx, {
  scenario = "walkthrough-e19-" + ctx.width, customer = e19Phones[ctx.width],
} = {}) {
  const { page, platformPage, base, width, env } = ctx;
  const phone = width === 390;
  const state = { customer, identity: null, form: null, org: null, conversationId: null, sent: 0, numbers: [] };
  const saveReply = async (form, { minimum = 1, maximum = 3, items = products, sold = false, amount } = {}) => {
    await openChat(page, base, state.conversationId);
    await sendFormFromChat(page, state.conversationId, form.name, { phone });
    const flow = await deliverForm(state.org, ++state.sent);
    const questions = questionsByLabel(await formDetail(page, form.id));
    const offered = items.length ? offeredIds(flow, questions[order.product].fieldId, items.map(({ name }) => name)) : [];
    await answerForm(state.org, orderReply(questions, {
      offered, quantities: items.map(({ quantity }) => quantity), minimum, maximum, sold, amount,
    }), flow.index);
    await openChat(page, base, state.conversationId);
    const number = recordNumber(form.prefix, state.numbers.filter((saved) => saved.startsWith(form.prefix + "-")).length + 1);
    await chatLog(page).getByText("Guardada como " + number, { exact: true }).first().waitFor();
    const saved = await savedForm(page, state.conversationId, number);
    const lines = saved.byLabel[order.block];
    assert.equal(lines?.type, "Rows");
    if (items.length) {
      assert.equal(lines.value.length, items.length);
      for (const [offset, product] of items.entries()) assert.ok(lines.value[offset]?.startsWith(product.name));
      assert.equal(saved.values.find((value) => value.label === order.total)?.type, "Calculation");
    } else assert.equal(lines.value ?? null, null, "El bloque queda sin respuesta al elegir No en el mínimo cero.");
    state.numbers.push(number);
    return { number, saved };
  };
  return {
    capture: () => page,
    state: () => ({ ...state, numbers: [...state.numbers] }),
    reply: saveReply,
    condicion: async () => {
      if (ctx.login) await ctx.login(ctx.owner, "business", page);
      const { tenantId } = await sessionOf(page);
      const reason = "Recorrido de condiciones y bloques con un número de prueba.";
      for (const module of [formsModuleName, "WhatsApp"]) await enableModule(platformPage, base, tenantId, module, reason, ctx.operator);
      state.org = await env.whatsapp.begin(scenario, customer);
      assert.equal(typeof (await state.org("orgNumber", { tenantId })).numberId, "string");
      state.identity = await seedCatalog(page);
      state.form = await seedOrder(page, { identity: state.identity, assembleInEditor: true });
      await openForm(page, base, state.form);
      await edit(page, order.amount);
      const editor = phone ? page.getByRole("dialog", { name: "Editar pregunta", exact: true }) : page;
      await editor.getByRole("button", { name: "Agregar condición", exact: true }).click();
      await pick(page, editor, "Valor", "Sí");
      await finishQuestion(page, state.form, phone);
      const read = questionsByLabel(await formDetail(page, state.form.id));
      assert.deepEqual(read[order.amount].visibleIf, [{ fieldId: read[order.gate].fieldId, operator: "in", values: ["true"] }]);
      const view = await preview(page, phone);
      await view.getByRole("button", { name: "Sí", exact: true }).click();
      await view.getByText(order.amount, { exact: false }).first().waitFor();
      await view.getByRole("button", { name: "No", exact: true }).click();
      await view.getByText(order.amount, { exact: false }).first().waitFor({ state: "hidden" });
      await view.getByRole("button", { name: "Sí", exact: true }).click();
      await view.getByText(order.amount, { exact: false }).first().waitFor();
      return "La condición guardada conserva la identidad de la pregunta y cambia la vista previa entre Sí y No.";
    },
    bloque: async () => {
      const view = edgeLocator(page, phone, previewTitle);
      await view.getByRole("button", { name: "Continuar", exact: true }).click();
      await view.getByText("Productos · ítem 1", { exact: true }).waitFor();
      await view.getByText("¿Agregás otro ítem?", { exact: true }).waitFor();
      await view.getByText(order.quantity, { exact: false }).first().waitFor();
      await view.getByRole("group", { name: "¿Agregás otro ítem?", exact: true }).getByRole("button", { name: "No", exact: true }).click();
      await view.getByRole("button", { name: "Continuar", exact: true }).click();
      await view.getByText(order.remarks, { exact: false }).first().waitFor();
      if (phone) await page.keyboard.press("Escape");
      await edit(page, order.block);
      const editor = phone ? page.getByRole("dialog", { name: order.block, exact: true }) : page;
      const items = editor.getByRole("group", { name: "Ítems", exact: true });
      await items.waitFor();
      assert.equal(await items.getByRole("textbox", { name: "Mínimo" }).inputValue(), "1");
      assert.equal(await items.getByRole("textbox", { name: "Máximo" }).inputValue(), "3");
      return "Productos permite tres ítems. Con No, la vista previa continúa después del bloque.";
    },
    formula: async () => {
      if (phone) await page.keyboard.press("Escape");
      await edit(page, order.total);
      const editor = phone ? page.getByRole("dialog", { name: "Editar pregunta", exact: true }) : page;
      await editor.getByRole("button", { name: "Quitar pieza 1", exact: true }).click();
      await pick(page, editor, "Agregar dato", formsTexts.formEditor.calculation.rowSum);
      await pick(page, editor, formsTexts.formEditor.calculation.rowSum, "Suma de Productos · Importe");
      await editor.getByRole("checkbox", { name: "Es un monto", exact: true }).check();
      await pick(page, editor, "Moneda", /peso argentino|\bARS\b/iu);
      await finishQuestion(page, state.form, phone);
      const questions = questionsByLabel(await formDetail(page, state.form.id));
      assert.deepEqual(questions[order.total].calculation, {
        tokens: [{ kind: "rowSum", fieldId: questions[order.subtotal].fieldId }], currency: "ARS", decimals: 2,
      });
      const view = await preview(page, phone);
      assert.equal(await view.getByText(order.total, { exact: true }).count(), 0);
      if (phone) await page.keyboard.press("Escape");
      return "La suma de Importe quedó guardada en ARS y el cálculo no aparece como pregunta en el teléfono.";
    },
    chat: async () => {
      const published = await publishForm(page, state.form, 1);
      assert.ok(published.check.componentCount > 0, "Publicar verificó el Flow lógico.");
      await customerWrites(state.org, "Quiero hacer un pedido de materiales.");
      state.conversationId = (await conversationOf(page, customer)).id;
      await openChat(page, base, state.conversationId);
      await takeChat(page, state.conversationId, { phone });
      await saveReply(state.form);
      await chatLog(page).getByText(products[0].name, { exact: false }).first().waitFor();
      return "El webhook de prueba guardó los tres ítems, con sus productos y cantidades, y calculó el total.";
    },
    planilla: async () => {
      const { search } = await openRecords(page, base, state.form);
      const first = rowsByNumber(search.body)[state.numbers[0]];
      const questions = questionsByLabel(await formDetail(page, state.form.id));
      state.record = { id: first.id, submittedAtUtc: first.submittedAtUtc, questions,
        sheetTotal: money(first.values[questions[order.total].fieldId]) };
      assert.equal(first.values[questions[order.amount].fieldId].kind, "hidden");
      assert.equal(first.values[questions[order.block].fieldId].count, 3);
      await expectRows(page, [state.numbers[0]], { phone });
      await visibleFirst(page.getByText("3 ítems", { exact: true })).waitFor();
      await visibleFirst(page.getByText("No se mostró", { exact: true })).waitFor();
      return "La planilla distingue «No se mostró» y muestra «3 ítems».";
    },
    detalle: async () => {
      const { scope } = await openRecord(page, state.numbers[0], { phone, full: true });
      const detail = await readApi(page, `${formsApi}/${state.form.id}/records/${state.record.id}`);
      const { questions } = state.record;
      state.record.detailTotal = money(detail.values[questions[order.total].fieldId]);
      state.record.items = detail.values[questions[order.block].fieldId].rows.map(({ position, values }) => ({
        position,
        quantity: values[questions[order.quantity].fieldId]?.number ?? null,
        price: values[questions[order.product].fieldId]?.choices?.[0]?.fields
          ?.find(({ name }) => name === priceName)?.value ?? null,
        subtotal: money(values[questions[order.subtotal].fieldId]),
      }));
      await visibleFirst(scope.getByText(order.block, { exact: true })).waitFor();
      for (const { name } of products) await visibleFirst(scope.getByText(name, { exact: false })).waitFor();
      await visibleFirst(scope.getByText(order.total, { exact: true })).waitFor();
      assert.equal(await scope.getByText(order.amount, { exact: true }).filter({ visible: true }).count(), 0);
      return "El detalle conserva los productos en sus posiciones y totaliza sus importes, sin mostrar Monto.";
    },
    tablero: async () => {
      await openRecords(page, base, state.form);
      const dashboardPath = `${formsApi}/${state.form.id}/records/dashboard`;
      const [request, data] = await Promise.all([
        page.waitForRequest((pending) => pending.method() === "POST" && new URL(pending.url()).pathname === dashboardPath),
        openDashboard(page, state.form),
      ]);
      const total = data.numbers.find(({ label }) => label === order.total);
      const { submittedAtUtc, sheetTotal, detailTotal, items } = state.record;
      const bucketsTotal = total?.buckets.reduce((sum, bucket) => sum + Number(bucket.total), 0);
      const diagnostic = JSON.stringify({
        submittedAtUtc,
        sheetTotal,
        detailTotal,
        items,
        period: data.period,
        received: request.postDataJSON()?.filters?.received ?? null,
        receivedDays: data.buckets.filter(({ count }) => count > 0),
        dashboard: { total: data.total, sum: total?.sum, currency: total?.currency, bucketsTotal },
      });
      const expected = { amount: 110, currency: "ARS" };
      assert.deepEqual({
        sheet: sheetTotal, detail: detailTotal, dashboard: { amount: Number(total?.sum), currency: total?.currency },
      }, { sheet: expected, detail: expected, dashboard: expected }, diagnostic);
      assert.equal(bucketsTotal, expected.amount, diagnostic);
      await visibleFirst(page.getByRole("group", { name: order.total, exact: true })).waitFor();
      await visibleFirst(page.getByRole("region", { name: order.total + ", por día", exact: true })).waitFor();
      return "El tablero suma los tres importes en ARS y presenta el gráfico por período.";
    },
  };
}

export async function runCondicionesCalculosLineasJourney(ctx) {
  assert.ok(ctx.page && ctx.platformPage && ctx.base && ctx.env?.whatsapp, "E19 necesita la organización, Plataforma y el adaptador de prueba.");
  assert.ok([1440, 390].includes(ctx.width));
  const steps = condicionesCalculosLineasSteps(ctx);
  try {
    for (const { id, action } of condicionesCalculosLineasDefinitions) {
      await ctx.record(id, ctx.width, steps.capture, steps[action], (error) => "Ruta " + new URL(ctx.page.url()).pathname + ". " + error.name + ".");
    }
  } catch (error) {
    await signOutOwnerFromHome(ctx).catch(() => {});
    throw error;
  }
  await signOutOwnerFromHome(ctx);
}
