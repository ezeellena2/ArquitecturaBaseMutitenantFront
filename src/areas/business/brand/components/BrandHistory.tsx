/** MO3. Una versión anterior se compara en el editor. Solo el guardado de la pantalla cambia la marca. */
import { History } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { OrganizationBrandResponse } from "@/shared/api/types";
import { brandFontDefinition } from "@/shared/brand/fonts";
import { derivePalette, examples, factoryTokens } from "@/shared/brand/palette";
import { useFormat } from "@/shared/format/useFormat";
import { Button } from "@/shared/ui/button";
import { DateText } from "@/shared/ui/format/DateText";
import { Section } from "@/shared/ui/Section";
import { brandValues, type BrandValues } from "../lib/brandValues";

interface HistoryProps {
  revisions: OrganizationBrandResponse["revisions"];
  readOnly: boolean;
  pending: boolean;
  onUse: (values: BrandValues, name: string) => void;
}

export function BrandHistory({ revisions, readOnly, pending, onUse }: HistoryProps) {
  const { t } = useTranslation("brand");
  const format = useFormat();
  return <Section headingIcon={<History className="size-4" />} title={t("history")} meta={t("historySummary")}>
    <ul className="divide-y divide-[var(--borde)]">
      {[...revisions, null].map((entry, index) => {
        const values = brandValues(entry ?? examples.petroleum);
        const tokens = derivePalette(values.colors).tokens;
        const date = entry && format.formatDateTime(entry.savedAtUtc);
        return <li key={entry?.number ?? "factory"} className="flex min-h-13 items-center gap-2.5 px-4 py-1.5 text-[0.8125rem]">
          <span aria-hidden="true" className="flex shrink-0 overflow-hidden rounded border border-[var(--borde)]">
            {["--lateral", "--marca-boton", "--lateral-acento"].map((token) =>
              <span key={token} className="h-5 w-3.5" style={{ backgroundColor: tokens[token] ?? factoryTokens[token] }} />)}
          </span>
          <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">{entry ? <DateText value={entry.savedAtUtc} kind="dateTime" /> : t("factoryName")}
            <div className="text-[0.78125rem] text-[var(--t2)]">
              {entry?.savedBy ?? t("factoryNote")}{" · "}{brandFontDefinition(values.font).label}
            </div>
          </div>
          {index === 0 ? <span className="text-[var(--t2)]">{t("inUse")}</span> : !readOnly ?
            <Button type="button" variant="link" disabled={pending} className="min-h-11"
              aria-label={entry ? t("useVersion", { date, name: entry.savedBy }) : t("useFactory")}
              onClick={() => onUse(values, entry ? t("fromDate", { date: format.formatDateTime(entry.savedAtUtc) }) : t("fromFactory"))}>
              {t("use")}
            </Button> : null}
        </li>;
      })}
    </ul>
  </Section>;
}
