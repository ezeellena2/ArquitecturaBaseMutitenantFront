import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { actionErrorMessage, apiErrorMessage, isGenericApiError } from "@/shared/api/errorMessage";
import { pageSizes } from "@/shared/api/pageSizes";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useDialogFailure } from "@/shared/hooks/useDialogFailure";
import { toastSuccess } from "@/shared/ui/sonner";
import {
  catalogQueryKey, catalogsQueryRoot, importCatalog, previewCatalogImport,
  type CatalogImportInput, type CatalogImportPayload, type CatalogImportProposalSource,
} from "../api/catalogs";
import type { FormCatalogImportMode, FormCatalogImportPreviewResponse, FormCatalogResponse } from "../api/types";
import { catalogErrorField, catalogFieldErrors, isCatalogConflict } from "../errors";
import { catalogImportColumns, maxImportFileBytes, pastedCsv, readPaste, type PastedSheet } from "../lib/catalogImport";
import { catalogQueryOptions } from "./useCatalogData";
import { useCatalogTemplateDownload } from "./useCatalogTemplate";

export type ImportSource = "file" | "paste";
export type ImportListTab = "errors" | "added" | "changed" | "deactivated";
export const importListTabs: readonly ImportListTab[] = ["errors", "added", "changed", "deactivated"];

/** Lo que se revisa: el archivo elegido, o lo pegado como CSV, con su modo. Desde «Revisar», el origen no cambia. */
export type ImportSubject = CatalogImportPayload & {
  /** El nombre que se ve en la revisión: el del archivo; lo pegado no tiene. */
  readonly fileName: string | null;
  readonly mode: NonNullable<FormCatalogImportMode>;
};

export function importListOf(preview: FormCatalogImportPreviewResponse, tab: ImportListTab) {
  return tab === "errors" ? preview.errors : tab === "added" ? preview.added : tab === "changed" ? preview.changed : preview.deactivated;
}

/**
 * Las filas con error de la revisión (KAN-148). Un back anterior, mientras conviven las dos versiones (ADR 0060 del back),
 * no manda `errorRows`: ahí se cuentan los errores, como antes, y la confirmación y «Aplicar sin…» siguen andando.
 */
export function importErrorRows(preview: FormCatalogImportPreviewResponse): number {
  return preview.errorRows ?? preview.errors.totalCount;
}

// Con más del 25 % de bajas, la revisión abre en «Bajas»; si no, en la primera lista que tiene algo.
function firstTab(preview: FormCatalogImportPreviewResponse): ImportListTab {
  if (preview.confirmDeactivations) return "deactivated";
  return importListTabs.find((tab) => importListOf(preview, tab).totalCount > 0) ?? "errors";
}

const sameApply = (previous: CatalogImportInput, next: CatalogImportInput) => previous.file === next.file && previous.sha256 === next.sha256
  && previous.source?.turnId === next.source?.turnId && previous.source?.proposalId === next.source?.proposalId
  && previous.version === next.version && previous.skipErrorRows === next.skipErrorRows && previous.confirmedDeactivations === next.confirmedDeactivations;

/**
 * Lo que hace «Importar opciones» (120 y C7), sin la pantalla: el origen (un archivo, que reemplaza, o lo pegado, que agrega),
 * la revisión sin guardar con sus cuatro listas de a páginas, las dos confirmaciones y aplicar el mismo archivo con su SHA-256
 * y su versión. Cada error va en un solo lugar: el de un archivo, en su campo; uno de negocio, en la franja; red, 5xx y 429,
 * en el aviso de abajo. Si otra persona guardó, «Revisar de nuevo» con la versión de ahora; con otra importación en curso,
 * solo «Cerrar».
 */
