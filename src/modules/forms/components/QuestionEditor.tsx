import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { Fragment, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { createRequestUuid } from "@/shared/api/requestUuid";
import { useFormat } from "@/shared/format/useFormat";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { cn } from "@/shared/lib/utils";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { NumberField } from "@/shared/ui/fields/NumberField";
import { FormField } from "@/shared/ui/FormField";
import { IconButton } from "@/shared/ui/IconButton";
import { EyeIcon, PencilIcon, TrashIcon } from "@/shared/ui/icons";
import { InfoTip } from "@/shared/ui/InfoTip";
import { Input } from "@/shared/ui/input";
import { Picker } from "@/shared/ui/Picker";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import type { FormPhotoSource, FormQuestionType } from "../api/types";
import type { FormFieldError } from "../errors";
import { MaxLengthInput } from "./catalog/CatalogCells";
import { MultiChoiceRangeFields } from "./MultiChoiceRangeFields";
import {
  applyQuestionKindChange,
  canHaveConditions,
  createEmptyChoice,
  createEmptyQuestion,
  createEmptyTitle,
  dropsConditionsOnKindChange,
  editorItemKey,
  hasInvalidCalculationDecimals,
  isFileQuestion,
  questionTypeSummary,
  toQuestionInput,
  withIdsAssignedSince,
  type FormChoiceDraft,
  type FormEditorItem,
  type FormQuestionDraft,
  type FormQuestionKind,
  type FormTitleDraft,
  type QuestionLocalErrors,
} from "../lib/formDraft";
import { formLimits } from "../lib/formLimits";
import { conditionSources, hasBrokenConditions } from "../lib/conditions";
import { hasBrokenFormula } from "../lib/formula";
import { ConditionsEditor } from "./logic/ConditionsEditor";
import { PreviewRowsFocusContext } from "./previewRowsFocus";
import { CalculationEditor } from "./logic/CalculationEditor";
import { RowsBlockEditor } from "./logic/RowsBlockEditor";
import {
  appendRowsQuestion, canEnterRows, canMoveEditorItem, createRowsBlock, moveEditorItem,
  removeEditorItem, rowsBlock, rowsChildren, setBlockMembership,
} from "../lib/rows";

const ownQuestionKinds: readonly FormQuestionType[] = [
  "ShortText",
  "LongText",
  "Email",
  "Number",
  "Date",
  "YesNo",
  "Choice",
  "MultiChoice",
  "Photo",
  "Document",
  "Calculation",
];

export interface CatalogQuestionSlotProps {
  readonly question: FormQuestionDraft;
  readonly editable: boolean;
  readonly inRows?: boolean;
  readonly appOnly?: boolean;
  readonly answerSources?: readonly FormQuestionDraft[];
  readonly dependentListsAllowed?: boolean;
  readonly localErrors?: QuestionLocalErrors;
  readonly serverErrors: readonly FormFieldError[];
  readonly onChange: (next: FormQuestionDraft) => void;
}

interface QuestionEditorProps {
  readonly items: readonly FormEditorItem[];
  readonly onChange: (next: readonly FormEditorItem[]) => void;
  readonly editable: boolean;
  readonly localErrors?: Readonly<Record<string, QuestionLocalErrors>>;
  readonly serverErrors?: readonly FormFieldError[];
  readonly channelIssuesByItemKey?: Readonly<Record<string, readonly string[]>>;
  readonly includeCatalogKind?: boolean;
  readonly catalogDisabledReason?: string;
  readonly filesAvailable?: boolean;
  readonly maxFileMiB?: number | null;
  readonly renderCatalogFields?: (props: CatalogQuestionSlotProps) => ReactNode;
  readonly openRequest?: { readonly key: string; readonly round: number } | null;
  readonly componentCount?: number;
  readonly appOnly?: boolean;
  readonly onUseAppOnly?: () => void;
  readonly dependentListsAllowed?: boolean;
  /** Plantillas de Plataforma: cambiar el tipo no afecta respuestas guardadas, así que no se confirma por eso. */
  readonly withoutAnswers?: boolean;
}

interface PendingTypeChange {
  readonly question: FormQuestionDraft;
  readonly nextKind: FormQuestionKind;
  readonly inSheet: boolean;
}

function itemDisplayName(item: FormEditorItem, t: (key: string) => string): string {
  if (item.itemKind === "title") {
    return item.title.text.trim() || t("forms:formEditor.questions.untitledSection");
  }
  return item.question.label.trim() || t("forms:formEditor.questions.untitled");
}

function indexEditorItems(items: readonly FormEditorItem[]) {
  let qCount = 0;
  let tCount = 0;
  let mainCount = 0;
  let childCount = 0;
  return items.map((item, listIndex) => {
    if (item.itemKind === "question") {
      const qIdx = qCount;
      qCount += 1;
      if (item.question.rowsOf) childCount += 1;
      else { mainCount += 1; childCount = 0; }
      return { item, listIndex, questionNumber: mainCount, childNumber: childCount, qIdx, tIdx: -1 };
    }
    const tIdx = tCount;
    tCount += 1;
    return { item, listIndex, questionNumber: null, childNumber: 0, qIdx: -1, tIdx };
  });
}

function displayedQuestionNumber(number: number | null, child: number, format: (value: number) => string): string {
  if (number === null) return "";
  return child ? `${format(number)}.${format(child)}` : format(number);
}

function resolveRowIssueView(
  entry: ReturnType<typeof indexEditorItems>[number],
  localErrors: Readonly<Record<string, QuestionLocalErrors>>,
  serverErrors: readonly FormFieldError[],
  channelIssuesByItemKey: Readonly<Record<string, readonly string[]>>,
  t: (key: string) => string,
) {
  const { item, qIdx, tIdx } = entry;
  const key = editorItemKey(item);
  const name = itemDisplayName(item, t);
  const itemLocalErr = item.itemKind === "question" ? localErrors[key] : undefined;
  const itemServerErrs =
    item.itemKind === "question"
      ? serverErrors.filter((err) => err.list === "questions" && err.index === qIdx)
      : serverErrors.filter((err) => err.list === "titles" && err.index === tIdx);
  const channelMsgs = channelIssuesByItemKey[key];
  const hasChannelErr = Boolean(channelMsgs && channelMsgs.length > 0);
  const localMsg = itemLocalErr ? Object.values(itemLocalErr).find(Boolean) : undefined;
  const firstErrMsg = localMsg ?? itemServerErrs[0]?.message ?? channelMsgs?.[0];
  const hasRowError = Boolean(hasChannelErr || localMsg || itemServerErrs.length > 0);
  return {
    key,
    name,
    itemLocalErr,
    itemServerErrs,
    channelMsgs,
    hasChannelErr,
    firstErrMsg,
    hasRowError,
  };
}

function ItemActionButtons({
  name,
  editable,
  canViewReadOnly,
  canMoveUp,
  canMoveDown,
  expanded,
  onMoveUp,
  onMoveDown,
  onEditOrView,
  onRemove,
}: {
  name: string;
  editable: boolean;
  canViewReadOnly: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  expanded?: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onEditOrView: () => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation("forms");
  if (!editable) {
    if (!canViewReadOnly) return null;
    return (
      <IconButton
        label={t("forms:formEditor.questions.actions.view", { name })}
        aria-expanded={expanded}
        onClick={onEditOrView}
      >
        <EyeIcon aria-hidden="true" className="size-4" />
      </IconButton>
    );
  }
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5">
      <IconButton label={t("forms:formEditor.questions.actions.up", { name })} disabled={!canMoveUp} onClick={onMoveUp}>
        <ArrowUp aria-hidden="true" className="size-4" />
      </IconButton>
      <IconButton label={t("forms:formEditor.questions.actions.down", { name })} disabled={!canMoveDown} onClick={onMoveDown}>
        <ArrowDown aria-hidden="true" className="size-4" />
      </IconButton>
      <IconButton
        label={t("forms:formEditor.questions.actions.edit", { name })}
        aria-expanded={expanded}
        onClick={onEditOrView}
      >
        <PencilIcon aria-hidden="true" className="size-4" />
      </IconButton>
      <IconButton label={t("forms:formEditor.questions.actions.remove", { name })} onClick={onRemove}>
        <TrashIcon aria-hidden="true" className="size-4" />
      </IconButton>
    </span>
  );
}

/** `withoutAnswers`: el editor de una plantilla de Plataforma, que no junta respuestas aunque sus preguntas ya tengan id. */
function needsTypeChangeConfirm(question: FormQuestionDraft, nextKind: FormQuestionKind, withoutAnswers: boolean): boolean {
  if (question.kind === nextKind) return false;
  if ((question.fieldId !== null && !withoutAnswers) || dropsConditionsOnKindChange(question, nextKind)) return true;
  const hadOwnOptions = (question.kind === "Choice" || question.kind === "MultiChoice")
    && question.options.some((opt) => opt.label.trim().length > 0);
  const keepsOwnOptions = nextKind === "Choice" || nextKind === "MultiChoice";
  return hadOwnOptions && !keepsOwnOptions;
}

function OptionsFields({
  question,
  editable,
  maxOptions,
  serverErrors,
  localError,
  onChange,
}: {
  question: FormQuestionDraft;
  editable: boolean;
  maxOptions: number;
  serverErrors: readonly FormFieldError[];
  localError?: string;
  onChange: (options: readonly FormChoiceDraft[]) => void;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const optionsError = localError ?? serverErrors.find((err) => err.field === "options")?.message;
  const fullReason = question.options.length >= maxOptions
    ? t("forms:formEditor.questions.fields.maxOptions", { max: format.formatInteger(maxOptions) })
    : undefined;

  if (!editable) {
    return (
      <div className="flex flex-col gap-1.5">
        <span className="text-[0.78125rem] font-semibold text-[var(--t2)]">{t("forms:formEditor.questions.fields.options")}</span>
        {question.options.length === 0 ? (
          <EmptyValue />
        ) : (
          <ul className="flex flex-col gap-1.5">
            {question.options.map((opt, idx) => (
              <li key={opt.localKey} className="rounded-[0.5rem] border border-[var(--borde)] bg-[var(--s2)] px-3 py-1.5 text-[0.8125rem] text-[var(--t2)]">
                {opt.label.trim() || `${t("forms:formEditor.questions.fields.optionLabel", { n: format.formatInteger(idx + 1) })}`}
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  const moveOption = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= question.options.length) return;
    const copy = [...question.options];
    const [moved] = copy.splice(index, 1);
    if (moved) copy.splice(target, 0, moved);
    onChange(copy);
  };

  return (
    <div className="flex flex-col gap-2">
      <span className="text-[0.78125rem] font-semibold text-[var(--t2)]">{t("forms:formEditor.questions.fields.options")}</span>
      {question.options.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {question.options.map((opt, idx) => {
            const optName = opt.label.trim() || format.formatInteger(idx + 1);
            const optErr = serverErrors.find((err) => err.field === "option" && err.optionIndex === idx)?.message;
            return (
              <li key={opt.localKey} className="flex flex-col gap-1">
                <div className="flex items-center gap-1.5">
                  <MaxLengthInput
                    aria-label={t("forms:formEditor.questions.fields.optionLabel", { n: format.formatInteger(idx + 1) })}
                    placeholder={t("forms:formEditor.questions.fields.optionPlaceholder")}
                    value={opt.label}
                    maxLength={formLimits.choiceLabel}
                    aria-invalid={optErr ? true : undefined}
                    onChange={(event) => {
                      const next = question.options.map((current, i) =>
                        i === idx ? { ...current, label: event.target.value } : current,
                      );
                      onChange(next);
                    }}
                  />
                  <IconButton
                    label={t("forms:formEditor.questions.fields.optionUp", { name: optName })}
                    disabled={idx === 0}
                    onClick={() => moveOption(idx, -1)}
                  >
                    <ArrowUp aria-hidden="true" className="size-4" />
                  </IconButton>
                  <IconButton
                    label={t("forms:formEditor.questions.fields.optionDown", { name: optName })}
                    disabled={idx === question.options.length - 1}
                    onClick={() => moveOption(idx, 1)}
                  >
                    <ArrowDown aria-hidden="true" className="size-4" />
                  </IconButton>
                  <IconButton
                    label={t("forms:formEditor.questions.fields.optionRemove", { name: optName })}
                    onClick={() => onChange(question.options.filter((_, i) => i !== idx))}
                  >
                    <TrashIcon aria-hidden="true" className="size-4" />
                  </IconButton>
                </div>
                {optErr ? (
                  <p role="alert" className="text-[0.78125rem] text-[var(--peligro)]">
                    {optErr}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
      <div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabledReason={fullReason}
          onClick={() => onChange([...question.options, createEmptyChoice()])}
        >
          <Plus aria-hidden="true" className="size-3.5" />
          {t("forms:formEditor.questions.fields.addOption")}
        </Button>
      </div>
      {optionsError ? (
        <p role="alert" className="text-[0.78125rem] text-[var(--peligro)]">
          {optionsError}
        </p>
      ) : null}
    </div>
  );
}

function FileQuestionFields({ question, editable, maxFileMiB, otherFiles, minError, maxError, onChange }: {
  question: FormQuestionDraft;
  editable: boolean;
  maxFileMiB?: number | null;
  otherFiles: number;
  minError?: string;
  maxError?: string;
  onChange: (next: FormQuestionDraft) => void;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const photo = question.kind === "Photo";
  const label = t(photo ? "formEditor.questions.files.photoCount" : "formEditor.questions.files.documentCount");
  const photoSources: readonly FormPhotoSource[] = ["CameraOrGallery", "CameraOnly"];
  const howManyHelp = t("formEditor.questions.files.total", {
    limit: format.formatInteger(formLimits.filesPerResponse),
    current: format.formatInteger(otherFiles + (toQuestionInput(question).maxFiles ?? 0)),
  });
  const limits = maxFileMiB == null ? howManyHelp : t(photo ? "formEditor.questions.files.photoSize" : "formEditor.questions.files.documentSize", {
    size: format.formatInteger(maxFileMiB), total: howManyHelp,
  });
  const help = t("formEditor.questions.files.countHelp", { limits });
  const field = (key: "minFiles" | "maxFiles", title: string, error?: string) => {
    const value = question[key] ?? (key === "minFiles" ? "0" : "1");
    return editable ? (
      <FormField label={title} required error={error}>
        <NumberField value={value === "" ? null : Number(value)}
          onChange={(value) => onChange({ ...question, [key]: value === null ? "" : String(value) })} />
      </FormField>
    ) : <ReadOnlyField label={title}>{value}</ReadOnlyField>;
  };
  return (
    <div className="grid grid-cols-1 items-start gap-3.5 md:grid-cols-2">
      {photo ? <FormField label={t("formEditor.questions.files.source")} required={editable}>
        <Picker value={question.photoSource ?? "CameraOrGallery"} disabled={!editable}
          options={photoSources.map((value) => ({ value, label: format.formatEnum("FormPhotoSource", value) }))}
          onChange={(value) => onChange({ ...question, photoSource: value as FormPhotoSource })} />
      </FormField> : null}
      <fieldset className="flex min-w-0 flex-col gap-2">
        <legend className="inline-flex items-center gap-1 text-[0.78125rem] font-semibold text-[var(--t2)]">
          {label}<InfoTip text={help} title={label} />
        </legend>
        <div className="grid grid-cols-2 gap-2">
          {field("minFiles", t("formEditor.questions.files.minimum"), minError)}
          {field("maxFiles", t("formEditor.questions.files.maximum"), maxError)}
        </div>
      </fieldset>
    </div>
  );
}

function RowsBlockSheetFields({ appOnly, question, itemQuestions, editable, error, onChange }: {
  appOnly?: boolean;
  question: FormQuestionDraft;
  itemQuestions: readonly FormQuestionDraft[];
  editable: boolean;
  error?: string;
  onChange: (question: FormQuestionDraft) => void;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const name = t("formEditor.fields.name");
  const help = t("formEditor.questions.fields.help");

  return <>
    {editable ? <FormField label={name} required>
      <MaxLengthInput value={question.label} maxLength={formLimits.questionLabel} autoComplete="off"
        onChange={(event) => onChange({ ...question, label: event.target.value })} />
    </FormField> : <ReadOnlyField label={name}>{question.label || <EmptyValue />}</ReadOnlyField>}
    {editable ? <FormField label={help}>
      <MaxLengthInput value={question.help} maxLength={formLimits.questionHelp}
        placeholder={t("formEditor.questions.fields.helpPlaceholder")}
        onChange={(event) => onChange({ ...question, help: event.target.value })} />
    </FormField> : <ReadOnlyField label={help}>{question.help || <EmptyValue />}</ReadOnlyField>}
    {question.rows ? <RowsBlockEditor rows={question.rows} editable={editable} appOnly={appOnly} inSheet error={error}
      onChange={(rows) => onChange({ ...question, rows })} /> : null}
    {itemQuestions.length > 0 ? <div className="flex flex-col gap-3">
      <h3 className="text-[0.8125rem] font-semibold text-[var(--t2)]">{t("formEditor.rows.childQuestions")}</h3>
      {itemQuestions.map((child) => <div key={child.localKey} className="flex min-w-0 flex-col gap-1 border-t border-[var(--borde)] pt-2">
        <p className="wrap-break-word">{itemDisplayName({ itemKind: "question", question: child }, t)}</p>
        <DetailGrid phone items={[
          { key: "type", label: t("formEditor.questions.columns.type"),
            value: questionTypeSummary(child, t, format.formatEnum, format.formatInteger) },
          { key: "required", label: t("formEditor.questions.columns.required"),
            value: child.kind === "Calculation" ? <EmptyValue /> : format.formatBoolean(child.required) },
        ]} />
      </div>)}
    </div> : null}
  </>;
}

function QuestionFieldsPanel({
  question,
  logicSources,
  appOnly,
  onUseAppOnly,
  dependentListsAllowed,
  items,
  inRows,
  editable,
  includeCatalogKind,
  catalogDisabledReason,
  filesAvailable,
  maxFileMiB,
  otherFiles,
  localErrors,
  serverErrors,
  renderCatalogFields,
  onChange,
  onRequestKindChange,
  onRequestRowsChange,
}: {
  question: FormQuestionDraft;
  logicSources: readonly FormQuestionDraft[];
  appOnly?: boolean;
  onUseAppOnly?: () => void;
  dependentListsAllowed?: boolean;
  items: readonly FormEditorItem[];
  inRows: boolean;
  editable: boolean;
  includeCatalogKind: boolean;
  catalogDisabledReason?: string;
  filesAvailable: boolean;
  maxFileMiB?: number | null;
  otherFiles: number;
  localErrors?: QuestionLocalErrors;
  serverErrors: readonly FormFieldError[];
  renderCatalogFields?: (props: CatalogQuestionSlotProps) => ReactNode;
  onChange: (next: FormQuestionDraft) => void;
  onRequestKindChange: (nextKind: FormQuestionKind) => void;
  onRequestRowsChange: (next: boolean) => void;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const howManyGroupId = useId();
  const howManyHelpId = `${howManyGroupId}-help`;

  const kindOptions = [
    ...ownQuestionKinds.map((kind) => ({
      value: kind,
      label: format.formatEnum("FormQuestionType", kind),
      disabledReason: inRows && kind === "MultiChoice" ? t("formEditor.rows.singleOnly")
          : inRows && (isFileQuestion(kind) || kind === "Email") ? t("formEditor.rows.notRepeatable")
          : isFileQuestion(kind) && !filesAvailable && question.kind !== kind
            ? t("forms:formEditor.questions.files.unavailable") : undefined,
    })),
    ...(includeCatalogKind || question.kind === "Catalog"
      ? [
          {
            value: "Catalog" as const,
            label: t("forms:formEditor.catalogQuestion.typeSingle", { defaultValue: "Elegir de un catálogo" }),
            disabledReason: question.kind !== "Catalog" ? catalogDisabledReason : undefined,
          },
        ]
      : []),
    { value: "Location" as const, label: format.formatEnum("FormQuestionType", "Location"),
      disabledReason: inRows ? t("formEditor.rows.notRepeatable") : undefined },
  ];

  const labelServerErr = serverErrors.find((err) => err.field === "question" && (!err.part || err.part === "label"))?.message;
  const maxLenErr = localErrors?.maxLength ?? serverErrors.find((err) => err.part === "maxLength")?.message;
  const decimalsErr = localErrors?.decimals ?? serverErrors.find((err) => err.part === "decimals")?.message;
  const minErr = localErrors?.minSelections ?? serverErrors.find((err) => err.part === "minSelections")?.message;
  const maxErr = localErrors?.maxSelections ?? serverErrors.find((err) => err.part === "maxSelections")?.message;

  const isText = question.kind === "ShortText" || question.kind === "LongText";
  const isOwnChoice = question.kind === "Choice" || question.kind === "MultiChoice";

  return (
    <div className="flex flex-col gap-3.5">
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {editable ? (
          <FormField label={t("forms:formEditor.questions.fields.label")} required error={labelServerErr}>
            <MaxLengthInput
              value={question.label}
              maxLength={formLimits.questionLabel}
              autoComplete="off"
              onChange={(event) => onChange({ ...question, label: event.target.value })}
            />
          </FormField>
        ) : (
          <ReadOnlyField label={t("forms:formEditor.questions.fields.label")} muted={!question.label.trim()}>
            {question.label.trim() || <EmptyValue />}
          </ReadOnlyField>
        )}
        {question.kind === "Rows" ? (
          <ReadOnlyField label={t("forms:formEditor.questions.fields.type")}>{t("formEditor.rows.defaultName")}</ReadOnlyField>
        ) : <FormField label={t("forms:formEditor.questions.fields.type")} required={editable}>
          <Picker
            value={question.kind}
            disabled={!editable}
            options={kindOptions}
            onChange={(next) => {
              const nextKind = next as FormQuestionKind;
              if (nextKind !== question.kind) onRequestKindChange(nextKind);
            }}
          />
        </FormField>}
      </div>

      {question.kind === "Rows" && question.rows ? (
        <RowsBlockEditor rows={question.rows} editable={editable} appOnly={appOnly}
          error={localErrors?.rows ?? serverErrors.find((err) => err.part === "rows")?.message}
          onChange={(rows) => onChange({ ...question, rows })} />
      ) : null}

      {question.kind === "Calculation" ? (
        <CalculationEditor question={question} items={items} inRows={inRows} editable={editable}
          error={localErrors?.calculation ?? serverErrors.find((err) => err.part === "calculation")?.message}
          onChange={(calculation, wantsCurrency = question.calculationAmount, decimalsInput = question.calculationDecimalsInput) => {
            const changedCurrency = question.calculation?.currency !== calculation.currency;
            onChange({
              ...question, calculation, calculationAmount: wantsCurrency, calculationDecimalsInput: decimalsInput ?? undefined,
              ...(changedCurrency ? { fieldId: null, clientFieldId: createRequestUuid() } : {}),
            });
          }} />
      ) : null}

      {isFileQuestion(question.kind) ? (
        <FileQuestionFields question={question} editable={editable} maxFileMiB={maxFileMiB} otherFiles={otherFiles}
          minError={localErrors?.minFiles ?? serverErrors.find((err) => err.part === "minFiles")?.message}
          maxError={localErrors?.maxFiles ?? serverErrors.find((err) => err.part === "maxFiles")?.message}
          onChange={onChange} />
      ) : null}

      {isText ? (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {editable ? (
            <FormField label={t("forms:formEditor.questions.fields.maxLength")} error={maxLenErr}>
              <Input
                inputMode="numeric"
                placeholder={t("forms:formEditor.questions.fields.maxLengthPlaceholder")}
                value={question.maxLength}
                className="tabular-nums"
                onChange={(event) => onChange({ ...question, maxLength: event.target.value })}
              />
            </FormField>
          ) : (
            <ReadOnlyField label={t("forms:formEditor.questions.fields.maxLength")} muted={!question.maxLength.trim()}>
              {question.maxLength.trim() || <EmptyValue />}
            </ReadOnlyField>
          )}
        </div>
      ) : null}

      {question.kind === "Number" ? (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {editable ? (
            <FormField label={t("forms:formEditor.questions.fields.decimals")} error={decimalsErr}>
              <Input
                inputMode="numeric"
                value={question.decimals}
                className="tabular-nums"
                onChange={(event) => onChange({ ...question, decimals: event.target.value })}
              />
            </FormField>
          ) : (
            <ReadOnlyField label={t("forms:formEditor.questions.fields.decimals")}>
              {question.decimals || "0"}
            </ReadOnlyField>
          )}
        </div>
      ) : null}

      {isOwnChoice ? (
        <OptionsFields
          question={question}
          editable={editable}
          maxOptions={question.kind === "MultiChoice" ? formLimits.multiChoiceOptions : formLimits.choiceOptions}
          serverErrors={serverErrors}
          localError={localErrors?.options}
          onChange={(options) => onChange({ ...question, options })}
        />
      ) : null}

      {question.kind === "MultiChoice" ? (
        <fieldset aria-describedby={howManyHelpId} className="flex flex-col gap-2">
          <legend className="inline-flex items-center gap-1 text-[0.78125rem] font-semibold text-[var(--t2)]">
            {t("forms:formEditor.questions.fields.howMany")}
            <InfoTip
              id={howManyHelpId}
              text={t("forms:formEditor.questions.fields.howManyHelp")}
              title={t("forms:formEditor.questions.fields.howMany")}
            />
          </legend>
          <MultiChoiceRangeFields
            question={question}
            editable={editable}
            minError={minErr}
            maxError={maxErr}
            onChange={onChange}
          />
        </fieldset>
      ) : null}

      {question.kind === "Catalog" && renderCatalogFields
        ? renderCatalogFields({ question, editable, inRows, appOnly, answerSources: logicSources, dependentListsAllowed, localErrors, serverErrors, onChange })
        : null}

      {!inRows && canHaveConditions(question) && (editable || question.visibleIf?.length) ? (
        <ConditionsEditor sources={logicSources} conditions={question.visibleIf ?? []} editable={editable}
          appOnly={appOnly} onUseAppOnly={onUseAppOnly}
          error={serverErrors.find((err) => err.part === "visibleIf")?.message}
          onChange={(visibleIf) => onChange({ ...question, visibleIf: visibleIf.length ? visibleIf : undefined })} />
      ) : null}

      {question.kind !== "Calculation" ? <div className="grid grid-cols-1 items-start gap-3.5 md:grid-cols-2">
        {question.kind !== "Location" && (editable ? (
          <FormField label={t("forms:formEditor.questions.fields.help")}>
            <MaxLengthInput
              placeholder={t("forms:formEditor.questions.fields.helpPlaceholder")}
              value={question.help}
              maxLength={formLimits.questionHelp}
              onChange={(event) => onChange({ ...question, help: event.target.value })}
            />
          </FormField>
        ) : (
          <ReadOnlyField label={t("forms:formEditor.questions.fields.help")} muted={!question.help.trim()}>
            {question.help.trim() || <EmptyValue />}
          </ReadOnlyField>
        ))}
        {question.kind !== "Rows" && question.kind !== "MultiChoice" && !isFileQuestion(question.kind) ? (
          <div className="md:pt-5">
            <CheckboxField
              label={t("forms:formEditor.questions.fields.required")}
              checked={Boolean(toQuestionInput(question).required)}
              disabled={!editable}
              onCheckedChange={(checked) => {
                if (question.kind === "Catalog" && question.catalogMultiple) {
                  const currentMin = /^\d+$/.test(question.minSelections.trim()) ? Number(question.minSelections.trim()) : 1;
                  onChange({
                    ...question,
                    required: checked,
                    minSelections: checked ? String(Math.max(1, currentMin)) : "0",
                  });
                } else {
                  onChange({ ...question, required: checked });
                }
              }}
            />
          </div>
        ) : null}
      </div> : null}
      {canEnterRows(question) ? <CheckboxField label={t("formEditor.rows.repeat")}
        help={t("formEditor.rows.repeatHelp")} checked={inRows} disabled={!editable}
        onCheckedChange={onRequestRowsChange} /> : null}
    </div>
  );
}

function TitleFieldsPanel({
  title,
  editable,
  error,
  onChange,
}: {
  title: FormTitleDraft;
  editable: boolean;
  error?: string;
  onChange: (next: FormTitleDraft) => void;
}) {
  const { t } = useTranslation("forms");
  if (!editable) {
    return (
      <ReadOnlyField label={t("forms:formEditor.questions.fields.sectionTitle")} muted={!title.text.trim()}>
        {title.text.trim() || <EmptyValue />}
      </ReadOnlyField>
    );
  }
  return (
    <FormField label={t("forms:formEditor.questions.fields.sectionTitle")} required error={error}>
      <MaxLengthInput
        value={title.text}
        maxLength={formLimits.sectionTitle}
        autoComplete="off"
        onChange={(event) => onChange({ ...title, text: event.target.value })}
      />
    </FormField>
  );
}

function ChannelFixBadge() {
  const { t } = useTranslation("forms");
  return (
    <span className="ml-2 inline-flex items-center rounded-[0.375rem] bg-[var(--peligro-t)] px-1.5 py-0.5 text-[0.75rem] font-semibold text-[var(--peligro-tx)] ring-1 ring-[var(--peligro-borde)] ring-inset">
      {t("forms:publication.fixBadge")}
    </span>
  );
}

/**
 * Sección «Preguntas» del editor de formularios (`FRM-Editor` y `M-FRM-Editor`, decisiones 88, 127, 263 y 285):
 * en escritorio muestra las columnas `#`, `Pregunta`, `Tipo`, `Obligatoria` y `Acciones` con apertura en el lugar y «Listo»;
 * en teléfono muestra tarjetas con `DetailGrid` y edita en hoja inferior con botones fijos abajo.
 */
export function QuestionEditor({
  items,
  onChange,
  editable,
  localErrors = {},
  serverErrors = [],
  channelIssuesByItemKey = {},
  includeCatalogKind = false,
  catalogDisabledReason,
  filesAvailable = false,
  maxFileMiB,
  renderCatalogFields,
  openRequest = null,
  componentCount,
  appOnly,
  onUseAppOnly,
  dependentListsAllowed,
  withoutAnswers = false,
}: QuestionEditorProps) {
  const { t } = useTranslation(["forms", "common"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const sectionHeadingId = useId();
  const listRef = useRef<HTMLUListElement | null>(null);

  const [openKey, setOpenKey] = useState<string | null>(null);
  const [seenRound, setSeenRound] = useState(0);
  // `opened`: la pregunta o el título como estaba al abrir la hoja, para aplicar lo editado sobre el de ahora al tocar «Listo».
  const [sheetDraft, setSheetDraft] = useState<{ item: FormEditorItem; isNew: boolean; opened?: FormEditorItem; rows?: boolean } | null>(null);
  const [removingQuestionKey, setRemovingQuestionKey] = useState<string | null>(null);
  const [pendingTypeChange, setPendingTypeChange] = useState<PendingTypeChange | null>(null);
  const [pendingRowsMove, setPendingRowsMove] = useState<{ question: FormQuestionDraft; inSheet: boolean } | null>(null);
  const restoreSheetFocus = useRestoreFocusOnClose(sheetDraft !== null);

  const setRowsFocus = useContext(PreviewRowsFocusContext);
  const openQuestion = items.find((item) => editorItemKey(item) === openKey);
  const rowsOpen = openQuestion?.itemKind === "question" && (openQuestion.question.kind === "Rows" || Boolean(openQuestion.question.rowsOf));
  useEffect(() => {
    setRowsFocus(rowsOpen);
    return () => setRowsFocus(false);
  }, [rowsOpen, setRowsFocus]);

  if (openRequest && openRequest.round !== seenRound) {
    setSeenRound(openRequest.round);
    if (phone) {
      const match = items.find((item) => editorItemKey(item) === openRequest.key);
      if (match) setSheetDraft({ item: match, isNew: false, opened: match });
    } else {
      setOpenKey(openRequest.key);
    }
  }

  useEffect(() => {
    if (!openRequest) return;
    const escaped = globalThis.CSS?.escape ? globalThis.CSS.escape(openRequest.key) : openRequest.key;
    const row = listRef.current?.querySelector<HTMLElement>(`[data-item-key="${escaped}"]`);
    row?.scrollIntoView?.({ block: "nearest" });
  }, [openRequest]);

  const effectiveOpenKey = openKey;

  const block = rowsBlock(items);
  const blockInSheet = sheetDraft?.item.itemKind === "question" && sheetDraft.item.question.kind === "Rows"
    ? sheetDraft.item.question : null;
  const questionCount = items.filter((item) => item.itemKind === "question" && item.question.kind !== "Rows").length;
  const titleCount = items.filter((item) => item.itemKind === "title").length;
  const blockName = t("formEditor.rows.defaultName");
  const existingBlockReason = block ? t("formEditor.rows.alreadyAdded") : undefined;
  const componentLimit = typeof componentCount === "number" && componentCount >= 45
    ? t("formEditor.rows.componentCount", { count: format.formatInteger(componentCount), max: format.formatInteger(50) })
    : null;
  const maxQuestionsReason = questionCount >= formLimits.questions
    ? t("forms:formEditor.questions.maxQuestions", { max: format.formatInteger(formLimits.questions) })
    : undefined;
  const maxTitlesReason = titleCount >= formLimits.titles
    ? t("forms:formEditor.questions.maxTitles", { max: format.formatInteger(formLimits.titles) })
    : undefined;

  const indexed = indexEditorItems(items);
  const fileCounts = new Map(items.flatMap((item) => item.itemKind === "question" && isFileQuestion(item.question.kind)
    ? [[item.question.localKey, toQuestionInput(item.question).maxFiles ?? 0] as const] : []));
  const totalFiles = [...fileCounts.values()].reduce((total, count) => total + count, 0);

  const updateItemByKey = (key: string, updater: (current: FormEditorItem) => FormEditorItem) => {
    onChange(items.map((current) => (editorItemKey(current) === key ? updater(current) : current)));
  };

  const moveItem = (listIndex: number, delta: -1 | 1) => onChange(moveEditorItem(items, listIndex, delta));

  const addQuestion = (inside?: FormQuestionDraft) => {
    const created: FormEditorItem = { itemKind: "question", question: createEmptyQuestion("ShortText") };
    if (phone) {
      setSheetDraft({ item: created, isNew: true, rows: inside ? true : undefined });
      return;
    }
    onChange(inside ? appendRowsQuestion(items, inside, created.question) : [...items, created]);
    setOpenKey(created.question.localKey);
  };

  const addBlock = () => {
    if (block) return;
    const question = createRowsBlock(blockName);
    const item: FormEditorItem = { itemKind: "question", question };
    if (phone) setSheetDraft({ item, isNew: true });
    else {
      onChange([...items, item]);
      setOpenKey(question.localKey);
    }
  };

  const changeRows = (question: FormQuestionDraft, next: boolean, inSheet: boolean) => {
    if (inSheet) setSheetDraft((current) => current && { ...current, rows: next });
    else onChange(setBlockMembership(items, question, next, blockName));
  };

  const requestRowsChange = (question: FormQuestionDraft, next: boolean, inSheet: boolean) => {
    if (next && !question.rowsOf && (question.visibleIf?.length || question.catalogMultiple)) {
      setPendingRowsMove({ question, inSheet });
    } else changeRows(question, next, inSheet);
  };

  const addTitle = () => {
    const created: FormEditorItem = { itemKind: "title", title: createEmptyTitle() };
    if (phone) {
      setSheetDraft({ item: created, isNew: true });
      return;
    }
    onChange([...items, created]);
    setOpenKey(created.title.localKey);
  };

  const handleRequestKindChange = (question: FormQuestionDraft, nextKind: FormQuestionKind, inSheet: boolean) => {
    if (isFileQuestion(nextKind) && !filesAvailable) return;
    if ((question.rowsOf || (inSheet && sheetDraft?.rows)) && (isFileQuestion(nextKind) || nextKind === "MultiChoice")) return;
    if (needsTypeChangeConfirm(question, nextKind, withoutAnswers)) {
      setPendingTypeChange({ question, nextKind, inSheet });
      return;
    }
    const updated = applyQuestionKindChange(question, nextKind);
    if (inSheet) {
      setSheetDraft((current) =>
        current && current.item.itemKind === "question"
          ? { ...current, item: { itemKind: "question", question: updated } }
          : current,
      );
    } else {
      updateItemByKey(question.localKey, () => ({ itemKind: "question", question: updated }));
    }
  };

  const confirmTypeChange = () => {
    if (!pendingTypeChange) return;
    const { question, nextKind, inSheet } = pendingTypeChange;
    if (inSheet) {
      setSheetDraft((current) =>
        current && current.item.itemKind === "question"
          ? { ...current, item: { itemKind: "question", question: applyQuestionKindChange(current.item.question, nextKind) } }
          : current,
      );
    } else {
      updateItemByKey(question.localKey, (current) =>
        current.itemKind === "question"
          ? { itemKind: "question", question: applyQuestionKindChange(current.question, nextKind) }
          : current,
      );
    }
    setPendingTypeChange(null);
  };

  const confirmRemoveQuestion = () => {
    if (!removingQuestionKey) return;
    onChange(removeEditorItem(items, removingQuestionKey));
    if (openKey === removingQuestionKey) setOpenKey(null);
    setRemovingQuestionKey(null);
  };

  const commitSheet = () => {
    if (!sheetDraft) return;
    if (sheetDraft.item.itemKind === "question" && hasInvalidCalculationDecimals(sheetDraft.item.question)) return;
    if (sheetDraft.item.itemKind === "question" && sheetDraft.rows !== undefined
      && sheetDraft.rows !== Boolean(sheetDraft.item.question.rowsOf)) {
      onChange(setBlockMembership(items, sheetDraft.item.question, sheetDraft.rows, blockName));
    } else if (sheetDraft.isNew) {
      onChange([...items, sheetDraft.item]);
    } else {
      // Sobre el de ahora, no sobre la copia de cuando se abrió: un guardado pudo asignarle ids mientras tanto.
      updateItemByKey(editorItemKey(sheetDraft.item), (latest) => withIdsAssignedSince(sheetDraft.item, sheetDraft.opened, latest));
    }
    setSheetDraft(null);
  };

  const typeChangeDropsConditions = pendingTypeChange !== null
    && dropsConditionsOnKindChange(pendingTypeChange.question, pendingTypeChange.nextKind);
  const listTopError = serverErrors.find((err) => err.list === null && err.field === "questions")?.message;
  const removingBlock = block && removingQuestionKey === block.localKey;
  const rowsHeading = (question: FormQuestionDraft, key: string) => (
    <li key={`${key}-rows`} className="ml-5 flex items-center justify-between gap-2 border-y border-l border-[var(--borde)] bg-[var(--s2)] px-3 py-2">
      <span className="text-[0.8125rem] font-semibold">{t("formEditor.rows.childQuestions")}</span>
      {editable ? <Button type="button" variant="outline" size="sm" disabledReason={maxQuestionsReason} onClick={() => addQuestion(question)}>
        <Plus aria-hidden="true" className="size-3.5" />{t("forms:formEditor.questions.addQuestion")}
      </Button> : null}
    </li>
  );

  const dialogs = (
    <>
      <ConfirmDialog
        open={removingQuestionKey !== null}
        onOpenChange={(open) => {
          if (!open) setRemovingQuestionKey(null);
        }}
        title={t(removingBlock ? "formEditor.rows.removeTitle" : "forms:formEditor.questions.removeDialog.title")}
        description={removingBlock
          ? t("formEditor.rows.removeDescription", {
            name: block.label || blockName, count: rowsChildren(items, block).length,
            n: format.formatInteger(rowsChildren(items, block).length),
          }) : t("forms:formEditor.questions.removeDialog.description")}
        confirmLabel={t(removingBlock ? "formEditor.rows.remove" : "forms:formEditor.questions.removeDialog.confirm")}
        destructive
        onConfirm={confirmRemoveQuestion}
      />
      <ConfirmDialog
        open={pendingTypeChange !== null}
        onOpenChange={(open) => {
          if (!open) setPendingTypeChange(null);
        }}
        title={t("forms:formEditor.questions.changeTypeDialog.title")}
        description={[
          !typeChangeDropsConditions || pendingTypeChange?.question.fieldId
            ? t("formEditor.questions.changeTypeDialog.description") : null,
          typeChangeDropsConditions ? t("formEditor.questions.changeTypeDialog.dropsConditions") : null,
        ].filter(Boolean).join(" ")}
        confirmLabel={t("forms:formEditor.questions.changeTypeDialog.confirm")}
        onConfirm={confirmTypeChange}
      />
      <ConfirmDialog
        open={pendingRowsMove !== null}
        onOpenChange={(open) => { if (!open) setPendingRowsMove(null); }}
        title={t("formEditor.rows.moveTitle", { name: pendingRowsMove?.question.label || t("forms:formEditor.questions.untitled") })}
        description={[
          pendingRowsMove?.question.visibleIf?.length ? t("formEditor.rows.moveDropsConditions") : null,
          pendingRowsMove?.question.catalogMultiple ? t("formEditor.rows.moveSingle") : null,
        ].filter(Boolean).join(" ")}
        confirmLabel={t("formEditor.rows.move")}
        onConfirm={() => {
          if (pendingRowsMove) changeRows(pendingRowsMove.question, true, pendingRowsMove.inSheet);
          setPendingRowsMove(null);
        }}
      />
      {phone && sheetDraft && !pendingRowsMove && !typeChangeDropsConditions ? (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) setSheetDraft(null);
          }}
        >
          <DialogContent aria-describedby={undefined} onCloseAutoFocus={restoreSheetFocus}>
            <DialogHeader>
              <DialogTitle>
                {blockInSheet ? block?.label.trim() || blockName : sheetDraft.item.itemKind === "title"
                  ? t("forms:formEditor.questions.sheet.editTitle")
                  : editable
                    ? t("forms:formEditor.questions.sheet.editQuestion")
                    : t("forms:formEditor.questions.sheet.viewQuestion")}
              </DialogTitle>
            </DialogHeader>
            <DialogBody className="flex flex-col gap-3.5">
              {blockInSheet ? <RowsBlockSheetFields
                appOnly={appOnly}
                question={blockInSheet}
                itemQuestions={rowsChildren(items, blockInSheet)}
                editable={editable}
                error={localErrors[blockInSheet.localKey]?.rows}
                onChange={(question) => setSheetDraft({ ...sheetDraft, item: { itemKind: "question", question } })}
              /> : sheetDraft.item.itemKind === "title" ? (
                <TitleFieldsPanel
                  title={sheetDraft.item.title}
                  editable={editable}
                  onChange={(nextTitle) => setSheetDraft({ ...sheetDraft, item: { itemKind: "title", title: nextTitle } })}
                />
              ) : (
                <QuestionFieldsPanel
                  question={sheetDraft.item.question}
                  logicSources={conditionSources(items, sheetDraft.item.question)}
                  appOnly={appOnly} onUseAppOnly={onUseAppOnly} dependentListsAllowed={dependentListsAllowed}
                  items={items}
                  inRows={sheetDraft.rows ?? Boolean(sheetDraft.item.question.rowsOf)}
                  editable={editable}
                  includeCatalogKind={includeCatalogKind}
                  catalogDisabledReason={catalogDisabledReason}
                  filesAvailable={filesAvailable}
                  maxFileMiB={maxFileMiB}
                  otherFiles={totalFiles - (fileCounts.get(sheetDraft.item.question.localKey) ?? 0)}
                  localErrors={localErrors[sheetDraft.item.question.localKey]}
                  serverErrors={[]}
                  renderCatalogFields={renderCatalogFields}
                  onChange={(nextQuestion) => setSheetDraft({ ...sheetDraft, item: { itemKind: "question", question: nextQuestion } })}
                  onRequestKindChange={(nextKind) => handleRequestKindChange(sheetDraft.item.itemKind === "question" ? sheetDraft.item.question : createEmptyQuestion(), nextKind, true)}
                  onRequestRowsChange={(next) => {
                    if (sheetDraft.item.itemKind === "question") requestRowsChange(sheetDraft.item.question, next, true);
                  }}
                />
              )}
            </DialogBody>
            <DialogFooter>
              {blockInSheet ? (
                <Button type="button" className="w-full" onClick={editable ? commitSheet : () => setSheetDraft(null)}>
                  {t("formEditor.questions.actions.done")}
                </Button>
              ) : editable ? (
                <>
                  <Button type="button" variant="outline" onClick={() => setSheetDraft(null)}>
                    {t("common:actions.cancel")}
                  </Button>
                  <Button type="button" onClick={commitSheet}>
                    {t("forms:formEditor.questions.actions.done")}
                  </Button>
                </>
              ) : (
                <Button type="button" variant="outline" onClick={() => setSheetDraft(null)}>
                  {t("forms:formEditor.questions.actions.done")}
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : null}
    </>
  );

  if (phone) {
    return (
      <>
        <section aria-labelledby={sectionHeadingId} className="flex flex-col">
          <div className="mt-1.5 mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 leading-[normal]">
            <h2 id={sectionHeadingId} className="mr-auto text-[0.84375rem] font-semibold text-[var(--t2)]">
              {t("forms:formEditor.questions.section")}
            </h2>
            {componentLimit ? <span className="text-[0.8125rem] text-[var(--t2)]">{componentLimit}</span> : null}
            {editable ? (
              <div className="flex flex-wrap items-center gap-3">
                {/* M-FRM-Editor: como en el escritorio, el título antes que la pregunta. */}
                <Button
                  type="button"
                  variant="link"
                  disabledReason={maxTitlesReason}
                  onClick={addTitle}
                  className="text-[0.90625rem] font-semibold text-[var(--marca-tx)]"
                >
                  {t("forms:formEditor.questions.addTitle")}
                </Button>
                <Button
                  type="button"
                  variant="link"
                  disabledReason={maxQuestionsReason}
                  onClick={() => addQuestion()}
                  className="text-[0.90625rem] font-semibold text-[var(--marca-tx)]"
                >
                  {t("forms:formEditor.questions.addQuestion")}
                </Button>
                <Button type="button" variant="link" disabledReason={existingBlockReason} onClick={addBlock}
                  className="text-[0.90625rem] font-semibold text-[var(--marca-tx)]">
                  {t("formEditor.rows.add")}
                </Button>
              </div>
            ) : null}
          </div>
          {listTopError ? (
            <p role="alert" className="mb-2 text-[0.8125rem] text-[var(--peligro)]">
              {listTopError}
            </p>
          ) : null}
          {items.length === 0 ? (
            <p className="rounded-[0.875rem] bg-[var(--superficie)] px-4 py-6 text-center text-[0.9375rem] font-semibold text-[var(--t1)] shadow-[0_0_0_1px_var(--borde)]">
              {t("forms:formEditor.questions.empty")}
            </p>
          ) : (
            <ul ref={listRef} className="overflow-hidden rounded-[0.875rem] bg-[var(--superficie)] shadow-[0_0_0_1px_var(--borde)]">
              {indexed.map((entry) => {
                const { item, listIndex, questionNumber, childNumber } = entry;
                const { key, name, hasChannelErr, firstErrMsg } = resolveRowIssueView(
                  entry,
                  localErrors,
                  serverErrors,
                  channelIssuesByItemKey,
                  t,
                );

                if (item.itemKind === "title") {
                  return (
                    <li
                      key={key}
                      data-item-key={key}
                      className={cn(
                        "flex flex-col gap-1.5 border-t border-[var(--borde)] bg-[var(--s2)] py-2.5 pr-2 pl-3.5 first:border-t-0",
                        hasChannelErr && "bg-[var(--peligro-t)]",
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="min-w-0 flex-1 wrap-break-word text-[0.9375rem] font-semibold text-[var(--t1)]">
                          {item.title.text.trim() || <span className="text-[var(--t3)]">{t("forms:formEditor.questions.untitledSection")}</span>}
                          {hasChannelErr ? <ChannelFixBadge /> : null}
                        </span>
                        <ItemActionButtons
                          name={name}
                          editable={editable}
                          canViewReadOnly={false}
                          canMoveUp={canMoveEditorItem(items, listIndex, -1)}
                          canMoveDown={canMoveEditorItem(items, listIndex, 1)}
                          onMoveUp={() => moveItem(listIndex, -1)}
                          onMoveDown={() => moveItem(listIndex, 1)}
                          onEditOrView={() => setSheetDraft({ item, isNew: false, opened: item })}
                          onRemove={() => onChange(items.filter((_, i) => i !== listIndex))}
                        />
                      </div>
                      {firstErrMsg ? (
                        <p role="alert" className="text-[0.8125rem] text-[var(--peligro-tx)]">
                          {firstErrMsg}
                        </p>
                      ) : null}
                    </li>
                  );
                }

                const q = item.question;
                const req = Boolean(toQuestionInput(q).required);
                const broken = hasBrokenConditions(q, conditionSources(items, q)) || hasBrokenFormula(q, items);
                return (
                  <Fragment key={key}>
                  <li
                    data-item-key={key}
                    className={cn(
                      "flex flex-col gap-1.5 border-t border-[var(--borde)] py-3 pr-2 pl-3.5 first:border-t-0",
                      q.rowsOf && "ml-5 border-l",
                      (firstErrMsg || hasChannelErr) && "bg-[var(--peligro-t)]",
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-[var(--s3)] text-[0.75rem] font-semibold text-[var(--t2)] tabular-nums">
                        {displayedQuestionNumber(questionNumber, childNumber, format.formatInteger)}
                      </span>
                      <span className={cn("min-w-0 flex-1 wrap-break-word text-[0.9375rem] font-medium", !q.label.trim() && "text-[var(--t3)]")}>
                        {name}
                        {hasChannelErr || broken ? <ChannelFixBadge /> : null}
                      </span>
                      <ItemActionButtons
                        name={name}
                        editable={editable}
                        canViewReadOnly
                        canMoveUp={canMoveEditorItem(items, listIndex, -1)}
                        canMoveDown={canMoveEditorItem(items, listIndex, 1)}
                        onMoveUp={() => moveItem(listIndex, -1)}
                        onMoveDown={() => moveItem(listIndex, 1)}
                        onEditOrView={() => setSheetDraft({ item, isNew: false, opened: item })}
                        onRemove={() => setRemovingQuestionKey(key)}
                      />
                    </div>
                    <DetailGrid
                      flush
                      phone
                      className={cn("-mr-2 -ml-3.5 border-t border-[var(--borde)]", firstErrMsg ? "border-b border-[var(--borde)]" : "-mb-3")}
                      items={[
                        {
                          key: "type",
                          label: t("forms:formEditor.questions.columns.type"),
                          value: questionTypeSummary(q, t, format.formatEnum, format.formatInteger),
                        },
                        {
                          key: "required",
                          label: t("forms:formEditor.questions.columns.required"),
                          value: q.kind === "Calculation" ? <EmptyValue /> : format.formatBoolean(req),
                        },
                      ]}
                    />
                    {firstErrMsg ? (
                      <p role="alert" className="text-[0.8125rem] text-[var(--peligro-tx)]">
                        {firstErrMsg}
                      </p>
                    ) : null}
                  </li>
                  {q.kind === "Rows" ? rowsHeading(q, key) : null}
                  </Fragment>
                );
              })}
            </ul>
          )}
        </section>
        {dialogs}
      </>
    );
  }

  const gridCols = editable
    ? "grid-cols-[2.5rem_minmax(0,1fr)_11.5rem_6.5rem_9.25rem]"
    : "grid-cols-[2.5rem_minmax(0,1fr)_11.5rem_6.5rem_3.25rem]";

  return (
    <>
      <section aria-labelledby={sectionHeadingId} className="overflow-hidden rounded-[0.75rem] border border-[var(--borde)] bg-[var(--superficie)]">
        <header className="flex min-h-10 flex-wrap items-center gap-2 border-b border-[var(--borde-cab)] bg-[var(--cab)] py-1 pr-1.5 pl-4">
          <h2 id={sectionHeadingId} className="mr-auto text-[0.8125rem] font-semibold text-[var(--t1)]">
            {t("forms:formEditor.questions.section")}
          </h2>
          {componentLimit ? <span className="text-[0.8125rem] text-[var(--t2)]">{componentLimit}</span> : null}
          {editable ? (
            <>
              <Button type="button" size="sm" variant="outline" disabledReason={maxTitlesReason} onClick={addTitle}>
                <Plus aria-hidden="true" className="size-3.5" />
                {t("forms:formEditor.questions.addTitle")}
              </Button>
              <Button type="button" size="sm" variant="outline" disabledReason={maxQuestionsReason} onClick={() => addQuestion()}>
                <Plus aria-hidden="true" className="size-3.5" />
                {t("forms:formEditor.questions.addQuestion")}
              </Button>
              <Button type="button" size="sm" variant="outline" disabledReason={existingBlockReason} onClick={addBlock}>
                <Plus aria-hidden="true" className="size-3.5" />
                {t("formEditor.rows.add")}
              </Button>
            </>
          ) : null}
        </header>

        {listTopError ? (
          <p role="alert" className="border-b border-[var(--borde)] bg-[var(--peligro-t)] px-4 py-2 text-[0.8125rem] text-[var(--peligro)]">
            {listTopError}
          </p>
        ) : null}

        {items.length === 0 ? (
          <p className="px-4 py-8 text-center text-[0.875rem] font-semibold text-[var(--t1)]">
            {t("forms:formEditor.questions.empty")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <div className="min-w-[36rem]">
              <div
                aria-hidden="true"
                className={cn("grid items-center border-b border-[var(--borde)] bg-[var(--cab)] text-[0.78125rem] font-semibold text-[var(--t2)]", gridCols)}
              >
                <span className="px-2.5 py-2 text-right">{"#"}</span>
                <span className="border-l border-[var(--borde)] px-3 py-2">{t("forms:formEditor.questions.columns.question")}</span>
                <span className="border-l border-[var(--borde)] px-3 py-2">{t("forms:formEditor.questions.columns.type")}</span>
                <span className="border-l border-[var(--borde)] px-3 py-2">{t("forms:formEditor.questions.columns.required")}</span>
                <span className="border-l border-[var(--borde)] px-2.5 py-2 text-right">{t("forms:formEditor.questions.columns.actions")}</span>
              </div>
              <ul ref={listRef}>
                {indexed.map((entry) => {
                  const { item, listIndex, questionNumber, childNumber } = entry;
                  const {
                    key,
                    name,
                    itemLocalErr,
                    itemServerErrs,
                    channelMsgs,
                    hasChannelErr,
                    hasRowError,
                  } = resolveRowIssueView(entry, localErrors, serverErrors, channelIssuesByItemKey, t);
                  const isOpen = effectiveOpenKey === key;

                  if (item.itemKind === "title") {
                    const titleErr = itemServerErrs[0]?.message ?? channelMsgs?.[0];
                    return (
                      <li key={key} data-item-key={key} className="border-b border-[var(--borde)] last:border-b-0">
                        <div className={cn("grid min-h-10 items-center bg-[var(--s2)] text-[0.8125rem]", hasChannelErr && "bg-[var(--peligro-t)]", gridCols)}>
                          <span className="px-2.5 py-2" aria-hidden="true" />
                          <span className="col-span-3 border-l border-[var(--borde)] px-3 py-2 font-semibold text-[var(--t1)] wrap-break-word">
                            {item.title.text.trim() || <span className="text-[var(--t3)]">{t("forms:formEditor.questions.untitledSection")}</span>}
                            {hasChannelErr ? <ChannelFixBadge /> : null}
                            {hasChannelErr && channelMsgs ? (
                              <span className="mt-0.5 block font-normal text-[var(--peligro-tx)]">{channelMsgs.join(" ")}</span>
                            ) : null}
                          </span>
                          <span className="flex items-center justify-end gap-0.5 border-l border-[var(--borde)] px-2 py-1">
                            <ItemActionButtons
                              name={name}
                              editable={editable}
                              canViewReadOnly={false}
                              canMoveUp={canMoveEditorItem(items, listIndex, -1)}
                              canMoveDown={canMoveEditorItem(items, listIndex, 1)}
                              expanded={isOpen}
                              onMoveUp={() => moveItem(listIndex, -1)}
                              onMoveDown={() => moveItem(listIndex, 1)}
                              onEditOrView={() => setOpenKey(isOpen ? null : key)}
                              onRemove={() => onChange(items.filter((_, i) => i !== listIndex))}
                            />
                          </span>
                        </div>
                        {isOpen ? (
                          <div className="flex flex-col gap-3 border-t border-[var(--borde)] bg-[var(--superficie)] px-5 py-4">
                            <TitleFieldsPanel
                              title={item.title}
                              editable={editable}
                              error={titleErr}
                              onChange={(nextTitle) => updateItemByKey(key, () => ({ itemKind: "title", title: nextTitle }))}
                            />
                            <div className="flex justify-end">
                              <Button type="button" size="sm" variant="outline" onClick={() => setOpenKey(null)}>
                                {t("forms:formEditor.questions.actions.done")}
                              </Button>
                            </div>
                          </div>
                        ) : null}
                      </li>
                    );
                  }

                  const q = item.question;
                  const sources = conditionSources(items, q);
                  const broken = hasBrokenConditions(q, sources) || hasBrokenFormula(q, items);
                  const req = Boolean(toQuestionInput(q).required);
                  return (
                    <Fragment key={key}>
                    <li data-item-key={key} className={cn("border-b border-[var(--borde)] last:border-b-0", q.rowsOf && "ml-5 border-l")}>
                      <div
                        className={cn(
                          "grid min-h-10 items-center text-[0.8125rem] even:bg-[var(--fila-alterna)]",
                          isOpen && "bg-[var(--s2)]",
                          hasRowError && !isOpen && "bg-[var(--peligro-t)]",
                          gridCols,
                        )}
                      >
                        <span className="px-2.5 py-2 text-right text-[var(--t2)] tabular-nums">
                          {displayedQuestionNumber(questionNumber, childNumber, format.formatInteger)}
                        </span>
                        <span className={cn("min-w-0 border-l border-[var(--borde)] px-3 py-2 font-medium wrap-break-word", !q.label.trim() && "text-[var(--t3)]")}>
                          <span>
                            {name}
                            {hasChannelErr || broken ? <ChannelFixBadge /> : null}
                          </span>
                          {hasChannelErr && channelMsgs ? (
                            <span className="mt-0.5 block text-[0.78125rem] font-normal text-[var(--peligro-tx)]">
                              {channelMsgs.join(" ")}
                            </span>
                          ) : null}
                        </span>
                        <span className="min-w-0 border-l border-[var(--borde)] px-3 py-2 text-[var(--t2)] wrap-break-word">
                          {questionTypeSummary(q, t, format.formatEnum, format.formatInteger)}
                        </span>
                        <span className="border-l border-[var(--borde)] px-3 py-2 text-[var(--t2)]">
                          {q.kind === "Calculation" ? <EmptyValue /> : format.formatBoolean(req)}
                        </span>
                        <span className="flex items-center justify-end gap-0.5 border-l border-[var(--borde)] px-2 py-1">
                          <ItemActionButtons
                            name={name}
                            editable={editable}
                            canViewReadOnly
                            canMoveUp={canMoveEditorItem(items, listIndex, -1)}
                            canMoveDown={canMoveEditorItem(items, listIndex, 1)}
                            expanded={isOpen}
                            onMoveUp={() => moveItem(listIndex, -1)}
                            onMoveDown={() => moveItem(listIndex, 1)}
                            onEditOrView={() => setOpenKey(isOpen ? null : key)}
                            onRemove={() => setRemovingQuestionKey(key)}
                          />
                        </span>
                      </div>
                      {isOpen ? (
                        <div className="flex flex-col gap-3.5 border-t border-[var(--borde)] bg-[var(--s2)]/45 px-5 py-4">
                          <QuestionFieldsPanel
                            question={q}
                            logicSources={sources}
                            appOnly={appOnly} onUseAppOnly={onUseAppOnly} dependentListsAllowed={dependentListsAllowed}
                            items={items}
                            inRows={Boolean(q.rowsOf)}
                            editable={editable}
                            includeCatalogKind={includeCatalogKind}
                            catalogDisabledReason={catalogDisabledReason}
                            filesAvailable={filesAvailable}
                            maxFileMiB={maxFileMiB}
                            otherFiles={totalFiles - (fileCounts.get(q.localKey) ?? 0)}
                            localErrors={itemLocalErr}
                            serverErrors={itemServerErrs}
                            renderCatalogFields={renderCatalogFields}
                            onChange={(nextQ) => updateItemByKey(key, () => ({ itemKind: "question", question: nextQ }))}
                            onRequestKindChange={(nextKind) => handleRequestKindChange(q, nextKind, false)}
                            onRequestRowsChange={(next) => requestRowsChange(q, next, false)}
                          />
                          <div className="flex justify-end">
                            <Button type="button" size="sm" variant="outline" onClick={() => setOpenKey(null)}>
                              {t("forms:formEditor.questions.actions.done")}
                            </Button>
                          </div>
                        </div>
                      ) : null}
                    </li>
                    {q.kind === "Rows" ? rowsHeading(q, key) : null}
                    </Fragment>
                  );
                })}
              </ul>
            </div>
          </div>
        )}
      </section>
      {dialogs}
    </>
  );
}
