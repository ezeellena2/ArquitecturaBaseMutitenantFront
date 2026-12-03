import { describe, expect, it } from "vitest";
import { ApiError } from "@/shared/api/ApiError";
import {
  catalogErrorField,
  catalogFieldErrors,
  catalogFieldInUse,
  catalogInvalidRows,
  formErrorField,
  formFieldErrors,
  formPublicationInProgressId,
  formPublicationIssues,
  isCatalogConflict,
  isFormConflict,
} from "./errors";

const rejected = (code: string, status = 409, errors?: Record<string, string[]>) => new ApiError(status, { status, code, detail: "Texto del back.", traceId: "t", errors });

describe("isCatalogConflict", () => {
  // Solo el 409 común pone el editor en conflicto (lado a lado, 138); los demás 409 dicen lo suyo donde van.
  it("marca conflicto solo con General.ConcurrencyConflict", () => {
    expect(isCatalogConflict(rejected("General.ConcurrencyConflict", 409, { version: ["Otra persona cambió esto."] }))).toBe(true);
  });

  it.each([
    "Forms.Catalog.WrongSource", "Forms.Catalog.TooManyItems", "Forms.Catalog.ItemInUse", "Forms.Catalog.MoveOutOfRange", "Forms.Catalog.Inactive",
    "Forms.CatalogImport.FileChanged", "Forms.CatalogImport.Busy", "Request.InProgress", "Forms.Catalog.SourceInUse",
  ])("el 409 %s no es un conflicto", (code) => {
    expect(isCatalogConflict(rejected(code))).toBe(false);
  });

  it("lo que no es del back no es un conflicto", () => {
    expect(isCatalogConflict(new Error("bug"))).toBe(false);
    expect(isCatalogConflict(ApiError.network())).toBe(false);
  });
});

describe("catalogErrorField", () => {
  // «Errores y sus textos» de la spec: cada código con su campo.
  it.each([
    ["Forms.Catalog.ItemNotFound", "row", 404],
    ["Forms.Catalog.ItemInUse", "row", 409],
    ["Forms.Catalog.DuplicateCode", "code", 400],
    ["Forms.Catalog.ValueRequired", "value", 400],
    ["Forms.Catalog.ValueInvalid", "value", 400],
    ["Forms.Catalog.ItemTextTooLong", "text", 400],
    ["Forms.Catalog.ItemDetailTooLong", "detail", 400],
    ["Forms.Catalog.FiltersInvalid", "condition", 400],
    ["Forms.Catalog.SampleRequired", "sample", 400],
    ["Forms.Catalog.SampleMemberNotFound", "sample", 400],
    ["Forms.Catalog.SampleContactNotFound", "sample", 400],
    ["Forms.CatalogImport.FileInvalid", "file", 400],
    // E13: la lista de campos, un campo del modal, el valor de un campo en una opción y «En WhatsApp».
    ["Forms.Catalog.TooManyFields", "fields", 400],
    ["Forms.Catalog.FieldKeyDuplicate", "field", 400],
    ["Forms.Catalog.FieldInvalid", "field", 400],
    ["Forms.Catalog.FieldRemovalNotConfirmed", "field", 400],
    ["Forms.Catalog.FieldTypeNotConvertible", "field", 400],
    ["Forms.Catalog.FieldValuesIncompatible", "field", 400],
    ["Forms.Catalog.FieldValuesMissing", "field", 400],
    ["Forms.Catalog.FieldValueInvalid", "fieldValue", 400],
    ["Forms.Catalog.FieldValueRequired", "fieldValue", 400],
    ["Forms.Catalog.FieldValueDuplicate", "fieldValue", 400],
    ["Forms.Catalog.PresentationInvalid", "presentation", 400],
  ] as const)("%s va en %s", (code, field, status) => {
    expect(catalogErrorField(rejected(code, status))).toBe(field);
  });

  it("lo que va en la franja no tiene campo", () => {
    for (const code of ["General.ConcurrencyConflict", "Forms.Catalog.Inactive", "Forms.Catalog.WrongSource", "Forms.Catalog.TooManyItems", "Forms.Catalog.MoveOutOfRange",
      "Forms.CatalogImport.ConfirmationRequired", "Forms.CatalogImport.Busy", "Forms.CatalogImport.FileChanged", "Forms.CatalogImport.TooManyAtOnce",
      "Forms.Catalog.SourceInUse"]) {
      expect(catalogErrorField(rejected(code)), code).toBeNull();
    }
    expect(catalogErrorField(new Error("bug"))).toBeNull();
  });
});

