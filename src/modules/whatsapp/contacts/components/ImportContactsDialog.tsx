import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { ApiError } from "@/shared/api/ApiError";
import { actionErrorMessage } from "@/shared/api/errorMessage";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useFormat } from "@/shared/format/useFormat";
import { saveBlobAs } from "@/shared/lib/saveFile";
import { countOf } from "../../lib/values";
import { useDialogFailure } from "@/shared/hooks/useDialogFailure";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { DetailGrid, type DetailGridItem } from "@/shared/ui/DetailGrid";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Picker } from "@/shared/ui/Picker";
import { toastSuccess } from "@/shared/ui/sonner";
import { activeOrganization } from "@/tenancy/access";
import type { WhatsAppImportPreviewResponse } from "../../api/types";
import { contactsQueryRoot, contactTagOptions, fetchImportSample, importContacts, previewImport, tagMaxLength, type ImportContactsInput } from "../api/contacts";
import { importErrorField } from "../errors";
import { FileInput } from "./FileInput";

/** El ejemplo y lo que se importa: decisión técnica 10 (ClosedXML lee los dos). */
const acceptedFiles = ".xlsx,.csv";
// «Sin etiqueta» es la opción vacía del desplegable: la etiqueta es optativa.
const noTag = "";
/** «Sin etiqueta» en la pieza: un valor que ninguna etiqueta puede tener. */
const untagged = "\u0000";

const sameImport = (previous: ImportContactsInput, next: ImportContactsInput) =>
  previous.file === next.file
  && previous.tag === next.tag
  && previous.consentConfirmed === next.consentConfirmed;

/**
 * «Importar contactos» (tableros WA-Contactos-Importar y M-WA-Contactos-Importar): el archivo, con «Descargar ejemplo», y
 * una etiqueta para todos. Al elegir el archivo, la vista previa dice cuántos entran sin guardar nada (CC05) y, si trae
 * personas con «Sí» en promociones (`acceptingPromotions > 0`), muestra la casilla de consentimiento (desmarcada al
 * empezar y reiniciada al cambiar el archivo). Importar es un alta idempotente: un reintento sin conexión manda la misma
 * clave.
 */
