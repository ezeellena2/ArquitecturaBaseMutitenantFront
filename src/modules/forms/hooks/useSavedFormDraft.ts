import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { actionErrorMessage, apiErrorMessage } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { toastError, toastSuccess } from "@/shared/ui/sonner";
import { fetchForm, formQueryKey, updateFormDraft } from "../api/forms";
import type { FormDetailResponse, UpdateFormDraftRequest } from "../api/types";
import { formFieldErrors, isFormConflict, isShownInFormField } from "../errors";
import {
  applyDraftUpdated,
  draftFromFormDetail,
  isDraftDirty,
  keepEditsMadeWhileSaving,
  matchesSavedContentIgnoringIds,
  reconcileDraftWithFresh,
  splitEditorItems,
  toUpdateDraftRequest,
  validateFormDraft,
  type FormDraftState,
} from "../lib/formDraft";
import { putFormInCache } from "../lib/formDetailCache";

/** La pregunta o el título que el editor abre (y lleva a la vista): `round` lo vuelve a abrir aunque sea el mismo. */
export interface FormOpenRequest {
  readonly key: string;
  readonly round: number;
}

function openRequestFor(draft: FormDraftState, questionId: string | null): FormOpenRequest | null {
  if (!questionId) return null;
  const match = draft.items.find((item) => item.itemKind === "question" && item.question.fieldId === questionId);
  return match?.itemKind === "question" ? { key: match.question.localKey, round: 1 } : null;
}

/**
 * El borrador de un formulario guardado (E14 F3). La ficha vive en la caché de `formQueryKey(id)` (`saved`), y acá queda
 * solo lo del cliente: el borrador y la lectura sobre la que se armó (`origin`), cuya versión viaja en el `PUT`. Sin
 * cambios sin guardar, el borrador sigue a lo guardado; con cambios, conserva esa lectura aunque la ficha se relea (una
 * publicación que termina, otra persona que guarda), así el guardado responde 409 y muestra el conflicto lado a lado en
 * lugar de pisar lo que guardó otro. Lo escrito mientras se guarda queda como cambio sin guardar.
 */