describe("catalogFieldErrors", () => {
  // El índice es el de la lista que se mandó (`items`, `deleteItems`, `moves` o `conditions`), no el de la tabla.
  it("lee la lista, el índice y la columna de cada clave, con el texto del back", () => {
    const error = rejected("Validation.Failed", 400, {
      "items[3].code": ["Ya está en la opción 2."], "deleteItems[0]": ["Esa opción no es de este catálogo."], "moves[1]": ["Esa opción no es de este catálogo."],
      "conditions[2]": ["Revisá esta condición."], sampleMemberId: ["Elegí una persona."], name: ["Escribí el nombre."], file: [],
    });
    expect(catalogFieldErrors(error)).toEqual([
      { list: "items", index: 3, field: "code", message: "Ya está en la opción 2." },
      { list: "deleteItems", index: 0, field: "row", message: "Esa opción no es de este catálogo." },
      { list: "moves", index: 1, field: "row", message: "Esa opción no es de este catálogo." },
      { list: "conditions", index: 2, field: "condition", message: "Revisá esta condición." },
      { list: null, index: null, field: "sample", message: "Elegí una persona." },
      { list: null, index: null, field: "name", message: "Escribí el nombre." },
    ]);
  });

  // Desde la B3 el back nombra los campos con puntos, como manda validacion.md y como los arma FluentValidation.
  it("lee igual las claves con puntos: items.3.code, deleteItems.0, moves.1 y conditions.2", () => {
    const error = rejected("Validation.Failed", 400, {
      "items.3.code": ["Ya está en la opción 2."], "items.4": ["Está repetido en el pedido."], "deleteItems.0": ["Esa opción no es de este catálogo."],
      "moves.1": ["Esa opción no es de este catálogo."], "conditions.2": ["Revisá esta condición."],
    });
    expect(catalogFieldErrors(error)).toEqual([
      { list: "items", index: 3, field: "code", message: "Ya está en la opción 2." },
      { list: "items", index: 4, field: "row", message: "Está repetido en el pedido." },
      { list: "deleteItems", index: 0, field: "row", message: "Esa opción no es de este catálogo." },
      { list: "moves", index: 1, field: "row", message: "Esa opción no es de este catálogo." },
      { list: "conditions", index: 2, field: "condition", message: "Revisá esta condición." },
    ]);
  });

  // E13: `fields` (el tope), `fields.{i}` con su parte (`key`, `type`, `required`…), `items.{i}.fields.{id del campo}` y
  // `presentation`. El índice de `fields` es el de la lista de campos que se mandó.
  it("lee los campos, su parte, el valor de un campo en una opción y la presentación", () => {
    const field = "0b6f3c5e-8a1d-4f2b-9c3e-5d7a1b2c3d4e";
    const error = rejected("Validation.Failed", 400, {
      fields: ["Llegó a 20 campos, el máximo de un catálogo."], "fields.1.key": ["Ya la usa «CUIT»."], "fields[2]": ["Revisá el tipo, las reglas o el catálogo de este campo."],
      "fields.0.type": ["1.097 opciones tienen un valor que no es un número entero."], "fields.3.required": ["2 opciones activas no tienen valor."],
      [`items.4.fields.${field}`]: ["Ya lo tiene la opción 2."], [`items[5].fields.${field}`]: ["Completá este dato."], presentation: ["Revisá qué va en el título y en la descripción."],
      "presentation.title": ["Revisá qué va en el título y en la descripción."],
      "sort.column": ["Ese campo ya no está activo."],
      sort: ["No se puede combinar el orden con borrados."],
    });
    expect(catalogFieldErrors(error)).toEqual([
      { list: null, index: null, field: "fields", message: "Llegó a 20 campos, el máximo de un catálogo." },
      { list: "fields", index: 1, field: "field", part: "key", message: "Ya la usa «CUIT»." },
      { list: "fields", index: 2, field: "field", message: "Revisá el tipo, las reglas o el catálogo de este campo." },
      { list: "fields", index: 0, field: "field", part: "type", message: "1.097 opciones tienen un valor que no es un número entero." },
      { list: "fields", index: 3, field: "field", part: "required", message: "2 opciones activas no tienen valor." },
      { list: "items", index: 4, field: "fieldValue", fieldId: field, message: "Ya lo tiene la opción 2." },
      { list: "items", index: 5, field: "fieldValue", fieldId: field, message: "Completá este dato." },
      { list: null, index: null, field: "presentation", message: "Revisá qué va en el título y en la descripción." },
      { list: null, index: null, field: "presentation", message: "Revisá qué va en el título y en la descripción." },
      { list: null, index: null, field: "sort", message: "Ese campo ya no está activo." },
      { list: null, index: null, field: "sort", message: "No se puede combinar el orden con borrados." },
    ]);
    // Sin la parte, no hay `part`; sin el campo, no hay `fieldId`.
    expect(catalogFieldErrors(error)[2]).not.toHaveProperty("part");
    expect(catalogFieldErrors(error)[0]).not.toHaveProperty("fieldId");
  });

  // `FiltersInvalid` con la clave `sort` es el orden de los filtros de un catálogo de Miembros o Clientes: no hay franja del orden
  // pendiente donde mostrarlo, así que va en la franja de la página, como `detail` y `sourceVersion` (KAN-171).
  it("el orden de los filtros (FiltersInvalid en sort) no va a la franja del orden de las opciones", () => {
    const filters = rejected("Forms.Catalog.FiltersInvalid", 400, { sort: ["Revisá esta condición."], detail: ["Revisá esta condición."] });
    expect(catalogFieldErrors(filters)).toEqual([]);
    const manual = rejected("Validation.Failed", 400, { sort: ["No se puede combinar el orden con borrados."], "sort.descending": ["Completá este dato."] });
    expect(catalogFieldErrors(manual).map((item) => item.field)).toEqual(["sort", "sort"]);
  });

  it("sin errores por campo, o con una clave que el editor no tiene, no devuelve nada de eso", () => {
    expect(catalogFieldErrors(rejected("Forms.Catalog.TooManyItems"))).toEqual([]);
    expect(catalogFieldErrors(rejected("Validation.Failed", 400, { "items[x].code": ["?"], other: ["?"] }))).toEqual([]);
    expect(catalogFieldErrors(new Error("bug"))).toEqual([]);
  });
});

