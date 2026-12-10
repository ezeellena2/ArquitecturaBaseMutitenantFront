import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { Picker, type PickerOption } from "@/shared/ui/Picker";
import { activeCatalogItemOptions, catalogItemsQueryKey, fetchCatalogItems } from "../../api/catalogs";
import type { FormQuestionDraft } from "../../lib/formDraft";
import { choiceReferenceId } from "../../lib/formDraftLogic";

interface Props {
  readonly id?: string;
  readonly label?: string;
  readonly source: FormQuestionDraft;
  readonly values: readonly string[];
  readonly multiple: boolean;
  readonly disabled?: boolean;
  readonly "aria-invalid"?: boolean;
  readonly "aria-describedby"?: string;
  readonly onChange: (values: string[]) => void;
}

export function LogicChoicePicker(props: Props) {
  const { t } = useTranslation("forms");
  const format = useFormat();
  const [open, setOpen] = useState(false);
  const { source, values, disabled, multiple, onChange } = props;
  const catalogId = source.catalogId ?? "";
  const remote = useResourceOptions(activeCatalogItemOptions(catalogId), Boolean(catalogId) && open && !disabled);
  const known = new Map(remote.knownItems.map((item) => [item.id, item.text]));
  const missingSelected = values.filter((value) => !known.has(value));
  const selectedQuery = { ids: [...missingSelected].sort(), pageSize: 20 as const };
  const selected = useQuery({
    queryKey: catalogItemsQueryKey(catalogId, selectedQuery),
    queryFn: ({ signal }) => fetchCatalogItems(catalogId, selectedQuery, signal),
    enabled: Boolean(catalogId) && missingSelected.length > 0,
    meta: { silent: true },
  });
  for (const item of selected.data?.items ?? []) known.set(item.id, item.text);
  const options: PickerOption[] = source.kind === "YesNo"
    ? [true, false].map((answer) => ({ value: String(answer), label: format.formatBoolean(answer) }))
    : catalogId
      ? remote.items.map((item) => ({ value: item.id, label: item.text }))
      : source.options.map((item) => ({ value: choiceReferenceId(item), label: item.label }));
  const selectedOptions = values.flatMap((value): PickerOption[] => {
    if (options.some((option) => option.value === value)) return [];
    const knownLabel = known.get(value);
    return [{ value, label: knownLabel ?? (selected.isFetching
      ? t("formEditor.logic.loadingOption") : t("formEditor.logic.missingOption")) }];
  });
  const common = {
    id: props.id, label: props.label, disabled, options, selectedOptions,
    "aria-invalid": props["aria-invalid"],
    "aria-describedby": props["aria-describedby"],
    remote: catalogId ? remote.remote : undefined,
    onOpenChange: setOpen,
  };
  return multiple
    ? <Picker {...common} multiple value={values} onChange={onChange} />
    : <Picker {...common} value={values[0] ?? null} onChange={(value) => onChange([value])} />;
}
