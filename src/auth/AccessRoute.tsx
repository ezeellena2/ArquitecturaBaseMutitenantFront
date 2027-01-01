import { lazy, type ReactNode } from "react";
import { useAuth } from "react-oidc-context";
import { Navigate, Outlet, useLocation, useMatches } from "react-router";
import { ForbiddenPage } from "@/areas/public/errors/pages/ForbiddenPage";
import { NotFoundPage } from "@/areas/public/errors/pages/NotFoundPage";
import { LazyBusinessLayout, LazyPersonalLayout } from "@/layouts/lazyLayouts";
import { homeOf, isSelectable, parseAccess, type Access } from "@/tenancy/access";
import { useCurrentUser } from "./useCurrentUser";

const OtherAccessPage = lazy(() => import("@/areas/public/errors/pages/OtherAccessPage").then((module) => ({ default: module.OtherAccessPage })));

const organizationId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isPerson = (access: Access): access is "consumer" | "business" => access === "consumer" || access === "business";

/** Verifica el acceso de la sesión y carga la elección de otro acceso solo cuando el enlace lo requiere. */
export function AccessRoute({ access }: { access: Access }) {
  return useAccessDenial(access) ?? <Outlet />;
}

/** Solo el grupo explícito de Cuenta, Más y Avisos usa el marco del perfil actual. Toda otra ruta exige Empresa. */
export function BusinessOrAccountFrame({ children }: { children: ReactNode }) {
  const denied = useAccessDenial("business");
  const shared = useMatches().some(match => match.id === "account-pages");
  return shared ? children : denied ?? <LazyBusinessLayout />;
}

function useAccessDenial(access: Access) {
  const auth = useAuth();
  const location = useLocation();
  const currentAccess = parseAccess(auth.user?.profile.access);
  const hints = access === "business" ? new URLSearchParams(location.search).getAll("tenant") : [];
  const [hint] = hints;
  const requestedOrganization = hints.length === 1 && hint && organizationId.test(hint) ? hint.toLowerCase() : null;

  // ProtectedRoute conserva el árbol durante la recuperación tras F5.
  if (!auth.user) return null;
  // 290: sin un acceso válido en el token se muestra «No tenés permiso.» en su misma URL, sin redirigir a /sin-permiso.
  if (!currentAccess) return <ForbiddenPage homePath={homeOf("consumer")} standalone />;
  if (currentAccess === access && (!requestedOrganization || requestedOrganization === auth.user.profile.tenant_id)) return null;
  return <OtherAccessRoute access={access} currentAccess={currentAccess} requestedOrganization={requestedOrganization} />;
}

/// F7 (tableros Otro-Acceso y Otro-Acceso-Persona; accesos-y-permisos.md): un link del otro acceso de una persona no la
/// manda al inicio sin decir nada; dice de quién es y ofrece entrar con ese acceso, y al entrar abre el link. Si la cuenta
/// no tiene ese acceso (Plataforma, o una empresa sin organizaciones para elegir), el link no existe para ella. El inicio
/// personal («/») es el inicio de siempre, no un link, y un operador sigue yendo al inicio de Plataforma.
function OtherAccessRoute({ access, currentAccess, requestedOrganization }: {
  access: Access;
  currentAccess: Access;
  requestedOrganization: string | null;
}) {
  const location = useLocation();
  const { data: me, isPending } = useCurrentUser();

  if (!isPerson(currentAccess) || location.pathname === homeOf("consumer")) return <Navigate to={homeOf(currentAccess)} replace />;
  const frame = (content: ReactNode) => currentAccess === "consumer" ? <LazyPersonalLayout>{content}</LazyPersonalLayout> : <LazyBusinessLayout>{content}</LazyBusinessLayout>;
  const organizations = (me?.organizations ?? []).filter((organization) =>
    isSelectable(organization) && (!requestedOrganization || organization.id.toLowerCase() === requestedOrganization));
  if (requestedOrganization && isPending) return frame(null);
  if (!isPerson(access) || (access === "business" && organizations.length === 0)) return frame(<NotFoundPage homePath={homeOf(currentAccess)} />);
  const search = new URLSearchParams(location.search);
  if (requestedOrganization) search.delete("tenant");
  const query = requestedOrganization && search.size ? `?${search.toString()}` : requestedOrganization ? "" : location.search;
  const returnTo = `${location.pathname}${query}${location.hash}`;
  return frame(<OtherAccessPage key={requestedOrganization ?? access} target={access} returnTo={returnTo} organizations={organizations} />);
}
