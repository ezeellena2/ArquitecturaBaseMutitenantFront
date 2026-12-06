import type { AssistantActionKey, AssistantProposalValues } from "@/shared/assistant-actions";
import type { FormPersonDataRow, FormPersonDataType } from "../api/types";
import { personDataTypes } from "./personData";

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
