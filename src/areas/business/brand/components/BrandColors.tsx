/** MO1 y MO2. Avisos de legibilidad por color. El lector recibe el resultado cuando se estabiliza la elección. */
import { ChevronDown, ChevronRight, Info } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { FieldErrors } from "react-hook-form";
import { useAssistantProposalFieldReview } from "@/shared/assistant-actions";
import { derivePalette, examples, factoryTokens } from "@/shared/brand/palette";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { FormField } from "@/shared/ui/FormField";
import { ColorField } from "@/shared/ui/fields/ColorField";
import { PaletteIcon } from "@/shared/ui/icons";
import { Section, SectionFields } from "@/shared/ui/Section";
import { basics, extras, pieces, type BrandValues, type Piece } from "../lib/brandValues";

interface Props {
  colors: BrandValues["colors"];
  errors: FieldErrors<BrandValues>["colors"];
  readOnly: boolean;
  disabled: boolean;
  expanded: boolean;
  onExpand: (expanded: boolean) => void;
  onChange: (piece: Piece, value: string | null) => void;
  onValidity: (piece: Piece, valid: boolean) => void;
  onExample: (colors: BrandValues["colors"], name: string) => void;
  doubtOf?: (piece: string) => string | undefined;
  revision: number;
}

const automatic = {
  primary: "--marca-boton", menu: "--lateral", menuAccent: "--lateral-acento",
  topBar: "--superficie", header: "--cab", alternateRow: "--fila-alterna",
};

function Notices({ text }: { text: string }) {
  const [announcement, setAnnouncement] = useState("");
  useEffect(() => {
    const timer = window.setTimeout(() => setAnnouncement(text), 400);
    return () => window.clearTimeout(timer);
  }, [text]);
  return <>
    {text ? <div className="flex items-start gap-2 rounded-lg bg-[var(--s2)] p-2 text-[0.8125rem] text-[var(--t2)]">
      <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" /><span>{text}</span>
    </div> : null}
    <span className="sr-only" role="status">{announcement}</span>
  </>;
}

export function BrandColors({ colors, errors, readOnly, disabled, expanded, onExpand, onChange, onValidity, onExample, doubtOf, revision }: Props) {
  const { t } = useTranslation("brand");
  const format = useFormat();
  const { phone } = useAppChrome();
  const review = useAssistantProposalFieldReview();
  const { tokens, adjustments } = derivePalette(colors);
  const custom = extras.filter((key) => colors[key]).length;
  const darkText = adjustments.some((item) => item.reason === "darkText");

  function notice(piece: Piece) {
    return adjustments.filter((item) => item.piece === piece).map(({ reason, used }) => {
      const key = piece === "primary" && reason === "linksDarker" && darkText ? "darkLinks"
        : piece === "primary" || piece === "menuAccent" ? reason : piece;
      return t(`notice.${key}`, { used });
    }).join(" ");
  }

  function fields(group: readonly Piece[]) {
    return <>
      <div className="grid grid-cols-1 gap-3 @min-[27rem]:grid-cols-3">
        {group.map((piece) => {
          const label = t(`fields.${piece}`);
          const doubt = review([doubtOf?.(piece)]);
          return <div key={piece} className="grid min-w-0 content-start gap-2">
            <FormField label={label} help={t(`help.${piece}`)} error={errors?.[piece]?.message}
              aside={doubt?.adornment} warning={doubt?.warning}>
              <ColorField key={revision} value={colors[piece]} label={label}
                automatic={piece !== "primary" && piece !== "menu"} readOnly={readOnly} disabled={disabled}
                fallback={tokens[automatic[piece]] ?? factoryTokens[automatic[piece]]}
                onValidityChange={(valid) => onValidity(piece, valid)}
                onChange={(value) => onChange(piece, value)} />
            </FormField>
            {phone ? <Notices text={notice(piece)} /> : null}
          </div>;
        })}
      </div>
      {!phone ? group.map((piece) => <Notices key={piece} text={notice(piece)} />) : null}
    </>;
  }

  return <Section headingIcon={<PaletteIcon className="size-4" />} title={t("colors")}>
    <SectionFields className="@container grid gap-3">
      {!readOnly ? <fieldset disabled={disabled}>
        <legend className="mb-1.5 text-[0.8125rem] font-semibold text-[var(--t2)]">{t("example")}</legend>
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(examples).map(([key, example]) => {
            const name = t(`examples.${key}`);
            const { primary, menu, topBar } = example.colors;
            return <button key={key} type="button" aria-pressed={pieces.every((piece) => colors[piece] === example.colors[piece])}
              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-[var(--borde2)] px-2 text-[0.8125rem] hover:bg-[var(--s2)] focus-visible:outline-2 focus-visible:outline-[var(--foco)] aria-pressed:border-[var(--marca)] aria-pressed:bg-[var(--marca-t)] aria-pressed:font-semibold aria-pressed:inset-ring aria-pressed:inset-ring-[var(--marca)] max-md:min-h-11 max-md:px-3 max-md:text-sm"
              onClick={() => onExample(example.colors, name)}>
              <span className="flex size-4 rotate-20 overflow-hidden rounded-full border border-[var(--borde)]">
                <span className="w-1/2" style={{ backgroundColor: topBar ?? menu ?? factoryTokens["--lateral"] }} />
                <span className="w-1/2" style={{ backgroundColor: primary ?? factoryTokens["--marca"] }} />
              </span>
              {name}
            </button>;
          })}
        </div>
      </fieldset> : null}
      {fields(basics)}
      <button type="button" aria-expanded={expanded} onClick={() => onExpand(!expanded)}
        className="flex min-h-9 flex-wrap items-center gap-1 justify-self-start text-[0.8125rem] font-semibold text-[var(--t1)] focus-visible:outline-2 focus-visible:outline-[var(--foco)] max-md:min-h-11">
        {expanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
        {t("more")}<span className="font-normal text-[var(--t2)]">{"· "}{custom ? t("custom", countOf(format, custom)) : t("automaticCount")}</span>
      </button>
      <div hidden={!expanded} className="space-y-2">{fields(extras)}</div>
      {!expanded ? extras.map((key) => <Notices key={key} text={notice(key)} />) : null}
    </SectionFields>
  </Section>;
}