export function ImportContactsDialog({ onClose, returnFocusTo }: { onClose: () => void; returnFocusTo?: HTMLElement | null }) {
  const { t } = useTranslation(["whatsapp", "common"]);
  const { phone } = useAppChrome();
  const format = useFormat();
  const { data: currentUser } = useCurrentUser();
  const organizationName = activeOrganization(currentUser)?.name ?? "";
  const queryClient = useQueryClient();
  const restoreFocus = useRestoreFocusOnClose(true, returnFocusTo);
  const [file, setFile] = useState<File | null>(null);
  const [tag, setTag] = useState(noTag);
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [fileError, setFileError] = useState<string>();
  const [tagError, setTagError] = useState<string>();
  const tagOptions = useResourceOptions(contactTagOptions);
  const { failure, clear, fail, close } = useDialogFailure(onClose, contactsQueryRoot);
  const sample = useMutation({ mutationFn: async () => saveBlobAs(await (await fetchImportSample()).blob(), t("whatsapp:contacts.import.sampleFileName")) });
  const preview = useMutation({ mutationFn: previewImport });
  const importer = useIdempotentMutation((input: ImportContactsInput, key) => importContacts(input, key), { sameOperation: sameImport });

  // Lo que el back rechaza del archivo (no es un .xlsx o .csv, o tiene demasiadas filas) va debajo de «Archivo».
  function rejected(error: unknown) {
    if (importErrorField(error) && error instanceof ApiError) setFileError(error.detail ?? "");
    else fail(error);
  }

  function choose(next: File | null) {
    setFile(next);
    setConsentConfirmed(false);
    setFileError(undefined);
    clear();
    preview.reset();
    if (next) preview.mutate({ file: next, tag: tag || null }, { onError: rejected });
  }

  function submit() {
    clear();
    if (!file) { setFileError(t("whatsapp:contacts.import.fileRequired")); return; }
    if (tag.length > tagMaxLength) { setTagError(t("whatsapp:contacts.import.tagTooLong", { count: tagMaxLength })); return; }
    importer.mutate({ file, tag: tag || null, consentConfirmed }, {
      onSuccess: async (result) => {
        toastSuccess(t("whatsapp:contacts.import.done", countOf(format, result.imported)));
        onClose();
        await queryClient.invalidateQueries({ queryKey: contactsQueryRoot });
      },
      onError: rejected,
    });
  }

  const summary = preview.data && !fileError ? preview.data : undefined;
  const tagOption = (value: string) => ({ value, label: value });
  const consentLabel = summary && summary.acceptingPromotions > 0
    ? organizationName
      ? t("whatsapp:contacts.import.consent", { ...countOf(format, summary.acceptingPromotions), organization: organizationName })
      : t("whatsapp:contacts.import.consentNoOrg", countOf(format, summary.acceptingPromotions))
    : null;

  return <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
    <DialogContent aria-describedby={undefined} onCloseAutoFocus={restoreFocus}>
      <DialogHeader><DialogTitle>{t("whatsapp:contacts.import.title")}</DialogTitle></DialogHeader>
      <form noValidate onSubmit={(event) => { event.preventDefault(); submit(); }} className="flex min-h-0 flex-col">
        <DialogBody>
          <FormField label={t("whatsapp:contacts.import.file")} required error={fileError}
            aside={<button type="button" onClick={() => sample.mutate()} disabled={sample.isPending}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[0.375rem] text-[0.78125rem] font-semibold text-[var(--marca-tx)] hover:underline focus-visible:outline-2 focus-visible:outline-[var(--foco)] disabled:opacity-60 max-md:text-[0.84375rem]">
              <Download aria-hidden="true" className="size-3.5" />{t("whatsapp:contacts.import.sample")}
            </button>}>
            <FileInput accept={acceptedFiles} fileName={file?.name ?? null} placeholder={t("whatsapp:contacts.import.noFile")}
              action={t(file ? "whatsapp:contacts.import.change" : "whatsapp:contacts.import.choose")} onFile={choose} />
          </FormField>
          <FormField label={t("whatsapp:contacts.import.tag")} error={tagError}>
            <Picker creatable value={tag === noTag ? untagged : tag} remote={tagOptions.remote} onChange={(chosen) => {
              const next = chosen === untagged ? noTag : chosen;
              if (next === tag) return;
              setTag(next); setTagError(undefined); clear();
            }} first={{ value: untagged, label: t("whatsapp:contacts.import.noTag") }} options={tagOptions.items.map(tagOption)}
              selectedOptions={tag ? [tagOption(tag)] : []} placeholder={t("whatsapp:contacts.import.noTag")} />
          </FormField>
          {consentLabel ? <CheckboxField label={consentLabel} checked={consentConfirmed}
            onCheckedChange={(checked) => { setConsentConfirmed(checked); clear(); }} /> : null}
          {summary ? <ImportPreview preview={summary} phone={phone} /> : null}
          <FormError message={actionErrorMessage(failure, t)} />
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={close}>{t("common:actions.cancel")}</Button>
          <Button type="submit" pending={importer.isPending} pendingLabel={t("whatsapp:contacts.import.importing")}>
            {summary ? t("whatsapp:contacts.import.submitCount", countOf(format, summary.rows)) : t("whatsapp:contacts.import.submit")}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>;
}

/// Tablero WA-Contactos-Importar («Con filas que no entran», .e11-dg): cuántos entran (nuevos y que ya estaban), cuántas
/// filas no y, de cada una, por qué. Los totales y los motivos los da el back.
function ImportPreview({ preview, phone }: { preview: WhatsAppImportPreviewResponse; phone: boolean }) {
  const { t } = useTranslation("whatsapp");
  const format = useFormat();
  const items: DetailGridItem[] = [
    { key: "rows", label: t("contacts.import.toImport"), value: t("contacts.import.toImportValue", { ...countOf(format, preview.rows), new: format.formatInteger(preview.new), updated: format.formatInteger(preview.updated) }) },
    { key: "rejected", label: t("contacts.import.rejected"), value: <span className={preview.rejected.totalCount > 0 ? "font-semibold text-[var(--peligro)]" : undefined}>{t("contacts.import.rejectedRows", countOf(format, preview.rejected.totalCount))}</span> },
    ...preview.rejected.items.map((rejection) => ({ key: `row-${rejection.row}`, label: t("contacts.import.row", { row: rejection.row }), value: rejection.reason })),
  ];
  return <DetailGrid items={items} phone={phone} layout={phone ? "stacked" : "summary"} />;
}
