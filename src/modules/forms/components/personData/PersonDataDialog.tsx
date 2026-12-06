import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, type ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { actionErrorMessage, isConcurrencyConflict } from "@/shared/api/errorMessage";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { AssistantProposalMark, assistantProposalAlreadySaved, useAssistantProposalFieldReview } from "@/shared/assistant-actions";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { ConcurrencyBanner } from "@/shared/ui/ConcurrencyBanner";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { LockIcon } from "@/shared/ui/icons";
import { Input } from "@/shared/ui/input";
import { Picker } from "@/shared/ui/Picker";
import { catalogOffersQueryRoot } from "../../api/catalogs";
import { createPersonData, personDataCatalogOptions, personDataQueryRoot, updatePersonData } from "../../api/personData";
import type { CreateFormPersonDataRequest, FormPersonDataRow, FormPersonDataType, UpdateFormPersonDataRequest } from "../../api/types";
import { keyFromName, keyStartsWell, typedKey } from "../../lib/catalogFields";
import { personDataLimits, personDataTypes, removesValues } from "../../lib/personData";
import type { ProposedPersonData } from "../../lib/personDataProposal";
import { MaxLengthInput } from "../catalog/CatalogCells";
import { CatalogCombo } from "../catalog/CatalogCombo";

const valueRemovalNotConfirmed = "Forms.PersonData.ValueRemovalNotConfirmed";

interface Draft {
  name: string;
  key: string;
  /** La clave sigue al nombre hasta que se escribe a mano (130). */
  keyEdited: boolean;
  type: FormPersonDataType;
  catalog: { id: string; name: string } | null;
  isActive: boolean;
  confirmRemoval: boolean;
}

type FieldErrors = Partial<Record<"name" | "key" | "type" | "catalogId" | "confirm", string>>;

/**
 * Una propuesta del asistente lista para el diálogo (`useAssistantProposal` en `PersonDataPage`): lo propuesto, la duda de cada
 * campo y cómo guardar. Crear guarda con la clave de la propuesta (`send`); editar, después del 2xx, la marca aplicada.
 */
export interface PersonDataDialogProposal {
  readonly proposalId: string;
  readonly formValues: ProposedPersonData;
  readonly doubtOf: (field: string) => string | undefined;
  readonly send: <T>(save: (idempotencyKey: string) => Promise<T>) => Promise<T>;
  readonly markApplied: (version?: number) => Promise<void>;
}

/** Lo propuesto entra tal cual, sin guardar; nunca marca el borrado de valores, que confirma la persona (spec 16, F7). */
function proposedDraft(row: FormPersonDataRow | null, proposed: ProposedPersonData): Draft {
  const key = row ? row.key : proposed.key || (proposed.name.trim() ? keyFromName(proposed.name) : "");
  return { name: proposed.name, key, keyEdited: row !== null || proposed.key !== "", type: proposed.type, catalog: proposed.catalog,
    isActive: row ? proposed.isActive : true, confirmRemoval: false };
}

function draftOf(row: FormPersonDataRow | null): Draft {
  return row
    ? { name: row.name, key: row.key, keyEdited: true, type: row.type, isActive: row.isActive, confirmRemoval: false,
      catalog: row.catalogId ? { id: row.catalogId, name: row.catalogName ?? "" } : null }
    // Uno nuevo arranca «De un catálogo», como el tablero «Agregar un dato».
    : { name: "", key: "", keyEdited: false, type: "Catalog", catalog: null, isActive: true, confirmRemoval: false };
}

/** Lo que el servidor rechazó en un campo (`name`, `key`, `type`, `catalogId`): va debajo de ese campo. */
function serverFieldErrors(error: unknown): FieldErrors {
  if (!(error instanceof ApiError) || !error.errors) return {};
  const fields: FieldErrors = {};
  for (const [key, messages] of Object.entries(error.errors)) {
    const field = key === "type" && error.code === valueRemovalNotConfirmed ? "confirm" : key;
    if ((field === "name" || field === "key" || field === "type" || field === "catalogId" || field === "confirm") && messages[0]) fields[field] = messages[0];
  }
  return fields;
}

