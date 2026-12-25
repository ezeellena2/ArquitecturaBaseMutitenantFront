import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { createRequestUuid } from "@/shared/api/requestUuid";
import { useFormat } from "@/shared/format/useFormat";
import { Button } from "@/shared/ui/button";
import { CheckboxField } from "@/shared/ui/CheckboxField";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { NumberField } from "@/shared/ui/fields/NumberField";
import { FormField } from "@/shared/ui/FormField";
import { IconButton } from "@/shared/ui/IconButton";
import { TrashIcon } from "@/shared/ui/icons";
import { InfoTip } from "@/shared/ui/InfoTip";
import { Input } from "@/shared/ui/input";
import { Picker } from "@/shared/ui/Picker";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import type { FormPhotoSource, FormQuestionType } from "../../api/types";
import type { FormFieldError } from "../../errors";
import {
  canHaveConditions,
  createEmptyChoice,
  isFileQuestion,
  toQuestionInput,
  type FormChoiceDraft,
  type FormEditorItem,
  type FormQuestionDraft,
  type FormQuestionKind,
  type FormTitleDraft,
  type QuestionLocalErrors,
} from "../../lib/formDraft";
import { formLimits } from "../../lib/formLimits";
import { canEnterRows } from "../../lib/rows";
import { MaxLengthInput } from "../catalog/CatalogCells";
import { CalculationEditor } from "../logic/CalculationEditor";
import { ConditionsEditor } from "../logic/ConditionsEditor";
import { RowsBlockEditor } from "../logic/RowsBlockEditor";
import { MultiChoiceRangeFields } from "../MultiChoiceRangeFields";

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
                    className="max-md:size-11"
                    label={t("forms:formEditor.questions.fields.optionUp", { name: optName })}
                    disabled={idx === 0}
                    onClick={() => moveOption(idx, -1)}
                  >
                    <ArrowUp aria-hidden="true" className="size-4" />
                  </IconButton>
                  <IconButton
                    className="max-md:size-11"
                    label={t("forms:formEditor.questions.fields.optionDown", { name: optName })}
                    disabled={idx === question.options.length - 1}
                    onClick={() => moveOption(idx, 1)}
                  >
                    <ArrowDown aria-hidden="true" className="size-4" />
                  </IconButton>
                  <IconButton
                    className="max-md:size-11"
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
          className="max-md:min-h-11"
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
    <div className="grid grid-cols-1 items-start gap-3.5 @lg:grid-cols-2">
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

export function QuestionFieldsPanel({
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
  const nameLabel = t(question.kind === "Rows" ? "formEditor.fields.name" : "formEditor.questions.fields.label");

  return (
    <div className="@container flex flex-col gap-3.5">
      <div className="grid grid-cols-1 gap-3.5 @lg:grid-cols-2">
        {editable ? (
          <FormField label={nameLabel} required error={labelServerErr}>
            <MaxLengthInput
              value={question.label}
              maxLength={formLimits.questionLabel}
              autoComplete="off"
              onChange={(event) => onChange({ ...question, label: event.target.value })}
            />
          </FormField>
        ) : (
          <ReadOnlyField label={nameLabel} muted={!question.label.trim()}>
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
        <div className="grid grid-cols-1 gap-3.5 @lg:grid-cols-2">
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
        <div className="grid grid-cols-1 gap-3.5 @lg:grid-cols-2">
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

      {question.kind !== "Calculation" ? <div className="grid grid-cols-1 items-start gap-3.5 @lg:grid-cols-2">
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
          <div className="@lg:pt-5">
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

export function TitleFieldsPanel({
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
