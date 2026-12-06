import type { AssistantActionContractField, AssistantActionKey, AssistantProposalValues } from "@/shared/assistant-actions";
import type { FormMemberPersonDataResponse, FormPersonDataRow, FormPersonDataType } from "../api/types";
import { personDataLimits, personDataTypes } from "./personData";

// «Agregar dato» y «Editar dato» que propone el asistente (B13, spec 16 «Acciones del asistente»): se confirman en el diálogo
// del dato, en «Datos de las personas», con lo propuesto cargado y sin guardar. Los campos son los que publica B13 en
// assistant-actions.json: name, dataKey (la clave: un campo `key` lo frena AssistantActionDeclarationTests), type (Text o
// Catalog), catalog (el catálogo a mano, que depende del tipo) y, al editar, isActive. La clave no cambia al editar.

/**
 * Hasta que B13 publique sus acciones en assistant-actions.json y `npm run contracts` las traiga, su clave no está en la unión
 * de los tipos generados. Sin publicar, `useAssistantProposal` no abre ninguna propuesta de ellas: la pantalla es la de siempre.
 */
const unpublishedKey = (key: string) => key as AssistantActionKey;

export const personDataCreateAction = unpublishedKey("formpersondata.create@1");
export const personDataEditAction = unpublishedKey("formpersondata.edit@1");
export const memberDataEditAction = unpublishedKey("formpersondata.values.edit@1");

/** Lo propuesto, con la forma del diálogo del dato. */
export interface ProposedPersonData {
  readonly name: string;
  /** Solo al crear: la clave no cambia. */
  readonly key: string;
  readonly type: FormPersonDataType;
  readonly catalog: { readonly id: string; readonly name: string } | null;
  readonly isActive: boolean;
}

const textOf = (value: unknown) => (typeof value === "string" ? value : undefined);

/**
 * Lo propuesto (ya aplicado sobre el dato al editar) como lo muestra el diálogo, o `undefined` si algo no entra: sin nombre, o
 * con un tipo que no es Texto ni De un catálogo. Uno de texto no lleva catálogo; uno de catálogo sin catálogo abre igual, y el
 * diálogo pide elegirlo como siempre.
 */
export function toProposedPersonData(values: AssistantProposalValues): ProposedPersonData | undefined {
  const { name, dataKey, type, catalog, isActive } = values.fields;
  const proposedName = textOf(name?.value);
  const proposedType = personDataTypes.find((item) => item === type?.value);
  if (proposedName === undefined || proposedType === undefined) return undefined;
  const catalogId = textOf(catalog?.value);
  return {
    name: proposedName,
    key: textOf(dataKey?.value) ?? "",
    type: proposedType,
    catalog: proposedType === "Catalog" && catalogId ? { id: catalogId, name: catalog?.label ?? "" } : null,
    isActive: typeof isActive?.value === "boolean" ? isActive.value : true,
  };
}

/** El dato como lo leyó la pantalla, con la forma de la propuesta: sobre esto se aplica lo propuesto al editar. */
export function personDataProposalBase(row: FormPersonDataRow, typeLabel: (type: FormPersonDataType) => string): AssistantProposalValues {
  return {
    fields: {
      name: { value: row.name },
      type: { value: row.type, label: typeLabel(row.type) },
      catalog: row.catalogId ? { value: row.catalogId, label: row.catalogName ?? "" } : { value: null },
      isActive: { value: row.isActive },
    },
    lists: {},
    rows: {},
  };
}

// «Cargar los datos de una persona» (formpersondata.values.edit@1): lo armado como dato. El contrato no publica sus campos: son
// los datos activos de la organización, que la pestaña «Datos» ya leyó, cada uno por su identidad (la pestaña no lee la clave):
// uno de texto, con el tope del valor, y uno de catálogo, como un registro (una opción activa de su fuente, con su texto).

type MemberDataRead = Pick<FormMemberPersonDataResponse, "definitions" | "values">;

/** Los campos de la persona destino, como los da el servidor (`ReadTargetFieldsAsync`), en el orden de la pestaña. */
export function memberDataProposalFields(definitions: MemberDataRead["definitions"]): readonly AssistantActionContractField[] {
  return definitions.map((item): AssistantActionContractField => item.type === "Catalog"
    ? { name: item.id, type: "record", required: false }
    : { name: item.id, type: "text", required: false, maxLength: personDataLimits.value });
}

/** Lo que la pestaña leyó, con la forma de la propuesta: el valor de cada dato y, el de un catálogo, con el texto de su opción. */
export function memberDataProposalBase(read: MemberDataRead): AssistantProposalValues {
  const fields = Object.fromEntries(read.definitions.map((item) => {
    const saved = read.values[item.id];
    return [item.id, saved ? { value: saved.value, label: saved.label } : { value: null }];
  }));
  return { fields, lists: {}, rows: {} };
}

/** Lo propuesto para la pestaña: el valor de cada dato ("" sin valor) y el texto de cada opción propuesta, para mostrarla. */
export interface ProposedMemberData {
  readonly values: Readonly<Record<string, string>>;
  readonly labels: Readonly<Record<string, string>>;
}

/** Pasa lo propuesto (ya aplicado sobre lo leído) a la pestaña; un valor que no es texto no entra. */
export function toProposedMemberData(values: AssistantProposalValues): ProposedMemberData | undefined {
  const entries = Object.entries(values.fields);
  if (entries.some(([, field]) => field.value !== null && typeof field.value !== "string")) return undefined;
  return {
    values: Object.fromEntries(entries.map(([id, field]) => [id, typeof field.value === "string" ? field.value : ""])),
    labels: Object.fromEntries(entries.flatMap(([id, field]) => (field.label ? [[id, field.label]] : []))),
  };
}
