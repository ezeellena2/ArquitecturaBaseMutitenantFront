import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { useFormat } from "@/shared/format/useFormat";
import { cn } from "@/shared/lib/utils";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { FormField } from "@/shared/ui/FormField";
import { Picker } from "@/shared/ui/Picker";
import {
  catalogFilterCountsQueryKey,
  catalogItemsQueryRoot,
  catalogQueryKey,
  fetchCatalog,
  fetchCatalogFilterCounts,
  fetchCatalogItems,
} from "../api/catalogs";
import type { FormCatalogPresentationIssues } from "../api/types";
import type { FormFieldError } from "../errors";
import { useCatalogFieldSources } from "../hooks/useCatalogFieldSources";
import {
  buildPresentation,
  defaultPresentation,
  fieldIdOfPlace,
  normalizePresentation,
  placeKeys,
  presentationSeparator,
  savedPlaceText,
} from "../lib/catalogPresentation";
import type { FormQuestionDraft, QuestionLocalErrors } from "../lib/formDraft";
import { formLimits } from "../lib/formLimits";
import { catalogsPath } from "../registration";
import { CatalogCombo, type CatalogComboProps } from "./catalog/CatalogCombo";
import { PresentationEditor, PresentationIssuesNotice } from "./catalog/PresentationEditor";
import { MultiChoiceRangeFields } from "./MultiChoiceRangeFields";
import { RecipientFiltersZone } from "./RecipientFiltersZone";

const noIssues: FormCatalogPresentationIssues = { count: 0, examples: [] };

export interface CatalogQuestionFieldsProps {
  readonly question: FormQuestionDraft;
  readonly editable: boolean;
  readonly inRows?: boolean;
  readonly appOnly?: boolean;
  readonly answerSources?: readonly FormQuestionDraft[];
  readonly dependentListsAllowed?: boolean;
  readonly canReadCatalogs?: boolean;
  readonly localErrors?: QuestionLocalErrors;
  readonly serverErrors: readonly FormFieldError[];
  readonly onChange: (next: FormQuestionDraft) => void;
}

/**
 * Campos exclusivos de una pregunta «Elegir de un catálogo» (`FRM-Editor` s14-s19/s30 y `M-FRM-Editor` s6, decisiones 111 y 145):
 * el selector `CatalogCombo` con los tres orígenes y apagados los dados de baja o inutilizables, el estado vacío con enlace a
 * Catálogos, «Permitir elegir varias» con mínimo/máximo y aviso si supera 20 opciones, y la zona plegable «En WhatsApp» que
 * arranca cerrada con su resumen y se abre sola ante un error o un aviso. En un catálogo a mano, antes, «Qué opciones ve cada
 * persona» (E16), con los filtros por destinatario; sin `formcatalogs.read`, solo los guardados, sin cambiarlos.
 */
type PickedCatalog = Parameters<CatalogComboProps["onChange"]>[0];

