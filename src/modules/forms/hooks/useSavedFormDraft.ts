import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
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
  toUpdateDraftRequest,
  validateFormDraft,
  type FormDraftState,
} from "../lib/formDraft";
import { rejectedQuestionKey } from "../lib/formDesignViews";
import { putFormInCache, putSavedFormInCache } from "../lib/formDetailCache";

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
 * solo lo del cliente: el borrador y la lectura sobre la que se armó (`origin`), cuya versión viaja en el `PUT`. Esa base es
 * la lectura inicial o la que eligió la persona, y después la de cada guardado propio; una relectura de la ficha no la
 * cambia (formularios.md). Si otra persona guardó, el guardado responde 409 y muestra el conflicto lado a lado en lugar de
 * pisar lo suyo. Lo escrito mientras se guarda queda como cambio sin guardar.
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
  // Las versiones de las que partieron los guardados propios: una ficha con alguna de ellas en la caché ya quedó atrás.
  const replacedVersions = useRef(new Set<number>());

  const saveMutation = useMutation({
    mutationFn: (request: UpdateFormDraftRequest) => updateFormDraft(saved.id, request),
    meta: { handlesError: true },
  });
  const saving = saveMutation.isPending || recoveringCut;

  const isDirty = saved.canManage && isDraftDirty(draft, origin);
  const hasSideBySideConflict = isFormConflict(saveError) && conflictFresh !== null && !conflictUnreadable;

  const requestOpen = (key: string) => setOpenRequest((previous) => ({ key, round: (previous?.round ?? 0) + 1 }));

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
    putFormInCache(queryClient, fresh);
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

  /** Guarda. Si algo del formulario (y no de una pregunta) está mal, devuelve `false` para que la pantalla lo muestre. */
  const save = (): boolean => {
    if (saving) return true;
    const check = validateFormDraft(draft, { isNew: false, prefixLocked: saved.prefixLocked }, t, format.formatInteger);
    setSubmitted(true);
    if (!check.valid) {
      const firstKey = Object.keys(check.errors.byItemKey)[0];
      if (firstKey) requestOpen(firstKey);
      return firstKey !== undefined;
    }
    setSaveError(null);

    const sentDraft = draft;
    const sentVersion = origin.version;
    const lockedPrefix = saved.prefixLocked ? saved.prefix : undefined;
    const sent = toUpdateDraftRequest(draft, sentVersion, lockedPrefix, undefined, origin.offerWhen);
    const adopt = (fresh: FormDetailResponse, savedDraft: FormDraftState) => {
      setOrigin(fresh);
      setDraft((current) => keepEditsMadeWhileSaving(current, sentDraft, savedDraft));
      setSubmitted(false);
      clearSaveState();
      replacedVersions.current.add(sentVersion);
      putSavedFormInCache(queryClient, fresh, replacedVersions.current);
      toastSuccess(t("forms:formEditor.saved", { name: fresh.name }));
    };

    // Viaja con los filtros fijos guardados como los escribe la persona; `sent`, como se guardaron, para comparar con lo que vuelve.
    saveMutation.mutate(toUpdateDraftRequest(draft, sentVersion, lockedPrefix, format, origin.offerWhen), {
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
        const rejected = rejectedQuestionKey(err, draft.items);
        if (rejected) requestOpen(rejected);
      },
    });
    return true;
  };

  /** «Usar lo guardado» del conflicto: el borrador pasa a ser lo que guardó la otra persona. */
  const takeSaved = () => {
    if (conflictFresh) resetTo(conflictFresh);
  };

  /** «Conservar mis cambios»: el borrador queda, sobre la versión nueva, sin las identidades que ya no existen. */
  const keepMine = () => {
    if (!conflictFresh) return;
    setOrigin(conflictFresh);
    const merged = (draft.offerWhen ?? "").trim() === (origin.offerWhen ?? "")
      ? { ...draft, offerWhen: conflictFresh.offerWhen ?? undefined } : draft;
    setDraft(reconcileDraftWithFresh(merged, conflictFresh));
    clearSaveState();
    putFormInCache(queryClient, conflictFresh);
  };

  /**
   * Lo guardado cambió de versión por una acción propia que no toca el diseño (la baja): el borrador sigue sobre la nueva, con
   * lo que se haya escrito mientras se releía. Si el contenido cambió, lo guardó otra persona, y de eso avisa el 409.
   */
  const rebase = (fresh: FormDetailResponse) => {
    if (isDraftDirty(draftFromFormDetail(origin), fresh)) return;
    setOrigin(fresh);
    putFormInCache(queryClient, fresh);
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
    rebase,
    resetTo,
  };
}
