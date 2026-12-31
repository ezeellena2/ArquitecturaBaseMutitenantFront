/** Cada título compartido tiene su propia consulta efímera. El borrador permanece en el alta. */
import { useQuery } from "@tanstack/react-query";
import { useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { sessionSignal } from "@/auth/sessionScope";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { useDebouncedValue } from "@/shared/hooks/useDebouncedValue";
import { Button } from "@/shared/ui/button";
import { Dialog } from "@/shared/ui/dialog";
import { Section, SectionFields } from "@/shared/ui/Section";
import { Spinner } from "@/shared/ui/Spinner";
import { requestAccess } from "../access";
import { helpdeskQueryRoot, requestTitleLimit } from "../api/helpdesk";
import { findSimilar } from "../api/similar";
import { RequestStatus } from "./RequestLabels";
import { SimilarRequestDialog } from "./SimilarRequestDialog";

interface SuggestionSource { title: string; focusTitle: () => void }

export function SimilarRequests({ title, shared, focusTitle }: SuggestionSource & { shared: boolean }) {
  const { data: me } = useCurrentUser();
  const value = shared ? title.trim() : "";
  const [session] = useState(sessionSignal);
  const term = useDebouncedValue(value);
  if (session.aborted || !me?.activeTenantId || requestAccess(me) !== "allowed" || !value || term !== value
    || term.length < 3 || term.length > requestTitleLimit) return null;
  return <Matches key={JSON.stringify([me.id, me.activeTenantId, term])} title={term} session={session} focusTitle={focusTitle} />;
}

function Matches({ title, session, focusTitle }: SuggestionSource & { session: AbortSignal }) {
  const { t } = useTranslation("helpdeskNew");
  const instance = useId();
  const [selected, setSelected] = useState<string>();
  const [removed, setRemoved] = useState<string[]>([]);
  const opener = useRef<HTMLButtonElement | null>(null);
  const query = useQuery({
    queryKey: [...helpdeskQueryRoot, "similar", instance],
    queryFn: ({ signal }) => findSimilar(title, AbortSignal.any([signal, session])),
    gcTime: 0, staleTime: Infinity, retry: false, meta: { silent: true, refreshesScreenOnForbidden: true },
  });
  if (session.aborted) return null;
  const items = query.isSuccess ? query.data.items.filter(item =>
    !removed.includes(item.id) && (item.status === "Received" || item.status === "InProgress")) : [];
  const close = () => setSelected(undefined);
  return <>
    {(query.isPending || items.length > 0) && <Section title={t("similar.heading")}>
      <SectionFields className="grid gap-2">
        {query.isPending && <Spinner />}
        {items.map(item => <div key={item.id} className="flex min-w-0 items-center gap-2 max-md:flex-wrap max-md:gap-y-0">
          {item.number && <span className="text-xs text-[var(--t2)]">{item.number}</span>}
          <Button type="button" variant="link" aria-haspopup="dialog"
            className="min-w-0 justify-start text-left wrap-anywhere whitespace-normal max-md:order-last max-md:min-h-11 max-md:w-full md:flex-1"
            onClick={event => { opener.current = event.currentTarget; setSelected(item.id); }}>{item.title}</Button>
          <RequestStatus status={item.status} />
        </div>)}
      </SectionFields>
    </Section>}
    <Dialog open={!!selected} onOpenChange={open => { if (!open) close(); }}>
      {selected && <SimilarRequestDialog id={selected} session={session} close={close}
        returnFocus={() => opener.current?.isConnected ? opener.current.focus() : focusTitle()}
        retire={() => setRemoved(previous => previous.includes(selected) ? previous : [...previous, selected])} />}
    </Dialog>
  </>;
}
