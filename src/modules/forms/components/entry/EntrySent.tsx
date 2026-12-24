import { CircleCheck } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { Page } from "@/shared/ui/Page";
import { CheckIcon } from "@/shared/ui/icons";
import { Section, SectionFields } from "@/shared/ui/Section";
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
  const top = useRef<HTMLDivElement>(null);
  // Se envía desde el final del formulario: sin esto, la confirmación quedaba arriba, fuera de la vista.
  useLayoutEffect(() => { top.current?.scrollIntoView?.({ block: "center" }); }, []);
  const format = useFormat();
  const recordHref = phone ? formRecordFullPath(formId, response.recordId) : formRecordQuickViewPath(formId, response.recordId);
  const back = documentEntry ? { to: formDocumentsPath, label: t("forms:documents.back") }
    : { to: formsPath, label: t("forms:recordEntry.backToForms") };
  const again = !documentEntry && <Button type="button" onClick={onNext}>{t("forms:recordEntry.loadAnother")}</Button>;
  const others = <>
    <Button variant="outline" asChild><Link to={back.to}>{back.label}</Link></Button>
    <Button variant="outline" asChild><Link to={recordHref}>{t("forms:recordEntry.openSheet")}</Link></Button>
  </>;
  return <Page title={response.displayNumber}
    cover={{ leading: <CircleCheck className="size-5" /> }}
    summary={`${entry.name} · ${t("forms:recordDetail.version", { n: format.formatInteger(entry.versionNumber) })}`}
    backTo={back} phoneBody="gray" footerActions
    actions={phone ? <div className="grid h-auto! min-w-0 gap-2 px-0! [&>*]:h-12.5 [&>*]:rounded-xl">{again}{others}</div> : <>{others}{again}</>}>
    <div className="flex min-w-0 flex-col gap-3.5 max-md:mx-3 max-md:mt-3">
      <div ref={top}><Section title={t("forms:recordEntry.sent")} headingIcon={<CheckIcon className="size-4" />}>
        <SectionFields className="font-medium">
          {"submittedAtUtc" in response ? t("forms:recordEntry.savedAt", { at: format.formatDateTime(response.submittedAtUtc) })
            : t("forms:recordEntry.saved", { number: response.displayNumber })}
        </SectionFields>
      </Section></div>
      <RecordForm mode="entry" entry={entry} formId={formId} compact={phone} values={draft.values} files={draft.files} rowDrafts={draft.rows} retained={retained}
        onChange={() => undefined} disabled receipt={"calculations" in response ? response.calculations : undefined} />
    </div>
  </Page>;
}
