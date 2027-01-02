import { initials } from "@/shared/lib/initials";
import { companiesQueryRoot, companyOptions, companyQuery, roleOptions } from "@/shared/api/resourceOptions";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueries, useQueryClient } from "@tanstack/react-query";
import { Building2, Contact } from "lucide-react";
import { CloseIcon, ShieldIcon, UserMinusIcon } from "@/shared/ui/icons";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useController } from "react-hook-form";
import { Trans, useTranslation } from "react-i18next";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { toastSuccess } from "@/shared/ui/sonner";
import { z } from "zod";
import { useListReturn } from "@/shared/hooks/useListReturn";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { usePermissions } from "@/auth/usePermissions";
import { actionErrorMessage, isNotFoundError, isOrganizationUnavailableError, toastActionError } from "@/shared/api/errorMessage";
import type { OrganizationUserResponse, UpdateOrganizationUserRequest } from "@/shared/api/types";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { useBreadcrumbLeaf } from "@/shared/hooks/useBreadcrumbLeaf";
import { useDialogFailure } from "@/shared/hooks/useDialogFailure";
import { useEditForm } from "@/shared/hooks/useEditForm";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { orderLike } from "@/shared/lib/orderLike";
import { InfoTip } from "@/shared/ui/InfoTip";
import {
  AssistantProposalChangesSection, AssistantProposalMark, AssistantProposalReturn, assistantActionKey, assistantProposalParam, useAssistantProposal,
  useAssistantProposalConfirmation, useAssistantProposalFieldReview, useAssistantProposalQuery, useDropAssistantProposal, useLoadAssistantProposalOnce,
} from "@/shared/assistant-actions";
import { Banner } from "@/shared/ui/Banner";
import { invitationPerson, useResendInvitation } from "@/shared/hooks/useResendInvitation";
import { InvitationDeliveryBadge, InvitationSection, ResendInvitationDialog } from "@/shared/ui/InvitationDelivery";
import { Button } from "@/shared/ui/button";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { EmptyState } from "@/shared/ui/EmptyState";
import { EmptyValue } from "@/shared/ui/format/EmptyValue";
import { FormField } from "@/shared/ui/FormField";
import { List, ListItem } from "@/shared/ui/List";
import { LoadErrorPage } from "@/shared/ui/LoadErrorPage";
import { NotFoundPage } from "@/shared/ui/NotFoundPage";
import { useModuleUserDetailTabs } from "@/shared/modules/useModules";
import { Page, SublineSeparator, type PageTab } from "@/shared/ui/Page";
import { ReadOnlyField } from "@/shared/ui/ReadOnlyField";
import { RowActions } from "@/shared/ui/RowActions";
import { Section, SectionFields } from "@/shared/ui/Section";
import { Picker } from "@/shared/ui/Picker";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { SettingsItem, settingsLineClass } from "@/shared/ui/app/SettingsGroup";
import { DateText } from "@/shared/ui/format/DateText";
import { StatusBadge } from "@/shared/ui/format/StatusBadge";
import { activeOrganization, homeOf } from "@/tenancy/access";
import { UserStatusProposal } from "../components/AccessProposals";
import { fetchUser, removeUser, resendUserInvitation, revokeUserInvitation, updateUser, userQueryKey, usersQueryRoot } from "../api/users";
import { removalConfirmation, userContact, userContactText, userInvitationChannel, userStateTones } from "../columns";
import { useFormat } from "@/shared/format/useFormat";
import { ChoiceSheet, RadioRow } from "@/shared/ui/app/ChoiceSheet";
import { RolesField } from "../components/RolesField";
import { UserCompanyDialog } from "../components/UserCompanyDialog";
import { userErrorMessage, type UserAction } from "../errors";
import { companyAssignments, organizationRoleIds, sentence, uniqueOptions, type CompanyAssignment } from "../lib/access";
import {
  companiesWithProposal, proposedCompanyChange, proposedCompanyId, toEditProposal, toRemoveProposal, userProposalBase, userProposalChangeRows,
} from "../lib/proposal";

/// El acceso a la organización no tiene reglas propias en la pantalla: lo que el back rechaza va en la franja.
const accessFormSchema = z.object({ isActive: z.boolean(), roleIds: z.array(z.string()) });
type AccessForm = z.infer<typeof accessFormSchema>;
type UserState = OrganizationUserResponse["state"];
/// De dónde salió un guardado: su error va en la franja de la ficha o en la del diálogo, arriba de sus botones.
type SaveOrigin = "page" | "dialog";
/// «Sumar empresa» o «Cambiar roles» de una empresa; `returnFocusTo`, el ⋮ que lo abrió. `version` es la de la ficha al
/// abrirlo: el diálogo arranca con lo de ese momento y, si mientras tanto otra persona cambió algo, guardar da 409.
type CompanyDialogState = { mode: "add" | "roles"; assignment: CompanyAssignment; version: number; returnFocusTo?: HTMLElement | null };
/// La pestaña del acceso, cuando algún módulo suma las suyas (FRM-Usuario-Datos).
const accessTab = "access";

interface SaveVariables {
  request: UpdateOrganizationUserRequest;
  message: string;
  origin: SaveOrigin;
  /** El acceso que se guardó: la ficha queda limpia con eso. Sin esto (las empresas), lo que se está editando se conserva. */
  access?: AccessForm;
  /** Con una propuesta del asistente: la tarjeta pasa a aplicada con la versión que respondió el guardado. Va antes de
   * releer la ficha, que puede armarse de nuevo (otro estado) y llevarse las devoluciones de `mutate`. */
  markApplied?: (version: number) => Promise<void>;
}

function savedAccess(user: OrganizationUserResponse): AccessForm {
  return { isActive: user.state === "Active", roleIds: organizationRoleIds(user) };
}

