/** «WhatsApp» en la ficha de un usuario (IA-CtxCanal, «Cortárselo a alguien»): desde qué teléfonos puede preguntar, y cortarlo. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { accountPagePaths } from "@/shared/api/accountContract";
import { apiErrorMessage, toastActionError } from "@/shared/api/errorMessage";
import { useFormat } from "@/shared/format/useFormat";
import type { ModuleUserDetailTabProps } from "@/shared/modules/types";
import { Banner } from "@/shared/ui/Banner";
import { Button } from "@/shared/ui/button";
import { WhatsAppIcon } from "@/shared/ui/icons";
import { Section } from "@/shared/ui/Section";
import { memberConsentQuery, revokeMemberConsent, type MemberConsent } from "../api";
import { ConsentRow } from "./ConsentRow";

export function MemberConsentTab({ memberId, self }: ModuleUserDetailTabProps) {
  const { t } = useTranslation(["whatsapp", "common", "errors"]);
  const format = useFormat();
  const client = useQueryClient();
  const { queryKey, queryFn } = memberConsentQuery(memberId);
  const consent = useQuery({ queryKey, queryFn, meta: { silent: true } });
  const cut = useMutation({
    mutationFn: () => revokeMemberConsent(memberId),
    onSuccess: async () => {
      await client.cancelQueries({ queryKey, exact: true });
      client.setQueryData<MemberConsent>(queryKey, { phones: [] });
    },
    onError: (error) => {
      toastActionError(error, t);
      void client.invalidateQueries({ queryKey, exact: true });
    },
  });
  const phones = consent.data?.phones;
  const many = phones !== undefined && phones.length > 1;
  // El permiso propio se corta en Mi cuenta: la ruta de esta ficha es solo para otra persona.
  const action = self ? <Button asChild variant="outline" size="sm"><Link to={accountPagePaths.account}>{t("consent.member.ownAccount")}</Link></Button>
    : <Button type="button" variant="outline" size="sm" pending={cut.isPending} pendingLabel={t("consent.cutting")} onClick={() => cut.mutate()}>
      {many ? t("consent.member.cutAll") : t("consent.cut")}</Button>;
  return <div className="max-md:m-3 max-md:mb-6">
    <Section title={t("title")} headingIcon={<WhatsAppIcon className="size-4" />}>
      {!phones ? <div className="p-4">{consent.isError
        ? <Banner tone="danger" action={<Button type="button" variant="link" onClick={() => { void consent.refetch(); }}>{t("common:actions.retry")}</Button>}>{apiErrorMessage(consent.error, t)}</Banner>
        : <p role="status">{t("common:states.loading")}</p>}</div>
        : phones.length === 0 ? <ConsentRow title={t("consent.member.off")} detail={t("consent.member.offDetail")} />
        : phones.map(({ ending, allowedAtUtc }) => <ConsentRow key={`${ending}:${allowedAtUtc}`} title={t("consent.member.on", { ending })}
          detail={format.isLoading ? "" : self ? t("consent.member.ownDetail", { date: format.formatDate(allowedAtUtc) })
            : t("consent.member.onDetail", { date: format.formatDate(allowedAtUtc) })}>{many ? null : action}</ConsentRow>)}
      {many ? <div className="flex justify-end border-t border-[var(--borde)] px-4 py-3 md:px-5">{action}</div> : null}
      {cut.isSuccess && phones?.length === 0 ? <div className="border-t border-[var(--borde)] p-3"><Banner tone="success">{t("consent.member.done")}</Banner></div> : null}
    </Section>
  </div>;
}
