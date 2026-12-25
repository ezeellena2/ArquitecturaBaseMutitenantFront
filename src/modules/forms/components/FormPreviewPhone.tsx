import { Camera, ClipboardList, Paperclip, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Button } from "@/shared/ui/button";
import { cn } from "@/shared/lib/utils";
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { DateField } from "@/shared/ui/fields/DateField";
import { FormField } from "@/shared/ui/FormField";
import { ChevronDownIcon } from "@/shared/ui/icons";
import { Input } from "@/shared/ui/input";
import { Textarea } from "@/shared/ui/textarea";
import { evaluateVisibility, shareConditions, type ConditionAnswer } from "../lib/conditions";
import { apiTypeOfQuestion, editorItemKey, isFileQuestion, toQuestionInput, type FormDraftState, type FormEditorItem, type FormQuestionDraft } from "../lib/formDraft";
import { questionReferenceId } from "../lib/formDraftLogic";
import { formLimits } from "../lib/formLimits";
import { rowsBlock } from "../lib/rows";
import { PreviewPhoneFrame } from "./PreviewPhoneFrame";
import { LogicChoicePicker } from "./logic/LogicChoicePicker";
import { LogicNumberInput } from "./logic/LogicNumberInput";

function PreviewQuestionItem({ question, answer, onAnswer }: {
  question: FormQuestionDraft;
  answer?: ConditionAnswer;
  onAnswer?: (answer: ConditionAnswer) => void;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const input = toQuestionInput(question);
  const type = apiTypeOfQuestion(question);
  const baseLabel = question.label.trim() || t("forms:formEditor.questions.untitled");
  const fullLabel = input.required ? baseLabel : `${baseLabel} (${t("forms:formEditor.preview.optional")})`;
  const decimals = input.decimals ?? 0;
  const maxSelections = input.maxSelections ?? 3;
  const filledOptions = question.options.filter((opt) => opt.label.trim().length > 0);

  if (onAnswer) return <PreviewAnswer question={question} label={fullLabel} value={answer} onChange={onAnswer} />;

  return (
    <div className="flex flex-col gap-1 text-[0.78125rem] text-[var(--t1)]">
      <span className="wrap-break-word font-medium">{fullLabel}</span>
      {type === "Date" ? (
        <div className="flex h-[1.875rem] items-center justify-between rounded-[0.5rem] border border-[var(--borde2)] px-2.5 text-[var(--t3)]">
          <span>{t("forms:formEditor.preview.chooseDate")}</span>
          <ChevronDownIcon className="size-3.5 shrink-0" />
        </div>
      ) : null}
      {type === "YesNo" ? (
        <div className="flex items-center gap-3.5 py-0.5">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3.5 rounded-full border-[1.5px] border-[var(--borde2)]" />
            {format.formatBoolean(true)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3.5 rounded-full border-[1.5px] border-[var(--borde2)]" />
            {format.formatBoolean(false)}
          </span>
        </div>
      ) : null}
      {type === "Choice" ? (
        <div className="flex h-[1.875rem] items-center justify-between rounded-[0.5rem] border border-[var(--borde2)] px-2.5 text-[var(--t3)]">
          <span>{t("forms:formEditor.preview.chooseOption")}</span>
          <ChevronDownIcon className="size-3.5 shrink-0" />
        </div>
      ) : null}
      {type === "MultiChoice" ? (
        <>
          <span className="text-[0.6875rem] text-[var(--t3)]">
            {t("forms:formEditor.preview.chooseUpTo", { n: format.formatInteger(maxSelections) })}
          </span>
          {filledOptions.length > 0 ? (
            <ul className="flex flex-col gap-1.5 py-0.5">
              {filledOptions.map((opt) => (
                <li key={opt.localKey} className="inline-flex items-center gap-2">
                  <span aria-hidden="true" className="size-3.5 shrink-0 rounded-[0.1875rem] border-[1.5px] border-[var(--borde2)]" />
                  <span className="min-w-0 wrap-break-word">{opt.label.trim()}</span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="flex h-[1.875rem] items-center justify-between rounded-[0.5rem] border border-[var(--borde2)] px-2.5 text-[var(--t3)]">
              <span>{t("forms:formEditor.preview.chooseOptions")}</span>
              <ChevronDownIcon className="size-3.5 shrink-0" />
            </div>
          )}
        </>
      ) : null}
      {type === "Number" ? (
        <>
          <div className="h-[1.875rem] rounded-[0.5rem] border border-[var(--borde2)]" />
          <span className="text-[0.6875rem] text-[var(--t3)]">
            {decimals > 0
              ? t("forms:formEditor.preview.decimalNumber", { count: decimals, n: format.formatInteger(decimals) })
              : t("forms:formEditor.preview.wholeNumber")}
          </span>
        </>
      ) : null}
      {type === "ShortText" || type === "Email" ? <div className="h-[1.875rem] rounded-[0.5rem] border border-[var(--borde2)]" /> : null}
      {type === "LongText" ? <div className="h-[3.25rem] rounded-[0.5rem] border border-[var(--borde2)]" /> : null}
      {isFileQuestion(type) ? (
        <div className="flex flex-col gap-1">
          <span className="inline-flex items-center gap-1.5 rounded-[0.5rem] border border-[var(--borde2)] px-2.5 py-2">
            {type === "Photo" ? <Camera aria-hidden="true" className="size-4" /> : <Paperclip aria-hidden="true" className="size-4" />}
            {t(type === "Document" ? "formEditor.preview.attachDocument" : input.photoSource === "CameraOnly"
              ? "formEditor.preview.takePhoto" : "formEditor.preview.addPhoto")}
          </span>
          <span className="text-[0.6875rem] text-[var(--t3)]">
            {t("formEditor.preview.upToFiles", { max: format.formatInteger(input.maxFiles ?? 1) })}
          </span>
        </div>
      ) : null}
      {question.help.trim() ? <span className="wrap-break-word text-[0.6875rem] text-[var(--t3)]">{question.help.trim()}</span> : null}
    </div>
  );
}

function PreviewAnswer({ question, label, value, onChange }: {
  question: FormQuestionDraft;
  label: string;
  value?: ConditionAnswer;
  onChange: (answer: ConditionAnswer) => void;
}) {
  const type = apiTypeOfQuestion(question);
  const format = useFormat();
  const single = typeof value === "string" ? value : null;
  const change = (answer: string | null) => onChange(answer ?? "");
  if (type === "Number") return <LogicNumberInput label={label} value={single} decimals={Number(question.decimals) || 0} onChange={change} />;
  if (type === "YesNo") {
    return <fieldset className="flex flex-wrap gap-2">
      <legend className="text-[0.78125rem] font-medium">{label}</legend>
      {[true, false].map((option) => {
        const selected = single === String(option);
        return <button key={String(option)} type="button" aria-pressed={selected}
          className="inline-flex items-center gap-1.5 px-1 py-1 text-[0.78125rem]"
          onClick={() => change(selected ? null : String(option))}>
          <span aria-hidden="true" className={cn("size-3.5 rounded-full border-[1.5px] border-[var(--borde2)]", selected && "bg-[var(--ok)]")} />
          {format.formatBoolean(option)}
        </button>;
      })}
    </fieldset>;
  }
  if (type === "Date") return <FormField label={label}><DateField value={single} onChange={change} /></FormField>;
  if (type === "Choice" || type === "MultiChoice") return <FormField label={label}>
    <LogicChoicePicker source={question} values={typeof value === "string" ? [value] : value ?? []} multiple={type === "MultiChoice"} onChange={onChange} />
  </FormField>;
  if (type === "LongText") return <FormField label={label}>
    <Textarea value={single ?? ""} onChange={(event) => change(event.target.value)} />
  </FormField>;
  if (isFileQuestion(type)) return <FormField label={label}>
    <Input type="file" onChange={(event) => change(event.target.files?.length ? "file" : null)} />
  </FormField>;
  return <FormField label={label}><Input value={single ?? ""} onChange={(event) => change(event.target.value)} /></FormField>;
}

function previewItems(items: readonly FormEditorItem[], visibility: ReadonlySet<string>) {
  const titlesBeforeConditionalFile = new Set<FormEditorItem>();
  const visibleItems = items.filter((item, index) => {
    if (item.itemKind === "question") return item.question.kind !== "Calculation" && visibility.has(questionReferenceId(item.question));
    const questions: FormQuestionDraft[] = [];
    for (const next of items.slice(index + 1)) {
      if (next.itemKind === "title") break;
      if (!next.question.rowsOf && next.question.kind !== "Calculation") questions.push(next.question);
    }
    const shared = shareConditions(questions);
    const firstQuestion = questions[0];
    if (!shared && firstQuestion && isFileQuestion(firstQuestion.kind) && firstQuestion.visibleIf?.length) {
      titlesBeforeConditionalFile.add(item);
    }
    return !shared || questions.some((question) => visibility.has(questionReferenceId(question)));
  });
  return { visibleItems, titlesBeforeConditionalFile };
}

type PreviewPage =
  | { kind: "questions"; items: readonly FormEditorItem[] }
  | { kind: "intro" | "closing"; items: readonly FormEditorItem[]; label: string }
  | { kind: "row"; items: readonly FormEditorItem[]; label: string; index: number; askAnother: boolean };

function isConditionalFile(item: FormEditorItem): boolean {
  return item.itemKind === "question" && isFileQuestion(item.question.kind) && Boolean(item.question.visibleIf?.length);
}

function makePreviewPages(items: readonly FormEditorItem[], block: FormQuestionDraft | undefined, visible: ReadonlySet<string>): PreviewPage[] {
  const { visibleItems, titlesBeforeConditionalFile } = previewItems(items, visible);
  const hasConditions = items.some((item) => item.itemKind === "question" && item.question.visibleIf?.length);
  const pages: PreviewPage[] = [];
  let group: FormEditorItem[] = [];
  let titles: FormEditorItem[] = [];
  const flush = () => {
    if (group.length) pages.push({ kind: "questions", items: group });
    group = [];
  };
  const blockId = block ? questionReferenceId(block) : undefined;
  const rowItems = blockId ? visibleItems.filter((item) => item.itemKind === "question" && item.question.rowsOf === blockId) : [];
  for (const item of items) {
    if (item.itemKind === "title") {
      titles.push(item);
      continue;
    }
    const question = item.question;
    if (question.rowsOf || question.kind === "Calculation") continue;
    if (question.kind === "Rows" && block) {
      flush();
      const label = block.label;
      const min = block.rows?.minRows ?? 1;
      const max = Math.max(1, Math.min(formLimits.whatsappRows, block.rows?.maxRows ?? 1));
      if (min === 0) pages.push({ kind: "intro", items: titles, label });
      for (let index = 1; index <= max; index += 1) {
        pages.push({ kind: "row", items: index === 1 && min > 0 ? [...titles, ...rowItems] : rowItems,
          label, index, askAnother: index >= min && index < max });
      }
    } else {
      if (isFileQuestion(question.kind)) flush();
      const previous = pages.at(-1);
      if (isConditionalFile(item) && previous && titles.length) {
        // El Flow muestra los títulos compartidos antes de decidir si saltea el selector.
        previous.items = [...previous.items, ...titles.filter((title) => titlesBeforeConditionalFile.has(title))];
        titles = titles.filter((title) => !titlesBeforeConditionalFile.has(title));
      }
      group.push(...titles, item);
      if (isConditionalFile(item)) flush();
    }
    titles = [];
  }
  if (!block && !hasConditions) {
    group.push(...titles);
    if (!pages.length && !group.length) return [{ kind: "questions", items: [] }];
  }
  flush();
  const last = pages.at(-1);
  if (!last || last.kind === "row" || last.items.some(isConditionalFile)) {
    pages.push({ kind: "closing", items: [], label: "" });
  }
  const visibility = new Set(visibleItems);
  return pages.flatMap((page): PreviewPage[] => {
    const pageItems = page.items.filter((item) => visibility.has(item));
    if (page.items.some(isConditionalFile) && !pageItems.some(isConditionalFile)) return [];
    return [{ ...page, items: pageItems }];
  });
}

export function FormPreviewSheet({ draft, framed = false, focusKey = null }: {
  draft: FormDraftState;
  framed?: boolean;
  focusKey?: string | null;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const [page, setPage] = useState(0);
  const [answers, setAnswers] = useState<ReadonlyMap<string, ConditionAnswer>>(() => new Map());
  const [trail, setTrail] = useState<readonly number[]>([]);
  const [branchAnswers, setBranchAnswers] = useState<ReadonlyMap<number, boolean>>(() => new Map());
  const questions = draft.items.flatMap((item) => item.itemKind === "question" ? [item.question] : []);
  const interactive = new Set(questions.flatMap((question) => (question.visibleIf ?? []).map((condition) => condition.fieldId)));
  const visible = evaluateVisibility(questions, answers);
  const pages = makePreviewPages(draft.items, rowsBlock(draft.items), visible);
  // Al abrir una pregunta en el editor, el teléfono pasa a la pantalla donde aparece (la de un ítem, si es del bloque), y
  // vuelve al principio al cerrarla o si hoy no se muestra.
  const [seenFocus, setSeenFocus] = useState<string | null>(null);
  if (focusKey !== seenFocus) {
    const onBlock = focusKey !== null && rowsBlock(draft.items)?.localKey === focusKey;
    setSeenFocus(focusKey);
    setPage(Math.max(0, pages.findIndex((next) => onBlock ? next.kind === "row" : next.items.some((item) => editorItemKey(item) === focusKey))));
    setTrail([]);
  }
  const current = Math.min(page, pages.length - 1);
  const view = pages[current];
  const items = view?.items ?? [];
  const titleText = draft.name.trim() || t("forms:form.newTitle");
  const buttonText = draft.submitLabel.trim() || t("forms:formEditor.defaultSubmitLabel");
  const title = view?.kind === "row" ? t("formEditor.rows.pageTitle", { name: view.label, n: format.formatInteger(view.index) })
    : view?.kind === "intro" ? view.label : titleText;
  const branching = view?.kind === "intro" || (view?.kind === "row" && view.askAnother);
  const branchAnswer = branchAnswers.get(current);
  const goNext = () => {
    const target = branching && branchAnswer === false
      ? pages.findIndex((next, index) => index > current && next.kind !== "row") : current + 1;
    if (target >= 0 && target < pages.length) {
      setTrail([...trail, current]);
      setPage(target);
    }
  };
  const goBack = () => {
    setPage(trail.at(-1) ?? current - 1);
    setTrail(trail.slice(0, -1));
  };

  return (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col bg-[var(--superficie)]",
        framed ? "rounded-t-[1rem]!" : "overflow-hidden rounded-[0.75rem] border border-[var(--borde)]",
      )}
    >
      <div className="flex items-center gap-2.5 border-b border-[var(--borde)] px-3.5 py-3 text-[0.9375rem] font-semibold text-[var(--t1)]">
        <X aria-hidden="true" className="size-4 shrink-0 text-[var(--t2)]" />
        <span className="min-w-0 flex-1 wrap-break-word">{title}</span>
        {pages.length > 1 ? <span className="shrink-0 text-[0.6875rem] text-[var(--t3)]">
          {t("formEditor.preview.page", { page: format.formatInteger(current + 1), total: format.formatInteger(pages.length) })}
        </span> : null}
      </div>
      <div className="flex flex-1 flex-col gap-2.5 overflow-y-auto px-3.5 py-2.5">
        {view?.kind === "closing" ? <p className="text-[0.78125rem] text-[var(--t2)]">
          {t("formEditor.rows.finish", { button: buttonText })}
        </p> : null}
        {items.length === 0 && view?.kind === "questions" ? (
          <p className="my-auto flex flex-col items-center gap-2.5 py-6 text-center text-[0.78125rem] text-[var(--t3)]">
            {framed ? <span className="grid size-12 place-items-center rounded-full bg-[var(--marca-t)] text-[var(--marca-tx)]">
              <ClipboardList aria-hidden="true" className="size-6" />
            </span> : null}
            {t("forms:formEditor.questions.empty")}
          </p>
        ) : (
          items.map((item) =>
            item.itemKind === "title" ? (
              <p key={item.title.localKey} className="mt-1 wrap-break-word text-[0.84375rem] font-bold text-[var(--t1)]">
                {item.title.text.trim() || t("forms:formEditor.questions.untitledSection")}
              </p>
            ) : (
              <PreviewQuestionItem
                key={item.question.localKey}
                question={item.question}
                answer={answers.get(questionReferenceId(item.question))}
                onAnswer={interactive.has(questionReferenceId(item.question))
                  ? (value) => setAnswers((currentAnswers) => new Map(currentAnswers).set(questionReferenceId(item.question), value))
                  : undefined}
              />
            ),
          )
        )}
        {branching ? <fieldset className="flex flex-wrap gap-2 text-[0.78125rem]">
          <legend className="font-semibold">{t(view.kind === "intro" ? "formEditor.rows.firstItem" : "formEditor.rows.anotherItem")}</legend>
          {[true, false].map((option) => <Button key={String(option)} type="button" size="sm" variant={option === branchAnswer ? "default" : "outline"}
            aria-pressed={option === branchAnswer} onClick={() => setBranchAnswers((currentAnswers) => new Map(currentAnswers).set(current, option))}>
            {format.formatBoolean(option)}
          </Button>)}
        </fieldset> : null}
      </div>
      <div className={cn("flex items-center gap-2 border-t border-[var(--borde)] px-3.5 pt-2.5", framed ? "pb-2.5" : "pb-4")}>
        {current > 0 ? <Button type="button" variant="outline" size="sm" onClick={goBack}>
          {t("formEditor.preview.previous")}
        </Button> : null}
        {current < pages.length - 1 ? <Button type="button" className="flex-1" disabled={branching && branchAnswer === undefined} onClick={goNext}>
          {t("formEditor.preview.next")}
        </Button> : <div className="flex min-h-[2.375rem] w-full items-center justify-center rounded-full bg-[var(--ok)] px-3 py-1.5 text-center text-[0.84375rem] font-semibold text-[var(--superficie)]">
          <span className="min-w-0 wrap-break-word">{buttonText}</span>
        </div>}
      </div>
    </div>
  );
}

/**
 * «Así lo ve quien lo recibe» al costado del editor (`FRM-Editor`, `.pv .tel`): dibuja en vivo el nombre del formulario, los
 * subtítulos de sección, cada pregunta con su tipo y ayuda, «(opcional)» y el texto del botón final.
 */
export function FormPreviewPhone({ draft, expanded = false, focusKey = null }: { draft: FormDraftState; expanded?: boolean; focusKey?: string | null }) {
  return (
    <PreviewPhoneFrame slot="form-preview-phone" expanded={expanded}>
      <FormPreviewSheet draft={draft} framed focusKey={focusKey} />
    </PreviewPhoneFrame>
  );
}

/** Diálogo móvil de vista previa abierto desde el ícono de ojo en `AppBar` (`M-FRM-Editor` s7). */
export function FormPreviewDialog({
  draft,
  open,
  onOpenChange,
}: {
  draft: FormDraftState;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation("forms");
  const restoreFocus = useRestoreFocusOnClose(open);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent aria-describedby={undefined} onCloseAutoFocus={restoreFocus}>
        <DialogHeader>
          <DialogTitle>{t("forms:catalog.preview.title")}</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <FormPreviewSheet draft={draft} />
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
