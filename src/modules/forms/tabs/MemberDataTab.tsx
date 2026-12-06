import { useEffect, useEffectEvent, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage, isConcurrencyConflict } from "@/shared/api/errorMessage";
import { AssistantProposalMark, useAssistantProposal, useAssistantProposalFieldReview, useLoadAssistantProposalOnce } from "@/shared/assistant-actions";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import type { ModuleUserDetailTabProps } from "@/shared/modules/types";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { FixedActions } from "@/shared/ui/app/FixedActions";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { ConcurrencyBanner } from "@/shared/ui/ConcurrencyBanner";
import { EmptyState } from "@/shared/ui/EmptyState";
import { FormField } from "@/shared/ui/FormField";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { Picker } from "@/shared/ui/Picker";
import { Section, SectionFields } from "@/shared/ui/Section";
import { personDataChoiceOptions } from "../api/personData";
import type { FormMemberPersonDataResponse, FormPersonDataValueResponse } from "../api/types";
import { MaxLengthInput } from "../components/catalog/CatalogCells";
import { personDataLimits } from "../lib/personData";
import { memberDataEditAction, memberDataProposalBase, memberDataProposalFields, toProposedMemberData } from "../lib/personDataProposal";
import { useMemberData, useMemberDataRead } from "./useMemberData";

/// La pestaña «Datos» de la ficha de un usuario (FRM-Usuario-Datos y M-FRM-Usuario-Datos), que el registro de Formularios
/// suma a la ficha: un campo por cada dato activo de la organización, en el orden en que llegan, y sus propios botones. Se
/// guarda aparte del acceso. Mientras carga, la caja; si no carga, su error con «Reintentar», adentro de la pestaña.
export function MemberDataTab({ memberId, onDirtyChange }: ModuleUserDetailTabProps) {
  const { t } = useTranslation(["forms", "common"]);
  const read = useMemberDataRead(memberId);
  if (read.data) return <MemberDataForm memberId={memberId} read={read.data} onDirtyChange={onDirtyChange} />;
  if (read.isPending) return <FormSkeleton zones={1} />;
  return <Section title={t("forms:memberData.title")}>
    <EmptyState framed={false} title={t("forms:memberData.loadError")} description={apiErrorMessage(read.error, t)}
      action={<Button type="button" variant="outline" onClick={() => { void read.refetch(); }}>{t("common:actions.retry")}</Button>} />
  </Section>;
}

interface MemberDataFormProps {
  memberId: string;
  /** La última lectura: el formulario arranca con la primera, y de esta toma el texto de una opción guardada. */
  read: FormMemberPersonDataResponse;
  onDirtyChange: (dirty: boolean) => void;
}

