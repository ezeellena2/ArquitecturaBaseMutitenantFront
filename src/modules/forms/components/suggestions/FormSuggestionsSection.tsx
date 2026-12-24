import { useMutation } from "@tanstack/react-query";
import { History, ListTree, MessageSquare, Sparkles } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ApiError } from "@/shared/api/ApiError";
import { createRequestUuid } from "@/shared/api/requestUuid";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { validationConstraints } from "@/shared/api/generated/validation";
import type { MeResponse } from "@/shared/api/types";
import { useFormat } from "@/shared/format/useFormat";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Avatar } from "@/shared/ui/Avatar";
import { Button } from "@/shared/ui/button";
import { EmptyState } from "@/shared/ui/EmptyState";
import { FormError } from "@/shared/ui/FormError";
import { PencilIcon, TrashIcon } from "@/shared/ui/icons";
import { Page } from "@/shared/ui/Page";
import { RowActions } from "@/shared/ui/RowActions";
import { Section } from "@/shared/ui/Section";
import { SidePanel } from "@/shared/ui/SidePanel";
import { Surface } from "@/shared/ui/Surface";
import { toastSuccess } from "@/shared/ui/sonner";
import { type FormSuggestion, type FormSuggestionDestination, type FormSuggestions, updateFormSuggestions } from "../../api/suggestions";
import { useFormBand } from "../../hooks/useFormBand";
import { useOpenItemFocus } from "../../hooks/useOpenItemFocus";
import { createFormTabs, formTabPath } from "../../lib/formTabs";
import { prepareRuleConditions } from "../../lib/rules";
import { canManageFormRules, canReadFormRecords, canReadForms, formsPath, formSuggestionsPath } from "../../registration";
import { FormSuggestionEditor } from "./FormSuggestionEditor";
import { FormSuggestionsHistory } from "./FormSuggestionsHistory";

const limit = validationConstraints.FormSuggestionsHttpRequest.suggestions.maxItems;
const fromRead = (read: FormSuggestions) => ({ suggestions: read.suggestions });

