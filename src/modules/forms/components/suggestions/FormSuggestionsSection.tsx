import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router";
import { ApiError } from "@/shared/api/ApiError";
import { createRequestUuid } from "@/shared/api/requestUuid";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { validationConstraints } from "@/shared/api/generated/validation";
import type { MeResponse } from "@/shared/api/types";
import { useFormat } from "@/shared/format/useFormat";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/FormError";
import { IconButton } from "@/shared/ui/IconButton";
import { PencilIcon, TrashIcon } from "@/shared/ui/icons";
import { Page } from "@/shared/ui/Page";
import { Section, SectionFields } from "@/shared/ui/Section";
import { SidePanel } from "@/shared/ui/SidePanel";
import { toastSuccess } from "@/shared/ui/sonner";
import { type FormSuggestion, type FormSuggestionDestination, type FormSuggestions, updateFormSuggestions } from "../../api/suggestions";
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
  if (phone && selected) return <Page title={nameOf(selected)} backTo={ownBack} actions={saveButton} banner={edit.banner}>
    {edit.formError}{editSuggestion(selected, suggestions.indexOf(selected))}{edit.leaveDialog}
  </Page>;
  const list = <Section title={title} help={appOnlyReason ?? t("forms:suggestions.help")}>
    <SectionFields className="flex flex-col gap-3">
      {edit.formError}
      {save.error instanceof ApiError && save.error.errors?.suggestions?.[0] ? <FormError message={save.error.errors.suggestions[0]} /> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={save.isPending} disabledReason={appOnlyReason ?? (suggestions.length >= limit
          ? t("forms:suggestions.limit", { n: format.formatInteger(limit) }) : undefined)} onClick={add}>{t("forms:suggestions.add")}</Button>
        <Button type="button" variant="outline" disabledReason={editor.version > 0 ? undefined : t("forms:suggestions.noHistory")}
          onClick={() => setParams({ historial: "1" }, { replace: true })}>{t("forms:rules.history")}</Button>
      </div>
      {suggestions.length === 0 ? <p>{t("forms:suggestions.empty")}</p> : null}
      {suggestions.map((item, index) => {
        const n = format.formatInteger(index + 1);
        const destination = data.selectedDestinations.find(({ id }) => id === item.destinationId);
        return <section key={item.id} className="flex flex-col gap-2 rounded-lg border border-[var(--borde)] p-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">{nameOf(item)}</h3>
            <div className="flex items-center gap-1">
              <IconButton label={t("forms:suggestions.edit", { n })} aria-expanded={item.id === selectedId} disabled={appOnly || save.isPending}
                onClick={() => select(item.id === selectedId ? undefined : item.id)}><PencilIcon /></IconButton>
              <IconButton label={t("forms:suggestions.remove", { n })} disabled={appOnly || save.isPending}
                onClick={() => { update(suggestions.filter(({ id }) => id !== item.id)); select(); }}><TrashIcon /></IconButton>
            </div>
          </div>
          {item.id === selectedId ? editSuggestion(item, index) : <p className="text-sm text-[var(--t2)]">
            {t(`forms:suggestions.modes.${assistant ? item.mode : "Always"}.label`)}
          </p>}
          {destination && destination.state !== "Available" && item.id !== selectedId
            ? <p className="text-sm text-[var(--t2)]">{t(`forms:suggestions.destinationState.${destination.state}`)}</p> : null}
        </section>;
      })}
      <SidePanel open={history} label={historyTitle} title={historyTitle} onClose={() => setParams({}, { replace: true })}>
        {history ? <FormSuggestionsHistory id={id} /> : null}
      </SidePanel>
    </SectionFields>
  </Section>;
  return <>
    <Page title={data.source.name} backTo={listBack} actions={saveButton} banner={edit.banner}
      tabs={createFormTabs(t, "suggestions", (tab) => { if (tab !== "suggestions") void navigate(formTabPath(id, tab)); }, { suggestions: list }, {
        canReadForms: canReadForms(me), canReadRecords: canReadFormRecords(me), canManageRules: canManageFormRules(me),
        canManageSuggestions: true, hasPublishedVersion: data.source.hasPublishedVersion === true, recordCount,
      })} />
    {edit.leaveDialog}
  </>;
}
