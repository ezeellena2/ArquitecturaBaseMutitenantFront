import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronDown, Plus } from "lucide-react";
import type { TFunction } from "i18next";
import { useId, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { cn } from "@/shared/lib/utils";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/shared/ui/dropdown-menu";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { FormField } from "@/shared/ui/FormField";
import { IconButton } from "@/shared/ui/IconButton";
import { CloseIcon } from "@/shared/ui/icons";
import { InfoTip } from "@/shared/ui/InfoTip";
import { Picker } from "@/shared/ui/Picker";
import { ActionMenuItem, PhoneActionsSheet } from "@/shared/ui/RowActions";
import {
  catalogOfferMaximumsQueryKey,
  catalogOfferPreviewQueryKey,
  fetchCatalogOfferMaximums,
  previewCatalogOffer,
  sampleMemberOptions,
} from "../api/catalogs";
import { personDataOptions } from "../api/personData";
import type {
  FormCatalogFieldDetail,
  FormCatalogOfferMaximumsRequest,
  FormCatalogOfferMaximumsResponse,
  FormCatalogOfferPreviewRequest,
  FormCatalogResponse,
  FormPersonDataOptionRow,
} from "../api/types";
import type { FormFieldError } from "../errors";
import { useCatalogFieldSources, type CatalogSourceItem } from "../hooks/useCatalogFieldSources";
import type { FieldValue } from "../lib/catalogValues";
import { nextEditorKey, type FormQuestionDraft } from "../lib/formDraft";
import {
  isRecipientFilterComplete,
  toRecipientFilterInput,
  writtenRecipientFilterValue,
  type RecipientFilterDraft,
  type RecipientFilterErrors,
  type RecipientFilterMode,
} from "../lib/recipientFilters";
import { questionReferenceId } from "../lib/formDraftLogic";
import { personDataPath } from "../registration";
import { FieldValueControl } from "./catalog/CatalogCells";

export interface RecipientFiltersZoneProps {
  readonly question: FormQuestionDraft;
  readonly answerSources?: readonly FormQuestionDraft[];
  /** El catálogo a mano de la pregunta, con sus campos; `undefined` sin `formcatalogs.read`. */
  readonly catalog: FormCatalogResponse | undefined;
  readonly editable: boolean;
  readonly canReadCatalogs: boolean;
  readonly localErrors?: Readonly<Record<string, RecipientFilterErrors>>;
  readonly serverErrors: readonly FormFieldError[];
  readonly onChange: (filters: readonly RecipientFilterDraft[]) => void;
}

/**
 * «Qué opciones ve cada persona» (E16, `FRM-Editor-16` y `M-FRM-Editor-16`): una zona de la pregunta que arranca plegada,
 * con lo configurado en su banda, y se abre sola con un error o un aviso (145). Abierta, un solo «Agregar filtro ▾» con sus
 * dos opciones y sus motivos (134), cada filtro en su recuadro y en la pieza (262), y debajo «Como si lo recibiera», el máximo
 * por persona y cuántas personas no tienen el dato, sobre los filtros sin guardar. Sin `formcatalogs.read` no hay vista previa.
 */
export function RecipientFiltersZone({ question, answerSources: priorQuestions, catalog, editable, canReadCatalogs, localErrors, serverErrors, onChange }: RecipientFiltersZoneProps) {
  const { t } = useTranslation("forms");
  const { phone } = useAppChrome();
  const format = useFormat();
  const me = useCurrentUser();
  const permissions = me.data?.effectivePermissions.organization ?? [];
  const canLoadData = permissions.includes("formpersondata.manage") && permissions.includes("users.manage");
  // La persona de ejemplo, solo para quien ya ve los datos de las personas (decisión del 2026-12-06): `users.manage`, como en la
  // pestaña «Datos», o `formpersondata.manage` con `users.read`, como en la tabla de valores. El back decide igual.
  const canPickSample = permissions.includes("users.manage")
    || (permissions.includes("formpersondata.manage") && permissions.includes("users.read"));
  const filters = question.recipientFilters ?? [];
  const answerSources = priorQuestions ?? [];
  const showAnswer = priorQuestions !== undefined;
  const catalogId = question.catalogId ?? "";
  const [open, setOpen] = useState(false);
  const [seenAlertKey, setSeenAlertKey] = useState("||");

  const filterFields = (catalog?.fields ?? []).filter((field) => field.isActive && field.role === "Filter");
  const fieldOf = (id: string | null) => (id ? catalog?.fields.find((field) => field.id === id) : undefined);
  const sourceItem = useCatalogFieldSources(canReadCatalogs ? filterFields : [], canReadCatalogs ? [{
    draft: { fields: Object.fromEntries(filters.filter((filter) => filter.mode === "fixed" && filter.fieldId).map((filter) => [filter.fieldId!, filter.value])) },
  }] : []);

  const personData = useResourceOptions(personDataOptions, open && editable);
  const hasAnswer = filters.some((filter) => filter.mode === "answer");
  const complete = !hasAnswer && filters.length > 0 && filters.every(isRecipientFilterComplete);
  const inputs = filters.map((filter) => toRecipientFilterInput(filter, format));
  const maxKey = useDebouncedValue(complete ? JSON.stringify({ multiple: question.catalogMultiple, filters: inputs }) : "");
  const maxRequest = maxKey ? (JSON.parse(maxKey) as FormCatalogOfferMaximumsRequest) : null;
  const maximums = useQuery({
    queryKey: catalogOfferMaximumsQueryKey(catalogId, maxRequest ?? {}),
    queryFn: ({ signal }) => fetchCatalogOfferMaximums(catalogId, maxRequest!, signal),
    enabled: canReadCatalogs && Boolean(catalogId) && maxRequest !== null,
    placeholderData: keepPreviousData,
    meta: { silent: true },
  });
  const maxData = complete && maxRequest ? maximums.data : undefined;

  const localKeys = Object.keys(localErrors ?? {}).join(",");
  const filterServerErrors = serverErrors.filter((err) => err.field === "recipientFilter");
  const maxAlert = maxData && (maxData.max === 0 || maxData.max > maxData.limit) ? `${maxData.max}/${maxData.limit}` : "";
  // La zona se abre sola cuando cambia lo que avisa: un filtro sin completar, un rechazo del servidor (su filtro y su texto) o el máximo.
  const serverAlert = filterServerErrors.map((filterError) => `${filterError.filterIndex ?? ""}:${filterError.message}`).join(",");
  const alertKey = `${localKeys}|${serverAlert}|${maxAlert}`;
  if (alertKey !== seenAlertKey) {
    setSeenAlertKey(alertKey);
    if (alertKey !== "||") setOpen(true);
  }

  const usedIds = new Set(filters.map((filter) => filter.fieldId).filter(Boolean));
  const freeFields = filterFields.filter((field) => !usedIds.has(field.id));
  const freeCatalogFields = freeFields.filter((field) => field.type === "Catalog" && field.sourceCatalogId);
  const addReason = filterFields.length === 0 ? t("forms:formEditor.catalogQuestion.filters.noFilterFields") : freeFields.length === 0 ? t("forms:formEditor.catalogQuestion.filters.allFieldsUsed") : undefined;
  const recipientReason = recipientOffReason(freeCatalogFields, personData.items, personData.data !== undefined, t);
  const answerSourceFor = (field: FormCatalogFieldDetail | undefined, excluding?: string) => {
    const selectedOrigin = filters.find((filter) => filter.mode === "answer" && filter.localKey !== excluding && filter.sourceFieldId)?.sourceFieldId;
    return answerSources.filter((source) => source.kind === "Catalog" && !source.catalogMultiple
      && source.catalogId === field?.sourceCatalogId
      && (!selectedOrigin || selectedOrigin === source.fieldId || selectedOrigin === questionReferenceId(source)));
  };
  const answerFields = (excluding?: string) => freeCatalogFields.filter((field) => answerSourceFor(field, excluding).length > 0);
  const answerReason = answerFields().length === 0 ? t("forms:formEditor.catalogQuestion.filters.noAnswerSources") : undefined;

  const describeValue = (filter: RecipientFilterDraft, field: FormCatalogFieldDetail | undefined): string => {
    if (field?.type === "YesNo" && filter.value !== "") return format.formatBoolean(filter.value === "true");
    if (field?.type === "Catalog") return sourceItem(filter.value)?.text ?? filter.valueLabel ?? "";
    return filter.valueLabel ?? filter.value;
  };
  const summary = filters.flatMap((filter) => {
    const field = fieldOf(filter.fieldId);
    const name = field?.name ?? filter.fieldName;
    if (!name) return [];
    if (filter.mode === "answer") {
      const origin = answerSources.find((question) => question.fieldId === filter.sourceFieldId || questionReferenceId(question) === filter.sourceFieldId);
      return [t("forms:formEditor.catalogQuestion.filters.summaryAnswer", { field: name, question: origin?.label || t("forms:formEditor.logic.missingQuestion") })];
    }
    return [filter.mode === "recipient"
      ? t("forms:formEditor.catalogQuestion.filters.summaryRecipient", { field: name })
      : t("forms:formEditor.catalogQuestion.filters.summaryFixed", { field: name, value: describeValue(filter, field) })];
  }).join(" · ");

  const add = (mode: RecipientFilterMode) => {
    // Si queda un solo campo que sirve, va elegido: según quien lo recibe, uno cuya fuente elige algún dato de las personas.
    const candidates = mode === "recipient"
      ? freeCatalogFields.filter((field) => personData.items.some((row) => row.catalogId === field.sourceCatalogId))
      : mode === "answer" ? answerFields() : freeFields;
    const only = candidates.length === 1 ? candidates[0] : undefined;
    onChange([...filters, {
      localKey: nextEditorKey("rf"), mode, fieldId: only?.id ?? null, fieldName: only?.name ?? null,
      personDataId: null, personDataName: null, value: "", valueLabel: null,
    }]);
  };
  const replace = (next: RecipientFilterDraft) => onChange(filters.map((filter) => (filter.localKey === next.localKey ? next : filter)));
  const remove = (key: string) => onChange(filters.filter((filter) => filter.localKey !== key));

  return (
    <div className={cn("overflow-hidden rounded-[0.625rem] border bg-[var(--superficie)]", localKeys || filterServerErrors.length ? "border-[var(--peligro)]" : "border-[var(--borde)]")}>
      {/* En el teléfono (M-FRM-Editor-16, .t-zona .tzc) el título va solo en su renglón y debajo «Agregar filtro» o lo configurado,
          con el ⌃ de 44 a la derecha: en un renglón no entran a 390 ni a 320 y el ⌃ quedaba afuera de la hoja. */}
      <div className={cn("flex bg-[var(--cab)] px-3",
        phone ? "flex-col gap-1 py-2.5 text-[0.875rem]" : "min-h-[2.625rem] items-center justify-between gap-2 py-1.5 text-[0.8125rem]")}>
        <span className={cn("flex items-center gap-1 font-semibold text-[var(--t2)]", phone ? "min-w-0" : "shrink-0")}>
          {t("forms:formEditor.catalogQuestion.filters.zone")}
          <InfoTip text={t("forms:formEditor.catalogQuestion.filters.zoneHelp")} title={t("forms:formEditor.catalogQuestion.filters.zone")} />
        </span>
        <span className={cn("flex min-w-0 items-center", phone ? "justify-end gap-2.5" : "ml-auto gap-2")}>
          {open
            ? editable && canReadCatalogs ? <AddFilterMenu phone={phone} addReason={addReason} recipientReason={recipientReason} answerReason={answerReason} showAnswer={showAnswer} onAdd={add} /> : null
            : <span className={cn("min-w-0 wrap-break-word text-right text-[var(--t2)]", phone && "text-[0.84375rem]")}>{summary}</span>}
          <button
            type="button"
            aria-expanded={open}
            aria-label={t(open ? "forms:formEditor.catalogQuestion.filters.collapse" : "forms:formEditor.catalogQuestion.filters.expand")}
            onClick={() => setOpen((prev) => !prev)}
            className={cn("inline-flex shrink-0 items-center justify-center border border-[var(--borde2)] bg-[var(--superficie)] text-[var(--t1)] hover:bg-[var(--s2)] focus-visible:outline-2 focus-visible:outline-[var(--foco)]",
              phone ? "size-11 rounded-[0.625rem]" : "size-7.5 rounded-[0.5rem]")}
          >
            <ChevronDown aria-hidden="true" className={cn("size-4 transition-transform", open && "rotate-180")} />
          </button>
        </span>
      </div>
      {open && filters.length > 0 ? (
        <div className="flex flex-col gap-3.5 border-t border-[var(--borde)] p-3.5">
          {filters.map((filter, index) => (
            <FilterBox
              key={filter.localKey}
              filter={filter}
              field={fieldOf(filter.fieldId)}
              fieldChoices={filter.mode === "recipient" ? freeCatalogFields : filter.mode === "answer" ? answerFields(filter.localKey) : freeFields}
              answerSources={answerSourceFor(fieldOf(filter.fieldId), filter.localKey)}
              personData={personData}
              sourceItem={sourceItem}
              editable={editable && canReadCatalogs}
              errors={localErrors?.[filter.localKey]}
              serverError={filterServerErrors.find((err) => err.filterIndex === index)?.message}
              onChange={replace}
              onRemove={editable && canReadCatalogs ? () => remove(filter.localKey) : undefined}
            />
          ))}
          {filterServerErrors.some((err) => err.filterIndex === undefined) ? (
            <p role="alert" className="text-[0.8125rem] text-[var(--peligro)]">
              {filterServerErrors.find((err) => err.filterIndex === undefined)?.message}
            </p>
          ) : null}
          {canReadCatalogs && !hasAnswer ? (
            <OfferPreview question={question} catalogId={catalogId} complete={complete} inputs={inputs} maximums={maxData}
              canPickSample={canPickSample} />
          ) : null}
          {canReadCatalogs && maxData ? <PeopleWithoutData maximums={maxData} canLoadData={canLoadData} /> : null}
          {canReadCatalogs && complete && maximums.isError ? (
            <p role="alert" className="text-[0.8125rem] text-[var(--peligro)]">{apiErrorMessage(maximums.error, t)}</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/** Por qué «Según quien lo recibe» queda apagada: ningún campo de filtro libre elige de un catálogo, o ningún dato elige de esos. */
function recipientOffReason(
  catalogFields: readonly FormCatalogFieldDetail[],
  personData: readonly FormPersonDataOptionRow[],
  loaded: boolean,
  t: TFunction,
): string | undefined {
  if (catalogFields.length === 0) return t("forms:formEditor.catalogQuestion.filters.noCatalogFilterFields");
  if (!loaded) return undefined;
  const sources = new Set(catalogFields.map((field) => field.sourceCatalogId));
  if (personData.some((row) => row.catalogId && sources.has(row.catalogId))) return undefined;
  const names = [...new Set(catalogFields.map((field) => `«${field.sourceCatalogName ?? ""}»`))];
  return t("forms:formEditor.catalogQuestion.filters.noPersonData", { catalogs: names.join(", ") });
}

/**
 * «Agregar filtro» y sus dos opciones. En la compu, «+ Agregar filtro ⌄» abre su menú (FRM-Editor-16); en el teléfono, el enlace
 * «Agregar filtro» abre la hoja desde abajo con ese título (M-FRM-Editor-16), como el ⋮ de una fila (responsive: «Criterio · Menús»).
 */
function AddFilterMenu({ phone, addReason, recipientReason, answerReason, showAnswer, onAdd }: {
  phone: boolean;
  addReason: string | undefined;
  recipientReason: string | undefined;
  answerReason: string | undefined;
  showAnswer: boolean;
  onAdd: (mode: RecipientFilterMode) => void;
}) {
  const { t } = useTranslation("forms");
  const id = useId();
  const [sheetOpen, setSheetOpen] = useState(false);
  const label = t("forms:formEditor.catalogQuestion.filters.add");
  if (phone) {
    const choices = [
      { mode: "recipient" as const, label: t("forms:formEditor.catalogQuestion.filters.recipient"), disabledReason: recipientReason },
      { mode: "fixed" as const, label: t("forms:formEditor.catalogQuestion.filters.fixed") },
      ...(showAnswer ? [{ mode: "answer" as const, label: t("forms:formEditor.catalogQuestion.filters.answer"), disabledReason: answerReason }] : []),
    ].map((choice) => ({ ...choice, accessibleName: choice.label }));
    return <>
      <Button type="button" variant="link" className="mr-auto min-h-11" disabledReason={addReason}
        aria-haspopup={addReason ? undefined : "dialog"} aria-expanded={addReason ? undefined : sheetOpen}
        onClick={() => setSheetOpen(true)}>
        {label}
      </Button>
      {addReason ? null : <PhoneActionsSheet open={sheetOpen} onOpenChange={setSheetOpen} label={label} title={label} regular={choices} destructive={[]}
        reasonId={id} onSelect={(choice) => { setSheetOpen(false); onAdd(choice.mode); }} />}
    </>;
  }
  const trigger = (
    <Button type="button" variant="outline" size="sm" disabledReason={addReason}>
      <Plus aria-hidden="true" className="size-4" />
      {label}
      <ChevronDown aria-hidden="true" className="size-3.5" />
    </Button>
  );
  if (addReason) return trigger;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" aria-label={label} className="w-60">
        <ActionMenuItem id={`${id}-recipient`} label={t("forms:formEditor.catalogQuestion.filters.recipient")} disabledReason={recipientReason} onSelect={() => onAdd("recipient")} />
        <ActionMenuItem id={`${id}-fixed`} label={t("forms:formEditor.catalogQuestion.filters.fixed")} onSelect={() => onAdd("fixed")} />
        {showAnswer ? <ActionMenuItem id={`${id}-answer`} label={t("forms:formEditor.catalogQuestion.filters.answer")} disabledReason={answerReason} onSelect={() => onAdd("answer")} /> : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

type PersonDataOptions = ReturnType<typeof useResourceOptions<FormPersonDataOptionRow>>;

function FilterBox({ filter, field, fieldChoices, answerSources, personData, sourceItem, editable, errors, serverError, onChange, onRemove }: {
  filter: RecipientFilterDraft;
  field: FormCatalogFieldDetail | undefined;
  fieldChoices: readonly FormCatalogFieldDetail[];
  answerSources: readonly FormQuestionDraft[];
  personData: PersonDataOptions;
  sourceItem: CatalogSourceItem;
  editable: boolean;
  errors: RecipientFilterErrors | undefined;
  serverError: string | undefined;
  onChange: (next: RecipientFilterDraft) => void;
  onRemove: (() => void) | undefined;
}) {
  const { t } = useTranslation("forms");
  const { phone } = useAppChrome();
  const legend = t(`forms:formEditor.catalogQuestion.filters.${filter.mode}`);
  const removeButton = onRemove ? (
    <IconButton label={t("forms:formEditor.catalogQuestion.filters.remove")} className="size-8 border border-[var(--borde)]" onClick={onRemove}>
      <CloseIcon className="size-4" />
    </IconButton>
  ) : null;
  const fieldName = field?.name ?? filter.fieldName ?? "";
  const options = [...(field && !fieldChoices.includes(field) ? [field] : []), ...fieldChoices];

  return (
    <fieldset className={cn("relative flex min-w-0 flex-col gap-2.5 rounded-[0.5rem] border p-3", serverError ? "border-[var(--peligro)]" : "border-[var(--borde)]")}>
      <legend className="float-left mb-0.5 min-h-8 pr-10 text-[0.8125rem] leading-8 font-semibold text-[var(--t2)] md:min-h-0 md:leading-normal">{legend}</legend>
      {phone && removeButton ? <span className="absolute top-3 right-3">{removeButton}</span> : null}
      <div className="grid grid-cols-1 items-start gap-3 @lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2rem]">
        <FormField label={t("forms:formEditor.catalogQuestion.filters.field")} error={errors?.field}>
          <Picker
            value={filter.fieldId}
            disabled={!editable}
            options={options.map((option) => ({ value: option.id, label: option.name }))}
            selectedOptions={filter.fieldId ? [{ value: filter.fieldId, label: fieldName }] : []}
            onChange={(id) => {
              if (id === filter.fieldId) return;
              const next = options.find((option) => option.id === id);
              const keepsData = filter.mode === "recipient"
                && personData.knownItems.some((row) => row.id === filter.personDataId && row.catalogId === next?.sourceCatalogId);
              onChange({
                ...filter, fieldId: id, fieldName: next?.name ?? null, value: "", valueLabel: null,
                personDataId: keepsData ? filter.personDataId : null, personDataName: keepsData ? filter.personDataName : null,
                ...(filter.mode === "answer" && { sourceFieldId: null }),
              });
            }}
          />
        </FormField>
        {filter.mode === "recipient"
          ? <PersonDataPicker filter={filter} field={field} personData={personData} editable={editable} error={errors?.personData} onChange={onChange} />
          : filter.mode === "answer"
            ? <FormField label={t("forms:formEditor.catalogQuestion.filters.question")} error={errors?.sourceQuestion}>
              <Picker value={filter.sourceFieldId ?? null} disabled={!editable || !field}
                options={answerSources.map((source) => ({
                  value: source.fieldId ?? questionReferenceId(source),
                  label: source.label.trim() || t("forms:formEditor.questions.untitled"),
                }))}
                onChange={(id) => onChange({ ...filter, sourceFieldId: id })} />
            </FormField>
            : <FixedValue filter={filter} field={field} sourceItem={sourceItem} editable={editable} error={errors?.value} onChange={onChange} />}
        {!phone ? <span className="pt-6">{removeButton}</span> : null}
      </div>
      {serverError ? <p role="alert" className="text-[0.8125rem] text-[var(--peligro)]">{serverError}</p> : null}
    </fieldset>
  );
}

function PersonDataPicker({ filter, field, personData, editable, error, onChange }: {
  filter: RecipientFilterDraft;
  field: FormCatalogFieldDetail | undefined;
  personData: PersonDataOptions;
  editable: boolean;
  error: string | undefined;
  onChange: (next: RecipientFilterDraft) => void;
}) {
  const { t } = useTranslation("forms");
  const known = personData.knownItems.find((row) => row.id === filter.personDataId);
  return (
    <FormField label={t("forms:formEditor.catalogQuestion.filters.personData")} error={error}>
      <Picker
        value={filter.personDataId}
        disabled={!editable}
        remote={personData.remote}
        options={personData.items.map((row) => ({
          value: row.id,
          label: row.name,
          disabledReason: field?.sourceCatalogId && row.catalogId !== field.sourceCatalogId
            ? t("forms:formEditor.catalogQuestion.filters.notFromCatalog", { catalog: field.sourceCatalogName ?? "" })
            : undefined,
        }))}
        selectedOptions={filter.personDataId ? [{ value: filter.personDataId, label: known?.name ?? filter.personDataName ?? "" }] : []}
        onChange={(id) => {
          if (id === filter.personDataId) return;
          const row = personData.knownItems.find((item) => item.id === id);
          onChange({ ...filter, personDataId: id, personDataName: row?.name ?? null });
        }}
      />
    </FormField>
  );
}

/** El valor fijo, con el control del tipo del campo (E13): un texto, un número o una fecha, Sí o No, o una opción de su fuente. */
function FixedValue({ filter, field, sourceItem, editable, error, onChange }: {
  filter: RecipientFilterDraft;
  field: FormCatalogFieldDetail | undefined;
  sourceItem: CatalogSourceItem;
  editable: boolean;
  error: string | undefined;
  onChange: (next: RecipientFilterDraft) => void;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const label = t("forms:formEditor.catalogQuestion.filters.value");
  if (!field) {
    // Sin el catálogo (o sin elegir el campo todavía): lo guardado, por su nombre, sin poder cambiarlo.
    return (
      <FormField label={label} error={error}>
        <Picker value={filter.value || null} disabled options={[]}
          selectedOptions={filter.value ? [{ value: filter.value, label: filter.valueLabel ?? filter.value }] : []} onChange={() => undefined} />
      </FormField>
    );
  }
  // Uno guardado llega canónico: se ve como se escribe en el idioma de la persona («2,125»), igual que en el editor del catálogo.
  const written = writtenRecipientFilterValue(filter, format);
  const value: FieldValue = field.type === "YesNo"
    ? (filter.value === "true" ? true : filter.value === "false" ? false : null)
    : written === "" ? null : written;
  return (
    <FormField label={label} error={error}>
      <FieldValueControl
        field={{ ...field, required: true }}
        value={value}
        disabled={!editable}
        sourceItem={sourceItem}
        onChange={(next) => onChange({ ...filter, value: next === null ? "" : String(next), valueLabel: null })}
      />
    </FormField>
  );
}

/**
 * «Como si lo recibiera»: la persona de ejemplo y lo que le llegaría, en dos columnas lo que tiene (138), y el máximo por persona.
 * Sin `canPickSample` no se elige persona: sus opciones dejarían deducir su dato (decisión del 2026-12-06).
 */
function OfferPreview({ question, catalogId, complete, inputs, maximums, canPickSample }: {
  question: FormQuestionDraft;
  catalogId: string;
  complete: boolean;
  inputs: ReturnType<typeof toRecipientFilterInput>[];
  maximums: FormCatalogOfferMaximumsResponse | undefined;
  canPickSample: boolean;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const [listOpen, setListOpen] = useState(false);
  const members = useResourceOptions(sampleMemberOptions, listOpen);
  const [sample, setSample] = useState<{ id: string; name: string } | null>(null);
  const previewKey = useDebouncedValue(complete && sample
    ? JSON.stringify({ sampleMemberId: sample.id, multiple: question.catalogMultiple, filters: inputs, presentation: question.presentation })
    : "");
  const request = previewKey ? (JSON.parse(previewKey) as FormCatalogOfferPreviewRequest) : null;
  const preview = useQuery({
    queryKey: catalogOfferPreviewQueryKey(catalogId, request ?? {}),
    queryFn: ({ signal }) => previewCatalogOffer(catalogId, request!, signal),
    enabled: Boolean(catalogId) && request !== null,
    meta: { silent: true },
  });

  let result: ReactNode = null;
  if (request && preview.isError) {
    result = <b className="text-[var(--peligro)]">{apiErrorMessage(preview.error, t)}</b>;
  } else if (request && preview.data) {
    const { status, total } = preview.data;
    if (status === "RecipientDataMissing") result = <b className="text-[var(--peligro)]">{t("forms:formEditor.catalogQuestion.filters.dataMissing")}</b>;
    else if (status === "FilterUnavailable") result = <b className="text-[var(--peligro)]">{t("forms:formEditor.catalogQuestion.filters.filterUnavailable")}</b>;
    else if (maximums && total > maximums.limit) result = <b className="text-[var(--peligro)]">{t("forms:formEditor.catalogQuestion.filters.overLimit", { limit: format.formatInteger(maximums.limit) })}</b>;
    else result = <b>{t("forms:formEditor.catalogQuestion.filters.options", { count: total, n: format.formatInteger(total) })}</b>;
  }
  const missing = request && preview.data?.status === "RecipientDataMissing" ? preview.data.missingData : null;

  return (
    <div className="flex flex-col gap-2.5">
      {canPickSample ? (
        <div className="grid grid-cols-1 items-end gap-3 @lg:grid-cols-2">
          <FormField label={t("forms:formEditor.catalogQuestion.filters.sample")}>
            <Picker
              value={sample?.id ?? null}
              remote={members.remote}
              onOpenChange={setListOpen}
              placeholder={t("forms:catalog.sample.memberPlaceholder")}
              options={members.items.map((member) => ({
                value: member.memberId,
                label: member.name,
                description: [member.roles.join(", "), member.companies.join(", ")].filter(Boolean).join(" · ") || undefined,
              }))}
              selectedOptions={sample ? [{ value: sample.id, label: sample.name }] : []}
              onChange={(id) => {
                const member = members.knownItems.find((item) => item.memberId === id);
                if (member) setSample({ id: member.memberId, name: member.name });
              }}
            />
          </FormField>
          {result ? <div className="min-h-9 text-[0.875rem] leading-snug">{result}</div> : null}
        </div>
      ) : null}
      {missing ? (
        <DetailGrid items={[{ key: "missing", label: missing, value: <EmptyValue /> }]} />
      ) : null}
      {maximums ? <MaximumLine maximums={maximums} /> : null}
    </div>
  );
}

function MaximumLine({ maximums }: { maximums: FormCatalogOfferMaximumsResponse }) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const { max, maxLabel, limit } = maximums;
  const values = { max: format.formatInteger(max), limit: format.formatInteger(limit), label: maxLabel ?? "" };
  const fits = max <= limit;
  const text = max === 0
    ? t("forms:formEditor.catalogQuestion.filters.maxZero")
    : maxLabel
      ? t(fits ? "forms:formEditor.catalogQuestion.filters.maxFits" : "forms:formEditor.catalogQuestion.filters.maxOver", values)
      : t(fits ? "forms:formEditor.catalogQuestion.filters.maxFitsFixed" : "forms:formEditor.catalogQuestion.filters.maxOverFixed", values);
  return <span className={cn("text-[0.8125rem]", max === 0 || !fits ? "text-[var(--peligro)]" : "text-[var(--t2)]")}>{text}</span>;
}

/** «2 personas sin Zona · Cargar los datos»: «Cargar los datos» solo con `formpersondata.manage` y `users.manage` (269). */
function PeopleWithoutData({ maximums, canLoadData }: { maximums: FormCatalogOfferMaximumsResponse; canLoadData: boolean }) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const missing = maximums.peopleWithoutData.filter((row) => row.count > 0);
  if (missing.length === 0) return null;
  const text = missing.map((row) => t("forms:formEditor.catalogQuestion.filters.peopleWithout", { count: row.count, n: format.formatInteger(row.count), name: row.name })).join(" · ");
  return (
    <p className="text-[0.8125rem] text-[var(--t2)]">
      {text}
      {canLoadData ? (
        <>
          {" · "}
          <Link to={personDataPath} className="font-semibold text-[var(--marca-tx)] hover:underline">{t("forms:formEditor.catalogQuestion.filters.loadData")}</Link>
        </>
      ) : null}
    </p>
  );
}
