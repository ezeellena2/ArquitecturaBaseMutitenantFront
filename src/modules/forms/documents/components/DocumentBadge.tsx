import type { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { recordScopeKey } from "../../lib/recordFilters";
import { documentsQueryKey, fetchDocumentFacets, openDocumentStates } from "../api";

export function DocumentBadge({ children }: { children: (count: number) => ReactNode }) {
  const { data: me } = useCurrentUser();
  const query = useQuery({
    queryKey: [...documentsQueryKey(recordScopeKey(me)), "open-count"],
    queryFn: ({ signal }) => fetchDocumentFacets({ states: openDocumentStates }, signal),
    enabled: me?.access === "business" && me.features.includes("forms")
      && me.effectivePermissions.organization.includes("formrecords.read"),
    meta: { silent: true },
  });
  const count = query.isError ? 0 : query.data?.total ?? 0;
  return count > 0 ? children(count) : null;
}
