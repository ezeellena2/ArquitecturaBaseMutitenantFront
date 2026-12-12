import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { cn } from "@/shared/lib/utils";
import { Button } from "@/shared/ui/button";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import type { FormDetailResponse } from "../api/types";
import { buildFormConflictRows, type FormConflictCell } from "../lib/formConflict";
import type { FormDraftState } from "../lib/formDraft";

/**
 * «Revisar los cambios» ante un 409 en el editor de formularios (`FRM-Editor` s6 y `M-FRM-Editor` s22, decisión 138):
 * muestra únicamente las diferencias entre «Guardado actualmente» y «Mis cambios», con «Quitada» cuando una pregunta,
 * opción o sección falta de un lado.
 */
export function FormConflictDialog({
  open,
  fresh,
  yours,
  showOfferWhen,
  onOpenChange,
  onUseSaved,
  onKeepMine,
}: {
  open: boolean;
  fresh: FormDetailResponse | null;
  yours: FormDraftState;
  showOfferWhen?: boolean;
  onOpenChange: (open: boolean) => void;
  onUseSaved: () => void;
  onKeepMine: () => void;
}) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const restoreFocus = useRestoreFocusOnClose(open);

  if (!open || !fresh) return null;

  const rows = buildFormConflictRows(fresh, yours, {
    t,
    formatBoolean: format.formatBoolean,
    formatInteger: format.formatInteger,
    formatEnum: format.formatEnum,
  }, showOfferWhen);

  const dateText = format.formatDateTime(fresh.modifiedAtUtc);
  const description = fresh.modifiedBy
    ? t("forms:formEditor.conflict.byPerson", { name: fresh.modifiedBy, date: dateText })
    : t("forms:formEditor.conflict.bySomeone", { date: dateText });

  const savedLabel = t("forms:formEditor.conflict.saved");
  const yoursLabel = t("forms:formEditor.conflict.yours");
  const headClass = "text-[0.78125rem] font-semibold text-[var(--t2)]";

  const renderCell = (cell: FormConflictCell): ReactNode => {
    switch (cell.kind) {
      case "text":
        return (
          <span className="block min-w-0">
            <span className={cn("wrap-break-word", cell.mono && "font-mono text-[0.78125rem]")}>{cell.text}</span>
            {cell.note ? <small className="mt-0.5 block text-[0.75rem] text-[var(--t3)]">{cell.note}</small> : null}
          </span>
        );
      case "empty":
        return <span className="text-[var(--t3)]">{format.formatEmpty()}</span>;
      case "removed":
        return <span className="text-[var(--t2)]">{t("forms:formEditor.conflict.removed")}</span>;
      case "summary":
        return <DetailGrid flush phone items={cell.items} />;
    }
  };

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="md:max-w-170" onCloseAutoFocus={restoreFocus}>
        <DialogHeader>
          <DialogTitle>{t("forms:formEditor.conflict.title")}</DialogTitle>
        </DialogHeader>
        <DialogBody className="grid gap-3">
          <DialogDescription>{description}</DialogDescription>
          {rows.length > 0 ? (
            <div className="overflow-hidden rounded-[0.625rem] border border-[var(--borde)] text-[0.8125rem]">
              <div
                aria-hidden="true"
                className="grid grid-cols-2 gap-x-3 border-b border-[var(--borde)] bg-[var(--cab)] px-3 py-2 md:grid-cols-[minmax(0,1.15fr)_9.375rem_minmax(0,1fr)_minmax(0,1fr)]"
              >
                <span className={cn(headClass, "max-md:hidden")}>{t("forms:formEditor.conflict.what")}</span>
                <span className={cn(headClass, "max-md:hidden")}>{t("forms:formEditor.conflict.field")}</span>
                <span className={headClass}>{savedLabel}</span>
                <span className={headClass}>{yoursLabel}</span>
              </div>
              <ul>
                {rows.map((row) => (
                  <li
                    key={row.key}
                    className="grid grid-cols-2 gap-x-3 gap-y-1 border-b border-[var(--borde)] px-3 py-2 last:border-b-0 md:grid-cols-[minmax(0,1.15fr)_9.375rem_minmax(0,1fr)_minmax(0,1fr)]"
                  >
                    <span className={cn("font-medium text-[var(--t1)] max-md:col-span-2", row.field === null && "md:col-span-2")}>
                      {row.what}
                      {row.field ? <span className="font-normal text-[var(--t2)] md:hidden">{` · ${row.field}`}</span> : null}
                    </span>
                    {row.field !== null ? <span className="text-[var(--t2)] max-md:hidden">{row.field}</span> : null}
                    <span className="min-w-0">
                      <span className="sr-only">{`${savedLabel}: `}</span>
                      {renderCell(row.saved)}
                    </span>
                    <span className="min-w-0">
                      <span className="sr-only">{`${yoursLabel}: `}</span>
                      {renderCell(row.yours)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onUseSaved}>
            {t("forms:formEditor.conflict.useSaved")}
          </Button>
          <Button type="button" onClick={onKeepMine}>
            {t("forms:formEditor.conflict.keepMine")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
