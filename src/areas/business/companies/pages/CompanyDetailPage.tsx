import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Pencil, Plus, Power } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useListOrigin, useListReturn } from "@/shared/hooks/useListReturn";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { toastSuccess } from "@/shared/ui/sonner";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { usePermissions } from "@/auth/usePermissions";
import { isNotFoundError, toastActionError } from "@/shared/api/errorMessage";
import type { CompanyStatus } from "@/shared/api/types";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";
import { TaxIdText } from "@/shared/ui/format/TaxIdText";
import { TimeZoneText } from "@/shared/ui/format/TimeZoneText";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { Page, SublineSeparator } from "@/shared/ui/Page";
import { activeOrganization, homeOf } from "@/tenancy/access";
import { changeCompanyStatus, companiesQueryRoot, companyQueryKey, fetchCompany } from "../api/companies";
import { companyStatusTones } from "../columns";
import { AddMemberDialog } from "../components/AddMemberDialog";
import { CompanyDialog } from "../components/CompanyDialog";
import { CompanyMembersTab } from "../tabs/CompanyMembersTab";
import { CompanyRolesTab } from "../tabs/CompanyRolesTab";
import { useCompanyMembers } from "../tabs/useCompanyMembers";
import { useCompanyRoles } from "../tabs/useCompanyRoles";

// «Delta S.A.» + «. Quedaste…» no repite el punto final del nombre.
const sentence = (text: string) => text.replace("..", ".");

type CompanyTab = "members" | "roles";

/// El diálogo abierto de la banda. Uno que abre una opción del ⋮ le devuelve el foco a ese botón al cerrar.
/** Activar o inactivar: el estado al que va, la versión y el nombre de cuando se eligió, nunca los de una relectura (R01). */
type StatusChange = { status: CompanyStatus; version: number; name: string };
type BandDialog = { kind: "addMember" } | { kind: "edit"; returnFocusTo?: HTMLElement | null }
  | { kind: "deactivate"; change: StatusChange; returnFocusTo?: HTMLElement | null };

/**
 * Ficha de Empresa (tableros Empresa y M-Empresa): la banda con el estado, el CUIT y la zona; las acciones de la
 * empresa; y las pestañas Miembros y Roles, cada una con su contenido y sus diálogos (`tabs/`).
 */
