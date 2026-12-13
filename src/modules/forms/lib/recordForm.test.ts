import type { TFunction } from "i18next";
import { describe, expect, it } from "vitest";
import type { FormRecordDetailResponse } from "../api/types";
import { buildRecordZones, columnsForZoneWidth, isQuestionAnswered, packZoneRows, recordActivityEvents, recordAnsweredLine } from "./recordForm";

const qClient = "00000000-0000-4000-8000-000000000101";
const qDate = "00000000-0000-4000-8000-000000000102";
const qSale = "00000000-0000-4000-8000-000000000103";
const qAmount = "00000000-0000-4000-8000-000000000104";
const qSupplier = "00000000-0000-4000-8000-000000000105";
const qShortWide = "00000000-0000-4000-8000-000000000106";
const qNotes = "00000000-0000-4000-8000-000000000107";
const titleResult = "00000000-0000-4000-8000-000000000701";
const catCuit = "00000000-0000-4000-8000-000000000201";
const catTerms = "00000000-0000-4000-8000-000000000202";
const catUnsealed = "00000000-0000-4000-8000-000000000203";

const detailFixture: Pick<FormRecordDetailResponse, "questions" | "titles" | "values"> = {
  questions: [
    { fieldId: qClient, type: "ShortText", label: "Cliente", maxLength: 80, decimals: null, catalogFields: null },
    { fieldId: qDate, type: "Date", label: "Fecha de la visita", maxLength: null, decimals: null, catalogFields: null },
    { fieldId: qSale, type: "YesNo", label: "¿Se concretó la venta?", maxLength: null, decimals: null, catalogFields: null },
    { fieldId: qAmount, type: "Number", label: "Monto estimado", maxLength: null, decimals: 2, catalogFields: null },
    {
      fieldId: qSupplier,
      type: "Choice",
      label: "Proveedor",
      maxLength: null,
      decimals: null,
      catalogFields: [
        { id: catCuit, key: "cuit", name: "CUIT" },
        { id: catTerms, key: "plazo", name: "Plazo de pago" },
        { id: catUnsealed, key: "rubro", name: "Rubro" },
      ],
    },
    { fieldId: qShortWide, type: "ShortText", label: "Dirección completa", maxLength: 120, decimals: null, catalogFields: null },
    { fieldId: qNotes, type: "LongText", label: "Observaciones", maxLength: null, decimals: null, catalogFields: null },
  ],
  titles: [{ titleId: titleResult, text: "Resultado de la visita", start: 2 }],
  values: {
    [qClient]: { kind: "text", text: "Ferretería Rosales" },
    [qDate]: { kind: "date", date: "2026-10-13" },
    [qSale]: { kind: "bool", bool: false },
    [qAmount]: null,
    [qSupplier]: {
      kind: "choices",
      choices: [
        {
          id: "00000000-0000-4000-8000-000000000601",
          label: "Aceros Rosario",
          code: "ACE",
          detail: "Mayorista",
          value: null,
          catalogName: "Proveedores",
          fields: [
            { key: "cuit", name: "CUIT", type: "Text", value: "30-70988123-4", text: null },
            { key: "plazo", name: "Plazo de pago", type: "Text", value: "30 días", text: null },
          ],
        },
      ],
    },
    [qShortWide]: { kind: "text", text: "Av. Pellegrini 1450" },
    [qNotes]: { kind: "text", text: "Cambiar el compresor." },
  },
};