export function useCatalogImport(catalog: FormCatalogResponse, { onClose, onCatalogChanged, authoring }: {
  onClose: () => void; onCatalogChanged: () => void; authoring?: CatalogImportProposalSource;
}) {
  const { t } = useTranslation(["forms", "common"]);
  const queryClient = useQueryClient();
  const columns = catalogImportColumns(catalog.valueType, catalog.fields);

  const [source, setSource] = useState<ImportSource>("file");
  const [file, setFile] = useState<File | null>(null);
  const [sheet, setSheet] = useState<PastedSheet | null>(null);
  const [originError, setOriginError] = useState<string>();
  const [subject, setSubject] = useState<ImportSubject | null>(null);
  const [version, setVersion] = useState(catalog.version);
  const [review, setReview] = useState<FormCatalogImportPreviewResponse | null>(null);
  const [tab, setTab] = useState<ImportListTab>("errors");
  const [confirmDeactivations, setConfirmDeactivations] = useState(false);
  const [confirmErrors, setConfirmErrors] = useState(false);
  // El error que dice la franja: de un pedido, lo que no avisó el MutationCache; de releer el catálogo, todo. Un 409 de
  // concurrencia deja el editor viejo: al cerrar, lo relee `onCatalogChanged` (KAN-129), así que no hay raíz que invalidar.
  const failures = useDialogFailure((conflicted) => { if (conflicted) onCatalogChanged(); onClose(); }, null);
  const failure = failures.failure;
  const [busy, setBusy] = useState(false);

  // La plantilla de este catálogo, con las columnas de sus campos activos (E13), con la misma pieza que el ⋮ de «Opciones».
  const downloadTemplate = useCatalogTemplateDownload(catalog.valueType, catalog.id);
  const preview = useMutation({ mutationFn: (input: Parameters<typeof previewCatalogImport>[1]) => previewCatalogImport(catalog.id, input) });
  const apply = useIdempotentMutation((input: CatalogImportInput, key) => importCatalog(catalog.id, input, key), { sameOperation: sameApply });
  const conflict = isCatalogConflict(failure) || (failure instanceof ApiError && failure.code === "Forms.CatalogImport.FileChanged");
  // El error de un pedido que llega a la franja nunca es genérico (ese lo avisó el MutationCache): su texto es el de
  // `apiErrorMessage`, igual que el de releer el catálogo.
  const failureText = failure === undefined ? null : isCatalogConflict(failure) ? t("forms:catalog.import.conflict") : apiErrorMessage(failure, t);

  function rejected(error: unknown, lockOnBusy = true) {
    const fileFieldError = catalogFieldErrors(error).find((item) => item.field === "file");
    const payloadTooLarge = error instanceof ApiError && error.status === 413;
    // Una subida que no termina en el plazo del back o va demasiado lenta vuelve como 408 (KAN-147).
    const timedOut = error instanceof ApiError && error.status === 408;
    if (catalogErrorField(error) === "file" || fileFieldError !== undefined || payloadTooLarge || timedOut) {
      // El archivo no se pudo leer, pasó el tope (KAN-146) o tardó demasiado: se destraba el origen para elegir otro.
      const fallback = payloadTooLarge ? t("forms:catalog.import.fileTooLarge") : timedOut ? t("forms:catalog.import.uploadTimedOut") : actionErrorMessage(error, t);
      setOriginError(fileFieldError?.message ?? fallback ?? "");
      setSubject(null);
      setReview(null);
      return;
    }
    if (lockOnBusy && error instanceof ApiError && error.code === "Forms.CatalogImport.Busy") setBusy(true);
    // Sin conexión, 5xx y 429 ya los avisó el MutationCache.
    if (!isGenericApiError(error)) failures.fail(error);
  }

  function run(next: ImportSubject, nextVersion: number, page: number, pageSize: number, first: boolean) {
    failures.clear();
    preview.mutate({ ...next, version: nextVersion, page, pageSize }, {
      onSuccess: (response) => {
        setReview(response);
        if (first) {
          setTab(firstTab(response));
          setConfirmDeactivations(false);
          setConfirmErrors(false);
        }
      },
      onError: (error) => rejected(error, first),
    });
  }

  function submitReview() {
    setOriginError(undefined);
    if (authoring) {
      const next: ImportSubject = { source: authoring, fileName: null, mode: "Replace" };
      setSubject(next);
      run(next, version, 1, pageSizes[0], true);
      return;
    }
    if (source === "file") {
      if (!file) { setOriginError(t("forms:catalog.import.fileRequired")); return; }
      // Sin filas, reemplazar la lista daría de baja todas las opciones.
      if (file.size === 0) { setOriginError(t("forms:catalog.import.fileEmpty")); return; }
      if (file.size > maxImportFileBytes) { setOriginError(t("forms:catalog.import.fileTooLarge")); return; }
      const next: ImportSubject = { file, fileName: file.name, mode: "Replace" };
      setSubject(next);
      run(next, version, 1, pageSizes[0], true);
      return;
    }
    if (!sheet?.rows.length) { setOriginError(t("forms:catalog.import.pasteRequired")); return; }
    const csv = new File([pastedCsv(sheet)], t("forms:catalog.import.pastedFileName"), { type: "text/csv" });
    if (csv.size > maxImportFileBytes) { setOriginError(t("forms:catalog.import.pasteTooLarge")); return; }
    const next: ImportSubject = { file: csv, fileName: null, mode: "Append" };
    setSubject(next);
    run(next, version, 1, pageSizes[0], true);
  }

  /**
   * «Revisar de nuevo»: con la versión de ahora, el mismo archivo o lo mismo pegado. La relectura del catálogo dice su error
   * en la franja del diálogo y solo ahí (`silent`), también sin conexión.
   */
  async function reviewAgain() {
    if (!subject) return;
    failures.clear();
    try {
      const fresh = await queryClient.fetchQuery({ ...catalogQueryOptions(catalog.id), staleTime: 0 });
      setVersion(fresh.version);
      run(subject, fresh.version, 1, review?.errors.pageSize ?? pageSizes[0], true);
    } catch (error) {
      failures.fail(error);
    }
  }

  function changePage(page: number, pageSize: number) {
    if (!subject || preview.isPending) return;
    run(subject, version, page, pageSize, false);
  }

  function chooseTab(next: ImportListTab) {
    if (preview.isPending) return;
    setTab(next);
    const current = review ? importListOf(review, tab) : null;
    if (current && current.page !== 1) changePage(1, current.pageSize);
  }

  function submitApply() {
    if (!subject || !review) return;
    failures.clear();
    apply.mutate({
      ...subject, version: review.version, sha256: review.sha256,
      skipErrorRows: importErrorRows(review) > 0,
      confirmedDeactivations: review.confirmDeactivations && confirmDeactivations ? review.deactivated.totalCount : 0,
    }, {
      onSuccess: (result) => {
        toastSuccess(t("forms:catalog.import.imported"));
        // La versión que respondió pasa ya a la ficha: si se vuelve a importar antes de que el editor termine de releer, la
        // revisión va con ella y no con la de antes, que daría 409 (como `keepSavedInView` al guardar).
        queryClient.setQueryData<FormCatalogResponse>(catalogQueryKey(catalog.id), (current) => current && { ...current, version: result.version });
        void queryClient.invalidateQueries({ queryKey: catalogsQueryRoot });
        onCatalogChanged();
        onClose();
      },
      onError: (error) => rejected(error, true),
    });
  }

  function close() {
    if (apply.isPending) return;
    failures.close();
  }

  return {
    columns,
    source,
    authoring,
    chooseSource: (next: ImportSource) => { if (next !== source) { setSource(next); setOriginError(undefined); } },
    file,
    chooseFile: (chosen: File) => { setFile(chosen); setOriginError(undefined); },
    sheet,
    paste: (text: string) => { const read = readPaste(text, columns); setSheet(read); if (read?.rows.length) setOriginError(undefined); },
    clearSheet: () => setSheet(null),
    originError,
    /** Desde «Revisar», el origen no cambia. */
    locked: subject !== null,
    subject,
    review,
    errorRows: review ? importErrorRows(review) : 0,
    tab,
    chooseTab,
    changePage,
    confirmDeactivations, setConfirmDeactivations,
    confirmErrors, setConfirmErrors,
    failureText,
    hasFailure: failure !== undefined,
    conflict,
    busy,
    reviewing: preview.isPending && review === null,
    refreshing: preview.isPending && review !== null,
    previewPending: preview.isPending,
    applying: apply.isPending,
    submitReview,
    reviewAgain,
    submitApply,
    close,
    downloadTemplate: () => downloadTemplate.mutate(),
  };
}

export type CatalogImport = ReturnType<typeof useCatalogImport>;
