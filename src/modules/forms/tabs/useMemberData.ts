import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { isOrganizationAvailabilityError } from "@/shared/api/organizationAvailability";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { toastError, toastSuccess } from "@/shared/ui/sonner";
import { catalogOffersQueryRoot } from "../api/catalogs";
import { fetchMemberPersonData, memberPersonDataQueryKey, personDataQueryRoot, updateMemberPersonData } from "../api/personData";
import type { FormMemberPersonDataResponse, UpdateMemberPersonDataRequest } from "../api/types";

/** Lo que se edita en la pestaña: el valor de cada dato activo por su identidad, el texto o la opción; "" es «sin valor». */
export interface MemberDataValues {
  values: Record<string, string>;
}

/** Lo que muestra la pestaña para una lectura: cada dato activo con su valor guardado, o vacío. */
export function memberDataValues(read: FormMemberPersonDataResponse): MemberDataValues {
  return { values: Object.fromEntries(read.definitions.map((item) => [item.id, read.values[item.id]?.value ?? ""])) };
}

/**
 * Lo que se manda (precisión 1, «guarda por delta»): solo los datos que cambiaron, por su identidad. Un texto que quedó vacío,
 * o con solo espacios, limpia el dato (`null`); los que no cambiaron no van, y el servidor los conserva.
 */
export function memberDataDelta(saved: Readonly<Record<string, string | undefined>>, current: Readonly<Record<string, string>>): Record<string, string | null> {
  const delta: Record<string, string | null> = {};
  for (const [id, value] of Object.entries(current)) {
    if (value === (saved[id] ?? "")) continue;
    const text = value.trim();
    delta[id] = text === "" ? null : text;
  }
  return delta;
}

/** Lo que el servidor rechazó en un dato (`values.{id}`, `Forms.PersonData.ValueInvalid`): va debajo de ese campo. */
export function memberDataValueErrors(error: unknown, ids: readonly string[]): { fields: [string, string][]; unmapped: boolean } {
  if (!(error instanceof ApiError) || !error.errors) return { fields: [], unmapped: true };
  const fields: [string, string][] = [];
  let unmapped = false;
  for (const [key, messages] of Object.entries(error.errors)) {
    const id = key.startsWith("values.") ? key.slice("values.".length) : "";
    if (ids.includes(id) && messages[0]) fields.push([id, messages[0]]);
    else unmapped = true;
  }
  return { fields, unmapped };
}

/** La lectura de la pestaña: los datos activos de la organización, los valores de la persona y la versión de su fila. */
export function useMemberDataRead(memberId: string) {
  return useQuery({
    queryKey: memberPersonDataQueryKey(memberId),
    queryFn: ({ signal }) => fetchMemberPersonData(memberId, signal),
    // La pestaña dice su error adentro, con «Reintentar»: sin aviso abajo.
    meta: { silent: true },
  });
}

interface SaveVariables {
  request: UpdateMemberPersonDataRequest;
  /** Lo que se veía al guardar: pasa a ser lo guardado. */
  sent: MemberDataValues;
}

/**
 * El formulario de la pestaña «Datos» (FRM-Usuario-Datos), con `useEditForm`: arranca con la lectura, manda su versión (`null`
 * si la persona todavía no tiene fila) y, después de guardar, la que respondió el guardado. Una relectura de fondo no pisa
 * lo escrito. Se guarda aparte del acceso y solo lo que cambió. Los errores quedan en la pestaña: el de un dato, debajo de
 * su campo; el 409 y los demás, en su cartel; una falla de la red o del servidor, en el aviso del tablero, con lo escrito.
 */
export function useMemberData(memberId: string, read: FormMemberPersonDataResponse, onSaved?: (version: number) => void) {
  const { t } = useTranslation("forms");
  const client = useQueryClient();
  const { form, version, resetTo, wrote } = useEditForm({ read, toValues: memberDataValues });
  const values = useWatch({ control: form.control, name: "values" });
  // Los datos que se muestran: los de la lectura con que arrancó o se reinició el formulario.
  const [shown, setShown] = useState(read);
  const [failure, setFailure] = useState<unknown>();

  function adopt(next: FormMemberPersonDataResponse) {
    resetTo(next);
    setShown(next);
    setFailure(undefined);
  }

  const mutation = useMutation({
    mutationFn: ({ request }: SaveVariables) => updateMemberPersonData(memberId, request),
    // La pestaña dice todos sus errores: la red y el servidor, con el texto de su tablero.
    meta: { handlesError: true },
    onSuccess: async (result, { request, sent }) => {
      setFailure(undefined);
      form.reset(sent);
      toastSuccess(t("memberData.saved"));
      onSaved?.(result.version);
      // Los valores cambian la tabla de «Datos de las personas», la vista previa y el máximo por persona de un catálogo.
      await Promise.all([client.invalidateQueries({ queryKey: personDataQueryRoot }), client.invalidateQueries({ queryKey: catalogOffersQueryRoot })]);
      const fresh = client.getQueryData<FormMemberPersonDataResponse>(memberPersonDataQueryKey(memberId));
      if (request.version != null) wrote(request.version, result.version, fresh);
      // La primera vez la persona no tenía fila: la versión sale de la relectura, si es la que respondió el guardado. Si
      // otra persona guardó en el medio, la base sigue sin versión y el próximo guardado da 409, con «Ver lo nuevo».
      else if (fresh?.version === result.version) adopt(fresh);
    },
    onError: (error) => {
      if (error instanceof ApiError && (error.isNetworkError || error.status >= 500)) {
        // Sin la base de la organización no se sabe si se guardó: lo dice el back.
        toastError(isOrganizationAvailabilityError(error) ? apiErrorMessage(error, t) : t("memberData.notSaved"));
        return;
      }
      const { fields, unmapped } = memberDataValueErrors(error, shown.definitions.map((item) => item.id));
      for (const [id, message] of fields) form.setError(`values.${id}`, { type: "server", message });
      if (unmapped) setFailure(error);
    },
  });

  return {
    shown,
    values,
    isDirty: form.formState.isDirty,
    errorOf: (id: string) => form.formState.errors.values?.[id]?.message,
    failure,
    isSaving: mutation.isPending,
    change(id: string, value: string) {
      form.setValue(`values.${id}`, value, { shouldDirty: true });
      form.clearErrors(`values.${id}`);
      setFailure(undefined);
    },
    save() {
      // Una copia: `getValues` devuelve el registro vivo, y lo que se escriba mientras guarda no es lo que se mandó.
      const sent: MemberDataValues = { values: { ...form.getValues().values } };
      const delta = memberDataDelta(form.formState.defaultValues?.values ?? {}, sent.values);
      // Un segundo toque mientras guarda no manda otra vez lo mismo.
      if (mutation.isPending || Object.keys(delta).length === 0) return;
      setFailure(undefined);
      mutation.mutate({ request: { values: delta, version: version ?? null }, sent });
    },
    /** «Descartar cambios»: vuelve a la última lectura de lo guardado, con su versión. */
    discard: () => adopt(client.getQueryData<FormMemberPersonDataResponse>(memberPersonDataQueryKey(memberId)) ?? shown),
    /** «Ver lo nuevo» del 409: vuelve a leer y suelta lo escrito. Si la relectura falla, el cartel sigue y se puede volver a probar. */
    seeNew() {
      void client.fetchQuery({ queryKey: memberPersonDataQueryKey(memberId), queryFn: ({ signal }) => fetchMemberPersonData(memberId, signal), staleTime: 0 })
        .then(adopt, () => undefined);
    },
    continueEditing: () => setFailure(undefined),
  };
}