/**
 * La clave guardada: no cambia, con el candado a la izquierda como la de un campo de catálogo (130). Recibe del `FormField` el
 * id y la descripción, y se los pasa al campo, no a la caja que lleva el candado.
 */
function LockedKey({ lockedLabel, ...input }: ComponentProps<"input"> & { lockedLabel: string }) {
  return <span className="relative flex">
    <span role="img" aria-label={lockedLabel} className="pointer-events-none absolute top-1/2 left-3 flex -translate-y-1/2 text-[var(--t3)] max-md:left-3.5">
      <LockIcon className="size-3.5" />
    </span>
    <Input {...input} readOnly className="bg-[var(--s2)] pl-8 font-mono text-[var(--t2)] max-md:pl-10" />
  </span>;
}

/**
 * «Agregar dato» y «Editar dato» (FRM-Datos-Personas y su teléfono): Nombre, Clave con su (i), Tipo en la pieza (262) y, si es de
 * un catálogo, el combo de la E13 con la fuente de `GET /person-data/catalogs`, que no pide `formcatalogs.read` (111). La clave
 * sigue al nombre hasta que se escribe y, guardada, queda con su candado (130). Editando va «Dato activo»; en uso, el tipo, el
 * catálogo y «Dato activo» quedan grisados y se dice qué formularios lo usan. Con valores, cambiar el tipo o el catálogo pide
 * marcar que se borran. Se monta solo mientras está abierto. Con una propuesta del asistente (F7) abre con lo propuesto, sin guardar:
 * «Propuesta del asistente» junto al título y «Revisá» en lo dudoso mientras siga lo propuesto; se manda lo que se ve.
 */
