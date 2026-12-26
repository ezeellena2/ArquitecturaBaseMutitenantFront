import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage, isPermissionLossError } from "@/shared/api/errorMessage";
import { organizationReload } from "@/shared/api/organizationAvailability";
import { invalidateOfferedForms } from "@/shared/api/resourceOptions";
import { retryWhileInProgress } from "@/shared/api/useIdempotentMutation";
import { useFormat } from "@/shared/format/useFormat";
import { toastError, toastSuccess } from "@/shared/ui/sonner";
import {
  createFormPublication,
  fetchForm,
  fetchFormPublication,
  formFilterCountsQueryKey,
  formPublicationQueryKey,
  formQueryKey,
  formsDefinitionsQueryRoot,
} from "../api/forms";
import type { FormDetailResponse, FormPublicationResponse, FormPublicationState } from "../api/types";
import {
  isPublicationInProgress,
  type UnansweredPublicationAttempt,
} from "../lib/formPublication";
import { fetchFormRead, putFormReadInCache } from "../lib/formDetailCache";

interface TrackingHandlers {
  readonly onSuccess: (pub: FormPublicationResponse, freshForm: FormDetailResponse | null) => void;
  readonly onFailure: (err: unknown) => void;
}

/**
 * La publicación de un formulario desde su editor (E14 F5): la sigue con avisos en vivo mientras está en curso,
 * avisa «Publicamos la versión N.» solo en el editor donde empezó, y ante un corte de red
 * ofrece repetir el mismo intento, con la misma clave, mientras lo guardado sea lo que se comprobó. Todo lo que lee del
 * servidor va a la caché de la ficha, que es la única copia.
 */