// E13: cambiar el tipo o una regla de un campo con valores que no la cumplen trae `invalidCount` y hasta 50 `invalidRows`.
describe("catalogInvalidRows", () => {
  const row = { position: 3, itemId: "1c7e4d6f-9b2e-4a3c-8d4f-6e8b2c3d4e5f", text: "Norte", reason: "invalid" } as const;

  it("lee la cantidad y las filas, con su posición, la opción, el texto y el motivo", () => {
    const error = new ApiError(400, { status: 400, code: "Forms.Catalog.FieldTypeNotConvertible", traceId: "t", invalidCount: 1097, invalidRows: [row] });
    expect(catalogInvalidRows(error)).toEqual({ count: 1097, rows: [row] });
  });

  it("sin filas, o con otro error, no hay nada que mostrar", () => {
    expect(catalogInvalidRows(rejected("Forms.Catalog.FieldValuesMissing", 400))).toBeNull();
    expect(catalogInvalidRows(new ApiError(400, { status: 400, code: "Forms.Catalog.FieldValuesIncompatible", traceId: "t", invalidCount: null, invalidRows: null }))).toBeNull();
    expect(catalogInvalidRows(new Error("bug"))).toBeNull();
  });

  it("sin la cantidad, cuenta las filas que llegaron", () => {
    const error = new ApiError(400, { status: 400, code: "Forms.Catalog.FieldValuesIncompatible", traceId: "t", invalidRows: [row, { ...row, position: 4, reason: "range" }] });
    expect(catalogInvalidRows(error)?.count).toBe(2);
  });
});