export function PersonDataDialog({ row, trigger, proposal, onClose, onReload }: {
  /** El dato que se edita, o `null` para agregar uno. */
  row: FormPersonDataRow | null;
  trigger: HTMLElement | null;
  /** La propuesta del asistente con que abre, si la hay. */
  proposal?: PersonDataDialogProposal;
  onClose: () => void;
  /** Después de un 409 de versión: el dato como está guardado, o `null` si ya no está en la lista. */
  onReload: (id: string) => Promise<FormPersonDataRow | null>;
}) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const client = useQueryClient();
  const restoreFocus = useRestoreFocusOnClose(true, trigger);
  const [base, setBase] = useState(row);
  const [draft, setDraft] = useState(() => (proposal ? proposedDraft(row, proposal.formValues) : draftOf(row)));
  const [checked, setChecked] = useState<FieldErrors>({});
  const [removalCount, setRemovalCount] = useState<number | null>(null);

  const saved = () => {
    void client.invalidateQueries({ queryKey: personDataQueryRoot });
    // La vista previa y el máximo por persona dependen de los datos y sus valores (F1).
    void client.invalidateQueries({ queryKey: catalogOffersQueryRoot });
    onClose();
  };
  const create = useIdempotentMutation((request: CreateFormPersonDataRequest, key) => createPersonData(request, key));
  // Con la propuesta, la clave la da la propuesta (`attempts`) y, después del 2xx, la tarjeta del hilo pasa a aplicada.
  const createProposed = useMutation({ mutationFn: ({ request, send }: { request: CreateFormPersonDataRequest; send: PersonDataDialogProposal["send"] }) =>
    send((key) => createPersonData(request, key)) });
  const update = useMutation({ mutationFn: ({ id, request }: { id: string; request: UpdateFormPersonDataRequest }) => updatePersonData(id, request) });
  // «Ya se guardó»: otra pestaña guardó la misma propuesta (el 409 de `attempts`).
  const alreadySaved = assistantProposalAlreadySaved(createProposed.error) !== undefined;
  const failure = base ? update.error : alreadySaved ? null : create.error ?? createProposed.error;
  const pending = create.isPending || createProposed.isPending || update.isPending;
  const review = useAssistantProposalFieldReview();
  const proposed = proposal?.formValues;
  /** «Revisá» en un campo mientras sigue lo propuesto. */
  const reviewOf = (field: string, kept: boolean) => (proposal && kept && !alreadySaved ? review([proposal.doubtOf(field)]) : undefined);
  const nameReview = reviewOf("name", draft.name === proposed?.name);
  const keyReview = base ? undefined : reviewOf("dataKey", draft.key === proposed?.key);
  const typeReview = reviewOf("type", draft.type === proposed?.type);
  const catalogReview = reviewOf("catalog", draft.catalog?.id === proposed?.catalog?.id);
  const serverErrors = serverFieldErrors(failure);
  const errors: FieldErrors = { ...serverErrors, ...checked };

  const inUse = base !== null && base.usedByCount > 0;
  const removal = base !== null && removesValues(base, draft.type, draft.catalog?.id ?? null);
  const removalShown = removal ? removalCount ?? (base.valueCount > 0 ? base.valueCount : null) : null;
  const general = isConcurrencyConflict(failure) || Object.keys(serverErrors).length > 0 ? null : actionErrorMessage(failure, t);

  function edit(next: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...next }));
    setChecked({});
    create.reset();
    createProposed.reset();
    update.reset();
  }
  function editName(name: string) {
    edit(base || draft.keyEdited ? { name } : { name, key: name.trim() ? keyFromName(name) : "" });
  }
  function editKey(input: string) {
    const key = typedKey(input);
    edit(key ? { key, keyEdited: true } : { key: draft.name.trim() ? keyFromName(draft.name) : "", keyEdited: false });
  }

  function save() {
    const missing: FieldErrors = {};
    if (!draft.name.trim()) missing.name = t("forms:personData.dialog.nameRequired");
    if (!base && !draft.key) missing.key = t("forms:personData.dialog.keyRequired");
    else if (!base && !keyStartsWell(draft.key)) missing.key = t("forms:personData.dialog.keyStart");
    if (draft.type === "Catalog" && !draft.catalog) missing.catalogId = t("forms:personData.dialog.catalogRequired");
    setChecked(missing);
    if (Object.keys(missing).length > 0) return;
    const catalogId = draft.type === "Catalog" ? draft.catalog?.id ?? null : null;
    if (!base) {
      const request: CreateFormPersonDataRequest = { name: draft.name.trim(), key: draft.key, type: draft.type, catalogId };
      if (proposal) createProposed.mutate({ request, send: proposal.send }, { onSuccess: saved });
      else create.mutate(request, { onSuccess: saved });
      return;
    }
    update.mutate({ id: base.id, request: { name: draft.name.trim(), type: draft.type, catalogId, isActive: draft.isActive, version: base.version,
      confirmValueRemoval: removal && draft.confirmRemoval } }, {
      onSuccess: (result) => {
        // Lo guardado ya quedó: la tarjeta del hilo pasa a aplicada con la versión nueva, sin esperarla.
        if (proposal) void proposal.markApplied(result.version);
        saved();
      },
      // Cuántas personas tienen valores lo dice el servidor, que puede saber más que la lista: la casilla sigue con esa cuenta.
      onError: (error) => {
        if (error instanceof ApiError && error.code === valueRemovalNotConfirmed && typeof error.problem.count === "number") setRemovalCount(error.problem.count);
      },
    });
  }

  /** 409 de versión: «Ver lo nuevo» trae lo guardado; «Seguir editando» conserva lo escrito con la versión nueva. */
  async function reload(keepDraft: boolean) {
    if (!base) return;
    const fresh = await onReload(base.id);
    if (!fresh) return;
    setBase(fresh);
    if (!keepDraft) setDraft(draftOf(fresh));
    setRemovalCount(null);
    update.reset();
  }

  const isDirty = base !== null && JSON.stringify(draftOf(base)) !== JSON.stringify(draft);
  const usedBy = base?.usedBy ?? null;
  const moreUses = base && usedBy ? base.usedByCount - usedBy.length : 0;

  return <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent size="sm" onCloseAutoFocus={restoreFocus}>
      <DialogHeader>{proposal
        ? <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <DialogTitle>{t(base ? "forms:personData.dialog.editTitle" : "forms:personData.dialog.addTitle")}</DialogTitle><AssistantProposalMark />
        </div>
        : <DialogTitle>{t(base ? "forms:personData.dialog.editTitle" : "forms:personData.dialog.addTitle")}</DialogTitle>}</DialogHeader>
      <form noValidate onSubmit={(event) => { event.preventDefault(); if (!pending) save(); }} className="flex min-h-0 flex-col">
        <DialogBody>
          {alreadySaved ? <Banner tone="success">{t("common:assistantProposal.alreadySaved")}</Banner> : null}
          <ConcurrencyBanner error={failure} isDirty={isDirty} onSeeNew={() => { void reload(false); }} onContinueEditing={() => { void reload(true); }} />
          <FormField label={t("forms:personData.dialog.name")} required error={errors.name} warning={nameReview?.warning}>
            <MaxLengthInput value={draft.name} autoComplete="off" maxLength={personDataLimits.name} placeholder={t("forms:personData.dialog.namePlaceholder")}
              onChange={(event) => editName(event.target.value)} />
          </FormField>
          <FormField label={t("forms:personData.dialog.key")} required help={t("forms:personData.dialog.keyHelp")} error={errors.key} warning={keyReview?.warning}>
            {base
              // Guardada, la clave no cambia: el candado a la izquierda, como la de un campo de catálogo (130).
              ? <LockedKey value={draft.key} lockedLabel={t("forms:personData.dialog.keyLocked")} />
              : <MaxLengthInput value={draft.key} autoComplete="off" spellCheck={false} maxLength={personDataLimits.key} className="font-mono"
                placeholder={t("forms:personData.dialog.keyPlaceholder")} onChange={(event) => editKey(event.target.value)} />}
          </FormField>
          <FormField label={t("forms:personData.dialog.type")} required error={errors.type} warning={typeReview?.warning}>
            <Picker value={draft.type} disabled={inUse} adornment={typeReview?.adornment} className={typeReview?.className} onChange={(type) => edit({ type: type as FormPersonDataType })}
              options={personDataTypes.map((type) => ({ value: type, label: format.formatEnum("FormPersonDataType", type) }))} />
          </FormField>
          {draft.type === "Catalog" ? <FormField label={t("forms:personData.dialog.catalog")} required error={errors.catalogId} warning={catalogReview?.warning}>
            <CatalogCombo resource={personDataCatalogOptions} value={draft.catalog?.id ?? null} valueName={draft.catalog?.name ?? null} disabled={inUse}
              onChange={(catalog) => edit({ catalog: { id: catalog.id, name: catalog.name } })} />
          </FormField> : null}
          {removalShown !== null ? <CheckboxField checked={draft.confirmRemoval} error={errors.confirm}
            label={t("forms:personData.dialog.confirmRemoval", countOf(format, removalShown))}
            onCheckedChange={(confirmRemoval) => edit({ confirmRemoval })} /> : null}
          {base ? <CheckboxField label={t("forms:personData.dialog.active")} checked={draft.isActive} disabled={inUse}
            onCheckedChange={(isActive) => edit({ isActive })} /> : null}
          {inUse ? <div className="rounded-[0.5rem] bg-[var(--s2)] px-3 py-2.5 text-[0.8125rem] text-[var(--t2)]">
            {usedBy?.length
              ? <>
                <p>{t("forms:personData.dialog.inUse")}</p>
                <ul className="mt-1.5 list-disc pl-5 text-[var(--t1)]">
                  {usedBy.map((name) => <li key={name}>{name}</li>)}
                  {moreUses > 0 ? <li>{t("forms:personData.dialog.inUseMore", countOf(format, moreUses))}</li> : null}
                </ul>
              </>
              : <p>{t("forms:personData.dialog.inUseUnnamed", countOf(format, base.usedByCount))}</p>}
          </div> : null}
          <FormError message={general} />
        </DialogBody>
        {alreadySaved ? <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>{t("common:actions.close")}</Button>
        </DialogFooter> : <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>{t("common:actions.cancel")}</Button>
          <Button type="submit" pending={pending}>{t("forms:personData.dialog.save")}</Button>
        </DialogFooter>}
      </form>
    </DialogContent>
  </Dialog>;
}