describe("recordForm · forma de solo lectura (263, 266 y 269)", () => {
  it("omite lo oculto y reserva el renglón entero para el bloque sin sumar sus ítems al conteo del título", () => {
    const block = { fieldId: "block", type: "Rows", label: "Productos" } as const;
    const detail = {
      questions: [detailFixture.questions[0]!, block, { ...detailFixture.questions[3]!, rowsOf: block.fieldId },
        detailFixture.questions[1]!, detailFixture.questions[2]!],
      titles: [{ ...detailFixture.titles[0]!, start: 2 }],
      values: { ...detailFixture.values, [qDate]: { kind: "hidden" as const }, block: { kind: "rows" as const, count: 1, rows: [
        { position: 0, values: { [qAmount]: { kind: "money" as const, amount: 125, currency: "ARS" } } },
      ] } },
    };
    const zones = buildRecordZones(detail, "Datos", "Fotos y documentos");
    expect(zones[0]).toMatchObject({ totalCount: 2, answeredCount: 2 });
    const blockItem = zones[0]?.groups[1]?.items[0];
    expect(blockItem).toMatchObject({ kind: "rows", fullRow: true, questions: [{ fieldId: qAmount }] });
    expect(zones[1]).toMatchObject({ totalCount: 1, answeredCount: 1 });
    expect(isQuestionAnswered({ kind: "hidden" })).toBe(false);
  });

  it("lleva las preguntas de archivo al final y cuenta únicamente las que tienen archivos", () => {
    const photo = { fieldId: "photo", type: "Photo", label: "Fotos de la visita" } as const;
    const document = { fieldId: "doc", type: "Document", label: "Remito firmado" } as const;
    const photoValue = { kind: "files", files: [
      { id: "file", fieldId: photo.fieldId, name: "visita.jpg", kind: "Image", mediaType: "image/jpeg", size: 10, hasThumbnail: true },
    ] } as const;
    const zones = buildRecordZones({
      questions: [photo, ...detailFixture.questions, document],
      titles: [{ ...detailFixture.titles[0]!, start: 3 }],
      values: { ...detailFixture.values, [photo.fieldId]: { ...photoValue, files: [...photoValue.files] } },
    }, "Datos", "Fotos y documentos");

    expect(zones.map((zone) => zone.title)).toEqual(["Datos", "Resultado de la visita", "Fotos y documentos"]);
    const files = zones.at(-1);
    expect(files).toMatchObject({ answeredCount: 1, totalCount: 2 });
    expect(packZoneRows(files?.groups ?? [], 3).map((row) => row.map((item) => item.label)))
      .toEqual([["Fotos de la visita"], ["Remito firmado"]]);
    expect(isQuestionAnswered({ kind: "files", files: [] })).toBe(false);
  });

  it("calcula 3 columnas desde 46 rem, 2 desde 30 rem y 1 por debajo según el ancho de la zona", () => {
    expect(columnsForZoneWidth(736, 16)).toBe(3); // 46 rem exactos
    expect(columnsForZoneWidth(552, 12)).toBe(3); // 46 rem con raíz al 75 % (12 px)
    expect(columnsForZoneWidth(480, 16)).toBe(2); // 30 rem exactos
    expect(columnsForZoneWidth(390, 12)).toBe(2); // 32,5 rem dentro del panel lateral
    expect(columnsForZoneWidth(479, 16)).toBe(1); // debajo de 30 rem
  });

  it("arma «Datos» antes del primer título, cuenta «N de M respondidas» (0 y false cuentan) y omite campos de catálogo no sellados", () => {
    const zones = buildRecordZones(detailFixture, "Datos", "Fotos y documentos");
    expect(zones).toHaveLength(2);
    expect(zones[0]?.title).toBe("Datos");
    expect(zones[0]?.answeredCount).toBe(2);
    expect(zones[0]?.totalCount).toBe(2);

    const second = zones[1]!;
    expect(second.title).toBe("Resultado de la visita");
    // 5 preguntas: qSale (false -> respondida), qAmount (null -> vacía), qSupplier, qShortWide, qNotes = 4 de 5.
    expect(second.answeredCount).toBe(4);
    expect(second.totalCount).toBe(5);

    const supplierGroup = second.groups[2]!;
    expect(supplierGroup.items.map((item) => item.label)).toEqual([
      "Proveedor",
      "Proveedor · CUIT",
      "Proveedor · Plazo de pago",
    ]);
  });

  it("mantiene una pregunta en el mismo renglón que sus datos sellados si entran juntos, o empieza otro sin reordenar al autor", () => {
    const zones = buildRecordZones(detailFixture, "Datos", "Fotos y documentos");
    const second = zones[1]!;

    // Con 3 columnas: [¿Se concretó?, Monto] quedan en el renglón 1 porque Proveedor + 2 campos (3 ítems) no entra en el lugar libre;
    // [Proveedor, Proveedor · CUIT, Proveedor · Plazo de pago] van juntos en el renglón 2; y los textos anchos ocupan renglón entero.
    const rows3 = packZoneRows(second.groups, 3);
    expect(rows3.map((row) => row.map((item) => item.label))).toEqual([
      ["¿Se concretó la venta?", "Monto estimado"],
      ["Proveedor", "Proveedor · CUIT", "Proveedor · Plazo de pago"],
      ["Dirección completa"],
      ["Observaciones"],
    ]);

    // Con 2 columnas: [¿Se concretó?, Monto], luego [Proveedor, Proveedor · CUIT], luego [Proveedor · Plazo de pago], luego los de renglón entero.
    const rows2 = packZoneRows(second.groups, 2);
    expect(rows2.map((row) => row.map((item) => item.label))).toEqual([
      ["¿Se concretó la venta?", "Monto estimado"],
      ["Proveedor", "Proveedor · CUIT"],
      ["Proveedor · Plazo de pago"],
      ["Dirección completa"],
      ["Observaciones"],
    ]);

    // Con 1 columna: cada ítem en su propio renglón, respetando el orden exacto del autor.
    const rows1 = packZoneRows(second.groups, 1);
    expect(rows1.map((row) => row.map((item) => item.label))).toEqual([
      ["¿Se concretó la venta?"],
      ["Monto estimado"],
      ["Proveedor"],
      ["Proveedor · CUIT"],
      ["Proveedor · Plazo de pago"],
      ["Dirección completa"],
      ["Observaciones"],
    ]);
  });
});

