import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/shared/api/ApiError";
import { actionErrorMessage, apiErrorMessage } from "@/shared/api/errorMessage";
import { validationConstraints } from "@/shared/api/generated/validation";
import { isReauthenticationCancelled, useRecentAuthenticationPurpose } from "@/shared/api/recentAuthentication";
import { useFormat } from "@/shared/format/useFormat";
import { useCursorList } from "@/shared/hooks/useCursorList";
import { useDialogFailure } from "@/shared/hooks/useDialogFailure";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { ListCard } from "@/shared/ui/app/ListRow";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Textarea } from "@/shared/ui/textarea";
import { DateText } from "@/shared/ui/format/DateText";
import { LoadMore } from "@/shared/ui/LoadMore";
import { Section } from "@/shared/ui/Section";
import { Spinner } from "@/shared/ui/Spinner";
import type { ApiSchemas } from "@/shared/api/types";
import {
  checkTemplatePublication, fetchPlatformTemplateVersions, platformTemplateVersionsQueryKey, platformTemplatesQueryRoot,
  publishPlatformTemplate, type PlatformTemplate,
} from "../../api/platformTemplates";

export function TemplatePublication({ template }: { readonly template: PlatformTemplate }) {
  const { t } = useTranslation(["formsLibrary", "common"]);
  const format = useFormat();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const history = useCursorList(platformTemplateVersionsQueryKey(template.id),
    (after, signal) => fetchPlatformTemplateVersions(template.id, { After: after ?? undefined }, signal), { meta: { silent: true } });
  const lastPublishedAt = template.lastPublishedAtUtc ?? template.publishedVersion?.publishedAtUtc;
  const retired = template.retired;
  const columns: Column<ApiSchemas["FormTemplateVersionResponse"]>[] = [
    { id: "number", header: t("formsLibrary:version"), type: "integer", value: (row) => row.number, mobile: "primary" },
    { id: "date", header: t("formsLibrary:publicationDate"), type: "dateTime", value: (row) => row.publishedAtUtc },
    { id: "operator", header: t("formsLibrary:operator"), type: "text", value: (row) => row.publishedBy },
    { id: "reason", header: t("formsLibrary:reason"), type: "text", value: (row) => row.reason },
  ];
  return <div className="space-y-3">
    <Section title={t("formsLibrary:publication")}>
      <DetailGrid flush items={[
        { key: "used", label: t("formsLibrary:usedBy"), value: format.formatInteger(template.usedByCount) },
        { key: "date", label: t("formsLibrary:lastPublished"), value: lastPublishedAt ? <DateText value={lastPublishedAt} kind="dateTime" /> : t("formsLibrary:noPublication") },
        ...(retired ? [
          { key: "operator", label: t("formsLibrary:retiredBy"), value: retired.by },
          { key: "date-retired", label: t("formsLibrary:retiredAt"), value: <DateText value={retired.atUtc} kind="dateTime" /> },
          { key: "reason", label: t("formsLibrary:reason"), value: retired.reason },
        ] : []),
      ]} />
    </Section>
    {/* Sin ninguna publicación el historial estaría vacío y repetiría «Todavía no se publicó.» de arriba. */}
    {lastPublishedAt ? <Section title={t("formsLibrary:version")}>
      <DataTable preferList={narrow} columns={columns} rows={history.items} rowKey={(item) => String(item.number)}
        mobileRow={(row) => <ListCard title={t("formsLibrary:versionNumber", { number: format.formatInteger(row.number) })} fields={[
          { label: t("formsLibrary:publicationDate"), value: <DateText value={row.publishedAtUtc} kind="dateTime" /> },
          { label: t("formsLibrary:operator"), value: row.publishedBy },
          { label: t("formsLibrary:reason"), value: row.reason },
        ]} />}
        isLoading={history.isPending} isFetching={history.isFetching} emptyTitle={t("formsLibrary:noPublication")}
        error={history.error ? apiErrorMessage(history.error, t) : undefined} failure={history.error} onRetry={() => void history.refetch()} />
      <LoadMore hasMore={history.hasNextPage} isLoading={history.isFetchingNextPage} onLoadMore={() => void history.fetchNextPage()} />
    </Section> : null}
  </div>;
}