function MemberDataForm({ memberId, read, onDirtyChange }: MemberDataFormProps) {
  const { t } = useTranslation(["forms", "common"]);
  const { phone } = useAppChrome();
  // «Cargar los datos de una persona» que propone el asistente (B13, F7): lo propuesto entra una vez, sin guardar, sobre lo que
  // la pestaña leyó; «Revisá» en lo dudoso mientras siga lo propuesto, y después del guardado la propuesta queda aplicada.
  const [opened] = useState(read);
  const proposalFields = useMemo(() => memberDataProposalFields(opened.definitions), [opened]);
  const proposalBase = useMemo(() => memberDataProposalBase(opened), [opened]);
  const proposal = useAssistantProposal(memberDataEditAction, toProposedMemberData, proposalBase, proposalFields);
  const ready = proposal.status === "ready" ? proposal : undefined;
  const data = useMemberData(memberId, read, ready ? (version) => { void ready.markApplied(version); } : undefined);
  const [proposed, setProposed] = useState<{ values: Readonly<Record<string, string>>; labels: Readonly<Record<string, string>> }>();
  useLoadAssistantProposalOnce(ready, (next) => {
    setProposed(next.formValues);
    for (const [id, value] of Object.entries(next.formValues.values)) {
      if (value !== (data.values[id] ?? "")) data.change(id, value);
    }
  });
  const review = useAssistantProposalFieldReview();
  const reviewOf = (id: string) => (ready && proposed && (data.values[id] ?? "") === proposed.values[id] ? review([ready.doubtOf(id)]) : undefined);
  // La ficha pregunta antes de salir mientras la pestaña tiene cambios sin guardar.
  const reportDirty = useEffectEvent(onDirtyChange);
  useEffect(() => { reportDirty(data.isDirty); }, [data.isDirty]);
  useEffect(() => () => reportDirty(false), []);
  // El 409, en su cartel con «Ver lo nuevo» y «Seguir editando»; lo demás que no es de un dato, en el rojo de la pestaña.
  const message = data.failure && !isConcurrencyConflict(data.failure) ? apiErrorMessage(data.failure, t) : null;
  const definitions = data.shown.definitions;

  // FRM-Usuario-Datos: sin cambios, los dos botones van apagados; mientras guarda, «Guardando…».
  const buttons = <>
    <Button type="button" variant="outline" disabled={!data.isDirty} onClick={data.discard}>{t(phone ? "forms:memberData.discardShort" : "forms:memberData.discard")}</Button>
    <Button type="button" disabled={!data.isDirty} pending={data.isSaving} onClick={data.save}>{t("forms:memberData.save")}</Button>
  </>;

  return <div className="flex flex-1 flex-col gap-4 max-md:gap-0">
    <ConcurrencyBanner error={data.failure} isDirty={data.isDirty} onSeeNew={data.seeNew} onContinueEditing={data.continueEditing} />
    {message ? <Banner tone="danger" className="max-md:mx-4 max-md:mt-3">{message}</Banner> : null}
    {/* FRM-Usuario-Datos: la caja «Datos», con los campos en dos columnas y sus botones abajo, a la derecha. M-FRM-Usuario-Datos:
        en el teléfono, los campos sueltos sobre blanco y los botones fijos abajo. */}
    {proposed ? <p className="max-md:px-4 max-md:pt-3"><AssistantProposalMark /></p> : null}
    <Section title={t("forms:memberData.title")} phone="untitled">
      {definitions.length === 0 ? <EmptyState framed={false} title={t("forms:memberData.empty")} /> : <>
        <SectionFields className="grid gap-4 md:grid-cols-2 max-md:flex max-md:flex-col max-md:gap-3.5 max-md:px-4 max-md:pt-1">
          {definitions.map((item) => <FormField key={item.id} label={item.name} error={data.errorOf(item.id)} warning={reviewOf(item.id)?.warning}>
            {item.type === "Catalog"
              ? <ChoiceValue dataId={item.id} value={data.values[item.id] ?? ""} saved={read.values[item.id]} onChange={(next) => data.change(item.id, next)}
                proposed={proposed?.labels[item.id] !== undefined ? { value: proposed.values[item.id], label: proposed.labels[item.id] } : undefined} />
              : <MaxLengthInput value={data.values[item.id] ?? ""} maxLength={personDataLimits.value} onChange={(event) => data.change(item.id, event.target.value)} />}
          </FormField>)}
        </SectionFields>
        {phone ? null : <div className="flex justify-end gap-2 border-t border-[var(--borde)] px-4 py-3">{buttons}</div>}
      </>}
    </Section>
    {phone && definitions.length > 0 ? <FixedActions>{buttons}</FixedActions> : null}
  </div>;
}

interface ChoiceValueProps {
  dataId: string;
  /** La opción elegida, por su identidad; "" sin valor. */
  value: string;
  /** Lo guardado del dato: su texto, también el de una opción dada de baja. */
  saved: FormPersonDataValueResponse | undefined;
  /** La opción que propuso el asistente, con su texto, para mostrarla antes de abrir la pieza. */
  proposed?: { value: string; label: string };
  onChange: (value: string) => void;
  id?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}

/// Un dato «De un catálogo»: la pieza (262) con las opciones activas de su fuente, que pide al servidor al abrirse. La guardada
/// que está dada de baja va primera, con «De baja» en gris, y se conserva mientras no se elija otra. «Sin valor», arriba de
/// todo, lo vacía como se vacía un dato de texto: se guarda nulo y la persona deja de filtrarse por ese dato.
function ChoiceValue({ dataId, value, saved, proposed, onChange, id, ...aria }: ChoiceValueProps) {
  const { t } = useTranslation("forms");
  const [opened, setOpened] = useState(false);
  const options = useResourceOptions(useMemo(() => personDataChoiceOptions(dataId), [dataId]), opened);
  const chosenId = value === "" ? null : value;
  const known = options.knownItems.find((item) => item.id === chosenId);
  const chosen = known ? { label: known.text, inactive: false } : saved && saved.value === chosenId ? saved
    : proposed && proposed.value === chosenId ? { label: proposed.label, inactive: false } : undefined;
  return <Picker id={id} value={chosenId} remote={options.remote} placeholder={t("catalog.fieldValues.choose")}
    aria-invalid={aria["aria-invalid"]} aria-describedby={aria["aria-describedby"]}
    options={options.items.map((item) => ({ value: item.id, label: item.text }))}
    selectedOptions={chosenId ? [{ value: chosenId, label: chosen?.label ?? "", description: chosen?.inactive ? t("catalog.status.inactive") : undefined }] : []}
    first={{ value: "", label: t("catalog.fieldValues.none") }}
    onOpenChange={(open) => { if (open) setOpened(true); }}
    onChange={(next) => { if (next !== value) onChange(next); }} />;
}
