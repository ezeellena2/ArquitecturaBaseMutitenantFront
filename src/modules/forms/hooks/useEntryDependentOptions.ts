import { useQueries } from "@tanstack/react-query";
import { ApiError } from "@/shared/api/ApiError";
import { formEntryOptionSource, type FormEntryOptionSource } from "../api/entry";
import type { FormEntryOption, FormEntryQuestion } from "../api/types";
import { selectedEntryOptions, type EntryValue, type EntryValues } from "../lib/recordForm";

interface DependentSummary {
  readonly total?: number;
  readonly single?: FormEntryOption;
  readonly missingData?: string;
}

export type EntryDependentSummaries = ReadonlyMap<string, DependentSummary>;

interface DependentRequest {
  readonly question: FormEntryQuestion;
  readonly sourceFieldId: string;
  readonly dependsOn: string;
}

/** Revalida el origen al aplicar una respuesta que pudo llegar después de otro cambio. */
export function applyEntryDependentDefaults(
  defaults: readonly (DependentRequest & { single: FormEntryOption })[],
  projection: { visible: ReadonlySet<string>; values: EntryValues },
  values: EntryValues,
): EntryValues {
  const additions: Record<string, EntryValue> = {};
  for (const { question, sourceFieldId, dependsOn, single } of defaults) {
    const { fieldId, type } = question;
    if (projection.visible.has(fieldId) && values[fieldId] === undefined
      && selectedEntryOptions(projection.values[sourceFieldId])[0]?.id === dependsOn) {
      additions[fieldId] = type === "MultiChoice" ? [single] : single;
    }
  }
  return Object.keys(additions).length ? { ...values, ...additions } : values;
}

async function fetchSummary(source: FormEntryOptionSource, { question, dependsOn }: DependentRequest, signal: AbortSignal): Promise<DependentSummary> {
  try {
    const { totalCount, items } = await source.fetch(question.fieldId, { page: 1, pageSize: 1, dependsOn }, signal);
    return { total: totalCount, single: totalCount === 1 ? items[0] : undefined };
  } catch (error) {
    if (error instanceof ApiError && error.code === "Forms.Offer.RecipientDataMissing" && typeof error.problem.dataName === "string") {
      return { missingData: error.problem.dataName };
    }
    throw error;
  }
}

/** El resumen se lee con el origen visible y elegido. Las páginas del Picker siguen bajo su propia consulta. */
export function useEntryDependentOptions(formId: string, versionId: string, shown: readonly FormEntryQuestion[], values: EntryValues,
  source = formEntryOptionSource(formId, versionId),
) {
  const requests = shown.flatMap((question): DependentRequest[] => {
    const sourceFieldId = question.dependsOnFieldId;
    const dependsOn = sourceFieldId && selectedEntryOptions(values[sourceFieldId])[0]?.id;
    return sourceFieldId && dependsOn ? [{ question, sourceFieldId, dependsOn }] : [];
  });
  const queries = useQueries({ queries: requests.map((request) => ({
    queryKey: [...source.queryKeyRoot, "dependent-summary", request.question.fieldId, request.dependsOn],
    queryFn: ({ signal }: { signal: AbortSignal }) => fetchSummary(source, request, signal),
    meta: { silent: true, handlesRateLimit: true },
  })) });
  const summaries = new Map<string, DependentSummary>();
  const defaults = requests.flatMap((request, index) => {
    const { fieldId } = request.question;
    const result = queries[index];
    if (!result.isSuccess) return [];
    const { single } = result.data;
    summaries.set(fieldId, result.data);
    return single && values[fieldId] === undefined ? [{ ...request, single }] : [];
  });
  return {
    summaries,
    defaults,
    absent: [...summaries.values()].find(({ missingData }) => missingData)?.missingData,
    pending: defaults.length > 0 || queries.some(({ isPending }) => isPending),
    failed: queries.some(({ isError }) => isError),
    retry: () => { for (const result of queries) if (result.isError) void result.refetch(); },
  };
}
