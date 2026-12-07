import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { TFunction } from "i18next";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, isNotFoundError, isPermissionLossError } from "@/shared/api/errorMessage";
import { validationConstraints } from "@/shared/api/generated/validation";
import { invalidateOfferedForms } from "@/shared/api/resourceOptions";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { InfoTip } from "@/shared/ui/InfoTip";
import { Skeleton } from "@/shared/ui/skeleton";
import {
  copyForm,
  fetchFormCopyProposal,
  formCopyProposalQueryKey,
  formFilterCountsQueryKey,
  formQueryKey,
  formsDefinitionsQueryRoot,
} from "../api/forms";
import type { CopyFormRequest, FormSummaryResponse } from "../api/types";
import { formErrorField, formFieldErrors } from "../errors";
import { isValidPrefix, normalizePrefixInput } from "../lib/formDraft";
import { formTabPath } from "../lib/formTabs";
import { MaxLengthInput } from "./catalog/CatalogCells";

/** El formulario que se copia: una fila de la lista o la ficha del editor. */
export type CopyFormTarget = Pick<FormSummaryResponse, "id" | "name">;

const limits = validationConstraints.CopyFormHttpRequest;
const prefixTaken = "Forms.Definition.PrefixTaken";
/** FRM-Copiar (`.cp-campos`): el nombre ocupa lo que queda y el prefijo, 180; en el teléfono, uno debajo del otro. */
const fieldsGrid = "grid grid-cols-1 gap-3.5 md:grid-cols-[minmax(0,1fr)_11.25rem] md:gap-x-4";

interface CopyDraft {
  readonly name: string;
  readonly prefix: string;
}

type CopyFieldErrors = { -readonly [K in keyof CopyDraft]?: string };

/**
 * Lo único que queda en la caché de mutaciones de un intento: cuántas veces se editó el diálogo, que decide si un reintento
 * repite la misma clave. Nunca el nombre ni el prefijo (lección 4); lo que se manda va aparte, en una ref.
 */
interface CopyAttempt {
  readonly edit: number;
}

/** Los rechazos del back que van en su campo: `PrefixTaken` con el texto del tablero, y lo demás con el del servidor. */
function serverFieldErrors(error: unknown, t: TFunction): CopyFieldErrors {
  const errors: CopyFieldErrors = {};
  for (const fieldError of formFieldErrors(error)) {
    if (fieldError.list === null && (fieldError.field === "name" || fieldError.field === "prefix")) {
      errors[fieldError.field] ??= fieldError.message;
    }
  }
  if (error instanceof ApiError && formErrorField(error) === "prefix") {
    errors.prefix = error.code === prefixTaken
      ? t("forms:lifecycle.copy.prefixTaken")
      : error.detail ?? t("forms:formEditor.errors.prefixInvalid");
  }
  return errors;
}

/** Mientras se lee la propuesta: los dos campos, con su rótulo y su caja, sin que el diálogo salte al llegar (160). */
function CopySkeleton() {
  return (
    <div data-slot="copy-skeleton" className={fieldsGrid}>
      {["name", "prefix"].map((field) => (
        <div key={field} className="flex flex-col gap-1.5">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-9 w-full max-md:h-12" />
        </div>
      ))}
    </div>
  );
}

/**
 * «Copiar «…»» (FRM-Copiar, decisión 74): lee al abrir el nombre y el prefijo que propone el servidor, que se pueden
 * cambiar; el prefijo ocupado se dice en su campo, y mientras copia, «Copiando…» sin poder cancelar. Al terminar abre el
 * editor de la copia. Una clave de idempotencia por diálogo, que un reintento sin cambios repite y que editar renueva; la
 * mutación sale de la caché apenas se cierra y nunca guarda lo escrito. Se monta solo abierto.
 */