export function CompanyDetailPage() {
  const { t } = useTranslation(["companies", "common"]);
  const { companyId } = useParams();
  const id = companyId ?? "";
  const { can, canInCompany } = usePermissions();
  const { phone } = useAppChrome();
  // Con el menú abierto, a 768 los tres botones de la banda no entran en un renglón: «Editar empresa» pasa al ⋮.
  const editInMenu = useMediaQuery("(max-width: 1023px)", { ignorePrint: true }) || phone;
  const { data: currentUser } = useCurrentUser();
  const queryClient = useQueryClient();
  const canManageCompany = can("companies.manage");
  // B4: quien administra solo esta empresa no abre Empresas (`companies.read`); vuelve al Inicio, de donde llegó.
  const list = useListReturn("/org/empresas");
  const back = can("companies.read") ? { ...list, label: t("companies:back") } : { to: homeOf("business"), label: t("companies:backHome") };
  const canReadMembers = canInCompany(id, "company.members.read");
  const canManageMembers = canInCompany(id, "company.members.manage");
  const canReadRoles = can("roles.read");
  const canManageRoles = can("roles.manage");
  const members = useCompanyMembers(id, canReadMembers);
  const roles = useCompanyRoles(id, { canReadRoles, canReadMembers });
  const company = useQuery({ queryKey: companyQueryKey(id), queryFn: ({ signal }) => fetchCompany(id, signal), enabled: Boolean(id), refetchOnMount: "always", meta: { silent: true, blocksView: true } });
  useBreadcrumbLeaf(company.data?.name);
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const origin = useListOrigin(false);
  function setTab(value: string) {
    const next = new URLSearchParams(params);
    if (value === "roles") next.set("tab", value);
    else next.delete("tab");
    setParams(next, { replace: true, state: { listOrigin: state?.listOrigin } });
  }
  // F9: sin permiso para ver los miembros de la empresa, la pestaña «Miembros» no aparece y la ficha abre en «Roles».
  const tab: CompanyTab = canReadRoles && (!canReadMembers || params.get("tab") === "roles") ? "roles" : "members";
  const [dialog, setDialog] = useState<BandDialog | null>(null);
  const changeCompanyState = useMutation({
    mutationFn: ({ status, version }: StatusChange) => changeCompanyStatus(id, { status, version }),
    onSuccess: async (_result, change) => {
      setDialog(null);
      toastSuccess(sentence(t(change.status === "Inactive" ? "companies:messages.deactivated" : "companies:messages.activated", { name: change.name })));
      await queryClient.invalidateQueries({ queryKey: companiesQueryRoot });
    },
    // La confirmación espera la respuesta y se cierra con ella, sea cual sea («Criterio · Diálogos»).
    onError: (error) => { setDialog((current) => current?.kind === "deactivate" ? null : current); toastActionError(error, t); },
  });

  if (dialog && (dialog.kind === "addMember" ? !canManageMembers || company.data?.status !== "Active" : !canManageCompany)) setDialog(null);
  if (company.isPending || !company.isFetchedAfterMount) return <Page title={t("companies:detail.loading")}><p role="status" className="p-4 text-[0.8125rem] text-[var(--t2)]">{t("common:states.loading")}</p></Page>;
  // «Criterio · Avisos» (Pantalla de error): la ficha no cargó y no hay nada que mostrar; si no existe (404),
  // «No encontramos esta página» (errores.md).
  if (!company.data || company.data.id !== id || company.isError) return isNotFoundError(company.error)
    ? <NotFoundPage homePath={homeOf("business")} back={back} />
    : <LoadErrorPage onRetry={() => { void company.refetch(); }} screen={t("companies:detail.title")} back={back} />;
  const data = company.data;
  const canAdd = canManageMembers && data.status === "Active";
  const createRolePath = `/org/roles/nuevo?scope=SpecificCompany&companyId=${encodeURIComponent(id)}`;
  const closeDialog = () => setDialog(null);

  return <>
    <Page title={data.name} backTo={back}
      cover={{ leading: <Building2 className="size-5" /> }} phoneBody="gray"
      // Tablero M-V2B-Miembros: debajo del título, la organización; el estado, el CUIT y la zona van en la banda. Crear es un
      // «+» flotante según la pestaña.
      phoneSubtitle={activeOrganization(currentUser)?.name}
      fab={tab === "members"
        ? canAdd ? { label: t("companies:actions.addMember"), onClick: () => setDialog({ kind: "addMember" }) } : undefined
        : canManageRoles ? { label: t("companies:detail.createRole"), onClick: () => { void navigate(createRolePath, { state: origin("") }); } } : undefined}
      // Tablero Empresa: el estado primero, con punto y palabra; después el CUIT y la zona, formateados.
      summary={<>
        <StatusBadge tones={companyStatusTones} value={data.status} className="rounded-full bg-[var(--superficie)] px-2 py-0.5" /><SublineSeparator />
        {data.taxId ? <><TaxIdText value={data.taxId} withType /><span aria-hidden="true">{" · "}</span></> : null}
        <TimeZoneText value={data.timeZoneId} />
      </>}
      actions={<>
        {canManageCompany && !editInMenu ? <Button type="button" variant="outline" onClick={() => setDialog({ kind: "edit" })}>{t("companies:actions.editCompany")}</Button> : null}
        {canAdd && tab === "members" ? <Button type="button" onClick={() => setDialog({ kind: "addMember" })}><Plus aria-hidden="true" className="size-3.5" strokeWidth={2.25} />{t("companies:actions.addMember")}</Button> : null}
        {canManageRoles && tab === "roles" ? <Button asChild><Link to={createRolePath} state={origin("")}><Plus aria-hidden="true" className="size-3.5" strokeWidth={2.25} />{t("companies:detail.createRole")}</Link></Button> : null}
      </>}
      // «Reactivar» va directo a la red: mientras espera, el ⋮ muestra que trabaja (115).
      moreActions={canManageCompany ? { label: t("companies:actions.more"), pending: changeCompanyState.isPending, items: [
        { label: t("companies:actions.editCompany"), icon: Pencil, onSelect: (trigger) => setDialog({ kind: "edit", returnFocusTo: trigger }), hidden: !editInMenu },
        // Tablero Empresa («Criterio · Menús»): «Inactivar» y «Activar» con el ícono de encender, gris.
        { label: t(data.status === "Active" ? "companies:actions.deactivate" : "companies:actions.activate"), icon: Power, destructive: data.status === "Active",
          onSelect: (trigger) => {
            const change: StatusChange = { status: data.status === "Active" ? "Inactive" : "Active", version: data.version, name: data.name };
            if (change.status === "Inactive") setDialog({ kind: "deactivate", change, returnFocusTo: trigger }); else changeCompanyState.mutate(change);
          } },
      ] } : undefined}
      // Tablero Empresa: las pestañas abren el contenido, debajo de la banda, con la cantidad en gris. Quien no lee los roles
      // de la organización (el Administrador de empresa) ve un solo grupo, Miembros, y la ficha va sin la barra (Page).
      tabs={{ label: t("companies:detail.tabsLabel"), value: tab, onValueChange: setTab, items: [
        { value: "members", label: t("companies:detail.members"), count: members.result.data?.totalCount ?? data.memberCount, hidden: !canReadMembers,
          className: "flex flex-col gap-3 md:gap-4", content: <CompanyMembersTab key={data.id} company={data} list={members} /> },
        { value: "roles", label: t("companies:detail.roles"), count: roles.ownCount, hidden: !canReadRoles, content: <CompanyRolesTab key={data.id} company={data} roles={roles} /> },
      ] }} />

    {/* Cada diálogo se monta solo mientras está abierto, es dueño de su borrador y de su error y devuelve el foco. */}
    {dialog?.kind === "addMember" ? <AddMemberDialog companyId={id} companyName={data.name} onClose={closeDialog} /> : null}
    {dialog?.kind === "edit" ? <CompanyDialog company={data} inDetail returnFocusTo={dialog.returnFocusTo} onClose={closeDialog} /> : null}
    {dialog?.kind === "deactivate" ? <ConfirmDialog open onOpenChange={(open) => { if (!open) closeDialog(); }}
      title={t("companies:confirm.deactivate", { name: dialog.change.name })}
      description={t("companies:confirm.deactivateDescription")}
      confirmLabel={t("companies:confirm.deactivateConfirm")} destructive returnFocusTo={dialog.returnFocusTo}
      pending={changeCompanyState.isPending} pendingLabel={t("companies:confirm.deactivating")}
      onConfirm={() => changeCompanyState.mutate(dialog.change)} /> : null}
  </>;
}
