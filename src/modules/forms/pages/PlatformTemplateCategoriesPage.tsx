import { useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { actionErrorMessage, apiErrorMessage } from "@/shared/api/errorMessage";
import { validationConstraints } from "@/shared/api/generated/validation";
import { useRecentAuthenticationPurpose } from "@/shared/api/recentAuthentication";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useFormat } from "@/shared/format/useFormat";
import { useDialogFailure } from "@/shared/hooks/useDialogFailure";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { ReasonDialog } from "@/shared/platform/ReasonDialog";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { ListCard } from "@/shared/ui/app/ListRow";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { IconButton } from "@/shared/ui/IconButton";
import { PencilIcon, TrashIcon } from "@/shared/ui/icons";
import { Input } from "@/shared/ui/input";
import { Page } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { Surface } from "@/shared/ui/Surface";
import { Textarea } from "@/shared/ui/textarea";
import { toastSuccess } from "@/shared/ui/sonner";
import {
  createPlatformTemplateCategory, deletePlatformTemplateCategory, fetchPlatformTemplateCategories, movePlatformTemplateCategory,
  platformTemplateCategoriesQueryKey, platformTemplatesQueryRoot, updatePlatformTemplateCategory, type PlatformTemplateCategory,
} from "../api/platformTemplates";

type CategoryAction =
  | { kind: "create" }
  | { kind: "edit"; category: PlatformTemplateCategory }
  | { kind: "delete"; category: PlatformTemplateCategory }
  | { kind: "move"; category: PlatformTemplateCategory; direction: "Up" | "Down" };

export function PlatformTemplateCategoriesPage() {
  const { t } = useTranslation(["formsLibrary", "common"]);
  const client = useQueryClient();
  const format = useFormat();
  const { phone } = useAppChrome();
  const [action, setAction] = useState<CategoryAction | null>(null);
  const { result, paginationProps } = usePagedQuery({
    filterKeys: [], toQuery: ({ page, pageSize }) => ({ page, pageSize }),
    queryKey: platformTemplateCategoriesQueryKey, queryFn: fetchPlatformTemplateCategories, meta: { silent: true, blocksView: true },
  });
  const rows = result.data?.items ?? [];
  const sync = (notice: string) => {
    toastSuccess(notice);
    return client.invalidateQueries({ queryKey: platformTemplatesQueryRoot });
  };
  const actions = (category: PlatformTemplateCategory) => {
    const first = result.data?.hasPrevious === false && rows[0]?.id === category.id;
    const last = result.data?.hasNext === false && rows.at(-1)?.id === category.id;
    return <div className="flex flex-wrap justify-end gap-1">
      <IconButton label={t("formsLibrary:moveUp", { name: category.name })}
        disabledReason={first ? t("formsLibrary:atStart") : undefined}
        onClick={() => setAction({ kind: "move", direction: "Up", category })}><ArrowUp aria-hidden="true" /></IconButton>
      <IconButton label={t("formsLibrary:moveDown", { name: category.name })} disabledReason={last ? t("formsLibrary:atEnd") : undefined}
        onClick={() => setAction({ kind: "move", direction: "Down", category })}><ArrowDown aria-hidden="true" /></IconButton>
      <IconButton label={t("formsLibrary:editCategory", { name: category.name })} onClick={() => setAction({ kind: "edit", category })}><PencilIcon /></IconButton>
      <IconButton label={t("formsLibrary:deleteNamed", { name: category.name })}
        disabledReason={category.templateCount > 0 ? t("formsLibrary:categoryInUse") : undefined}
        onClick={() => setAction({ kind: "delete", category })}><TrashIcon /></IconButton>
    </div>;
  };
  const columns: Column<PlatformTemplateCategory>[] = [
    { id: "name", header: t("formsLibrary:category"), type: "text", mobile: "primary", value: (row) => row.name },
    { id: "templates", header: t("formsLibrary:categoryTemplates"), type: "integer", value: (row) => row.templateCount },
    { id: "actions", header: t("formsLibrary:actions"), type: "actions", cell: actions },
  ];
  return <Page title={t("formsLibrary:categories")} phoneBody="flush" actions={phone ? undefined
    : <Button type="button" onClick={() => setAction({ kind: "create" })}><Plus className="size-4" aria-hidden="true" />{t("formsLibrary:newCategory")}</Button>}>
    <Surface phoneFlush>
      <DataTable columns={columns} rows={rows} rowKey={(row) => row.id} isLoading={result.isPending} isFetching={result.isFetching}
        mobileRow={(row) => <ListCard title={row.name} fields={[{ label: t("formsLibrary:categoryTemplates"), value: format.formatInteger(row.templateCount) }]} />}
        error={result.error ? t("formsLibrary:categoryLoadError") : undefined} errorDescription={result.error ? apiErrorMessage(result.error, t) : undefined}
        failure={result.error} onRetry={() => void result.refetch()} emptyTitle={t("formsLibrary:categoryEmpty")} />
      {paginationProps && paginationProps.totalCount > 0 ? <Pagination {...paginationProps} /> : null}
    </Surface>
    {action?.kind === "create" || action?.kind === "edit" ? <CategoryForm category={action.kind === "edit" ? action.category : undefined}
      onClose={() => setAction(null)} onSaved={() => sync(t("formsLibrary:categorySaved"))} /> : null}
    {action?.kind === "move" || action?.kind === "delete" ? <CategoryConfirmation action={action}
      onClose={() => setAction(null)} onSaved={() => sync(t(action.kind === "move" ? "formsLibrary:categoryMoved" : "formsLibrary:categoryDeleted"))} /> : null}
  </Page>;
}

