/** Adapta la propuesta de Soporte sin inferir la privacidad ni aceptar archivos enviados por el Asistente. */
import type { AssistantProposalValues } from "@/shared/assistant-actions";
import { requestDescriptionLimit, requestTitleLimit } from "../api/helpdesk";
import type { CreateHelpdeskRequest } from "../api/types";

export const requestProposalKey = "helpdesk.create@2";

/** La revisión distingue el pedido de adjuntar una captura de los archivos que solo puede elegir la persona. */
export type RequestProposal = Pick<CreateHelpdeskRequest, "type" | "title" | "description" | "visibility"> & {
  readonly attachments: boolean;
};

/** El modelo expresa intención de adjuntar, nunca aporta archivos ni decide la identidad del solicitante. */
export function requestProposal({ fields }: AssistantProposalValues): RequestProposal | undefined {
  const type = fields.type?.value;
  const title = fields.title?.value;
  const description = fields.description?.value;
  const visibility = fields.visibility?.value;
  const attachments = fields.attachments?.value;
  if ((type !== "Problem" && type !== "Improvement") || (visibility !== "Shared" && visibility !== "Private")
    || typeof title !== "string" || !title.trim() || title.length > requestTitleLimit
    || typeof description !== "string" || !description.trim() || description.length > requestDescriptionLimit
    || typeof attachments !== "boolean") return undefined;
  return { type, title, description, visibility, attachments };
}
