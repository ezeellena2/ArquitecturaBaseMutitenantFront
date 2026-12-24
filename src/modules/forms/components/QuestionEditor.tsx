import { ArrowUpDown, Heading, ListOrdered, Plus, Rows3, Trash2 } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { EmptyState } from "@/shared/ui/EmptyState";
import { IconButton } from "@/shared/ui/IconButton";
import { RowActions } from "@/shared/ui/RowActions";
import { Section, SectionFields } from "@/shared/ui/Section";
import type { FormFieldError } from "../errors";
import { conditionSources } from "../lib/conditions";
import {
  applyQuestionKindChange,
  createEmptyQuestion,
  createEmptyTitle,
  dropsConditionsOnKindChange,
  editorItemKey,
  isFileQuestion,
  toQuestionInput,
  type FormEditorItem,
  type FormQuestionDraft,
  type FormQuestionKind,
  type QuestionLocalErrors,
} from "../lib/formDraft";
import { formLimits } from "../lib/formLimits";
import { itemDisplayName, questionListEntries } from "../lib/questionList";
import {
  appendRowsQuestion, canMoveEditorItem, createRowsBlock, moveEditorItem, removeEditorItem, rowsBlock, rowsChildren, setBlockMembership,
} from "../lib/rows";
import { QuestionFieldsPanel, TitleFieldsPanel, type CatalogQuestionSlotProps } from "./questions/QuestionFields";
import { questionKindIcons } from "./questions/questionKindIcon";
import { AddToBlockButton, QuestionList } from "./questions/QuestionList";

export type { CatalogQuestionSlotProps } from "./questions/QuestionFields";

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
  /** Abre esa pregunta o, sin clave, cierra la abierta para que se vea lo que hay que corregir afuera. */
  readonly openRequest?: { readonly key: string | null; readonly round: number } | null;
  /** Avisa qué se está editando (su clave), para que la pantalla le deje el lugar y lo muestre en la vista previa. */
  readonly onOpenChange?: (openKey: string | null) => void;
  readonly componentCount?: number;
  readonly appOnly?: boolean;
  readonly onUseAppOnly?: () => void;
  readonly dependentListsAllowed?: boolean;
  /** Plantillas de Plataforma: cambiar el tipo no afecta respuestas guardadas, así que no se confirma por eso. */
  readonly withoutAnswers?: boolean;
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