export function CopyFormDialog({ form, onClose, returnFocusTo }: {
  readonly form: CopyFormTarget;
  readonly onClose: () => void;
  readonly returnFocusTo?: HTMLElement | null;
}) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const restoreFocus = useRestoreFocusOnClose(true, returnFocusTo);
  const helpId = useId();
  const nameInput = useRef<HTMLInputElement>(null);
  const prefixInput = useRef<HTMLInputElement>(null);
  const request = useRef<CopyFormRequest | null>(null);
  const running = useRef(false);
  const [draft, setDraft] = useState<CopyDraft | null>(null);
  const [edits, setEdits] = useState(0);
  const [checked, setChecked] = useState<CopyFieldErrors>({});
  const [gone, setGone] = useState(false);

  // Leída al abrir y nunca de la caché: el primer prefijo libre cambia con cada copia.
  const proposal = useQuery({
    queryKey: formCopyProposalQueryKey(form.id),
    queryFn: ({ signal }) => fetchFormCopyProposal(form.id, signal),
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    meta: { silent: true },
  });
  const copy = useIdempotentMutation<string, CopyAttempt>(
    async (_attempt, idempotencyKey) => {
      const body = request.current;
      if (!body) throw new Error("Copiar sin lo escrito en el diálogo.");
      const created = await copyForm(form.id, body, idempotencyKey);
      // El editor de la copia abre con su ficha, sin esperarla.
      queryClient.setQueryData(formQueryKey(created.id), created);
      return created.id;
    },
    { meta: { handlesError: true }, sameOperation: (previous, next) => previous.edit === next.edit, gcTime: 0 },
  );

  const values = draft ?? proposal.data ?? null;
  const loaded = values !== null;
  const pending = copy.isPending;
  // Una relectura que falla (al volver la conexión) no tapa lo que ya se leyó ni lo escrito.
  const readError = proposal.isError && !loaded ? proposal.error : null;
  const server = serverFieldErrors(copy.error, t);
  const errors: CopyFieldErrors = { ...server, ...checked };
  const shownInField = server.name !== undefined || server.prefix !== undefined;
  const failureMessage = copy.error && !shownInField
    ? apiErrorMessage(copy.error, t)
    : readError
      ? apiErrorMessage(readError, t)
      : null;
  const trimmedPrefix = values?.prefix.trim() ?? "";
  const shownPrefix = isValidPrefix(trimmedPrefix) ? trimmedPrefix : proposal.data?.prefix ?? trimmedPrefix;
  const locked = pending || gone;
  // «Copiar» espera el nombre y el prefijo que se leen al abrir, y no sirve si el original ya no existe (404, dicho en la
  // franja): nada de eso depende de lo escrito, que se valida al tocarlo (formularios.md, «Criterio · Botones»).
  const copyUnavailable = !loaded || gone;

  // Al llegar la propuesta, el foco pasa al nombre (mientras tanto está en «Cancelar», lo único que se puede usar).
  useEffect(() => {
    if (loaded) nameInput.current?.focus();
  }, [loaded]);

  const edit = (next: Partial<CopyDraft>) => {
    if (!values || locked) return;
    setDraft({ ...values, ...next });
    setEdits((count) => count + 1);
    setChecked({});
    copy.reset();
  };

  const close = () => {
    if (pending) return;
    // Otra persona lo borró mientras la lista estaba abierta: al cerrar, se relee.
    if (gone || isNotFoundError(readError)) void queryClient.invalidateQueries({ queryKey: formsDefinitionsQueryRoot });
    onClose();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!values || running.current || gone) return;
    const name = values.name.trim();
    const prefix = values.prefix.trim();
    const missing: CopyFieldErrors = {};
    if (!name) missing.name = t("forms:lifecycle.copy.required");
    if (!prefix) missing.prefix = t("forms:lifecycle.copy.required");
    else if (!isValidPrefix(prefix)) missing.prefix = t("forms:formEditor.errors.prefixInvalid");
    setChecked(missing);
    if (missing.name !== undefined || missing.prefix !== undefined) {
      (missing.name !== undefined ? nameInput : prefixInput).current?.focus();
      return;
    }
    request.current = { name, prefix };
    running.current = true;
    let createdId: string;
    try {
      createdId = await copy.mutateAsync({ edit: edits });
    } catch (error) {
      // Sin el permiso o sin la organización, como cualquier guardado: se vuelven a leer los permisos y la pantalla (290).
      if (isPermissionLossError(error)) void queryClient.invalidateQueries();
      if (isNotFoundError(error)) setGone(true);
      return;
    } finally {
      running.current = false;
    }
    void queryClient.invalidateQueries({ queryKey: [...formsDefinitionsQueryRoot, "list"] });
    void queryClient.invalidateQueries({ queryKey: formFilterCountsQueryKey });
    void invalidateOfferedForms(queryClient);
    onClose();
    void navigate(formTabPath(createdId, "design"));
  };

  const title = t("forms:lifecycle.copy.title", { name: form.name });

  return (
    <Dialog open onOpenChange={(next) => { if (!next) close(); }}>
      <DialogContent aria-describedby={helpId} showCloseButton={!pending} onCloseAutoFocus={restoreFocus}>
        <DialogHeader>
          <div className="flex min-w-0 items-center gap-1.5">
            <DialogTitle>{title}</DialogTitle>
            <InfoTip id={helpId} text={t("forms:lifecycle.copy.help")} title={title} />
          </div>
        </DialogHeader>
        <form noValidate onSubmit={(event) => { void submit(event); }} className="flex min-h-0 flex-col">
          <DialogBody>
            <FormError message={failureMessage} />
            {values ? (
              <div className={fieldsGrid}>
                <FormField label={t("forms:lifecycle.copy.name")} required error={errors.name}>
                  <MaxLengthInput
                    ref={nameInput}
                    value={values.name}
                    maxLength={limits.name.maxLength}
                    autoComplete="off"
                    readOnly={locked}
                    onChange={(event) => edit({ name: event.target.value })}
                  />
                </FormField>
                <FormField
                  label={t("forms:lifecycle.copy.prefix")}
                  required
                  help={t("forms:lifecycle.copy.prefixHelp", { prefix: shownPrefix })}
                  error={errors.prefix}
                >
                  <MaxLengthInput
                    ref={prefixInput}
                    value={values.prefix}
                    maxLength={limits.prefix.maxLength}
                    autoComplete="off"
                    readOnly={locked}
                    onChange={(event) => edit({ prefix: normalizePrefixInput(event.target.value) })}
                  />
                </FormField>
              </div>
            ) : readError ? null : (
              <CopySkeleton />
            )}
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={pending} onClick={close}>
              {t("common:actions.cancel")}
            </Button>
            {readError && !isNotFoundError(readError) ? (
              <Button type="button" onClick={() => { void proposal.refetch(); }}>{t("common:actions.retry")}</Button>
            ) : (
              <Button type="submit" pending={pending} pendingLabel={t("forms:lifecycle.copy.pending")} disabled={copyUnavailable}>
                {t("forms:lifecycle.copy.confirm")}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