function CategoryConfirmation({ action, onClose, onSaved }: {
  action: Extract<CategoryAction, { kind: "move" | "delete" }>;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const { t } = useTranslation(["formsLibrary", "common"]);
  const { category } = action;
  const del = action.kind === "delete";
  const title = t(del ? "formsLibrary:deleteCategory" : action.direction === "Up" ? "formsLibrary:moveUp" : "formsLibrary:moveDown", { name: category.name });
  useRecentAuthenticationPurpose(title);
  return <ReasonDialog title={title} description={t(del ? "formsLibrary:deleteReason" : "formsLibrary:moveReason")}
    confirmLabel={del ? t("formsLibrary:deleteNamed", { name: category.name }) : t("common:actions.save")} pendingLabel={t(del ? "formsLibrary:deleting" : "formsLibrary:changingOrder")}
    queryRoot={platformTemplatesQueryRoot} onClose={onClose} destructive={del}
    stateConflictCodes={["Forms.TemplateCategory.InUse", "Forms.TemplateCategory.MoveOutOfRange"]}
    mutationFn={async ({ reason }) => {
      const body = { version: category.version, reason };
      if (action.kind === "delete") await deletePlatformTemplateCategory(category.id, body);
      else await movePlatformTemplateCategory(category.id, { ...body, direction: action.direction });
    }} onSuccess={onSaved} />;
}

function CategoryForm({ category, onClose, onSaved }: {
  category?: PlatformTemplateCategory;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const { t } = useTranslation(["formsLibrary", "common"]);
  const form = useId();
  const [name, setName] = useState(category?.name ?? "");
  const [reason, setReason] = useState("");
  const [attempted, setAttempted] = useState(false);
  const failure = useDialogFailure(onClose, platformTemplatesQueryRoot);
  const title = category ? t("formsLibrary:editCategory", { name: category.name }) : t("formsLibrary:newCategory");
  useRecentAuthenticationPurpose(title);
  const save = useIdempotentMutation(async (input: { name: string; reason: string }, key) => {
    if (category) await updatePlatformTemplateCategory(category.id, { ...input, version: category.version });
    else await createPlatformTemplateCategory(input, key);
  }, { sameOperation: (a, b) => a.name === b.name && a.reason === b.reason, meta: { silent: true } });
  function submit(event: FormEvent) {
    event.preventDefault();
    setAttempted(true);
    failure.clear();
    if (!save.isPending && name.trim() && reason.trim()) save.mutate({ name: name.trim(), reason: reason.trim() }, {
      onSuccess: async () => { await onSaved(); failure.closeSucceeded(); }, onError: failure.fail,
    });
  }
  return <Dialog open onOpenChange={(open) => { if (!open && !save.isPending) failure.close(); }}>
    <DialogContent aria-describedby={undefined}>
      <DialogHeader><DialogTitle>{title}</DialogTitle></DialogHeader>
      <DialogBody>
        <form id={form} className="space-y-3" noValidate onSubmit={submit}>
          <FormField label={t("formsLibrary:name")} required error={attempted && !name.trim() ? t("formsLibrary:required") : save.error?.errors?.name?.[0]}>
            <Input value={name} disabled={save.isPending} maxLength={validationConstraints.CreateFormTemplateCategoryHttpRequest.name.maxLength}
              onChange={(event) => { setName(event.target.value); failure.clear(); }} />
          </FormField>
          <FormField label={t("formsLibrary:reason")} required error={attempted && !reason.trim() ? t("common:reasonDialog.reasonRequired") : save.error?.errors?.reason?.[0]}>
            <Textarea value={reason} disabled={save.isPending} maxLength={validationConstraints.CreateFormTemplateCategoryHttpRequest.reason.maxLength}
              onChange={(event) => { setReason(event.target.value); failure.clear(); }} />
          </FormField>
          <FormError message={actionErrorMessage(failure.failure, t)} />
        </form>
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" disabled={save.isPending} onClick={failure.close}>{t("common:actions.cancel")}</Button>
        <Button type="submit" form={form} pending={save.isPending} pendingLabel={t("formsLibrary:saving")}>{t("common:actions.save")}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