/**
 * «Preguntas» del editor de formularios y de una plantilla de Plataforma, igual en la compu y en el teléfono: la lista
 * numerada, con agregar y ordenar en su encabezado. Tocar una pregunta abre su edición en lugar de la lista, sobre el
 * mismo borrador; «Listo» vuelve a la lista, a la misma fila.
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
  onOpenChange,
  componentCount,
  appOnly,
  onUseAppOnly,
  dependentListsAllowed,
  withoutAnswers = false,
}: QuestionEditorProps) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const root = useRef<HTMLDivElement>(null);
  // La fila que recupera el foco al volver a la lista; `null`, el encabezado (se quitó la última).
  const returnTo = useRef<string | null | undefined>(undefined);

  const [openKey, setOpenKey] = useState<string | null>(null);
  const [seenRound, setSeenRound] = useState(0);
  const [reordering, setReordering] = useState(false);
  const [movedTo, setMovedTo] = useState<number | null>(null);
  const [removingKey, setRemovingKey] = useState<string | null>(null);
  const [pendingTypeChange, setPendingTypeChange] = useState<{ question: FormQuestionDraft; nextKind: FormQuestionKind } | null>(null);
  const [pendingRowsMove, setPendingRowsMove] = useState<FormQuestionDraft | null>(null);

  const openRound = openRequest?.round ?? 0;
  if (openRound !== seenRound) {
    setSeenRound(openRound);
    if (openRequest) setOpenKey(openRequest.key);
  }

  const entries = questionListEntries(items, localErrors, serverErrors, channelIssuesByItemKey, format.formatInteger);
  const opened = entries.find((entry) => entry.key === openKey);
  const openedKey = opened?.key ?? null;

  const notifyOpen = useEffectEvent((key: string | null) => onOpenChange?.(key));
  useEffect(() => notifyOpen(openedKey), [openedKey]);

  // Al abrir, el foco va a la edición y arriba de todo, o al campo con error; al volver, a la fila de la que se salió. Un
  // pedido nuevo (`openRound`) sobre la que ya está abierta también la trae a la vista.
  useEffect(() => {
    if (openedKey) {
      const panel = root.current?.querySelector<HTMLElement>("[data-slot=question-panel]");
      const invalid = panel?.querySelector<HTMLElement>('[aria-invalid="true"]');
      if (invalid) {
        invalid.focus();
        return;
      }
      panel?.focus({ preventScroll: true });
      // Desde el medio de una lista larga, la edición quedaría empezada: se lleva a su principio, sin moverla si ya se ve.
      const top = panel?.getBoundingClientRect().top ?? 0;
      if (top < 0 || top > window.innerHeight / 2) panel?.scrollIntoView?.({ block: "start" });
      return;
    }
    if (returnTo.current === undefined) return;
    const row = [...root.current?.querySelectorAll<HTMLElement>("[data-item-key]") ?? []]
      .find((candidate) => candidate.dataset.itemKey === returnTo.current);
    (row?.querySelector("button") ?? root.current?.querySelector("button"))?.focus();
    returnTo.current = undefined;
  }, [openedKey, openRound]);

  const rowOf = (key: string | null) => [...root.current?.querySelectorAll<HTMLElement>("[data-item-key]") ?? []]
    .find((row) => row.dataset.itemKey === key);
  const toggleReordering = (next: boolean) => {
    setReordering(next);
    setMovedTo(null);
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(next ? "[data-slot=reorder-done]" : "[data-slot=reorder]")?.focus());
  };
  const move = (listIndex: number, delta: -1 | 1) => {
    const key = editorItemKey(items[listIndex]!);
    const next = moveEditorItem(items, listIndex, delta);
    const index = next.findIndex((item) => editorItemKey(item) === key);
    onChange(next);
    setMovedTo(index + 1);
    // En la punta, la flecha usada se apaga: el foco pasa a la otra.
    if (!canMoveEditorItem(next, index, delta)) requestAnimationFrame(() => rowOf(key)?.querySelector<HTMLElement>("button:not(:disabled)")?.focus());
  };

  const block = rowsBlock(items);
  const blockName = t("formEditor.rows.defaultName");
  const questionCount = items.filter((item) => item.itemKind === "question" && item.question.kind !== "Rows").length;
  const titleCount = items.filter((item) => item.itemKind === "title").length;
  const componentLimit = typeof componentCount === "number" && componentCount >= 45
    ? t("formEditor.rows.componentCount", { count: format.formatInteger(componentCount), max: format.formatInteger(50) })
    : null;
  const maxQuestionsReason = questionCount >= formLimits.questions
    ? t("formEditor.questions.maxQuestions", { max: format.formatInteger(formLimits.questions) })
    : undefined;
  const maxTitlesReason = titleCount >= formLimits.titles
    ? t("formEditor.questions.maxTitles", { max: format.formatInteger(formLimits.titles) })
    : undefined;
  const fileCounts = new Map(items.flatMap((item) => item.itemKind === "question" && isFileQuestion(item.question.kind)
    ? [[item.question.localKey, toQuestionInput(item.question).maxFiles ?? 0] as const] : []));
  const totalFiles = [...fileCounts.values()].reduce((total, count) => total + count, 0);

  const close = () => {
    returnTo.current = openedKey;
    setOpenKey(null);
  };
  const replaceItem = (key: string, next: FormEditorItem) =>
    onChange(items.map((current) => (editorItemKey(current) === key ? next : current)));

  const addItem = (item: FormEditorItem) => {
    onChange([...items, item]);
    setReordering(false);
    setOpenKey(editorItemKey(item));
  };
  const addQuestion = () => addItem({ itemKind: "question", question: createEmptyQuestion("ShortText") });
  const addToBlock = (inside: FormQuestionDraft) => {
    const question = createEmptyQuestion("ShortText");
    onChange(appendRowsQuestion(items, inside, question));
    setOpenKey(question.localKey);
  };

  const changeKind = (question: FormQuestionDraft, nextKind: FormQuestionKind) => {
    if (isFileQuestion(nextKind) && !filesAvailable) return;
    if (question.rowsOf && (isFileQuestion(nextKind) || nextKind === "MultiChoice")) return;
    if (needsTypeChangeConfirm(question, nextKind, withoutAnswers)) setPendingTypeChange({ question, nextKind });
    else replaceItem(question.localKey, { itemKind: "question", question: applyQuestionKindChange(question, nextKind) });
  };
  const changeRows = (question: FormQuestionDraft, next: boolean) => onChange(setBlockMembership(items, question, next, blockName));
  const requestRowsChange = (question: FormQuestionDraft, next: boolean) => {
    if (next && !question.rowsOf && (question.visibleIf?.length || question.catalogMultiple)) setPendingRowsMove(question);
    else changeRows(question, next);
  };

  const remove = (key: string) => {
    const next = removeEditorItem(items, key);
    const index = items.findIndex((item) => editorItemKey(item) === key);
    const neighbor = next[Math.min(index, next.length - 1)];
    returnTo.current = neighbor ? editorItemKey(neighbor) : null;
    onChange(next);
    setOpenKey(null);
    setRemovingKey(null);
  };

  const typeChangeDropsConditions = pendingTypeChange !== null
    && dropsConditionsOnKindChange(pendingTypeChange.question, pendingTypeChange.nextKind);
  const listTopError = serverErrors.find((err) => err.list === null && err.field === "questions")?.message;
  const removingBlock = block && removingKey === block.localKey;

  const dialogs = <>
    <ConfirmDialog
      open={removingKey !== null}
      onOpenChange={(open) => { if (!open) setRemovingKey(null); }}
      title={t(removingBlock ? "formEditor.rows.removeTitle" : "formEditor.questions.removeDialog.title")}
      description={removingBlock
        ? t("formEditor.rows.removeDescription", {
          name: block.label || blockName, count: rowsChildren(items, block).length,
          n: format.formatInteger(rowsChildren(items, block).length),
        }) : t("formEditor.questions.removeDialog.description")}
      confirmLabel={t(removingBlock ? "formEditor.rows.remove" : "formEditor.questions.removeDialog.confirm")}
      destructive
      onConfirm={() => { if (removingKey) remove(removingKey); }}
    />
    <ConfirmDialog
      open={pendingTypeChange !== null}
      onOpenChange={(open) => { if (!open) setPendingTypeChange(null); }}
      title={t("formEditor.questions.changeTypeDialog.title")}
      description={[
        !typeChangeDropsConditions || pendingTypeChange?.question.fieldId
          ? t("formEditor.questions.changeTypeDialog.description") : null,
        typeChangeDropsConditions ? t("formEditor.questions.changeTypeDialog.dropsConditions") : null,
      ].filter(Boolean).join(" ")}
      confirmLabel={t("formEditor.questions.changeTypeDialog.confirm")}
      onConfirm={() => {
        // Sobre la pregunta de ahora: un guardado pudo asignarle sus ids con el aviso abierto.
        const current = items.find((item) => editorItemKey(item) === pendingTypeChange?.question.localKey);
        if (pendingTypeChange && current?.itemKind === "question") {
          replaceItem(current.question.localKey, { itemKind: "question", question: applyQuestionKindChange(current.question, pendingTypeChange.nextKind) });
        }
        setPendingTypeChange(null);
      }}
    />
    <ConfirmDialog
      open={pendingRowsMove !== null}
      onOpenChange={(open) => { if (!open) setPendingRowsMove(null); }}
      title={t("formEditor.rows.moveTitle", { name: pendingRowsMove?.label || t("formEditor.questions.untitled") })}
      description={[
        pendingRowsMove?.visibleIf?.length ? t("formEditor.rows.moveDropsConditions") : null,
        pendingRowsMove?.catalogMultiple ? t("formEditor.rows.moveSingle") : null,
      ].filter(Boolean).join(" ")}
      confirmLabel={t("formEditor.rows.move")}
      onConfirm={() => {
        if (pendingRowsMove) changeRows(pendingRowsMove, true);
        setPendingRowsMove(null);
      }}
    />
  </>;

  if (opened) {
    const { item, key } = opened;
    const question = item.itemKind === "question" ? item.question : null;
    const name = itemDisplayName(item, t);
    const Icon = question ? questionKindIcons[question.kind] : Heading;
    const heading = question?.kind === "Rows" ? blockName
      : t(question ? "formEditor.questions.columns.question" : "formEditor.questions.fields.sectionTitle");
    return <div ref={root}>
      <div data-slot="question-panel" data-item-key={key} role="group" aria-label={name} tabIndex={-1} className="scroll-mt-20 outline-none">
        <Section title={heading} headingIcon={<Icon className="size-4" />}
          tools={opened.number ? <span className="text-xs font-normal text-[var(--t2)] tabular-nums">{opened.number}</span> : undefined}>
          <SectionFields className="flex flex-col gap-3.5">
            {opened.channelIssues.length ? <p role="alert" className="text-[0.8125rem] text-[var(--peligro-tx)]">{opened.channelIssues.join(" ")}</p> : null}
            {item.itemKind === "title" ? <TitleFieldsPanel
              title={item.title}
              editable={editable}
              error={opened.serverErrors[0]?.message}
              onChange={(title) => replaceItem(key, { itemKind: "title", title })}
            /> : <QuestionFieldsPanel
              question={item.question}
              logicSources={conditionSources(items, item.question)}
              appOnly={appOnly}
              onUseAppOnly={onUseAppOnly}
              dependentListsAllowed={dependentListsAllowed}
              items={items}
              inRows={Boolean(item.question.rowsOf)}
              editable={editable}
              includeCatalogKind={includeCatalogKind}
              catalogDisabledReason={catalogDisabledReason}
              filesAvailable={filesAvailable}
              maxFileMiB={maxFileMiB}
              otherFiles={totalFiles - (fileCounts.get(item.question.localKey) ?? 0)}
              localErrors={opened.localErrors}
              serverErrors={opened.serverErrors}
              renderCatalogFields={renderCatalogFields}
              onChange={(next) => replaceItem(key, { itemKind: "question", question: next })}
              onRequestKindChange={(nextKind) => changeKind(item.question, nextKind)}
              onRequestRowsChange={(next) => requestRowsChange(item.question, next)}
            />}
            {question?.kind === "Rows" ? <div className="flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[0.8125rem] font-semibold text-[var(--t2)]">{t("formEditor.rows.childQuestions")}</h3>
                {editable ? <AddToBlockButton reason={maxQuestionsReason} onClick={() => addToBlock(question)} /> : null}
              </div>
              <QuestionList label={t("formEditor.rows.childQuestions")} items={items} editable={editable} onOpen={setOpenKey}
                entries={entries.filter((entry) => rowsChildren(items, question).some((child) => child.localKey === entry.key))} />
            </div> : null}
          </SectionFields>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--borde)] px-3 py-2.5 md:px-5">
            {editable ? <Button type="button" variant="outline" className="text-[var(--peligro)] max-md:min-h-11" aria-label={t("formEditor.questions.actions.remove", { name })}
              onClick={() => { if (question) setRemovingKey(key); else remove(key); }}>
              <Trash2 aria-hidden="true" className="size-4" />{t("formEditor.questions.actions.removeShort")}
            </Button> : null}
            <Button type="button" variant="outline" className="ml-auto max-md:min-h-11" onClick={close}>{t("formEditor.questions.actions.done")}</Button>
          </div>
        </Section>
      </div>
      {dialogs}
    </div>;
  }

  const addTools = <>
    {componentLimit ? <span className="text-[0.8125rem] font-normal text-[var(--t2)]">{componentLimit}</span> : null}
    {items.length ? <IconButton className="max-md:size-11" label={t("formEditor.questions.addQuestion")} disabledReason={maxQuestionsReason} onClick={addQuestion}>
      <Plus aria-hidden="true" className="size-4.5" />
    </IconButton> : null}
    {items.length > 1 ? <IconButton data-slot="reorder" className="max-md:size-11" label={t("formEditor.questions.reorder")} onClick={() => toggleReordering(true)}>
      <ArrowUpDown aria-hidden="true" className="size-4.5" />
    </IconButton> : null}
    <RowActions label={t("formEditor.questions.more")} title={t("formEditor.questions.section")} actions={[
      { label: t("formEditor.questions.addTitle"), accessibleName: t("formEditor.questions.addTitle"), icon: Heading, disabledReason: maxTitlesReason,
        onSelect: () => addItem({ itemKind: "title", title: createEmptyTitle() }) },
      { label: t("formEditor.rows.add"), accessibleName: t("formEditor.rows.add"), icon: Rows3, disabledReason: block ? t("formEditor.rows.alreadyAdded") : undefined,
        onSelect: () => addItem({ itemKind: "question", question: createRowsBlock(blockName) }) },
    ]} />
  </>;

  return <div ref={root}>
    <Section title={t(reordering ? "formEditor.questions.reorderTitle" : "formEditor.questions.section")} headingIcon={<ListOrdered className="size-4" />}
      tools={!editable ? undefined : reordering
        ? <Button data-slot="reorder-done" type="button" variant="outline" size="sm" className="max-md:min-h-11" onClick={() => toggleReordering(false)}>{t("formEditor.questions.actions.done")}</Button>
        : addTools}>
      {listTopError ? <p role="alert" className="border-b border-[var(--borde)] bg-[var(--peligro-t)] px-3 py-2 text-[0.8125rem] text-[var(--peligro-tx)] md:px-5">
        {listTopError}
      </p> : null}
      {items.length ? <QuestionList label={t("formEditor.questions.section")} entries={entries} items={items} editable={editable}
        reordering={reordering && editable} maxQuestionsReason={maxQuestionsReason} onOpen={setOpenKey}
        onMove={move} onAddToBlock={addToBlock} />
        : <EmptyState framed={false} title={t("formEditor.questions.empty")} description={editable ? t("formEditor.questions.emptyHint") : undefined}
          action={editable ? <Button type="button" className="mt-1 max-md:min-h-11" onClick={addQuestion}><Plus aria-hidden="true" className="size-4" />{t("formEditor.questions.addQuestion")}</Button> : undefined} />}
    </Section>
    <p role="status" className="sr-only">{movedTo === null ? null
      : t("formEditor.questions.moved", { n: format.formatInteger(movedTo), total: format.formatInteger(items.length) })}</p>
    {dialogs}
  </div>;
}
