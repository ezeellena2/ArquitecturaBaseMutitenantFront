import { useLayoutEffect, useRef, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { Picker, type PickerOption } from "@/shared/ui/Picker";
import { ruleMessageParts } from "../../lib/rules";

export interface RuleMessageOption extends PickerOption {
  readonly label: string;
  readonly sample: string;
  readonly startOnNewLine?: boolean;
}

interface Props {
  readonly options: readonly RuleMessageOption[];
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly disabled?: boolean;
}

function messageOf(box: HTMLElement): string {
  const read = (node: Node): string => {
    if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? "").replaceAll("\u200b", "").replace(/[{}]/gu, "");
    if (node instanceof HTMLElement && node.dataset.ruleDatum) return `{${node.dataset.ruleDatum}}`;
    if (node.nodeName === "BR") return "\n";
    return Array.from(node.childNodes, read).join("");
  };
  return read(box);
}

/** Los datos se guardan por id y se insertan como fichas indivisibles en un solo mensaje. */
export function RuleMessageField({ options, value, onChange, disabled }: Props) {
  const { t } = useTranslation("forms");
  const editor = useRef<HTMLDivElement>(null);
  const published = useRef<string | undefined>(undefined);
  const caret = useRef<Range | null>(null);
  const names = new Map(options.map((option) => [option.value, option.label]));
  const samples = new Map(options.map((option) => [option.value, option]));
  const missing = t("rules.missingQuestion");
  const parts = ruleMessageParts(value);

  function token(key: string) {
    const node = document.createElement("span");
    node.setAttribute("contenteditable", "false");
    node.dataset.ruleDatum = key;
    return node;
  }

  useLayoutEffect(() => {
    const box = editor.current;
    if (!box) return;
    if (published.current !== value) {
      box.replaceChildren(...parts.map((part) => "key" in part ? token(part.key) : document.createTextNode(part.text)));
      published.current = value;
      caret.current = null;
    }
    for (const node of box.querySelectorAll<HTMLElement>("[data-rule-datum]")) {
      const name = names.get(node.dataset.ruleDatum ?? "");
      if (node.textContent !== (name ?? missing)) node.textContent = name ?? missing;
      node.className = name ? "mx-0.5 rounded bg-[var(--marca-t)] px-1 font-medium text-[var(--marca-tx)]"
        : "mx-0.5 rounded bg-[var(--s2)] px-1 text-[var(--peligro)]";
    }
  });

  function publish(box: HTMLElement) {
    const current = messageOf(box);
    if (!current) box.replaceChildren();
    published.current = current;
    onChange(current);
  }

  function currentRange(box: HTMLElement) {
    const selection = document.getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    if (range && box.contains(range.commonAncestorContainer)) return range;
    if (caret.current && box.contains(caret.current.commonAncestorContainer)) return caret.current;
    const end = document.createRange();
    end.selectNodeContents(box);
    end.collapse(false);
    return end;
  }

  function insert(node: Node) {
    const box = editor.current;
    if (!box || disabled) return;
    const range = currentRange(box);
    box.focus();
    range.deleteContents();
    range.insertNode(node);
    const cursor = document.createTextNode("\u200b");
    node.parentNode?.insertBefore(cursor, node.nextSibling);
    range.setStartAfter(cursor);
    range.collapse(true);
    const selection = document.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    caret.current = range.cloneRange();
    publish(box);
  }

  function editKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Enter" || event.key === "{" || event.key === "}") {
      event.preventDefault();
      if (event.key === "Enter") insert(document.createTextNode("\n"));
      return;
    }
    const selection = document.getSelection();
    if ((event.key !== "Backspace" && event.key !== "Delete") || !selection?.isCollapsed || !selection.anchorNode) return;
    const { anchorNode: node, anchorOffset: offset } = selection;
    const previous = event.key === "Backspace";
    const adjacent = node.nodeType === Node.TEXT_NODE
      ? (previous ? offset === 0 || node.textContent === "\u200b" ? node.previousSibling : null
        : offset === node.textContent?.length ? node.nextSibling : null)
      : node.childNodes[previous ? offset - 1 : offset];
    if (adjacent instanceof HTMLElement && adjacent.dataset.ruleDatum) {
      event.preventDefault();
      adjacent.remove();
      publish(event.currentTarget);
    }
  }

  return <div className="flex min-w-0 flex-col gap-2.5">
    <div className="flex items-center justify-between gap-2">
      <span className="text-sm font-semibold">{t("rules.message")}</span>
      <Picker trigger="button" label={t("rules.addDatum")} triggerLabel={t("rules.addDatum")} options={options} value={null}
        disabled={disabled} onChange={(key) => insert(token(key))} />
    </div>
    <div ref={editor} role="textbox" aria-label={t("rules.message")} aria-multiline="true" aria-readonly={disabled || undefined}
      contentEditable={!disabled} suppressContentEditableWarning
      className="min-h-20 min-w-0 whitespace-pre-wrap break-words rounded-lg border border-[var(--borde)] bg-[var(--superficie)] px-3 py-2 focus-visible:outline-2 focus-visible:outline-[var(--foco)]"
      onInput={(event) => publish(event.currentTarget)} onKeyDown={editKey}
      onDrop={(event) => event.preventDefault()}
      onBlur={(event) => { caret.current = currentRange(event.currentTarget).cloneRange(); }}
      onPaste={(event) => {
        event.preventDefault();
        insert(document.createTextNode(event.clipboardData.getData("text/plain").replace(/[{}]/gu, "")));
      }} />
    {value.trim() ? <figure className="m-0 flex flex-col gap-1.5">
      <figcaption className="text-sm font-semibold">{t("rules.arrival")}</figcaption>
      <div className="whitespace-pre-wrap break-words rounded-lg bg-[var(--s2)] px-3 py-2">
        {parts.map((part, index) => {
          if ("text" in part) return part.text;
          const option = samples.get(part.key);
          const previous = parts[index - 1];
          const newLine = option?.startOnNewLine && previous && (!("text" in previous) || !previous.text.endsWith("\n"));
          return <strong key={index}>{newLine ? "\n" : ""}{option?.sample ?? missing}</strong>;
        })}
      </div>
    </figure> : null}
  </div>;
}