function Separator() {
  return <span aria-hidden="true">{" · "}</span>;
}

export function UserDetailPage() {
  const { t } = useTranslation(["users", "common"]);
  const { memberId = "" } = useParams();
  const { data: me } = useCurrentUser();
  const { state } = useLocation();
  const origin = state as { search?: string; organization?: string; account?: string } | null;
  const sameAccess = me?.activeTenantId && origin?.organization === me.activeTenantId && origin.account === me.id;
  const params = new URLSearchParams(sameAccess && typeof origin.search === "string" ? origin.search : "");
  for (const key of [...params.keys()]) {
    if (!["page", "pageSize", "sort", "search", "state", "companyId"].includes(key)) params.delete(key);
  }
  const { canInCompany } = usePermissions();
  const companyId = /^\/org\/empresas\/([a-zA-Z0-9-]+)$/.exec(state?.listOrigin?.path ?? "")?.[1];
  const members = useListReturn(companyId ? "/org/empresas/" + companyId : "/org/empresas");
  const back = companyId && members.state && state?.listOrigin?.id === memberId && canInCompany(companyId, "company.members.read")
    ? { ...members, label: t("common:actions.backToMembers") }
    : { to: "/org/usuarios" + (params.size ? "?" + params.toString() : ""), label: t("users:back"),
    state: sameAccess ? { focusMember: memberId, organization: me.activeTenantId, account: me.id } : undefined };
  const format = useFormat();
  const user = useQuery({ queryKey: userQueryKey(memberId), queryFn: () => fetchUser(memberId), enabled: Boolean(memberId), meta: { silent: true, blocksView: true } });
  const unavailable = isNotFoundError(user.error) || isOrganizationUnavailableError(user.error);
  useBreadcrumbLeaf(!unavailable && user.data ? user.data.displayName || userContactText(user.data, format) || undefined : undefined);

  if (user.isPending) return <Page backTo={back} title={t("users:detail.loading")}><p role="status">{t("common:states.loading")}</p></Page>;
  // «Criterio · Avisos» (Pantalla de error): la ficha no cargó y no hay nada que mostrar; si no existe (404),
  // «No encontramos esta página» (errores.md).
  if (user.error && (!user.data || unavailable)) return isNotFoundError(user.error)
    ? <NotFoundPage homePath={homeOf("business")} back={back} />
    : <LoadErrorPage onRetry={() => { void user.refetch(); }} screen={t("users:detail.title")} back={back} />;
  if (!user.data) return <Page backTo={back} title={t("users:detail.title")}><EmptyState title={t("users:empty.missing")} /></Page>;
  // Lo que se edita depende del estado: si cambia (aceptó la invitación, la deshabilitó otra persona, pidió la baja), la
  // ficha se arma de nuevo con lo guardado.
  return <UserDetail back={back} key={`${memberId}:${user.data.state}`} memberId={memberId} member={user.data} reload={async () => (await user.refetch()).data} />;
}

