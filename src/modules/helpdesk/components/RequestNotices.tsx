/** El silencio pertenece a un participante. La lectura general de un pedido no habilita esta elección. */
import { useQuery } from "@tanstack/react-query";
import { Bell, SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { sessionSignal } from "@/auth/sessionScope";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { ApiError } from "@/shared/api/ApiError";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import type { MeResponse } from "@/shared/api/types";
import { useRetryAfterOf } from "@/shared/api/useRetryAfterCountdown";
import { parseUtcInstant } from "@/shared/time/parseUtcInstant";
import { isPast, now } from "@/shared/time/serverClock";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/FormError";
import { Section, SectionFields } from "@/shared/ui/Section";
import { requestAccess } from "../access";
import { fetchNoticePreferences, noticePreferencesRoot } from "../api/noticePreferences";
import type { HelpdeskRequestStatus } from "../api/types";
import { RequestNoticesDialog } from "./RequestNoticesDialog";

interface Props {
  id: string;
  number?: string | null;
  status: HelpdeskRequestStatus;
  variant?: "preferences";
}

export function RequestNotices(props: Props) {
  const { data: me } = useCurrentUser();
  const org = me?.organizations.find(row => row.id === me.activeTenantId)?.name;
  if (!me || !org || requestAccess(me) !== "allowed" || !props.number || props.status === "Deleted") return null;
  return <Participant key={JSON.stringify([me.id, me.activeTenantId, props.id])} {...props} org={org} me={me} />;
}

function Participant({ id, number, variant, me, org }: Props & { me: MeResponse; org: string }) {
  const { t } = useTranslation(["helpdeskNotices", "common"]);
  const [lost, setLost] = useState(false);
  const [editor, setEditor] = useState<{ version: number; until: string | null }>();
  const query = useQuery({
    queryKey: [...noticePreferencesRoot, "request", me.id, me.activeTenantId, id],
    queryFn: ({ signal }) => fetchNoticePreferences(AbortSignal.any([signal, sessionSignal()]), id),
    enabled: !lost, gcTime: 0, staleTime: 0, retry: false,
    meta: { silent: true, refreshesScreenOnForbidden: true },
  });
  const wait = useRetryAfterOf(query.error);
  const deadline = query.data?.mutedUntilUtc;
  const [, tick] = useState(0);
  useEffect(() => {
    if (!deadline || isPast(deadline)) return;
    let timer: ReturnType<typeof setTimeout>;
    function expire(end: number) {
      const delay = end - now();
      if (delay > 0) timer = setTimeout(() => expire(end), Math.min(Math.ceil(delay), 2_147_483_647));
      else tick(value => value + 1);
    }
    expire(parseUtcInstant(deadline).getTime());
    return () => clearTimeout(timer);
  }, [deadline]);

  if (lost || (query.error instanceof ApiError && [401, 403, 404].includes(query.error.status))) return null;
  const version = query.data?.muteVersion;
  function refresh() {
    setEditor(undefined);
    void query.refetch();
  }
  if (query.isError && !editor) return <FormError message={<>
    {apiErrorMessage(query.error, t)}
    <Button type="button" variant="link" disabled={query.isFetching || wait.isRunning} onClick={refresh}>
      {wait.label || t("common:actions.retry")}
    </Button>
  </>} />;
  if (!query.isFetchedAfterMount || version == null) return null;

  const until = deadline && !isPast(deadline) ? deadline : null;
  const refreshing = query.fetchStatus !== "idle";
  const open = () => setEditor({ version, until });
  return <>
    {variant ? <Section title={t("request.thisRequest")} headingIcon={<Bell />}>
      <SectionFields className="grid min-w-0 gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong>{number}</strong>
          <Button type="button" variant="outline" disabled={refreshing} onClick={open}>
            <SlidersHorizontal aria-hidden="true" />{t(until ? "request.reset" : "request.adjust")}
          </Button>
        </div>
        <p className="text-sm text-[var(--t2)]">{t(until ? "request.silenced" : "request.inherited")}</p>
      </SectionFields>
    </Section> : <Button className="justify-self-start" type="button" variant="link" disabled={refreshing} onClick={open}>
      <Bell aria-hidden="true" />{t(until ? "request.muted" : "request.title")}
    </Button>}
    {editor && <RequestNoticesDialog id={id} me={me} heading={number ? `${org} · ${number}` : org}
      {...editor} changed={version !== editor.version} onRefresh={refresh} onLost={() => setLost(true)}
      onClose={() => setEditor(undefined)} />}
  </>;
}