export function useFormPublicationTracking(saved: FormDetailResponse, canAct: () => boolean) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const format = useFormat();
  const queryClient = useQueryClient();
  const formKey = formQueryKey(saved.id);

  const [pollingCut, setPollingCut] = useState(false);
  const [pending, setPending] = useState<{ attempt: UnansweredPublicationAttempt; formVersion: number } | null>(null);
  const [repeatingAttempt, setRepeatingAttempt] = useState(false);
  const startedHerePubIdRef = useRef<string | null>(null);
  const lifetimeRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    lifetimeRef.current = controller;
    return () => controller.abort();
  }, []);

  // Un intento sin respuesta vale para el contenido que se comprobó: si lo guardado cambió, ya no se repite.
  const unansweredAttempt = pending && pending.formVersion === saved.version ? pending.attempt : null;

  // Publicar o reactivar (E17) cambia la lista, el resumen de «Estado» y lo que ofrece «Enviar formulario» en un chat.
  const listChanged = () => {
    void queryClient.invalidateQueries({ queryKey: [...formsDefinitionsQueryRoot, "list"] });
    void queryClient.invalidateQueries({ queryKey: formFilterCountsQueryKey });
    void queryClient.invalidateQueries({ queryKey: [...formsDefinitionsQueryRoot, "overview"] });
    void invalidateOfferedForms(queryClient);
  };
  // Lo que se relee acá no cambia el borrador ni su versión en la caché: con otra versión trae solo la publicación.
  const putInCache = (fresh: FormDetailResponse) => putFormReadInCache(queryClient, fresh);
  const putPublicationInCache = (publication: FormPublicationResponse, extra: Partial<FormDetailResponse> = {}) => {
    queryClient.setQueryData<FormDetailResponse>(formKey, (previous) =>
      previous ? { ...previous, ...extra, publication } : previous);
    listChanged();
  };
  // Una lectura de la ficha que salió antes de que el servidor tomara la publicación no la puede borrar al llegar después:
  // se cancela antes de anotarla. La caché vuelve a lo último que se escribió en ella, así que no se pierde un guardado propio.
  const cancelEarlierReads = () => queryClient.cancelQueries({ queryKey: formKey, exact: true });

  const reload = async () => {
    await queryClient.fetchQuery({
      queryKey: formKey,
      queryFn: ({ signal }) => fetchFormRead(queryClient, saved.id, signal),
      staleTime: 0,
    });
    listChanged();
  };

  const notifyOriginatingOutcome = (pub: FormPublicationResponse) => {
    if (startedHerePubIdRef.current !== pub.id) return;
    if (pub.state === "Published") {
      startedHerePubIdRef.current = null;
      toastSuccess(t("forms:publication.toasts.published", { n: format.formatInteger(pub.versionNumber) }));
    } else if (pub.state === "Failed") {
      startedHerePubIdRef.current = null;
      toastError(t("forms:publication.toasts.failed", { n: format.formatInteger(pub.versionNumber) }));
    }
  };

  useEffect(() => {
    if (saved.publication && canAct()) notifyOriginatingOutcome(saved.publication);
  });

  const trackedPublicationId =
    saved.publication && isPublicationInProgress(saved.publication.state) && !pollingCut ? saved.publication.id : null;

  const trackingHandlersRef = useRef<TrackingHandlers>({ onSuccess: () => {}, onFailure: () => {} });
  useEffect(() => {
    trackingHandlersRef.current = {
      onSuccess: (pub, freshForm) => {
        const current = saved.publication;
        if (!canAct() || current?.id !== pub.id) return;
        if (freshForm) {
          putInCache(freshForm);
        } else if (
          current.state !== pub.state
          || current.errorCode !== pub.errorCode
          || (current.issues?.length ?? 0) !== (pub.issues?.length ?? 0)
          || current.flowName !== pub.flowName
        ) {
          putPublicationInCache(pub);
        }
        notifyOriginatingOutcome(pub);
      },
      onFailure: (err) => {
        if (!canAct() || trackedPublicationId === null || isPermissionLossError(err)) return;
        setPollingCut(true);
        // La organización en mantenimiento ya la dice la app entera.
        if (!organizationReload(err)) toastError(t("forms:publication.toasts.pollingCut"));
      },
    };
  });

  useQuery({
    queryKey: trackedPublicationId
      ? formPublicationQueryKey(saved.id, trackedPublicationId)
      : ([...formsDefinitionsQueryRoot, "detail", saved.id, "publications", "idle"] as const),
    queryFn: async ({ signal }) => {
      try {
        const pub = await fetchFormPublication(saved.id, trackedPublicationId!, signal);
        const freshForm = pub.state === "Published" ? await fetchForm(saved.id, signal) : null;
        if (!signal.aborted) trackingHandlersRef.current.onSuccess(pub, freshForm);
        return pub;
      } catch (err) {
        if (!signal.aborted) trackingHandlersRef.current.onFailure(err);
        throw err;
      }
    },
    enabled: trackedPublicationId !== null,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    meta: { silent: true },
  });

  const onAccepted = async ({ publicationId, state, versionNumber }: {
    readonly publicationId: string;
    readonly state: FormPublicationState;
    readonly versionNumber: number;
  }) => {
    await cancelEarlierReads();
    if (!canAct()) return;
    startedHerePubIdRef.current = publicationId;
    setPollingCut(false);
    setPending(null);
    const nextPub: FormPublicationResponse = { id: publicationId, state, versionNumber };
    putPublicationInCache(nextPub, { prefixLocked: true });
    if (!isPublicationInProgress(state)) {
      notifyOriginatingOutcome(nextPub);
      void reload();
    }
  };

  const onNetworkCut = async (attempt: UnansweredPublicationAttempt) => {
    const previousPubId = saved.publication?.id;
    const checkedVersion = saved.version;
    let contentChanged = false;
    try {
      const fresh = await fetchForm(saved.id);
      await cancelEarlierReads();
      if (!canAct()) return;
      const appeared = Boolean(
        fresh.publication
          && (fresh.publication.id !== previousPubId || fresh.publication.versionNumber === attempt.versionNumber),
      );
      putInCache(fresh);
      if (appeared && fresh.publication) {
        startedHerePubIdRef.current = fresh.publication.id;
        setPollingCut(false);
        setPending(null);
        notifyOriginatingOutcome(fresh.publication);
        return;
      }
      // El intento vale solo para el contenido que se revisó. Si mientras tanto alguien guardó otra versión, no se repite:
      // la caché conserva la versión propia (`putFormReadInCache`), así que la comparación va acá, con la que respondió.
      contentChanged = fresh.version !== checkedVersion;
    } catch {
      // Si releer también falla por red, conservamos la clave para «Repetir el mismo intento».
    }
    if (!canAct()) return;
    setPending(contentChanged ? null : { attempt, formVersion: checkedVersion });
  };

  const repeatAttempt = async () => {
    if (!unansweredAttempt || repeatingAttempt) return;
    const signal = lifetimeRef.current?.signal;
    if (!signal || signal.aborted) return;
    setRepeatingAttempt(true);
    try {
      const accepted = await retryWhileInProgress(
        () => createFormPublication(
          saved.id,
          { contentHash: unansweredAttempt.contentHash, reactivate: unansweredAttempt.reactivate },
          unansweredAttempt.idempotencyKey,
        ),
        signal,
      );
      if (!canAct()) return;
      await onAccepted({ publicationId: accepted.publicationId, state: accepted.state, versionNumber: unansweredAttempt.versionNumber });
    } catch (caught) {
      if (!canAct()) return;
      if (caught instanceof ApiError && caught.isNetworkError) {
        await onNetworkCut(unansweredAttempt);
      } else {
        setPending(null);
        try {
          await reload();
        } catch {
          // Conserva lo visible si la recarga posterior falla.
        }
      }
      if (!isPermissionLossError(caught)) {
        const msg = apiErrorMessage(caught, t);
        if (msg) toastError(msg);
      }
    } finally {
      if (canAct()) setRepeatingAttempt(false);
    }
  };

  const onChecked = async (nextPub: FormPublicationResponse) => {
    setPollingCut(false);
    if (nextPub.state === "Published") await reload();
    else putPublicationInCache(nextPub);
    notifyOriginatingOutcome(nextPub);
  };

  return { pollingCut, unansweredAttempt, repeatingAttempt, onAccepted, onNetworkCut, repeatAttempt, onChecked, reload, putInCache };
}
