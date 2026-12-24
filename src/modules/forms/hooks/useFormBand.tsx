import { useQuery } from "@tanstack/react-query";
import { Archive, PanelsTopLeft } from "lucide-react";
import type { ReactNode } from "react";
import type { MeResponse } from "@/shared/api/types";
import { useFormat } from "@/shared/format/useFormat";
import { fetchForm, formQueryKey } from "../api/forms";
import { FormWhatsAppStatus } from "../components/FormWhatsAppStatus";
import { canReadForms } from "../registration";

/**
 * La banda de «Reglas» y «Sugerencias», igual a la de «Diseño» del mismo formulario: su ícono y su estado con la versión. El estado
 * sale de la ficha; sin `forms.read`, o si no se pudo leer, dice lo que trae la propia pantalla, sin la versión.
 */
export function useFormBand(id: string, me: MeResponse, published: boolean): { cover: { leading: ReactNode }; summary: ReactNode } {
  const format = useFormat();
  const readable = canReadForms(me);
  const form = useQuery({ queryKey: formQueryKey(id), queryFn: ({ signal }) => fetchForm(id, signal), enabled: readable, meta: { silent: true } });
  const saved = form.data;
  // En texto, también en la compu: la letra del punto de estado es oscura y no se lee sobre la banda.
  const summary = saved ? <FormWhatsAppStatus phone editor form={{
    status: saved.activeVersion ? "Published" : "Draft",
    activeVersionNumber: saved.activeVersion?.number ?? null,
    publication: saved.publication ? { state: saved.publication.state, versionNumber: saved.publication.versionNumber } : null,
    deactivatedAtUtc: saved.deactivated?.atUtc ?? null,
  }} /> : readable && form.isPending ? undefined : format.formatEnum("FormStatus", published ? "Published" : "Draft");
  return { cover: { leading: saved?.deactivated ? <Archive className="size-5" /> : <PanelsTopLeft className="size-5" /> }, summary };
}
