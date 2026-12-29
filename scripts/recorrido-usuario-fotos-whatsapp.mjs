// Recorrido privado del adjunto sin destino. El webhook y la bandeja usan la aplicación de Testing.
import assert from "node:assert/strict";
import { safeDiagnostic } from "./recorrido-diagnostico.mjs";
import { cargarWebApi } from "./recorrido-usuario-cargar-web.mjs";
import { requireSimulatedChannel } from "./recorrido-usuario-casos-asistente.mjs";
import { botOption } from "./recorrido-usuario-e11.mjs";
import { exchange, hoursReply, menuCustomer, prepareMenu, setHoursOption } from "./recorrido-usuario-menu-whatsapp.mjs";

const offer = "No pude asociar este archivo a un formulario. Elegí una opción para seguir.";
const noOptions = "No pude asociar este archivo a un formulario. Podés pedir hablar con una persona.";
const photo = { media: "orgInboundPhoto", mime: "image/png" };
const pdf = { media: "orgInboundUnknownDocument", mime: "application/pdf" };
const definition = (id, title, expected) => ({ id: `FOTOS-${id}`, recorrido: "fotos-whatsapp", title, expected });

export const photosWhatsAppJourney = Object.freeze({
  claves: ["fotos-whatsapp"],
  title: "Fotos y PDF sin formulario · Simulación local",
  manual: ["El envío real a WhatsApp queda fuera de esta prueba."],
  definitions: [
    definition("01", "Foto sin formulario", "La foto queda en el chat. Se ofrece Horarios sin abrir un formulario."),
    definition("02", "Elección repetida", "La misma elección genera una sola respuesta y conserva la atención automática."),
    definition("03", "PDF sin formulario", "El PDF de otro chat recibe la lista del número y permite elegir Horarios."),
    definition("04", "Número sin opciones", "Sin lista, el Asistente explica cómo pedir ayuda y no deriva por su cuenta."),
  ],
  run,
});

async function checkNoDocument(page) {
  const result = await cargarWebApi(page, "/api/organization/forms/documents/search",
    { method: "POST", body: { page: 1, pageSize: 10 } });
  assert.deepEqual(result.items, [], "Los adjuntos sin destino no se guardan como documentos de Formularios.");
}

// La API pagina desde el más reciente. Comparamos con las posiciones visibles, no solo con el transporte.
async function checkThread(log, items, [expected]) {
  const messages = items.filter((item) => item.kind !== "Event" && item.kind !== "Note").reverse();
  const [attachment, answer] = messages;
  const withChoice = expected === hoursReply;
  assert.deepEqual(messages.map((item) => item.direction), withChoice
    ? ["Inbound", "Outbound", "Inbound", "Outbound"] : ["Inbound", "Outbound"]);
  assert.ok(attachment.file, "El archivo llegó antes de la primera respuesta.");
  assert.equal(answer.text, withChoice ? offer : expected);
  if (withChoice) {
    assert.equal(messages[2].text, "Horarios");
    assert.equal(messages[3].text, hoursReply);
  }
  const file = attachment.file.mediaType === photo.mime
    ? log.getByRole("button", { name: `Ver ${attachment.file.name || "Foto"}`, exact: true })
    : log.getByText(/sin-clasificar-e25\.pdf/u);
  const entries = [file, ...messages.slice(1).map(({ text }) => log.getByText(text, { exact: true }))];
  const boxes = await Promise.all(entries.map((entry) => entry.boundingBox()));
  assert.ok(boxes.every(Boolean), "El archivo y todos los mensajes deben estar visibles.");
  console.info("Fotos · horas UTC y posiciones verticales", messages.map(({ createdAtUtc }, index) => [createdAtUtc, boxes[index].y]));
  assert.ok(boxes.every((box, index) => !index || box.y > boxes[index - 1].y),
    "El archivo y la elección deben verse antes de sus respectivas respuestas.");
}

async function run(ctx) {
  const { page, env, width, record } = ctx;
  const control = await requireSimulatedChannel(env.command, "Fotos");
  const step = (id, action) => record(`FOTOS-${id}`, width, () => page, action, (error) => safeDiagnostic(error.message));
  let tenantId;
  let first;
  let choice;
  await step("01", async () => {
    ({ tenantId, first } = await prepareMenu(ctx, control, true));
    const response = await exchange(ctx, first, photo, [offer], { list: ["Horarios"], checkThread });
    choice = botOption(response, "Horarios");
    await checkNoDocument(page);
    return "La foto quedó en el chat. Se recibió una sola lista con Horarios y no se creó ningún documento.";
  });
  await step("02", async () => {
    await exchange(ctx, first, choice, [hoursReply], { checkThread });
    assert.equal((await first.send("orgInbound", { reply: choice })).status, 200);
    await first.send("orgProcess");
    assert.equal((await first.send("orgDeliver")).delivered, 0, "El segundo toque no debe enviar otra respuesta.");
    return "Al repetir la selección con otro identificador de mensaje no se produjo un segundo envío.";
  });
  await step("03", async () => {
    const second = await menuCustomer(env, width, tenantId, 1, true);
    const response = await exchange(ctx, second, pdf, [offer], { list: ["Horarios"], checkThread });
    await exchange(ctx, second, botOption(response, "Horarios"), [hoursReply], { checkThread });
    await checkNoDocument(page);
    return "El PDF quedó en su chat. La opción del número respondió una vez y el Asistente siguió atendiendo.";
  });
  await step("04", async () => {
    await setHoursOption(page, first.numberId, false);
    const third = await menuCustomer(env, width, tenantId, 2, true);
    await exchange(ctx, third, photo, [noOptions], { checkThread });
    await checkNoDocument(page);
    return "Se explicó cómo pedir ayuda. No se envió una lista vacía ni se pasó a una persona.";
  });
}