export function CatalogQuestionFields({
  question,
  editable,
  inRows = Boolean(question.rowsOf),
  appOnly,
  answerSources,
  dependentListsAllowed,
  canReadCatalogs: canReadProp,
  localErrors,
  serverErrors,
  onChange,
}: CatalogQuestionFieldsProps) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const me = useCurrentUser();
  const canReadCatalogs = canReadProp ?? (me.data?.effectivePermissions.organization.includes("formcatalogs.read") ?? false);

  const catalogId = question.catalogId;
  const [seenCatalogId, setSeenCatalogId] = useState<string | null>(catalogId);
  const [pickedCount, setPickedCount] = useState<number | null>(null);
  const [zoneOpen, setZoneOpen] = useState(false);
  const [seenAlertKey, setSeenAlertKey] = useState("||");
  const [pendingCatalog, setPendingCatalog] = useState<PickedCatalog | null>(null);

  if (catalogId !== seenCatalogId) {
    setSeenCatalogId(catalogId);
    setZoneOpen(false);
    setSeenAlertKey("||");
  }

  const filterCounts = useQuery({
    queryKey: catalogFilterCountsQueryKey,
    queryFn: ({ signal }) => fetchCatalogFilterCounts(signal),
    enabled: editable && canReadCatalogs && !catalogId,
    meta: { silent: true },
  });

  const catalogDetailQuery = useQuery({
    queryKey: catalogQueryKey(catalogId ?? ""),
    queryFn: ({ signal }) => fetchCatalog(catalogId!, signal),
    enabled: canReadCatalogs && Boolean(catalogId),
    meta: { silent: true },
  });

  const catalogDetail = catalogDetailQuery.data;
  const isManualCatalog = catalogDetail?.source === "Manual";

  const firstItemQuery = useQuery({
    queryKey: [...catalogItemsQueryRoot(catalogId ?? ""), "first-active"],
    queryFn: ({ signal }) => fetchCatalogItems(catalogId!, { page: 1, pageSize: 10, status: "Active" }, signal),
    enabled: canReadCatalogs && Boolean(catalogId) && isManualCatalog,
    meta: { silent: true },
  });

  const firstItem = firstItemQuery.data?.items[0];
  const sourceItem = useCatalogFieldSources(
    canReadCatalogs ? (catalogDetail?.fields ?? []) : [],
    canReadCatalogs && firstItem ? [{ draft: { fields: firstItem.fields } }] : [],
  );

  const activeFields = (catalogDetail?.fields ?? []).filter((field) => field.isActive);
  const valueType = isManualCatalog ? catalogDetail.valueType : "Text";
  const keys = placeKeys({ valueType, fields: activeFields });
  const catalogPresentation = normalizePresentation(catalogDetail?.presentation ?? defaultPresentation, keys);
  const activePresentation = question.presentation
    ? normalizePresentation(question.presentation, keys)
    : catalogPresentation;

  const example = isManualCatalog && firstItem
    ? savedPlaceText(firstItem, { valueType, fields: activeFields, sourceItem }, format)
    : null;
  const builtExample = question.presentation && example ? buildPresentation(activePresentation, example) : null;

  const catalogServerError = serverErrors.find((err) => err.field === "catalog")?.message;
  const catalogError = localErrors?.catalog ?? catalogServerError;
  const presentationError = localErrors?.presentation ?? serverErrors.find((err) => err.field === "presentation")?.message;
  const effectiveIssues = question.presentation === null ? (catalogDetail?.presentationIssues ?? noIssues) : noIssues;

  const alertKey = `${presentationError ?? ""}|${effectiveIssues.count > 0 ? effectiveIssues.count : ""}|${builtExample?.issue ?? ""}`;
  const hasAlert = alertKey !== "||";
  if (alertKey !== seenAlertKey) {
    setSeenAlertKey(alertKey);
    if (hasAlert) setZoneOpen(true);
  }

  const labelOfPlace = (place: string): string => {
    const fId = fieldIdOfPlace(place);
    return fId ? activeFields.find((f) => f.id === fId)?.name ?? "" : t(`forms:catalog.columns.${place}`);
  };

  const describePlaces = (pres: { readonly title: readonly string[]; readonly description: readonly string[] }): string => {
    const titlePart = pres.title.map(labelOfPlace).filter(Boolean).join(presentationSeparator);
    const descPart = pres.description.map(labelOfPlace).filter(Boolean).join(presentationSeparator);
    return descPart ? `${titlePart}${presentationSeparator}${descPart}` : titlePart;
  };

  const modeLabel = question.presentation
    ? t("forms:formEditor.catalogQuestion.customForQuestion")
    : t("forms:formEditor.catalogQuestion.asInCatalog");
  const placesSummary = describePlaces(activePresentation);
  const headerSummary = placesSummary ? `${modeLabel}${presentationSeparator}${placesSummary}` : modeLabel;
  const catalogPlacesSummary = describePlaces(catalogPresentation);

  const activeOptionsCount = isManualCatalog
    ? catalogDetail.itemCounts.active
    : pickedCount;
  const tooManyWarning =
    !appOnly && question.catalogMultiple
    && activeOptionsCount != null
    && activeOptionsCount > formLimits.multiChoiceOptions
      ? t("forms:formEditor.catalogQuestion.tooManyForMulti", {
          n: format.formatInteger(activeOptionsCount),
          max: format.formatInteger(formLimits.multiChoiceOptions),
        })
      : undefined;

  const displayCatalogName =
    question.catalogName
    ?? catalogDetail?.name
    ?? (!canReadCatalogs && catalogId ? t("forms:formEditor.catalogQuestion.savedCatalog") : null);

  const minErr = localErrors?.minSelections ?? serverErrors.find((err) => err.part === "minSelections")?.message;
  const maxErr = localErrors?.maxSelections ?? serverErrors.find((err) => err.part === "maxSelections")?.message;
  const noCatalogsAvailable = editable && canReadCatalogs && !catalogId && filterCounts.data?.all === 0;

  // Los filtros son de los campos de un catálogo: con otro se quitan, y eso se pregunta antes, con cuántos se van (162).
  const lostFilters = question.recipientFilters?.length ?? 0;
  const applyCatalog = (picked: PickedCatalog) => {
    setPickedCount(picked.row?.optionsCount ?? null);
    onChange({
      ...question,
      catalogId: picked.id,
      catalogName: picked.name,
      presentation: null,
      recipientFilters: picked.id === catalogId ? question.recipientFilters : [],
    });
  };

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex flex-col gap-1.5">
        <FormField
          label={t("forms:formEditor.catalogQuestion.label")}
          required={editable}
          help={t("forms:formEditor.catalogQuestion.help")}
          error={catalogError}
          warning={tooManyWarning}
        >
          <CatalogCombo
            value={catalogId}
            valueName={displayCatalogName}
            source={null}
            status="All"
            disabled={!editable || !canReadCatalogs}
            disabledReason={!canReadCatalogs ? t("forms:formEditor.catalogQuestion.permissionRequired") : undefined}
            onChange={(picked) => {
              if (picked.id !== catalogId && lostFilters > 0) setPendingCatalog(picked);
              else applyCatalog(picked);
            }}
          />
        </FormField>
        <ConfirmDialog
          open={pendingCatalog !== null}
          onOpenChange={(open) => { if (!open) setPendingCatalog(null); }}
          title={pendingCatalog ? t("forms:formEditor.catalogQuestion.catalogChange.title", { catalog: pendingCatalog.name }) : ""}
          description={t("forms:formEditor.catalogQuestion.catalogChange.filters", { count: lostFilters, n: format.formatInteger(lostFilters) })}
          confirmLabel={t("forms:formEditor.catalogQuestion.catalogChange.confirm")}
          onConfirm={() => { if (pendingCatalog) applyCatalog(pendingCatalog); setPendingCatalog(null); }}
        />
        {noCatalogsAvailable ? (
          <p className="flex flex-wrap items-center gap-2 text-[0.8125rem] text-[var(--t2)]">
            <span>{t("forms:formEditor.catalogQuestion.noCatalogs")}</span>
            <Link to={catalogsPath} className="font-semibold text-[var(--marca-tx)] hover:underline">
              {t("forms:formEditor.catalogQuestion.goToCatalogs")}
            </Link>
          </p>
        ) : null}
      </div>

      <div className="flex flex-col gap-2.5">
        <CheckboxField
          label={t("forms:formEditor.catalogQuestion.allowMultiple")}
          help={t("forms:formEditor.catalogQuestion.allowMultipleHelp")}
          checked={question.catalogMultiple && !inRows}
          disabled={!editable || inRows}
          disabledReason={inRows ? t("formEditor.rows.singleOnly") : undefined}
          onCheckedChange={(checked) => {
            onChange({
              ...question,
              catalogMultiple: checked,
              required: checked ? true : question.required,
              minSelections: "1",
              maxSelections: checked ? (question.maxSelections || "3") : "3",
            });
          }}
        />
        {question.catalogMultiple && !inRows ? (
          <MultiChoiceRangeFields
            question={question}
            editable={editable}
            minError={minErr}
            maxError={maxErr}
            onChange={onChange}
          />
        ) : null}
      </div>

      {catalogId && (isManualCatalog || (!canReadCatalogs && (question.recipientFilters?.length ?? 0) > 0)) ? (
        <RecipientFiltersZone
          key={catalogId}
          question={question}
          answerSources={inRows || dependentListsAllowed === false ? undefined : answerSources}
          catalog={isManualCatalog ? catalogDetail : undefined}
          editable={editable}
          canReadCatalogs={canReadCatalogs}
          localErrors={localErrors?.recipientFilters}
          serverErrors={serverErrors}
          onChange={(recipientFilters) => onChange({ ...question, recipientFilters })}
        />
      ) : null}

      {catalogId && canReadCatalogs && !appOnly ? (
        <div
          className={cn(
            "overflow-hidden rounded-[0.625rem] border bg-[var(--superficie)]",
            presentationError ? "border-[var(--peligro)]" : "border-[var(--borde)]",
          )}
        >
          <div className="flex min-h-[2.625rem] items-center justify-between gap-2 bg-[var(--cab)] px-3 py-1.5 text-[0.8125rem]">
            <span className="shrink-0 font-semibold text-[var(--t2)]">
              {t("forms:formEditor.catalogQuestion.whatsAppZone")}
            </span>
            <span className="ml-auto flex min-w-0 items-center gap-2">
              <span className="min-w-0 wrap-break-word text-right text-[var(--t2)]">{headerSummary}</span>
              <button
                type="button"
                aria-expanded={zoneOpen}
                aria-label={t(
                  zoneOpen
                    ? "forms:formEditor.catalogQuestion.collapseWhatsApp"
                    : "forms:formEditor.catalogQuestion.expandWhatsApp",
                )}
                onClick={() => setZoneOpen((prev) => !prev)}
                className="inline-flex size-7.5 shrink-0 items-center justify-center rounded-[0.5rem] border border-[var(--borde2)] bg-[var(--superficie)] text-[var(--t1)] hover:bg-[var(--s2)] focus-visible:outline-2 focus-visible:outline-[var(--foco)]"
              >
                <ChevronDown
                  aria-hidden="true"
                  className={cn("size-4 transition-transform", zoneOpen && "rotate-180")}
                />
              </button>
            </span>
          </div>
          {zoneOpen ? (
            <div className="flex flex-col gap-3.5 border-t border-[var(--borde)] p-3.5">
              <FormField label={t("forms:formEditor.catalogQuestion.whatTravels")}>
                <Picker
                  value={question.presentation ? "custom" : "catalog"}
                  disabled={!editable}
                  options={[
                    {
                      value: "catalog",
                      label: t("forms:formEditor.catalogQuestion.asInCatalog"),
                      description: catalogPlacesSummary || undefined,
                    },
                    {
                      value: "custom",
                      label: t("forms:formEditor.catalogQuestion.customForQuestion"),
                    },
                  ]}
                  onChange={(mode) => {
                    if (mode === "catalog") {
                      onChange({ ...question, presentation: null });
                    } else if (!question.presentation) {
                      onChange({
                        ...question,
                        presentation: {
                          title: [...catalogPresentation.title],
                          description: [...catalogPresentation.description],
                        },
                      });
                    }
                  }}
                />
              </FormField>
              {question.presentation ? (
                <PresentationEditor
                  bare
                  value={question.presentation}
                  onChange={(nextPres) => onChange({ ...question, presentation: nextPres })}
                  valueType={valueType}
                  fields={activeFields}
                  example={example}
                  issues={effectiveIssues}
                  editable={editable}
                  error={presentationError}
                />
              ) : (
                <>
                  {presentationError ? (
                    <p role="alert" className="text-[0.8125rem] text-[var(--peligro)]">
                      {presentationError}
                    </p>
                  ) : null}
                  <PresentationIssuesNotice issues={effectiveIssues} />
                </>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