export function useSavedFormDraft(saved: FormDetailResponse, initialQuestionId: string | null) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const queryClient = useQueryClient();
  const formKey = formQueryKey(saved.id);

  const [initial] = useState(() => {
    const first = draftFromFormDetail(saved);
    return { draft: first, open: openRequestFor(first, initialQuestionId) };
  });
  const [origin, setOrigin] = useState(saved);
  const [draft, setDraft] = useState<FormDraftState>(initial.draft);
  const [openRequest, setOpenRequest] = useState<FormOpenRequest | null>(initial.open);
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState<unknown>(null);
  const [conflictFresh, setConflictFresh] = useState<FormDetailResponse | null>(null);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [conflictUnreadable, setConflictUnreadable] = useState(false);
  const [recoveringCut, setRecoveringCut] = useState(false);

  const saveMutation = useMutation({
    mutationFn: (request: UpdateFormDraftRequest) => updateFormDraft(saved.id, request),
    meta: { handlesError: true },
  });
  const saving = saveMutation.isPending || recoveringCut;

  if (saved.version > origin.version && !saving && !isDraftDirty(draft, origin)) {
    setOrigin(saved);
    setDraft(draftFromFormDetail(saved));
  }

  const isDirty = saved.canManage && isDraftDirty(draft, origin);
  const hasSideBySideConflict = isFormConflict(saveError) && conflictFresh !== null && !conflictUnreadable;

  const requestOpen = (key: string) => setOpenRequest((previous) => ({ key, round: (previous?.round ?? 0) + 1 }));

  // Un guardado que responde tarde no baja la caché: si ya tiene una versión más nueva, el borrador sin cambios la toma
  // (arriba) y, con cambios, el próximo guardado muestra el conflicto.
  const putInCache = (fresh: FormDetailResponse) => putFormInCache(queryClient, fresh);

  const clearSaveState = () => {
    setSaveError(null);
    setConflictFresh(null);
    setConflictOpen(false);
    setConflictUnreadable(false);
  };

  /** El borrador vuelve a ser `fresh`, sin cambios sin guardar ni errores. */
  const resetTo = (fresh: FormDetailResponse) => {
    setOrigin(fresh);
    setDraft(draftFromFormDetail(fresh));
    setSubmitted(false);
    clearSaveState();
    putInCache(fresh);
  };

  const reloadSaved = async () => {
    const fresh = await queryClient.fetchQuery({
      queryKey: formKey,
      queryFn: ({ signal }) => fetchForm(saved.id, signal),
      staleTime: 0,
    });
    resetTo(fresh);
  };

  const edit = useEditPage({
    isDirty,
    error: hasSideBySideConflict ? undefined : saveError,
    onSeeNew: () => {
      void reloadSaved();
    },
    onContinueEditing: () => {
      setSaveError(null);
    },
    errorMessage: (err) => (isShownInFormField(err) ? null : actionErrorMessage(err, t)),
  });

  const validation = submitted
    ? validateFormDraft(draft, { isNew: false, prefixLocked: saved.prefixLocked }, t, format.formatInteger)
    : { valid: true, errors: { byItemKey: {} } };

  const change = (next: FormDraftState) => {
    if (saveError && !hasSideBySideConflict) setSaveError(null);
    setDraft(next);
  };

  const save = () => {
    if (saving) return;
    const check = validateFormDraft(draft, { isNew: false, prefixLocked: saved.prefixLocked }, t, format.formatInteger);
    setSubmitted(true);
    if (!check.valid) {
      const firstKey = Object.keys(check.errors.byItemKey)[0];
      if (firstKey) requestOpen(firstKey);
      return;
    }
    setSaveError(null);

    const sentDraft = draft;
    const sent = toUpdateDraftRequest(draft, origin.version, saved.prefixLocked ? saved.prefix : undefined);
    const adopt = (fresh: FormDetailResponse, savedDraft: FormDraftState) => {
      setOrigin(fresh);
      setDraft((current) => keepEditsMadeWhileSaving(current, sentDraft, savedDraft));
      setSubmitted(false);
      clearSaveState();
      putInCache(fresh);
      toastSuccess(t("forms:formEditor.saved", { name: fresh.name }));
    };

    saveMutation.mutate(sent, {
      onSuccess: (updated) => {
        if (!edit.canAct()) return;
        const current = queryClient.getQueryData<FormDetailResponse>(formKey) ?? origin;
        const { nextDraft, nextSaved } = applyDraftUpdated(sentDraft, current, sent, updated);
        adopt(nextSaved, nextDraft);
      },
      onError: async (err) => {
        if (!edit.canAct()) return;
        if (err instanceof ApiError && err.isNetworkError) {
          setRecoveringCut(true);
          try {
            const fresh = await fetchForm(saved.id);
            if (!edit.canAct()) return;
            if (matchesSavedContentIgnoringIds(sent, fresh)) {
              adopt(fresh, applyDraftUpdated(sentDraft, fresh, sent, fresh).nextDraft);
              return;
            }
          } catch {
            // La relectura también falló: se conserva el borrador y la versión previa en pantalla.
          } finally {
            setRecoveringCut(false);
          }
          toastError(t("forms:formEditor.notSaved"));
          return;
        }

        if (isFormConflict(err)) {
          setSaveError(err);
          try {
            const fresh = await fetchForm(saved.id);
            if (!edit.canAct()) return;
            setConflictFresh(fresh);
            setConflictUnreadable(false);
            setConflictOpen(true);
          } catch {
            if (!edit.canAct()) return;
            setConflictUnreadable(true);
          }
          return;
        }

        if (err instanceof ApiError && (err.status >= 500 || err.status === 429)) {
          toastError(apiErrorMessage(err, t));
          return;
        }

        setSaveError(err);
        const firstServerErr = formFieldErrors(err).find((fe) => fe.list === "questions" && fe.index !== null);
        if (firstServerErr && firstServerErr.index !== null) {
          const offending = splitEditorItems(draft.items).questions[firstServerErr.index];
          if (offending) requestOpen(offending.localKey);
        }
      },
    });
  };

  /** «Usar lo guardado» del conflicto: el borrador pasa a ser lo que guardó la otra persona. */
  const takeSaved = () => {
    if (conflictFresh) resetTo(conflictFresh);
  };

  /** «Conservar mis cambios»: el borrador queda, sobre la versión nueva, sin las identidades que ya no existen. */
  const keepMine = () => {
    if (!conflictFresh) return;
    setOrigin(conflictFresh);
    setDraft(reconcileDraftWithFresh(draft, conflictFresh));
    clearSaveState();
    putInCache(conflictFresh);
  };

  const discard = () => {
    setDraft(draftFromFormDetail(origin));
    setSubmitted(false);
    clearSaveState();
    setOpenRequest(null);
  };

  return {
    draft,
    change,
    isDirty,
    saving,
    saveError,
    serverErrors: formFieldErrors(saveError),
    validation,
    openRequest,
    requestOpen,
    hasSideBySideConflict,
    conflict: { fresh: conflictFresh, open: conflictOpen, setOpen: setConflictOpen },
    edit,
    save,
    takeSaved,
    keepMine,
    discard,
    resetTo,
    putInCache,
  };
}
