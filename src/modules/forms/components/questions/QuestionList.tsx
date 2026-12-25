import { ArrowDown, ArrowUp, ChevronRight, GitBranch, Heading, Plus } from "lucide-react";
import { Fragment, useId, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { IconButton } from "@/shared/ui/IconButton";
import { conditionSources, hasBrokenConditions } from "../../lib/conditions";
import { questionTypeSummary, toQuestionInput, type FormEditorItem, type FormQuestionDraft } from "../../lib/formDraft";
import { hasBrokenFormula } from "../../lib/formula";
import { itemDisplayName, type QuestionListEntry } from "../../lib/questionList";
import { canMoveEditorItem } from "../../lib/rows";
import { questionKindIcons } from "./questionKindIcon";

function firstError(entry: QuestionListEntry): string | undefined {
  return (entry.localErrors ? Object.values(entry.localErrors).find(Boolean) : undefined)
    ?? entry.serverErrors[0]?.message ?? (entry.channelIssues.length ? entry.channelIssues.join(" ") : undefined);
}

const rowClass = "flex min-h-12 w-full min-w-0 items-center gap-2.5 px-3 py-2 text-left text-sm md:px-5";

/**
 * Las preguntas de un formulario como lista numerada: número, dibujo del tipo, nombre, tipo y ›. Toda la fila abre la
 * pregunta; con `reordering`, la fila deja de abrirse y lleva sus flechas. Es la misma en la compu y en el teléfono.
 */
export function QuestionList({ entries, items, editable, reordering = false, label, maxQuestionsReason, onOpen, onMove, onAddToBlock }: {
  entries: readonly QuestionListEntry[];
  items: readonly FormEditorItem[];
  editable: boolean;
  reordering?: boolean;
  label: string;
  maxQuestionsReason?: string;
  onOpen: (key: string) => void;
  onMove?: (listIndex: number, delta: -1 | 1) => void;
  /** Con esto, el bloque muestra debajo el encabezado de sus preguntas con «Agregar pregunta». */
  onAddToBlock?: (block: FormQuestionDraft) => void;
}) {
  const { t } = useTranslation("forms");
  return <ul aria-label={label} className="m-0 list-none p-0">
    {entries.map((entry) => {
      const { item, key, listIndex } = entry;
      const name = itemDisplayName(item, t);
      return <Fragment key={key}>
        <QuestionRow entry={entry} items={items} name={name} editable={editable} reordering={reordering} onOpen={() => onOpen(key)}
          arrows={reordering && onMove ? <span className="flex shrink-0 items-center">
            <IconButton label={t("formEditor.questions.actions.up", { name })} className="max-md:size-11" disabled={!canMoveEditorItem(items, listIndex, -1)}
              onClick={() => onMove(listIndex, -1)}><ArrowUp aria-hidden="true" className="size-4" /></IconButton>
            <IconButton label={t("formEditor.questions.actions.down", { name })} className="max-md:size-11" disabled={!canMoveEditorItem(items, listIndex, 1)}
              onClick={() => onMove(listIndex, 1)}><ArrowDown aria-hidden="true" className="size-4" /></IconButton>
          </span> : null} />
        {item.itemKind === "question" && item.question.kind === "Rows" && onAddToBlock && !reordering
          ? <li className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-b border-[var(--borde)] bg-[var(--s2)] py-1 pr-3 pl-8 md:pr-5 md:pl-12">
            <span className="text-[0.8125rem] font-semibold text-[var(--t2)]">{t("formEditor.rows.childQuestions")}</span>
            {editable ? <AddToBlockButton reason={maxQuestionsReason} onClick={() => onAddToBlock(item.question)} /> : null}
          </li> : null}
      </Fragment>;
    })}
  </ul>;
}

export function AddToBlockButton({ reason, onClick }: { reason?: string; onClick: () => void }) {
  const { t } = useTranslation("forms");
  return <Button type="button" variant="link" size="sm" className="min-h-9 text-[var(--marca-tx)] max-md:min-h-11" disabledReason={reason} onClick={onClick}>
    <Plus aria-hidden="true" className="size-3.5" />{t("formEditor.questions.addQuestion")}
  </Button>;
}

function QuestionRow({ entry, items, name, editable, reordering, arrows, onOpen }: {
  entry: QuestionListEntry;
  items: readonly FormEditorItem[];
  name: string;
  editable: boolean;
  reordering: boolean;
  arrows: ReactNode;
  onOpen: () => void;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const id = useId();
  const { item, key, number } = entry;
  const question = item.itemKind === "question" ? item.question : null;
  const Icon = question ? questionKindIcons[question.kind] : Heading;
  const error = firstError(entry);
  const broken = question !== null && (hasBrokenConditions(question, conditionSources(items, question)) || hasBrokenFormula(question, items));
  const required = question !== null && question.kind !== "Calculation" && Boolean(toQuestionInput(question).required);
  const untitled = question ? !question.label.trim() : item.itemKind === "title" && !item.title.text.trim();

  const needsFix = entry.channelIssues.length > 0 || broken;
  const conditional = Boolean(question?.visibleIf?.length) && !reordering;
  // El nombre del botón («Editar Cliente») reemplaza lo de adentro: lo demás se lee como su descripción.
  const description = [question && "detail", conditional && "condition", needsFix && "fix", error && "error"].filter(Boolean).map((part) => `${id}-${part}`).join(" ");

  const content = <>
    {question ? <span className="inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-md border border-[var(--borde)] bg-[var(--s2)] px-1 text-xs text-[var(--t2)] tabular-nums">
      {number}
    </span> : null}
    <Icon aria-hidden="true" className="size-4 shrink-0 text-[var(--marca-tx)]" />
    {/* Si el nombre y el tipo no entran juntos, el tipo baja: un nombre no se parte en el medio de una palabra. */}
    <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3">
      <span className="flex max-w-full min-w-0 flex-auto flex-col">
        <span className={cn("wrap-anywhere", question ? "font-medium" : "font-semibold", untitled && "text-[var(--t3)]")}>
          {name}{required ? <span aria-hidden="true" className="text-[var(--t2)]">{" *"}</span> : null}
          {needsFix ? <span id={`${id}-fix`} className="ml-2 inline-flex items-center rounded-[0.375rem] bg-[var(--peligro-t)] px-1.5 py-0.5 text-xs font-semibold text-[var(--peligro-tx)] ring-1 ring-[var(--peligro-borde)] ring-inset">
            {t("publication.fixBadge")}
          </span> : null}
        </span>
        {conditional ? <span id={`${id}-condition`} className="inline-flex items-center gap-1 text-xs text-[var(--t2)]">
          <GitBranch aria-hidden="true" className="size-3" />{t("formEditor.questions.conditional")}
        </span> : null}
      </span>
      {question && !reordering ? <span id={`${id}-detail`} className="ml-auto max-w-full min-w-0 text-right text-xs wrap-anywhere text-[var(--t2)]">
        {questionTypeSummary(question, t, format.formatEnum, format.formatInteger)}
        {required ? <span className="sr-only">{`, ${t("formEditor.questions.columns.required")}`}</span> : null}
      </span> : null}
    </span>
  </>;
  const opens = !reordering && (editable || question !== null);

  return <li data-item-key={key} className={cn("border-b border-[var(--borde)] last:border-b-0", question?.rowsOf && "pl-5 md:pl-7",
    !question && "bg-[var(--s2)]", error && "bg-[var(--peligro-t)]")}>
    {opens ? <button type="button" onClick={onOpen} aria-describedby={description || undefined}
      aria-label={t(editable ? "formEditor.questions.actions.edit" : "formEditor.questions.actions.view", { name })}
      className={cn(rowClass, "hover:bg-[var(--s2)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--foco)]")}>
      {content}<ChevronRight aria-hidden="true" className="size-4 shrink-0 text-[var(--t3)]" />
    </button> : <div className={rowClass}>{content}{arrows}</div>}
    {error ? <p id={`${id}-error`} role="alert" className="px-3 pb-2 text-[0.8125rem] text-[var(--peligro-tx)] md:px-5">{error}</p> : null}
  </li>;
}