describe("Errores de formularios y «Lo usan» (E14 · F1)", () => {
  it("FieldInUse va al campo del modal, no es conflicto de concurrencia y expone uses y forms (o null sin forms.read)", () => {
    const usage = {
      formId: "00000000-0000-4000-8000-000000000010", formName: "Visita a cliente",
      fieldId: "00000000-0000-4000-8000-000000000011", questionLabel: "Proveedor", version: "Active",
    } as const;
    const withRead = new ApiError(409, {
      status: 409, code: "Forms.Catalog.FieldInUse", traceId: "t",
      errors: { "fields.0": ["Un formulario usa este campo."] }, uses: ["presentation"], forms: [usage],
    });
    const withoutRead = new ApiError(409, {
      status: 409, code: "Forms.Catalog.FieldInUse", traceId: "t",
      errors: { "fields.0": ["Un formulario usa este campo."] }, uses: ["presentation"], forms: null,
    });
    expect(isCatalogConflict(withRead)).toBe(false);
    expect(catalogErrorField(withRead)).toBe("field");
    expect(catalogFieldInUse(withRead)).toEqual({ uses: ["presentation"], forms: [usage] });
    expect(catalogFieldInUse(withoutRead)).toEqual({ uses: ["presentation"], forms: null });
    expect(catalogFieldInUse(rejected("Forms.Catalog.FieldInvalid", 400))).toBeNull();
    expect(catalogFieldInUse(new Error("bug"))).toBeNull();
  });

  it("isFormConflict marca conflicto solo con General.ConcurrencyConflict", () => {
    expect(isFormConflict(rejected("General.ConcurrencyConflict"))).toBe(true);
    for (const code of [
      "Forms.Definition.PrefixTaken", "Forms.Definition.PrefixLocked", "Forms.Publication.InProgress",
      "Forms.Publication.NothingToPublish", "Forms.Publication.DraftChanged", "Forms.Publication.NotResolvable",
      "Forms.Publication.NotDiscardable", "Request.InProgress",
    ]) {
      expect(isFormConflict(rejected(code)), code).toBe(false);
    }
    expect(isFormConflict(new Error("bug"))).toBe(false);
  });

  it("formErrorField ubica cada código de rechazo en su lugar del editor y deja en null los de la franja o la banda", () => {
    for (const [code, field, status] of [
      ["Forms.Definition.PrefixTaken", "prefix", 409],
      ["Forms.Definition.PrefixLocked", "prefix", 409],
      ["Forms.Definition.PrefixInvalid", "prefix", 400],
      ["Forms.Draft.TooManyQuestions", "questions", 400],
      ["Forms.Draft.QuestionInvalid", "question", 400],
      ["Forms.Draft.TooManyOptions", "options", 400],
      ["Forms.Draft.CatalogUnavailable", "catalog", 400],
      ["Forms.Draft.CatalogTooLarge", "catalog", 400],
      ["Forms.Draft.CatalogPresentationInvalid", "presentation", 400],
    ] as const) {
      expect(formErrorField(rejected(code, status)), code).toBe(field);
    }
    for (const code of [
      "General.ConcurrencyConflict", "Forms.Publication.InProgress", "Forms.Publication.NothingToPublish",
      "Forms.Publication.DraftChanged", "Forms.Publication.ChannelUnavailable", "Forms.Publication.NotResolvable",
      "Forms.Publication.NotDiscardable", "Forms.Meta.TooManyCalls", "Forms.Preview.NotAvailable",
    ]) {
      expect(formErrorField(rejected(code)), code).toBeNull();
    }
    expect(formErrorField(new Error("bug"))).toBeNull();
  });

  it("formFieldErrors lee claves planas y listas questions/titles con puntos o corchetes", () => {
    const error = rejected("Forms.Publication.Incomplete", 400, {
      name: ["Escribí el nombre."],
      prefix: ["Otro formulario ya usa ese prefijo."],
      audience: ["Elegí para quién es."],
      submitLabel: ["Escribí el texto del botón."],
      questions: ["Hasta 40 preguntas."],
      "questions.0": ["Revisá esta pregunta."],
      "questions.1.label": ["Escribí la pregunta."],
      "questions[2].catalogId": ["Este catálogo no se puede usar."],
      "questions.3.presentation.title": ["Una opción queda vacía o no entra."],
      "questions.4.options": ["Hasta 50 opciones."],
      "questions.5.options.1.label": ["Escribí la opción."],
      "questions[6].options[0]": ["Escribí la opción."],
      "titles.0.text": ["Escribí el título."],
      "titles[1]": ["No tiene preguntas debajo."],
      unknown: ["Ignorado"],
      empty: [],
    });

    expect(formFieldErrors(error)).toEqual([
      { list: null, index: null, field: "name", message: "Escribí el nombre." },
      { list: null, index: null, field: "prefix", message: "Otro formulario ya usa ese prefijo." },
      { list: null, index: null, field: "audience", message: "Elegí para quién es." },
      { list: null, index: null, field: "submitLabel", message: "Escribí el texto del botón." },
      { list: null, index: null, field: "questions", message: "Hasta 40 preguntas." },
      { list: "questions", index: 0, field: "question", message: "Revisá esta pregunta." },
      { list: "questions", index: 1, field: "question", part: "label", message: "Escribí la pregunta." },
      { list: "questions", index: 2, field: "catalog", message: "Este catálogo no se puede usar." },
      { list: "questions", index: 3, field: "presentation", part: "title", message: "Una opción queda vacía o no entra." },
      { list: "questions", index: 4, field: "options", message: "Hasta 50 opciones." },
      { list: "questions", index: 5, field: "option", optionIndex: 1, message: "Escribí la opción." },
      { list: "questions", index: 6, field: "option", optionIndex: 0, message: "Escribí la opción." },
      { list: "titles", index: 0, field: "title", part: "text", message: "Escribí el título." },
      { list: "titles", index: 1, field: "title", message: "No tiene preguntas debajo." },
    ]);
    expect(formFieldErrors(new Error("bug"))).toEqual([]);
  });

  it("lee publicationId en InProgress e issues en ChannelIssues", () => {
    const pubId = "00000000-0000-4000-8000-000000000099";
    const inProgress = new ApiError(409, { status: 409, code: "Forms.Publication.InProgress", traceId: "t", publicationId: pubId });
    expect(formPublicationInProgressId(inProgress)).toBe(pubId);
    expect(formPublicationInProgressId(rejected("Forms.Publication.DraftChanged"))).toBeNull();
    expect(formPublicationInProgressId(new Error("bug"))).toBeNull();

    const issue = {
      fieldId: "00000000-0000-4000-8000-000000000011", titleId: null, choiceId: null,
      path: "questions.0.label", code: "WhatsApp.Flow.TextTooLong", limit: 20, length: 24,
    };
    const channelIssues = new ApiError(400, { status: 400, code: "Forms.Publication.ChannelIssues", traceId: "t", issues: [issue] });
    expect(formPublicationIssues(channelIssues)).toEqual([issue]);
    expect(formPublicationIssues(new ApiError(400, { status: 400, code: "Forms.Publication.ChannelIssues", traceId: "t", issues: [] }))).toBeNull();
    expect(formPublicationIssues(new Error("bug"))).toBeNull();
  });
});
