import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { Page } from "@/shared/ui/Page";
import { CheckIcon } from "@/shared/ui/icons";
import { useFormat } from "@/shared/format/useFormat";
import type { FormEntry, FormEntrySubmitted } from "../../api/types";
import type { EntryDraft } from "../../lib/entrySubmission";
import type { FormDocumentRecorded } from "../../documents/types";
import type { EntryFiles } from "../../lib/recordForm";
import { formDocumentsPath, formRecordQuickViewPath, formRecordFullPath, formsPath } from "../../registration";
import { RecordForm } from "../records/RecordForm";

export function EntrySent({ entry, formId, response, draft, retained, documentEntry, onNext }: {
  readonly entry: FormEntry;
  readonly formId: string;
  readonly response: FormEntrySubmitted | FormDocumentRecorded;
  readonly retained?: EntryFiles<{ id: string; name: string; size: number }>;
  readonly documentEntry?: boolean;
  readonly draft: EntryDraft;
  readonly onNext: () => void;
}) {
  const { t } = useTranslation("forms");
  const { phone } = useAppChrome();
  const format = useFormat();
  const confirmationId = useId();
  const recordHref = phone ? formRecordFullPath(formId, response.recordId) : formRecordQuickViewPath(formId, response.recordId);
  const back = documentEntry ? { to: formDocumentsPath, label: t("forms:documents.back") }
    : { to: formsPath, label: t("forms:recordEntry.backToForms") };
  const actions = <>
    {!documentEntry && <Button type="button" onClick={onNext}>{t("forms:recordEntry.loadAnother")}</Button>}
    <Button variant="outline" asChild><Link to={back.to}>{back.label}</Link></Button>
    <Button variant="outline" asChild><Link to={recordHref}>{t("forms:recordEntry.openSheet")}</Link></Button>
  </>;
  return <Page title={response.displayNumber}
    status={`${entry.name} · ${t("forms:recordDetail.version", { n: format.formatInteger(entry.versionNumber) })}`}
    backTo={back}
    actions={phone ? <div className="grid h-auto! min-w-0 gap-2 px-0! [&>*]:h-12.5 [&>*]:rounded-xl">{actions}</div> : undefined}>
    <section aria-labelledby={confirmationId} className="overflow-hidden rounded-xl border border-[var(--borde)] bg-[var(--superficie)]">
      <header className="flex min-h-10 flex-wrap items-center justify-between gap-2 border-b border-[var(--borde-cab)] bg-[var(--cab)] px-4 py-2">
        <h2 id={confirmationId} className="font-semibold">{t("forms:recordEntry.sent")}</h2>
        {!phone && <div className="flex flex-wrap gap-2 [&>*]:h-8">{actions}</div>}
      </header>
      <p className="flex items-center gap-2 px-4 py-3 font-medium">
        <CheckIcon className="size-4 shrink-0 text-[var(--marca-tx)]" />
        {"submittedAtUtc" in response ? t("forms:recordEntry.savedAt", { at: format.formatDateTime(response.submittedAtUtc) })
          : t("forms:recordEntry.saved", { number: response.displayNumber })}
      </p>
    </section>
    <RecordForm mode="entry" entry={entry} formId={formId} compact={phone} values={draft.values} files={draft.files} rowDrafts={draft.rows} retained={retained}
      onChange={() => undefined} disabled receipt={"calculations" in response ? response.calculations : undefined} />
  </Page>;
}