export function TemplatePublishDialog({ template, onClose, onPublished }: {
  readonly template: PlatformTemplate;
  readonly onClose: (conflicted: boolean) => void;
  readonly onPublished: () => Promise<void>;
}) {
  const { t } = useTranslation(["formsLibrary", "forms", "common", "errors"]);
  const format = useFormat();
  const form = useId();
  const restoreFocus = useRestoreFocusOnClose();
  const cancel = useRef<HTMLButtonElement>(null);
  const [reason, setReason] = useState("");
  const [attempted, setAttempted] = useState(false);
  const failure = useDialogFailure(onClose, platformTemplatesQueryRoot,
    ["Forms.Template.NothingToPublish", "Forms.Template.NotPublished"]);
  const title = t(template.state === "Retired" ? "formsLibrary:republish" : "formsLibrary:publish");
  useRecentAuthenticationPurpose(t(template.state === "Retired" ? "formsLibrary:reauth.republish" : "formsLibrary:reauth.publish"));
  const check = useQuery({ queryKey: ["platform", "form-template-publication-check", template.id, template.version],
    queryFn: ({ signal }) => checkTemplatePublication(template.id, signal), retry: false, gcTime: 0, meta: { silent: true } });
  const publish = useMutation({ mutationFn: (value: string) => publishPlatformTemplate(template.id, { version: template.version, reason: value }),
    onSuccess: async () => { await onPublished(); failure.closeSucceeded(); }, onError: failure.fail });
  const cancelled = isReauthenticationCancelled(check.error);
  const close = failure.close;
  useEffect(() => { if (cancelled) close(); }, [cancelled, close]);

  function submit(event: FormEvent) {
    event.preventDefault();
    setAttempted(true);
    if (check.data?.canPublish && reason.trim() && !publish.isPending) { failure.clear(); publish.mutate(reason.trim()); }
  }

  const issues = check.data?.issues ?? [];
  const changes = check.data?.changes ?? [];
  const publishLabel = check.data ? t("formsLibrary:publishVersion", { number: format.formatInteger(check.data.nextVersionNumber) }) : title;
  const publishDisabledReason = check.isPending ? t("forms:publication.reasons.waitCheck") : t("formsLibrary:publicationBlocked");
  const labelOf = (issue: ApiSchemas["FormPublicationIssueResponse"]) => {
    const { questions, titles, catalogs } = template.draft;
    const target = /^(questions|titles|catalogs|rules)(?:\[(\d+)\]|\.(\d+))/i.exec(issue.path);
    const kind = target?.[1].toLowerCase();
    const index = target ? Number(target[2] ?? target[3]) : -1;
    const n = format.formatInteger(index + 1);
    const question = questions.find(({ fieldId }) => fieldId === issue.fieldId);
    if (question || kind === "questions") {
      const label = (question ?? questions[index])?.label.trim()
        || (kind === "questions" ? t("formsLibrary:questionNumber", { n }) : t("forms:formEditor.questions.untitled"));
      const option = /\.options(?:(?:\[(\d+)\]|\.(\d+))|$)/i.exec(issue.path);
      if (!option) return label;
      const position = option[1] ?? option[2];
      return `${label} · ${position === undefined ? t("forms:formEditor.questions.fields.options")
        : t("forms:formEditor.questions.fields.optionLabel", { n: format.formatInteger(Number(position) + 1) })}`;
    }
    const section = titles.find(({ titleId }) => titleId === issue.titleId);
    if (section || kind === "titles") {
      return (section ?? titles[index])?.text.trim()
        || (kind === "titles" ? t("formsLibrary:titleNumber", { n }) : t("forms:formEditor.questions.untitledSection"));
    }
    if (kind === "catalogs") return catalogs[index]?.name || t("formsLibrary:catalogs");
    if (kind === "rules") return t("forms:rules.name", { n });
    const path = issue.path.toLowerCase();
    return path === "name" ? t("formsLibrary:name")
      : path === "submitlabel" ? t("forms:formEditor.fields.submitLabel")
        : path === "suggestedprefix" ? t("formsLibrary:suggestedPrefix")
          : path === "description" ? t("formsLibrary:description")
            : path === "questions" ? t("forms:formEditor.questions.section")
              : path === "catalogs" ? t("formsLibrary:catalogs")
                : path === "rules" ? t("formsLibrary:rules")
                  : path.startsWith("pdfdesign") ? t("formsLibrary:templatePdf") : t("formsLibrary:template");
  };
  const incompleteText = ({ path }: ApiSchemas["FormPublicationIssueResponse"]) => /^questions$/i.test(path) ? t("forms:publishDialog.issues.noQuestions")
    : /^titles.*\.start$/i.test(path) ? t("forms:publishDialog.issues.titleNoQuestions") : t("formsLibrary:incompleteTemplateIssue");
  return <Dialog open onOpenChange={(open) => { if (!open && !publish.isPending) close(); }}>
    <DialogContent aria-describedby={undefined} showCloseButton={false} onCloseAutoFocus={restoreFocus} onOpenAutoFocus={(event) => { event.preventDefault(); cancel.current?.focus(); }}>
      <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
      <DialogBody className="space-y-3">
        {check.isPending ? <p role="status" className="flex items-center gap-2"><Spinner decorative />{t("formsLibrary:checkPublication")}</p>
          : check.error && !cancelled ? <div className="space-y-2">
            <FormError message={apiErrorMessage(check.error, t)} />
            <Button type="button" variant="outline" onClick={() => void check.refetch()}>{t("common:actions.retry")}</Button>
          </div> : check.data ? <>
            {issues.length ? <section className="space-y-1 rounded border border-[var(--peligro)] p-3">
              <h3 className="font-semibold">{t("formsLibrary:publicationProblems")}</h3>
              <ul className="list-disc pl-5">{issues.map((issue, index) => <li key={index}>
                <strong>{labelOf(issue)}{":"}</strong>{" "}
                {issue.code === "Forms.Template.Invalid" ? t("formsLibrary:invalidTemplateIssue")
                  : issue.code === "Forms.Template.Incomplete" ? incompleteText(issue)
                    : t(issue.code, { ns: "errors", defaultValue: t("formsLibrary:templateIssue") })}
              </li>)}</ul>
            </section> : null}
            <section className="rounded border border-[var(--borde)] p-3">
              <h3 className="font-semibold">{t("formsLibrary:whatPublishes")}</h3>
              <p className="text-sm text-[var(--t2)]"><DateText value={check.data.draftSavedAtUtc} kind="dateTime" /></p>
              {changes.length ? <ul className="list-disc pl-5">{changes.map((change, index) => <li key={index}>
                <strong>{t(`formsLibrary:changes.${change.kind}`)}{":"}</strong>{" "}{change.label}
              </li>)}</ul> : <p className="text-sm">{t("formsLibrary:noChanges")}</p>}
            </section>
          </> : null}
        <form id={form} className="space-y-2" noValidate onSubmit={submit}>
          <FormField label={t("formsLibrary:reason")} required error={attempted && !reason.trim()
            ? t("common:reasonDialog.reasonRequired") : publish.error instanceof ApiError ? publish.error.errors?.reason?.[0] : undefined}>
            <Textarea value={reason} maxLength={validationConstraints.PublishFormTemplateHttpRequest.reason.maxLength}
              disabled={publish.isPending} onChange={(event) => { setReason(event.target.value); failure.clear(); publish.reset(); }} />
          </FormField>
          <FormError message={actionErrorMessage(failure.failure, t)} />
        </form>
      </DialogBody>
      <DialogFooter>
        <Button ref={cancel} type="button" variant="outline" disabled={publish.isPending} onClick={close}>{t("common:actions.cancel")}</Button>
        {check.data?.canPublish
          ? <Button type="submit" form={form} pending={publish.isPending} pendingLabel={t("formsLibrary:saving")}>{publishLabel}</Button>
          : <Button type="button" disabledReason={publishDisabledReason}>{publishLabel}</Button>}
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
