import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { Page } from "@/shared/ui/Page";
import { useFormat } from "@/shared/format/useFormat";
import type { FormEntry, FormEntrySubmitted } from "../../api/types";
import type { EntryDraft } from "../../lib/entrySubmission";
import { formRecordQuickViewPath, formRecordFullPath, formsPath } from "../../registration";
import { RecordForm } from "../records/RecordForm";

export function EntrySent({ entry, formId, response, draft, onNext }: {
  readonly entry: FormEntry;
  readonly formId: string;
  readonly response: FormEntrySubmitted;
  readonly draft: EntryDraft;
  readonly onNext: () => void;
}) {
  const { t } = useTranslation("forms");
  const { phone } = useAppChrome();
  const format = useFormat();
  const recordHref = phone ? formRecordFullPath(formId, response.recordId) : formRecordQuickViewPath(formId, response.recordId);
  return <Page title={t("forms:recordEntry.sent")}
    status={`${response.displayNumber} · ${format.formatDateTime(response.submittedAtUtc)}`}
    backTo={{ to: formsPath, label: t("forms:recordEntry.backToForms") }}
    actions={<>
      {!phone && <Button variant="outline" asChild><Link to={formsPath}>{t("forms:recordEntry.backToForms")}</Link></Button>}
      <Button variant="outline" asChild><Link to={recordHref}>{t("forms:recordEntry.openSheet")}</Link></Button>
      <Button type="button" onClick={onNext}>{t("forms:recordEntry.loadAnother")}</Button>
    </>}>
    <RecordForm mode="entry" entry={entry} formId={formId} values={draft.values} files={draft.files} rowDrafts={draft.rows}
      onChange={() => undefined} disabled receipt={response.calculations} />
  </Page>;
}