/// La ficha de una persona (tableros Usuario y M-Usuario), como el editor de Roles: el acceso con React Hook Form y zod,
/// la versión de `useEditForm`, y el 409, «Cambios sin guardar», la franja y «¿Salir sin guardar?» de `useEditPage`. Las
/// empresas se guardan al confirmar su diálogo, y conservan lo que se está editando del acceso.
function UserDetail({ memberId, member, reload, back }: { back: { to: string; label: string; state?: unknown }; memberId: string; member: OrganizationUserResponse; reload: () => Promise<OrganizationUserResponse | undefined> }) {
  const { t } = useTranslation(["users", "common"]);
  const format = useFormat();
  const { data: currentUser } = useCurrentUser();
  const { can } = usePermissions();
  const canInvite = can("users.invite");
  const canManage = can("users.manage");
  const organizationName = activeOrganization(currentUser)?.name ?? "";
  const client = useQueryClient();
  const navigate = useNavigate();
  const { phone } = useAppChrome();
  const [sheet, setSheet] = useState<"state" | null>(null);
  const { form, version, resetTo, wrote } = useEditForm({ read: member, toValues: savedAccess, resolver: zodResolver(accessFormSchema) });
  // Usuario-Propuesta y Confirmar-Propuesta (ADR 0068 §9): con `?proposal=<id>`, lo que propone el asistente para esta
  // persona, aplicado sobre lo que la ficha leyó (los roles de ahora; si nombra una empresa, los de esa empresa). Lo que
  // se aplica, lo que se manda y «Lo que cambia» salen de lib/proposal.
  const [searchParams] = useSearchParams();
  const proposalRead = useAssistantProposalQuery(searchParams.get(assistantProposalParam)).data;
  const proposalCompanyId = proposedCompanyId(proposalRead?.values);
  const proposalBase = useMemo(() => userProposalBase(member, proposalCompanyId), [member, proposalCompanyId]);
  const editProposal = useAssistantProposal("users.edit@1", toEditProposal, proposalBase);
  const removeProposal = useAssistantProposal("users.remove@1", toRemoveProposal);
  const review = useAssistantProposalFieldReview();
  const isActiveField = useController({ control: form.control, name: "isActive" });
  const roleIdsField = useController({ control: form.control, name: "roleIds" });
  const current: AccessForm = { isActive: isActiveField.field.value, roleIds: roleIdsField.field.value };
  const [removal, setRemoval] = useState<{ companyId: string; version: number; trigger: HTMLElement | null } | null>(null);
  const [companyDialog, setCompanyDialog] = useState<CompanyDialogState | null>(null);
  // FRM-Usuario-Datos: las pestañas que suman los módulos («Datos»). Sin ninguna, la ficha va como siempre, sin la barra. Cada
  // una se monta al abrirla y sigue montada, con lo que tenga escrito; si tiene cambios sin guardar, salir pregunta.
  const declaredTabs = useModuleUserDetailTabs();
  const [chosenTab, setChosenTab] = useState(accessTab);
  const [openedTabs, setOpenedTabs] = useState<ReadonlySet<string>>(() => new Set());
  const isMember = member.state === "Active" || member.state === "Inactive";
  const conditionalTabs = declaredTabs.filter((item) => item.availability);
  const availableTabs = useQueries({
    queries: conditionalTabs.map(({ availability }) => ({ ...availability!(memberId), enabled: isMember, meta: { silent: true } })),
    // Si no se pudo leer, la pestaña aparece igual: adentro dice el error y deja reintentar.
    combine: (results) => results.map(({ data, error }) => data ?? (error !== null && !isNotFoundError(error))),
  });
  const moduleTabs = declaredTabs.filter((item) => !item.availability || openedTabs.has(item.value) || availableTabs[conditionalTabs.indexOf(item)]);
  const [dirtyTabs, setDirtyTabs] = useState<ReadonlySet<string>>(() => new Set());
  const tab = moduleTabs.some((item) => item.value === chosenTab) ? chosenTab : accessTab;
  const inModuleTab = tab !== accessTab;
  const markTabDirty = useCallback((value: string, dirty: boolean) => setDirtyTabs((current) => {
    if (current.has(value) === dirty) return current;
    const next = new Set(current);
    if (dirty) next.add(value); else next.delete(value);
    return next;
  }), []);
  const openTab = (value: string) => {
    setChosenTab(value);
    if (value !== accessTab) setOpenedTabs((current) => current.has(value) ? current : new Set(current).add(value));
  };
  // Una propuesta que se confirma en la pestaña de un módulo («Datos», formpersondata.values.edit@1) la abre, una vez por propuesta.
  const proposalTab = proposalRead?.kind === "action" && proposalRead.state === "new"
    ? moduleTabs.find((item) => item.assistantActions?.includes(assistantActionKey(proposalRead.action, proposalRead.version)))?.value : undefined;
  const [tabOpenedFor, setTabOpenedFor] = useState<string | null>(null);
  if (proposalTab && proposalRead && tabOpenedFor !== proposalRead.id) {
    setTabOpenedFor(proposalRead.id);
    openTab(proposalTab);
  }
  // Lo que el back rechazó en la ficha, al guardar el acceso o al quitar de la organización: va en su franja (tablero Usuario).
  const [failure, setFailure] = useState<{ error: unknown; action: UserAction }>();
  const [confirmAction, setConfirmAction] = useState<"disable" | "remove" | "revoke" | null>(null);
  // «Quitar» manda la versión de cuando se abrió la confirmación, no la de una relectura con la confirmación abierta (R01).
  const [removeVersion, setRemoveVersion] = useState(member.version);
  const openRemove = () => { setRemoveVersion(member.version); setConfirmAction("remove"); };
  const isInvitation = member.state === "Invited" || member.state === "Expired";
  const canActOnInvitation = canInvite && isInvitation && Boolean(member.invitationId);
  const pendingDeletion = member.state === "PendingDeletion";
  const editable = canManage && !pendingDeletion;
  // La ficha es la de quien está mirando («Lucía (vos)» en el tablero Usuario): los errores de la última Dueña lo dicen.
  const self = Boolean(member.userId && member.userId === currentUser?.id);
  const orgOptions = useResourceOptions(roleOptions("Organization"), canManage);
  const companyRoleQuery = useResourceOptions(roleOptions("Company"), canManage && companyDialog !== null);
  const companies = useResourceOptions(companyOptions, canManage);
  const assignedCompanies = useQueries({ queries: member.companies.map((assignment) => ({
    ...companyQuery(assignment.companyId),
    enabled: canManage && !assignment.companyStatus && Boolean(companies.data) && !companies.knownItems.some((company) => company.id === assignment.companyId),
  })) });
  const registry = [...companies.knownItems, ...assignedCompanies.flatMap((query) => query.data ? [query.data] : []),
    ...member.companies.flatMap((assignment) => assignment.companyStatus ? [{ id: assignment.companyId, name: assignment.companyName, status: assignment.companyStatus }] : [])];
  const orgRoles = orgOptions.items;
  const companyRoles = companyRoleQuery.knownItems;
  const activeCompanies = registry.filter((company) => company.status === "Active");
  const { preserved: preservedCompanyIds, changeable: changeableAssignments } = companyAssignments(member.companies, registry);
  const removingCompany = removal && editable && member.version === removal.version && !preservedCompanyIds.has(removal.companyId)
    ? member.companies.find((company) => company.companyId === removal.companyId) : undefined;
  if (removal && !removingCompany) setRemoval(null);
  // La propuesta es de esta persona y entra en la ficha: una empresa que la ficha conserva como está (inactiva) no entra.
  const proposalFor = (proposal: { readonly target?: { readonly id: string } | null }) => proposal.target?.id === memberId;
  const editReady = editProposal.status === "ready" && editable && proposalFor(editProposal.proposal)
    && !(editProposal.formValues.company && preservedCompanyIds.has(editProposal.formValues.company.id)) ? editProposal : undefined;
  const removeReady = removeProposal.status === "ready" && canManage && (isMember || pendingDeletion) && proposalFor(removeProposal.proposal)
    ? removeProposal : undefined;
  // Lo propuesto entra una vez en lo que se edita, sin guardar; desde ahí, la persona lo cambia como siempre.
  const proposing = editReady;
  // Ya guardada, la propuesta sigue siendo la que trajo a la persona hasta acá: todavía puede volver al Asistente.
  const fromProposal = Boolean(proposing) || (editProposal.status === "applied" && proposalFor(editProposal.proposal));
  useLoadAssistantProposalOnce(editReady, ({ formValues }) =>
    form.setValue("roleIds", orderLike(form.formState.defaultValues?.roleIds, formValues.roles.map((role) => role.value)), { shouldDirty: true }));
  // La empresa que nombra, con sus roles: se manda con «Guardar cambios» y no antes, como lo demás de la propuesta.
  const companyChange = proposedCompanyChange(proposing?.formValues.company, changeableAssignments);
  const proposedAssignment = companyChange.proposed;
  // Confirmar-Propuesta: la confirmación de quitar abre desde la tarjeta, con «Propuesta del asistente» en el título,
  // hasta que se cierra; manda la versión que leyó la propuesta al abrirse (R01). Sin `?proposal` la ficha vuelve a ser
  // la de siempre: descartar o cerrar la confirmación no la vuelve a abrir.
  const removeConfirmation = useAssistantProposalConfirmation(removeReady);
  const removing = confirmAction === null ? removeConfirmation.open : undefined;
  const closeRemoveProposal = removeConfirmation.close;
  const dropProposal = useDropAssistantProposal();
  // Con la propuesta, su empresa también es un cambio sin guardar.
  const isDirty = editable && (form.formState.isDirty || proposedAssignment !== undefined);
  // Tableros Usuario y Avisos: el 409 en su cartel, «Cambios sin guardar» en la banda, el error de guardado en la franja
  // y «¿Salir sin guardar?» antes de irse con cambios.
  const edit = useEditPage({
    isDirty: isDirty || moduleTabs.some((item) => dirtyTabs.has(item.value)), error: failure?.error,
    onSeeNew: () => { void reload().then((fresh) => { if (fresh) discard(fresh); else setFailure(undefined); }); },
    onContinueEditing: () => setFailure(undefined),
    errorMessage: (error) => userErrorMessage(error, t, { self, action: failure?.action ?? "save" }),
  });
  // Miembros y sus conteos también reflejan cambios hechos desde la ficha de Usuario.
  const refresh = () => Promise.all([
    client.invalidateQueries({ queryKey: usersQueryRoot }),
    client.invalidateQueries({ queryKey: companiesQueryRoot }),
  ]);
  // El error del diálogo de empresas va arriba de sus botones y se va con él (la X, Escape y «Cancelar» cierran igual).
  // Un 409 de concurrencia deja la ficha vieja: al cerrarlo se vuelve a leer, salvo con cambios sin guardar, que una
  // relectura podría llevarse (si cambió el estado, la ficha se arma de nuevo); el próximo «Guardar cambios» muestra el
  // cartel del 409. Por eso `useDialogFailure` va sin raíz y la ficha se relee acá.
  const companyFailure = useDialogFailure((conflicted) => {
    setCompanyDialog(null);
    if (!conflicted || isDirty) return;
    void refresh().then(() => {
      const fresh = client.getQueryData<OrganizationUserResponse>(userQueryKey(memberId));
      if (fresh) resetTo(fresh);
    });
  }, null);
  const save = useMutation({
    mutationFn: ({ request }: SaveVariables) => updateUser(memberId, request),
    // Lo guardado (el acceso, o las empresas sin tocar lo que se está editando) pasa a ser la base, con la versión que
    // respondió el guardado.
    onSuccess: async (result, { request, message, access, markApplied }) => {
      if (markApplied) void markApplied(result.version);
      setFailure(undefined);
      if (access) form.reset(access);
      companyFailure.closeSucceeded();
      toastSuccess(sentence(message));
      await refresh();
      if (request.version != null) wrote(request.version, result.version, client.getQueryData<OrganizationUserResponse>(userQueryKey(memberId)));
    },
    onError: (error, { origin }) => {
      if (origin !== "dialog") { setFailure({ error, action: "save" }); return; }
      companyFailure.fail(error);
    },
  });
  const remove = useMutation({
    mutationFn: ({ version }: { message: string; version: number; markApplied?: () => Promise<void> }) => removeUser(memberId, version),
    // Ya no hay nada que perder: la salida al listado no pregunta. Con la propuesta, la tarjeta pasa a aplicada antes de irse.
    onSuccess: async (_result, { message, markApplied }) => {
      if (markApplied) void markApplied();
      toastSuccess(sentence(message)); await refresh(); edit.allowNextNavigation(); void navigate(back.to, { state: back.state });
    },
    onError: (error) => setFailure({ error, action: "remove" }),
  });
  const revoke = useMutation({
    mutationFn: (invitationId: string) => revokeUserInvitation(invitationId),
    onSuccess: async () => { toastSuccess(sentence(t("users:detail.messages.revoked", { email: userContactText(member, format) }))); await refresh(); },
    onError: (error) => toastActionError(error, t),
  });
  const resend = useIdempotentMutation((invitationId: string, key) => resendUserInvitation(invitationId, key),
    { sameOperation: (previous, next) => previous === next });
  // Usuario-Base2 (0066 §4): si la anterior quedó «Sin confirmar», reenviar pide revisar con la persona antes.
  const confirmResend = useResendInvitation(member.invitationDelivery, resendInvitation);

  // Una relectura puede renovar solo el enlace. Descartar la confirmación anterior sin desmontar los borradores.
  const currentInvitation = canActOnInvitation ? member.invitationId : null;
  const [previousInvitation, setPreviousInvitation] = useState(currentInvitation);
  if (previousInvitation !== currentInvitation) {
    setPreviousInvitation(currentInvitation);
    if (confirmAction === "revoke") setConfirmAction(null);
    if (confirmResend.confirming) confirmResend.close();
  }
  if (!editable && (companyDialog || sheet || confirmAction === "disable")) {
    if (companyDialog) setCompanyDialog(null);
    if (sheet) setSheet(null);
    if (confirmAction === "disable") setConfirmAction(null);
  }

  const displayName = member.displayName || userContactText(member, format);
  const channel = userInvitationChannel(member);
  const shownState: UserState = isMember ? (current.isActive ? "Active" : "Inactive") : member.state;
  const dialogError = actionErrorMessage(companyFailure.failure, t);
  const assignedCompanyIds = new Set(member.companies.map((company) => company.companyId));
  const activeAssignedCount = new Set(registry.filter((company) => company.status === "Active" && assignedCompanyIds.has(company.id)).map((company) => company.id)).size;
  const companyName = (companyId: string) => activeCompanies.find((company) => company.id === companyId)?.name
    ?? member.companies.find((company) => company.companyId === companyId)?.companyName ?? "";

  // Lo elegido va en el orden de lo guardado: sacar un rol y volver a ponerlo no cuenta como un cambio.
  function changeAccess(change: Partial<AccessForm>) {
    if (change.isActive !== undefined) isActiveField.field.onChange(change.isActive);
    if (change.roleIds) roleIdsField.field.onChange(orderLike(form.formState.defaultValues?.roleIds, change.roleIds));
    setFailure(undefined);
  }

  function saveAccess(values: AccessForm, settled?: () => void) {
    if (!editable) return;
    setFailure(undefined);
    // Con la propuesta, su empresa va con lo demás: la reemplaza con sus roles, o se suma.
    const companies = companiesWithProposal(changeableAssignments, proposedAssignment);
    save.mutate({
      request: { ...(isMember ? { isActive: values.isActive } : {}), roleIds: values.roleIds, companies, version },
      message: t("users:detail.messages.saved", { name: displayName }), origin: "page", access: values, markApplied: proposing?.markApplied,
    }, { onSettled: settled });
  }

  // Tablero Usuario: deshabilitar pide confirmación antes de guardar.
  const submit = form.handleSubmit((values) => {
    if (member.state === "Active" && !values.isActive) setConfirmAction("disable");
    else saveAccess(values);
  });

  // Las empresas se guardan al momento, desde el diálogo o el ⋮: no esperan a «Guardar cambios». El ⋮ actúa sobre la
  // última lectura; el diálogo, sobre la de cuando se abrió.
  function saveCompanies(assignments: CompanyAssignment[], message: string, origin: SaveOrigin, sentVersion = member.version) {
    if (!editable || save.isPending) return;
    if (origin === "dialog") companyFailure.clear(); else setFailure(undefined);
    save.mutate({ request: { roleIds: organizationRoleIds(member), companies: assignments, version: sentVersion }, message, origin },
      { onSettled: () => setRemoval(null) });
  }

  function saveCompanyDialog({ mode, version: openedVersion }: CompanyDialogState, assignment: CompanyAssignment) {
    const name = companyName(assignment.companyId);
    if (mode === "add") {
      saveCompanies([...changeableAssignments, assignment], t("users:detail.messages.companyAdded", { name: displayName, company: name }), "dialog", openedVersion);
      return;
    }
    saveCompanies(changeableAssignments.map((item) => item.companyId === assignment.companyId ? assignment : item),
      t("users:detail.messages.companyRolesSaved", { company: name }), "dialog", openedVersion);
  }

  function openCompanyDialog(next: CompanyDialogState) {
    setCompanyDialog(next);
    companyFailure.clear();
  }

  // «Descartar cambios» vuelve a la última lectura de lo guardado y «Ver lo nuevo», a la relectura, cada una con su versión;
  // también descartan la propuesta.
  function discard(read = member) {
    resetTo(read);
    setFailure(undefined);
    if (proposing) dropProposal();
  }

  function resendInvitation(settled?: () => void) {
    if (!canActOnInvitation || !member.invitationId) return;
    resend.mutate(member.invitationId, {
      onSuccess: async () => {
        toastSuccess(sentence(t("users:detail.messages.resent", { email: userContactText(member, format) })));
        await refresh();
      },
      onError: (error) => toastActionError(error, t),
      onSettled: settled,
    });
  }

  const returnToAssistant = (pending: boolean) => <AssistantProposalReturn disabled={pending} />;
  const removeParts = removalConfirmation(member, { name: displayName, organizationName, phone, t });
  // La confirmación espera la respuesta y se cierra con ella, sea cual sea («Criterio · Diálogos»).
  const settled = () => setConfirmAction(null);
  const confirmations: Record<"disable" | "remove" | "revoke", { title: string; description?: string; banner?: ReactNode; notice?: ReactNode;
    label: string; pending: boolean; pendingLabel: string; run: () => void }> = {
    disable: { title: t("users:detail.confirm.disableTitle", { name: displayName }), description: t("users:detail.confirm.disableDescription", { organization: organizationName }), label: t("users:detail.confirm.disableConfirm"), pending: save.isPending, pendingLabel: t("users:detail.confirm.disabling"), run: () => saveAccess(form.getValues(), settled) },
    remove: { title: t("users:detail.confirm.removeTitle", { name: displayName, organization: organizationName }), banner: removeParts.banner,
      notice: removing ? <>{removeParts.notice}{returnToAssistant(remove.isPending)}</> : removeParts.notice, label: t("users:detail.confirm.removeConfirm"), pending: remove.isPending, pendingLabel: t("users:detail.confirm.removing"), run: () => {
      setFailure(undefined);
      const applied = removing;
      remove.mutate({ message: t("users:detail.messages.removed", { name: displayName, organization: organizationName }),
        version: applied ? applied.proposal.target?.version ?? member.version : removeVersion, markApplied: applied?.markApplied },
      // Si no se pudo quitar, la confirmación se cierra con la propuesta; si se quitó, la ficha ya se va al listado.
      { onSettled: settled, onError: () => { if (applied) closeRemoveProposal(applied.proposalId); } });
    } },
    revoke: { title: t("users:detail.confirm.revokeTitle", { email: userContactText(member, format) }), description: t("users:detail.confirm.revokeDescription"), label: t("users:detail.confirm.revokeConfirm"), pending: revoke.isPending, pendingLabel: t("users:detail.confirm.revoking"), run: () => { if (member.invitationId) revoke.mutate(member.invitationId, { onSettled: settled }); } },
  };
  const shownConfirm = removing ? "remove" : confirmAction;
  const confirmation = shownConfirm && (shownConfirm === "revoke" ? canActOnInvitation : canManage) ? confirmations[shownConfirm] : null;
  // Tableros Usuario y M-Usuario: punto de color y palabra, sin pastilla, con los tonos de Usuarios.
  const stateLabel = <StatusBadge tones={userStateTones} value={shownState} className="text-[var(--t3)]" />;
  const roleNames = current.roleIds.map((id) => orgOptions.knownItems.find((role) => role.id === id)?.name ?? member.roles.find((role) => role.id === id)?.name)
    .filter(Boolean).join(", ");
  // Lo elegido que puede no estar en la página cargada: lo guardado, lo propuesto (con el nombre de la propuesta) y lo leído.
  const selectedRoleOptions = uniqueOptions(proposing?.formValues.roles, [...member.roles, ...orgOptions.knownItems].map((role) => ({ value: role.id, label: role.name })));
  const rolesReview = proposing ? review(current.roleIds.map((id) => proposing.doubtOf("roles", id))) : undefined;
  // «Lo que cambia», sobre lo guardado y con lo que se va a mandar: lo propuesto y lo que la persona cambie después.
  const changeRows = proposing ? userProposalChangeRows({ member, roleIds: current.roleIds, roleOptions: selectedRoleOptions,
    company: proposing.formValues.company, companyChange, doubtOf: proposing.doubtOf,
    organization: { where: t("common:assistantProposal.organization"), whereIn: t("users:detail.proposal.inOrganization") } }) : [];
  const changedSinceProposal = proposing && proposing.proposal.baseVersion != null && proposing.proposal.baseVersion !== member.version;

  const detail = isInvitation
    ? <Trans ns="users" i18nKey={member.state === "Expired" ? "detail.expiredOn" : "detail.expiresOn"} components={{ date: <DateText value={member.invitationExpiresAtUtc} kind="date" /> }} />
    : <Trans ns="users" i18nKey="detail.since" components={{ date: <DateText value={member.createdAtUtc} kind="date" /> }} />;
  // Tablero Usuario (175): el estado una vez, en la banda; quien pidió borrar su cuenta lleva cuándo se borra en su (i).
  const summary = <>
    <StatusBadge className="rounded-full bg-[var(--superficie)] px-2 py-1" tones={userStateTones} value={shownState} />
    {pendingDeletion && member.deletionScheduledForUtc ? <InfoTip standalone className="ml-1" title={format.formatEnum("OrganizationUserState", shownState)}
      text={t("users:detail.deletionWhy", { date: format.formatDate(member.deletionScheduledForUtc) })} /> : null}
    <SublineSeparator />
    {/* CC25: una invitación por teléfono se nombra por el número invitado. */}
    {userContact(member) ? <>{userContact(member)}<Separator /></> : null}
    {detail}
  </>;

  const { state: entry } = useLocation();
  const section = (entry as { section?: string } | null)?.section;
  const accessBodyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!editable || !section || inModuleTab) return;
    const destination = section === "companies" ? "[data-company-section]" : section === "roles" ? "[data-role-section]" : "form";
    accessBodyRef.current?.querySelector<HTMLElement>(destination)?.focus();
  }, [editable, section, inModuleTab]);

  const accessBody = <div ref={accessBodyRef} className="flex flex-col gap-4 max-md:gap-3 max-md:p-3">
    {/* Tablero Usuario: el error de guardado, en una franja debajo de la banda. En el teléfono va en la banda debajo de
        la barra (M-Usuario, v106): la pone useEditPage en `banner`. */}
    {edit.formError}

    {/* Usuario-Propuesta y su M-: si la persona cambió desde que el asistente preparó la propuesta, lo dice arriba; «Lo
        que cambia» ya va sobre lo de ahora. */}
    {changedSinceProposal ? <Banner tone="warning" className="max-md:mx-4 max-md:mt-4">{t("users:detail.proposal.changedSince", { name: displayName })}</Banner> : null}
    {proposing ? <AssistantProposalChangesSection rows={changeRows} /> : null}
    {fromProposal ? returnToAssistant(save.isPending) : null}

    {/* Entrega incierta: antes de reenviar se lee la advertencia y se conserva la confirmación. */}
    {isInvitation ? <InvitationSection stacked warning={member.invitationDelivery === "Uncertain" && canActOnInvitation ? t("users:checkBeforeResend") : undefined} details={[
      { key: "channel", label: t("common:invitationDelivery.box.channel"), value: t(channel === "email" ? "common:invitationDelivery.box.channelEmail" : "common:invitationDelivery.box.channelWhatsApp") },
      { key: "contact", label: t(channel === "email" ? "common:invitationDelivery.box.email" : "common:invitationDelivery.box.phone"), value: userContact(member) ?? <EmptyValue /> },
      { key: "expires", label: t("common:invitationDelivery.box.expires"), value: <DateText value={member.invitationExpiresAtUtc} kind="dateTime" /> },
      { key: "delivery", label: t("common:invitationDelivery.column"), value: <InvitationDeliveryBadge value={member.invitationDelivery} channel={channel} /> },
    ]} resend={canActOnInvitation ? { onClick: () => confirmResend.start(), pending: resend.isPending } : undefined} /> : null}

    <Section headingIcon={<Contact className="size-4" />} title={t("users:detail.accessTitle")}>
      <form tabIndex={-1} id="user-access" noValidate aria-label={displayName || t("users:detail.title")} onSubmit={(event) => { void submit(event); }}>
        {/* Tablero M-Usuario: en el teléfono, filas con › que abren una hoja para elegir. */}
        {phone ? <ul className="m-0 list-none p-0">
          {/* 175: el renglón «Estado» va solo si se puede cambiar; si no, repetía la banda. */}
          {editable && isMember ? <SettingsItem title={t("users:detail.status")} detail={stateLabel} onClick={() => setSheet("state")} /> : null}
          {/* M-Usuario-Base2 («Elegir los roles»): la fila abre la pieza a pantalla completa, con la descripción de cada rol, lo
              que no se puede dar apagado con su motivo (269) y «Listo (N)». */}
          {editable ? <li data-role-section="" tabIndex={-1} className={settingsLineClass}>
            <Picker trigger="row" multiple label={t("users:detail.organizationRoles")} placeholder={t("users:detail.noRoles")} remote={orgOptions.remote}
              selectedOptions={selectedRoleOptions}
              options={orgRoles.map((role) => ({ value: role.id, label: role.name, description: role.description ?? undefined, disabledReason: role.grantable === false ? t("common:roleChoice.notGrantable") : undefined }))}
              value={current.roleIds} onChange={(roleIds) => changeAccess({ roleIds })} />
          </li> : <SettingsItem title={t("users:detail.organizationRoles")} detail={roleNames || t("users:detail.noRoles")} />}
        </ul> : <SectionFields className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {editable && isMember ? <FormField label={t("users:detail.status")}>
            <Picker value={current.isActive ? "Active" : "Inactive"} onChange={(value) => { if ((value === "Active") !== current.isActive) changeAccess({ isActive: value === "Active" }); }}
              options={[{ value: "Active", label: t("users:states.Active"), description: t("users:detail.statusActiveDescription") },
                { value: "Inactive", label: t("users:states.Inactive"), description: t("users:detail.statusInactiveDescription") }]} />
          </FormField> : null}
          {editable ? <div data-role-section="" tabIndex={-1}><RolesField label={t("users:detail.organizationRoles")} allLabel={t("users:detail.allRoles")}
            remote={orgOptions.remote} allCount={orgOptions.allCount} allOptions={async () => (await orgOptions.allItems()).map((role) => ({ value: role.id, label: role.name, disabledReason: role.grantable === false ? t("common:roleChoice.notGrantable") : undefined }))}
            review={rolesReview} selectedOptions={selectedRoleOptions} options={orgRoles.map((role) => ({ value: role.id, label: role.name, description: role.description ?? undefined, disabledReason: role.grantable === false ? t("common:roleChoice.notGrantable") : undefined }))} value={current.roleIds}
            onChange={(roleIds) => changeAccess({ roleIds })} placeholder={t("users:detail.noRoles")} /></div>
            : <ReadOnlyField control="select" label={t("users:detail.organizationRoles")} muted={!member.roles.some((role) => role.scope === "Organization")}>{member.roles.filter((role) => role.scope === "Organization").map((role) => role.name).join(", ") || t("users:detail.noRoles")}</ReadOnlyField>}
        </SectionFields>}
      </form>
    </Section>

    <div data-company-section="" tabIndex={-1} aria-label={t("users:detail.companyAccess")} role="group">
    <Section headingIcon={<Building2 className="size-4" />} title={t("users:detail.companyAccess")} action={editable ? { label: t("users:detail.addCompany"),
      disabled: companies.isPending || save.isPending,
      // 211: con todas las empresas asignadas no hay nada para agregar, y el botón lo dice.
      disabledReason: !companies.isPending && companies.allCount !== undefined && companies.allCount === activeAssignedCount ? t("users:detail.allCompaniesAssigned") : undefined,
      onClick: () => openCompanyDialog({ mode: "add", assignment: { companyId: "", roleIds: [] }, version: member.version }) } : undefined}>
        {member.companies.length === 0 ? <p className="p-4 text-[0.8125rem] text-[var(--t2)] md:px-5">{t("users:detail.noCompanies")}</p> : <List label={t("users:detail.companyAccess")}>
          {member.companies.map((company) => {
            const preserved = preservedCompanyIds.has(company.companyId);
            const assignment = { companyId: company.companyId, roleIds: company.roles.map((role) => role.id) };
            const roleNames = company.roles.map((role) => role.name).join(", ") || t("users:detail.companyNoRoles");
            return <ListItem key={company.companyId} icon={<Building2 aria-hidden="true" />} title={company.companyName}
              detail={preserved ? <>{roleNames}<Separator />{t("users:detail.companyInactive")}</> : roleNames}>
              {editable && !preserved ? <RowActions label={t("users:detail.companyActions", { name: company.companyName })} title={company.companyName} actions={[
                { label: t("users:detail.changeCompanyRoles"), accessibleName: t("users:detail.changeCompanyRoles"), icon: ShieldIcon,
                  onSelect: (trigger) => openCompanyDialog({ mode: "roles", assignment, version: member.version, returnFocusTo: trigger }) },
                { label: t("users:detail.removeCompanyAction"), accessibleName: t("users:detail.removeCompanyAction"), icon: UserMinusIcon, destructive: true,
                  onSelect: (trigger) => setRemoval({ companyId: company.companyId, version: member.version, trigger }) },
              ]} /> : null}
            </ListItem>;
          })}
        </List>}
    </Section>
    </div>
  </div>;

  // Lo de cada módulo se carga al abrir su pestaña, con su espera adentro de ella y no en la de la pantalla entera.
  const moduleTabItems = moduleTabs.map((item): PageTab => ({ value: item.value, label: t(item.labelKey), keepMounted: true, className: "flex flex-1 flex-col",
    content: openedTabs.has(item.value) ? <Suspense fallback={<p role="status" className="p-4">{t("common:states.loading")}</p>}>
      <item.Content memberId={memberId} self={self} onDirtyChange={(dirty) => markTabDirty(item.value, dirty)} />
    </Suspense> : null }));

  return <>
    <Page footerActions={!pendingDeletion} cover={{ leading: initials(member.displayName, "@") }} banner={edit.banner} backTo={back} title={displayName || t("users:detail.title")} summary={summary}
      titleAside={proposing ? <AssistantProposalMark /> : undefined}
      phoneSubtitle={organizationName} phoneBody={inModuleTab ? "flush" : "gray"}
      // Usuario-Base2: «Reenviar invitación» va a la vista, en la caja «Invitación»; el ⋮ queda con revocarla o quitar (209).
      moreActions={canActOnInvitation || (canManage && isMember) ? { label: t("users:detail.moreActions"), items: [
        { label: t("users:actions.revoke"), icon: CloseIcon, onSelect: () => setConfirmAction("revoke"), destructive: true, hidden: !canActOnInvitation },
        { label: t("users:actions.remove"), icon: UserMinusIcon, onSelect: openRemove, destructive: true, hidden: !isMember },
      ] } : undefined}
      // FRM-Usuario-Datos: en la pestaña de un módulo, sus botones van adentro de ella; los del acceso, solo en «Acceso».
      actions={canManage && !inModuleTab ? pendingDeletion
        ? <Button type="button" variant="danger" onClick={openRemove}>{t("users:actions.remove")}</Button>
        : <>
          <Button type="button" variant="outline" onClick={() => discard()}>{t("users:detail.discard")}</Button>
          {/* «Criterio · Botones»: se apaga solo sin cambios; no espera a los roles ni a las empresas. */}
          <Button type="submit" form="user-access" disabled={!isDirty} pending={save.isPending}>
            {t("users:detail.save")}
          </Button>
        </> : undefined}
      tabs={moduleTabs.length > 0 ? { label: t("users:detail.tabsLabel"), value: tab, onValueChange: openTab, items: [
        { value: accessTab, label: t("users:detail.accessTab"), content: accessBody }, ...moduleTabItems] } : undefined}>
      {accessBody}
    </Page>
    {/* Tablero M-Usuario (v99): el estado, con tilde y sin descripción, se elige y la hoja se cierra. Los roles van en la
        pieza (arriba, la fila de «Roles de la organización»). */}
    <ChoiceSheet open={editable && sheet === "state"} onOpenChange={(open) => { if (!open) setSheet(null); }} title={t("users:detail.status")}>
      {(["Active", "Inactive"] as const).map((value) => <RadioRow key={value} name="user-state" label={t(`users:states.${value}`)}
        checked={current.isActive === (value === "Active")} onChoose={() => { changeAccess({ isActive: value === "Active" }); setSheet(null); }} />)}
    </ChoiceSheet>
    {editable && companyDialog ? <UserCompanyDialog mode={companyDialog.mode} assignment={companyDialog.assignment} companyName={companyName(companyDialog.assignment.companyId)}
      assignedRoles={member.companies.find((company) => company.companyId === companyDialog.assignment.companyId)?.roles}
      excludedCompanyIds={[...assignedCompanyIds]} companies={activeCompanies.filter((company) => !assignedCompanyIds.has(company.id))} roles={companyRoles} pending={save.isPending} error={dialogError}
      returnFocusTo={companyDialog.returnFocusTo} onEdit={companyFailure.clear} onClose={companyFailure.close}
      onSave={(assignment) => saveCompanyDialog(companyDialog, assignment)} /> : null}
    {removingCompany && removal ? <ConfirmDialog open destructive returnFocusTo={removal.trigger}
      onOpenChange={(open) => { if (!open) setRemoval(null); }}
      title={t("users:detail.confirm.removeCompany", { name: displayName, company: removingCompany.companyName })}
      description={t("users:detail.confirm.removeCompanyDescription", { organization: organizationName })}
      confirmLabel={t("users:confirm.removeConfirm")} pending={save.isPending} pendingLabel={t("users:confirm.removing")}
      onConfirm={() => {
        if (!removal || !removingCompany || save.isPending) return;
        saveCompanies(changeableAssignments.filter((item) => item.companyId !== removal.companyId),
          t("users:detail.messages.companyRemoved", { name: displayName, company: removingCompany.companyName }), "page", removal.version);
      }} /> : null}
    {/* Si «Volver al Asistente» sale con cambios, «¿Salir sin guardar?» va sola: nunca diálogo sobre diálogo. Quedarse la repone. */}
    <ConfirmDialog open={confirmation !== null && !edit.isBlocked} onOpenChange={(open) => {
      if (open) return;
      setConfirmAction(null);
      if (removing) closeRemoveProposal(removing.proposalId);
    }} destructive={shownConfirm !== "disable"}
      title={confirmation?.title ?? ""} titleAside={removing ? <AssistantProposalMark /> : undefined}
      description={confirmation?.description} banner={confirmation?.banner} notice={confirmation?.notice} confirmLabel={confirmation?.label ?? ""}
      pending={confirmation?.pending ?? false} pendingLabel={confirmation?.pendingLabel}
      onConfirm={() => confirmation?.run()} />
    {canActOnInvitation ? <ResendInvitationDialog resend={confirmResend} name={displayName} person={invitationPerson(member.displayName)} channel={channel} pending={resend.isPending} /> : null}
    {canManage && isMember ? <UserStatusProposal member={member} organization={organizationName} blocked={edit.isBlocked} /> : null}
    {edit.leaveDialog}
  </>;
}
