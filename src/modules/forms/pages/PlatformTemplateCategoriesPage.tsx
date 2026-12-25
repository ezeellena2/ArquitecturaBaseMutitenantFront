import { useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Eye, Plus } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { actionErrorMessage, apiErrorMessage } from "@/shared/api/errorMessage";
import { validationConstraints } from "@/shared/api/generated/validation";
import { useRecentAuthenticationPurpose } from "@/shared/api/recentAuthentication";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";
import { useDialogFailure } from "@/shared/hooks/useDialogFailure";
import { focusIdentity } from "@/shared/hooks/useListReturn";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { usePagedQuery } from "@/shared/hooks/usePagedQuery";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { useRestoreFocusOnClose } from "@/shared/hooks/useRestoreFocusOnClose";
import { ReasonDialog } from "@/shared/platform/ReasonDialog";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { CompactIdentity, CompactPhoneRow } from "@/shared/ui/app/ListRow";
import { Button } from "@/shared/ui/button";
import { DataTable, type Column } from "@/shared/ui/DataTable";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FilterBar } from "@/shared/ui/FilterBar";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { PencilIcon, TrashIcon } from "@/shared/ui/icons";
import { Input } from "@/shared/ui/input";
import { Page } from "@/shared/ui/Page";
import { Pagination } from "@/shared/ui/Pagination";
import { QuickDetail } from "@/shared/ui/QuickDetail";
import { RowActions } from "@/shared/ui/RowActions";
import { Surface } from "@/shared/ui/Surface";
import { Textarea } from "@/shared/ui/textarea";
import { toastSuccess } from "@/shared/ui/sonner";
import {
  createPlatformTemplateCategory, deletePlatformTemplateCategory, fetchPlatformTemplateCategories, movePlatformTemplateCategory,
  platformTemplateCategoriesQueryKey, platformTemplatesQueryRoot, updatePlatformTemplateCategory, type PlatformTemplateCategory,
} from "../api/platformTemplates";
import { FormsIcon } from "../components/icons";
import { useLibraryTabs } from "../components/templates/libraryTabs";

type CategoryAction = { trigger?: HTMLElement | null } & (
  | { kind: "create" }
  | { kind: "edit"; category: PlatformTemplateCategory }
  | { kind: "delete"; category: PlatformTemplateCategory }
  | { kind: "move"; category: PlatformTemplateCategory; direction: "Up" | "Down" });

interface CategoryReading { category: PlatformTemplateCategory; order?: number }

const noFilters = [] as const;