it("nombra App en la actividad y dice quién cargó la respuesta", () => {
  const translate = ((key: string) => key) as TFunction;
  const atUtc = "2026-12-11T12:00:00Z";
  expect(recordActivityEvents({
    channel: "web", submittedAtUtc: atUtc, respondent: { kind: "Member", name: "Tomás" },
    enteredBy: { name: "Lucía", atUtc },
  }, translate)).toEqual([{ key: "answered", channel: "forms:records.channels.App",
    what: "forms:recordDetail.activity.entered", who: "Lucía", atUtc }]);
});

it("muestra la procedencia y el revisor que pasó la respuesta desde un documento", () => {
  const translate = ((key: string) => key) as TFunction;
  const atUtc = "2026-12-11T12:00:00Z";
  const sourceDocument = { id: "doc", fileName: "comprobante.pdf", reviewedBy: "Lucía" };
  const activities = recordActivityEvents({
    channel: "web", submittedAtUtc: atUtc, respondent: { kind: "Member", name: "Tomás" }, sourceDocument,
  }, translate);
  expect(activities).toContainEqual({ key: "passedFromDocument", channel: "forms:records.channels.App",
    what: "forms:recordDetail.activity.passedFromDocument", who: "Lucía", atUtc, detail: "comprobante.pdf" });
  expect(activities.some((event) => event.key === "answered")).toBe(false);
});

it("atribuye la carga automática a WhatsApp y conserva el enlace al documento", () => {
  const translate = ((key: string) => key) as TFunction;
  const atUtc = "2026-12-11T12:00:00Z";
  const detail = {
    channel: "whatsapp", submittedAtUtc: atUtc, respondent: { kind: "Member" as const, name: "Tomás" },
    sourceDocument: { id: "doc", fileName: "captura.jpg", autoLoadedAtUtc: "2026-12-11T12:01:00Z" },
  };
  expect(recordActivityEvents(detail, translate)).toEqual([{
    key: "automaticallyLoaded", channel: "forms:records.channels.WhatsApp",
    what: "forms:recordDetail.activity.automaticallyLoaded", who: null, atUtc: "2026-12-11T12:01:00Z", detail: "captura.jpg",
  }]);
  const format = { formatDateTime: (value: string) => value };
  expect(recordAnsweredLine(detail, translate, format)).toBe("forms:recordDetail.sentByRespondent");
  const oldDetail = { ...detail, sourceDocument: { id: "doc", fileName: "captura.jpg" } };
  expect(recordAnsweredLine(oldDetail, translate, format)).toBe("forms:recordDetail.answeredBy");
  expect(recordActivityEvents(oldDetail, translate)).toEqual([{
    key: "answered", channel: "forms:records.channels.WhatsApp",
    what: "forms:recordDetail.activity.answered", who: "Tomás", atUtc,
  }]);
});

it.each(["locationReceived", "locationSkipped"] as const)("agrega el pedido y su desenlace %s antes de la respuesta", (event) => {
  const translate = ((key: string) => key) as TFunction;
  const events = recordActivityEvents({
    channel: "whatsapp", submittedAtUtc: "2026-12-11T12:00:00Z", respondent: { kind: "Member", name: "Tomás" },
    formName: "Visita", locationRequested: "2026-12-11T11:00:00Z", [event]: "2026-12-11T11:30:00Z",
  }, translate);
  expect(events.map(({ key }) => key)).toEqual(["locationRequested", event, "answered"]);
  expect(events[0]).toMatchObject({ who: null, detail: "forms:recordDetail.activity.locationMessage" });
  expect(events[1]).toMatchObject({ who: "Tomás" });
});
