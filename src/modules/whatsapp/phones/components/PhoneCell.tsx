import { maskPhone } from "@/shared/format/personalData";
import type { WhatsAppPhoneImportRowResponse } from "../../api/types";

/** El teléfono: el que entendió el back o, si no lo entendió, lo que se escribió en ese renglón. */
export type TypedLine = (row: WhatsAppPhoneImportRowResponse) => string;

export function PhoneCell({ row, typed }: { row: WhatsAppPhoneImportRowResponse; typed: TypedLine }) {
  return <span className="wrap-anywhere">{row.phone ? maskPhone(row.phone) : typed(row)}</span>;
}