export function PlatformTemplateCategoriesPage() {
  const { t } = useTranslation(["formsLibrary", "common"]);
  const client = useQueryClient();
  const format = useFormat();
  const { phone } = useAppChrome();
  const narrow = useMediaQuery("(max-width: 1279px)", { ignorePrint: true });
  const [action, setAction] = useState<CategoryAction | null>(null);
  const { filters, query, pagination, result, paginationProps } = usePagedQuery({
    filterKeys: noFilters, toQuery: ({ page, pageSize, search }) => ({ page, pageSize, search }),
    queryKey: platformTemplateCategoriesQueryKey, queryFn: fetchPlatformTemplateCategories, meta: { silent: true, blocksView: true },
  });
  const rows = result.data?.items ?? [];
  const sync = (notice: string) => {
    toastSuccess(notice);
    return client.invalidateQueries({ queryKey: platformTemplatesQueryRoot });
  };
  // Borrada, o renombrada fuera de lo buscado, su fila ya no está: con la lista releída, el foco va a la que quedó en su lugar.
  const changed = useRef<{ id: string; index: number } | null>(null);
  useEffect(() => {
    if (!changed.current || action || result.isFetching) return;
    const { id, index } = changed.current;
    changed.current = null;
    if (document.activeElement === document.body) focusIdentity(id, index);
  }, [action, result.isFetching]);
  const saved = (category: PlatformTemplateCategory | undefined, notice: string) => {
    if (category) changed.current = { id: category.id, index: rows.findIndex(({ id }) => id === category.id) };
    return sync(notice);
  };
  const { selection, open, close } = useQuickDetail(JSON.stringify(["form-template-categories", query]), result.isFetching);
  const visible = rows.some(({ id }) => id === selection?.id);
  if (selection && !visible) close();
  const searching = Boolean(query.search || pagination.search);
  // El lugar en la lista entera: una búsqueda no lo dice, y ahí tampoco se cambia el orden.
  const orderOf = (page: typeof result.data, id: string) => !page || searching ? undefined
    : (page.page - 1) * page.pageSize + page.items.findIndex((item) => item.id === id) + 1;
  const readCategory = async (id: string, signal: AbortSignal): Promise<CategoryReading | undefined> => {
    const page = await fetchPlatformTemplateCategories(query, signal);
    const category = page.items.find((item) => item.id === id);
    return category && { category, order: orderOf(page, id) };
  };
  const usage = ({ templateCount }: PlatformTemplateCategory) => templateCount
    ? t("formsLibrary:total", countOf(format, templateCount)) : t("formsLibrary:withoutTemplates");
  const show = (category: PlatformTemplateCategory, trigger: HTMLElement | null) => open(category.id, trigger, rows.indexOf(category));
  const identity = (category: PlatformTemplateCategory) => {
    const order = orderOf(result.data, category.id);
    return <CompactIdentity id={category.id} title={category.name} onOpen={(trigger) => show(category, trigger)}
      leading={<span aria-hidden="true" className="inline-flex size-8 shrink-0 items-center justify-center rounded-[0.5rem] bg-[var(--marca-t)] text-[var(--marca-tx)]">
        {order === undefined ? <FormsIcon className="size-4" /> : format.formatInteger(order)}
      </span>} />;
  };
  const actions = (category: PlatformTemplateCategory) => {
    const { name } = category;
    const unsearched = searching ? t("formsLibrary:clearSearchToMove") : undefined;
    const first = result.data?.hasPrevious === false && rows[0]?.id === category.id;
    const last = result.data?.hasNext === false && rows.at(-1)?.id === category.id;
    return <RowActions label={t("formsLibrary:catalogActions", { name })} title={name} actions={[
      { label: t("common:actions.viewDetail"), accessibleName: t("common:actions.viewDetail"), icon: Eye, onSelect: (trigger) => show(category, trigger) },
      { label: t("formsLibrary:categoryMenu.edit"), accessibleName: t("formsLibrary:editCategory", { name }), icon: PencilIcon,
        onSelect: (trigger) => setAction({ kind: "edit", category, trigger }) },
      { label: t("formsLibrary:categoryMenu.up"), accessibleName: t("formsLibrary:moveUp", { name }), icon: ArrowUp,
        disabledReason: unsearched ?? (first ? t("formsLibrary:atStart") : undefined),
        onSelect: (trigger) => setAction({ kind: "move", direction: "Up", category, trigger }) },
      { label: t("formsLibrary:categoryMenu.down"), accessibleName: t("formsLibrary:moveDown", { name }), icon: ArrowDown,
        disabledReason: unsearched ?? (last ? t("formsLibrary:atEnd") : undefined),
        onSelect: (trigger) => setAction({ kind: "move", direction: "Down", category, trigger }) },
      { label: t("formsLibrary:categoryMenu.delete"), accessibleName: t("formsLibrary:deleteNamed", { name }), icon: TrashIcon, destructive: true,
        disabledReason: category.templateCount > 0 ? t("formsLibrary:categoryInUse") : undefined,
        onSelect: (trigger) => setAction({ kind: "delete", category, trigger }) },
    ]} />;
  };
  const columns: Column<PlatformTemplateCategory>[] = [
    { id: "name", header: t("formsLibrary:category"), type: "custom", mobile: "primary", cell: identity },
    { id: "templates", header: t("formsLibrary:categoryUse"), type: "custom", cell: usage },
    { id: "actions", header: t("formsLibrary:actions"), type: "actions", cell: actions },
  ];
  const create = <Button type="button" variant="outline" className="min-h-11 shrink-0 bg-[var(--superficie)] px-3 text-[var(--marca-tx)] max-md:px-2 max-md:text-xs"
    onClick={() => setAction({ kind: "create" })}>{!phone ? <Plus aria-hidden="true" className="size-3.5" /> : null}{t("formsLibrary:newCategory")}</Button>;
  const title = t("formsLibrary:categories");
  const tabs = useLibraryTabs("categories", <Surface className="overflow-hidden rounded-2xl max-md:mx-3 max-md:mt-3">
    <FilterBar label={title} screen={title} phoneTools="inline" className="rounded-none border-0 md:p-4" filters={[]}
      searchLabel={t("formsLibrary:categorySearch")} searchValue={pagination.search ?? ""} onSearchChange={pagination.setSearch}
      clearLabel={t("common:actions.clear")} onClear={filters.clear} />
    <DataTable preferList={narrow} columns={columns} rows={rows} rowKey={(row) => row.id} isLoading={result.isPending} isFetching={result.isFetching}
      openRowKey={selection?.id ?? null}
      mobileRow={(row) => <CompactPhoneRow identity={identity(row)} summary={usage(row)} trailing={actions(row)} />}
      error={result.error ? t("formsLibrary:categoryLoadError") : undefined} errorDescription={result.error ? apiErrorMessage(result.error, t) : undefined}
      failure={result.error} onRetry={() => void result.refetch()} emptyTitle={t(searching ? "formsLibrary:noCategoryMatches" : "formsLibrary:categoryEmpty")} />
    {paginationProps && paginationProps.totalCount > 0 ? <Pagination {...paginationProps} /> : null}
  </Surface>);
  return <>
    <Page title={title} summary={t("formsLibrary:official")} phoneBody="gray" cover={{ leading: <FormsIcon className="size-5" />, phoneAction: create }}
      actions={phone ? undefined : create} tabs={tabs} />
    {/* Una categoría no tiene lectura propia: la consulta vuelve a leer su página de la lista. */}
    {selection && visible ? <QuickDetail<CategoryReading> selection={selection} onClose={close} title={t("formsLibrary:categoryDetail")}
      queryKey={platformTemplateCategoriesQueryKey(query)} matches={({ category }) => category.id === selection.id}
      load={(signal) => readCategory(selection.id, signal)}
      onMissing={() => client.invalidateQueries({ queryKey: platformTemplatesQueryRoot })}>
      {({ category, order }) => <DetailGrid layout="summary" items={[
        { key: "name", label: t("formsLibrary:category"), value: category.name },
        ...(order === undefined ? [] : [{ key: "order", label: t("formsLibrary:order"), value: format.formatInteger(order) }]),
        { key: "templates", label: t("formsLibrary:categoryTemplates"), value: format.formatInteger(category.templateCount) },
      ]} />}
    </QuickDetail> : null}
    {action?.kind === "create" || action?.kind === "edit" ? <CategoryForm category={action.kind === "edit" ? action.category : undefined}
      returnFocusTo={action.trigger} onClose={() => setAction(null)} onSaved={() => saved(action.kind === "edit" ? action.category : undefined, t("formsLibrary:categorySaved"))} /> : null}
    {action?.kind === "move" || action?.kind === "delete" ? <CategoryConfirmation action={action}
      onClose={() => setAction(null)} onSaved={() => saved(action.category, t(action.kind === "move" ? "formsLibrary:categoryMoved" : "formsLibrary:categoryDeleted"))} /> : null}
  </>;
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
  useRecentAuthenticationPurpose(t(`formsLibrary:reauth.${del ? "deleteCategory" : action.direction === "Up" ? "moveUp" : "moveDown"}`, { name: category.name }));
  return <ReasonDialog title={title} returnFocusTo={action.trigger} description={t(del ? "formsLibrary:deleteReason" : "formsLibrary:moveReason")}
    confirmLabel={del ? t("formsLibrary:deleteNamed", { name: category.name }) : t("common:actions.save")} pendingLabel={t(del ? "formsLibrary:deleting" : "formsLibrary:changingOrder")}
    queryRoot={platformTemplatesQueryRoot} onClose={onClose} destructive={del}
    stateConflictCodes={["Forms.TemplateCategory.InUse", "Forms.TemplateCategory.MoveOutOfRange"]}
    mutationFn={async ({ reason }) => {
      const body = { version: category.version, reason };
      if (action.kind === "delete") await deletePlatformTemplateCategory(category.id, body);
      else await movePlatformTemplateCategory(category.id, { ...body, direction: action.direction });
    }} onSuccess={onSaved} />;
}

function CategoryForm({ category, returnFocusTo, onClose, onSaved }: {
  category?: PlatformTemplateCategory;
  returnFocusTo?: HTMLElement | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const { t } = useTranslation(["formsLibrary", "common"]);
  const form = useId();
  const restoreFocus = useRestoreFocusOnClose(true, returnFocusTo);
  const [name, setName] = useState(category?.name ?? "");
  const [reason, setReason] = useState("");
  const [attempted, setAttempted] = useState(false);
  const failure = useDialogFailure(onClose, platformTemplatesQueryRoot);
  const title = category ? t("formsLibrary:editCategory", { name: category.name }) : t("formsLibrary:newCategory");
  useRecentAuthenticationPurpose(category ? t("formsLibrary:reauth.editCategory", { name: category.name }) : t("formsLibrary:reauth.newCategory"));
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
    <DialogContent aria-describedby={undefined} onCloseAutoFocus={restoreFocus}>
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