export function FormSuggestionsSection({ id, me, data, recordCount, reload }: {
  id: string; me: MeResponse; data: FormSuggestions; recordCount?: number | null; reload: () => Promise<FormSuggestions | undefined>;
}) {
  const { t } = useTranslation(["forms", "errors", "common"]);
  const { phone } = useAppChrome();
  const format = useFormat();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [chosen, setChosen] = useState<ReadonlyMap<string, FormSuggestionDestination>>(new Map());
  const [invalid, setInvalid] = useState<{ index: number; incomplete: boolean; conditions: number[] }>();
  const editor = useEditForm({ read: { ...data, version: data.revision }, toValues: fromRead });
  const suggestions = editor.form.watch("suggestions");
  const dirty = editor.form.formState.isDirty;
  const assistant = me.features.includes("assistant");
  const appOnly = data.source.appOnly;
  const appOnlyReason = appOnly ? t("forms:formEditor.fields.offerAppOnly") : undefined;
  const selectedId = params.get("idea");
  const history = params.get("historial") === "1";
  const selected = suggestions.find((suggestion) => suggestion.id === selectedId);
  const editorRef = useOpenItemFocus(selected?.id, selected ? suggestions.indexOf(selected) : 0);
  const band = useFormBand(id, me, data.source.hasPublishedVersion === true);
  const select = (id?: string) => setParams(id ? { idea: id } : {}, { replace: true });
  const save = useMutation({ mutationFn: (items: FormSuggestion[]) => updateFormSuggestions(id, { suggestions: items, revision: editor.version }),
    meta: { handlesError: true } });
  const edit = useEditPage({ isDirty: dirty, error: save.error,
    onSeeNew: () => { void reload().then((read) => {
      if (read) { editor.resetTo({ ...read, version: read.revision }); save.reset(); select(); setInvalid(undefined); }
    }); }, onContinueEditing: save.reset,
    errorMessage: (error) => !error || (error instanceof ApiError && Object.keys(error.errors ?? {}).length) ? null : apiErrorMessage(error, t),
  });
  const update = (items: FormSuggestion[]) => {
    editor.form.setValue("suggestions", items, { shouldDirty: true });
    save.reset(); setInvalid(undefined);
  };
  const replace = (next: FormSuggestion) => update(suggestions.map((item) => item.id === next.id ? next : item));
  const add = () => {
    const item: FormSuggestion = { id: createRequestUuid(), destinationId: "", mode: assistant ? "Assistant" : "Always", conditions: [], mappings: [] };
    update([...suggestions, item]); select(item.id);
  };
  const persist = () => {
    const questionMap = new Map(data.source.questions.map((item) => [item.fieldId, item]));
    const prepared: FormSuggestion[] = [];
    for (const [index, item] of suggestions.entries()) {
      const destination = data.selectedDestinations.find(({ id }) => id === item.destinationId);
      // Una sugerencia inactiva se puede conservar o quitar. Sus condiciones se revisan si se cambia el destino.
      if (destination && destination.state !== "Available") { prepared.push(item); continue; }
      const incomplete = !item.destinationId || item.mappings.some((mapping) => !mapping.fromFieldId || !mapping.toFieldId);
      const { conditions, invalid: invalidConditions } = prepareRuleConditions(item.conditions, questionMap);
      if (incomplete || invalidConditions.length) {
        setInvalid({ index, incomplete, conditions: invalidConditions }); select(item.id); return;
      }
      prepared.push({ ...item, conditions });
    }
    save.mutate(prepared, {
      onSuccess: ({ revision }) => {
        editor.resetTo({ ...data, suggestions: prepared, revision, version: revision });
        setInvalid(undefined); select();
        toastSuccess(t("forms:suggestions.saved"));
        void reload();
      },
      onError: (error) => {
        const key = Object.keys(error instanceof ApiError ? error.errors ?? {} : {}).find((key) => /^suggestions(?:\[|\.)(\d+)/iu.test(key));
        const index = key?.match(/^suggestions(?:\[|\.)(\d+)/iu)?.[1];
        if (index !== undefined && suggestions[Number(index)]) select(suggestions[Number(index)].id);
      },
    });
  };
  const title = t("forms:suggestions.title");
  const historyTitle = t("forms:suggestions.historyTitle");
  const ownBack = { to: formSuggestionsPath(id), label: t("forms:form.tabs.suggestions") };
  const listBack = { to: formsPath, label: t("forms:form.backToList") };
  const destinationOf = (item: FormSuggestion) => data.selectedDestinations.find(({ id }) => id === item.destinationId) ?? chosen.get(item.destinationId);
  const nameOf = (item: FormSuggestion) => destinationOf(item)?.name || t("forms:suggestions.unnamed");
  const editSuggestion = (item: FormSuggestion, index: number) => {
    const failure = save.error instanceof ApiError ? Object.entries(save.error.errors ?? {}).find(([path]) =>
      path.startsWith(`suggestions[${index}]`) || path.startsWith(`suggestions.${index}.`))?.[1]?.[0] : undefined;
    return <FormSuggestionEditor key={item.id} id={id} scope={me.activeTenantId ?? null} data={data} suggestion={item} assistant={assistant}
      disabled={save.isPending || appOnly} error={failure ?? (invalid?.index === index && invalid.incomplete ? t("forms:suggestions.incomplete") : undefined)}
      errors={invalid?.index === index ? Object.fromEntries(invalid.conditions.map((condition) => [condition, t("forms:rules.issues.invalidCondition")])) : {}}
      onChange={replace} onDestination={(destination) => setChosen((current) => new Map(current).set(destination.id, destination))} />;
  };
  const saveButton = <Button type="button" disabled={!dirty} disabledReason={appOnlyReason} pending={save.isPending}
    onClick={persist}>{t("forms:suggestions.save")}</Button>;
  if (phone && history) return <Page title={historyTitle} backTo={ownBack}><FormSuggestionsHistory id={id} />{edit.leaveDialog}</Page>;
  const footer = (to: string) => <>
    <Button variant="outline" asChild><Link to={to} replace={to === ownBack.to}>{t("common:actions.back")}</Link></Button>{saveButton}
  </>;
  if (selected) {
    const fields = <div ref={editorRef} tabIndex={-1} className="outline-none">{editSuggestion(selected, suggestions.indexOf(selected))}</div>;
    return <Page title={nameOf(selected)} backTo={ownBack} cover={phone ? undefined : { leading: <Sparkles className="size-5" /> }}
      summary={phone ? undefined : data.source.name} phoneSubtitle={data.source.name}
      footerActions actions={phone ? saveButton : footer(ownBack.to)} banner={edit.banner}>
      {phone ? <>{edit.formError}{fields}</> : <div className="flex flex-col gap-3.5">
        {edit.formError}
        <Surface className="rounded-2xl p-5">{fields}</Surface>
      </div>}
      {edit.leaveDialog}
    </Page>;
  }
  const row = (item: FormSuggestion) => {
    const name = nameOf(item);
    const mode = assistant ? item.mode : "Always";
    const Icon = mode === "Assistant" ? Sparkles : MessageSquare;
    const destination = data.selectedDestinations.find(({ id }) => id === item.destinationId);
    return <li key={item.id} className="flex min-h-15 items-center gap-3 border-b border-[var(--borde)] py-2 pr-2 pl-3 last:border-b-0 md:pl-5">
      <Avatar initials="" size="medium" className="bg-[var(--marca-t)] text-[var(--marca-tx)]" icon={<Icon className="size-4.5" aria-hidden="true" />} />
      <div className="min-w-0 flex-1 text-sm">
        <h3 className="font-semibold wrap-anywhere">{appOnly ? name : <button type="button" data-detail-id={item.id} disabled={save.isPending} onClick={() => select(item.id)}
          className="min-h-6 rounded-md text-left max-md:min-h-11 hover:underline focus-visible:outline-2 focus-visible:outline-[var(--foco)]">{name}</button>}</h3>
        <p className="text-[0.8125rem] text-[var(--t2)]">{t(`forms:suggestions.modes.${mode}.label`)}</p>
        {destination && destination.state !== "Available"
          ? <p className="text-[0.8125rem] text-[var(--t2)]">{t(`forms:suggestions.destinationState.${destination.state}`)}</p> : null}
      </div>
      <RowActions label={t("forms:form.moreActions", { name })} title={name} pending={save.isPending} actions={[
        { label: t("forms:rules.menu.edit"), accessibleName: t("forms:rules.menu.edit"), icon: PencilIcon, disabledReason: appOnlyReason, onSelect: () => select(item.id) },
        { label: t("forms:rules.menu.remove"), accessibleName: t("forms:rules.menu.remove"), icon: TrashIcon, destructive: true, disabledReason: appOnlyReason,
          onSelect: () => update(suggestions.filter(({ id }) => id !== item.id)) },
      ]} />
    </li>;
  };
  // V4B-Oferta, «Después de responder»: una tarjeta con ícono por sugerencia y «Volver» y «Guardar sugerencias» en el pie.
  const list = <div className="flex flex-col gap-3.5 max-md:m-3">
    {edit.formError}
    {save.error instanceof ApiError && save.error.errors?.suggestions?.[0] ? <FormError message={save.error.errors.suggestions[0]} /> : null}
    <Section title={title} headingIcon={<ListTree className="size-4" />} help={appOnlyReason ?? t("forms:suggestions.help")}
      action={{ label: t("forms:suggestions.add"), disabled: save.isPending, onClick: add, disabledReason: appOnlyReason ?? (suggestions.length >= limit
        ? t("forms:suggestions.limit", { n: format.formatInteger(limit) }) : undefined) }}>
      {suggestions.length === 0 ? <EmptyState framed={false} title={t("forms:suggestions.empty")} /> : <ul className="m-0 list-none p-0">{suggestions.map(row)}</ul>}
    </Section>
    <SidePanel open={history} label={historyTitle} title={historyTitle} onClose={() => setParams({}, { replace: true })}>
      {history ? <FormSuggestionsHistory id={id} /> : null}
    </SidePanel>
  </div>;
  return <>
    <Page title={data.source.name} backTo={listBack} phoneBody="gray" cover={band.cover} summary={band.summary}
      footerActions actions={footer(formsPath)} banner={edit.banner}
      moreActions={{ label: t("forms:form.moreActions", { name: data.source.name }), items: [
        { label: t("forms:rules.history"), icon: History, disabledReason: editor.version > 0 ? undefined : t("forms:suggestions.noHistory"),
          onSelect: () => setParams({ historial: "1" }, { replace: true }) },
      ] }}
      tabs={createFormTabs(t, "suggestions", (tab) => { if (tab !== "suggestions") void navigate(formTabPath(id, tab)); }, { suggestions: list }, {
        canReadForms: canReadForms(me), canReadRecords: canReadFormRecords(me), canManageRules: canManageFormRules(me),
        canManageSuggestions: true, hasPublishedVersion: data.source.hasPublishedVersion === true, recordCount,
      })} />
    {edit.leaveDialog}
  </>;
}
