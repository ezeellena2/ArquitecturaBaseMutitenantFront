import { MutationCache, QueryCache, QueryClient, type DefaultOptions } from "@tanstack/react-query";
import i18n from "@/shared/i18n";
import { copyToClipboard } from "@/shared/lib/clipboard";
import { toastError, toastErrorWithCode, toastSuccess } from "@/shared/ui/sonner";
import { serverErrorAction } from "./serverErrorAction";
import { ApiError } from "./ApiError";
import { clearAccessError, getAccessError, publishAccessError } from "./accessErrorStore";
import { apiErrorMessage, isGenericApiError, isOrganizationUnavailableError, isPermissionLossError, rateLimitMessage } from "./errorMessage";
import { currentUserQueryKey } from "./queryKeys";
import type { MeResponse } from "./types";

export { currentUserQueryKey };

/// Lo que una consulta le dice al manejo global de errores.
interface AppQueryMeta extends Record<string, unknown> {
  /** La pantalla muestra el error en su lugar (tabla con «Reintentar», ficha con su error): sin aviso abajo. */
  silent?: boolean;
  /** Es la consulta principal de la pantalla: un 403 la reemplaza por «No tenés permiso» o la organización no disponible. */
  blocksView?: boolean;
  /** Una consulta que prueba algo mientras se edita (vista previa): un 403 de permiso relee `/api/me` y la ficha sin repetirse en bucle (290). */
  refreshesScreenOnForbidden?: boolean;
}

/// Lo que una mutación le dice al manejo global de errores.
interface AppMutationMeta extends Record<string, unknown> {
  /** La pantalla muestra también red, 5xx y 429 en su lugar (el ingreso, con la cuenta regresiva en el botón): sin aviso abajo. */
  handlesError?: boolean;
  /** La pantalla dice el límite de uso (429) en el lugar de la acción, con su cuenta (P2); red y 5xx siguen avisándose abajo. */
  handlesRateLimit?: boolean;
}

declare module "@tanstack/react-query" {
  interface Register {
    queryMeta: AppQueryMeta;
    mutationMeta: AppMutationMeta;
  }
}

const legalAcceptanceRequired = "Legal.AcceptanceRequired";

async function copyTraceId(traceId: string): Promise<void> {
  if (await copyToClipboard(traceId)) toastSuccess(i18n.t("codeCopied", { ns: "errors" }));
  else toastError(i18n.t("codeCopyFailed", { ns: "errors" }));
}

/// Red, 5xx y 429, iguales para consultas y mutaciones («Criterio · Avisos»): sin conexión, «Reintentar» vuelve a
/// pedir lo mismo; un 5xx ofrece copiar el código de seguimiento, que no se muestra; un 429 nunca se reintenta solo, y
/// un tope diario dice el suyo (`rateLimitMessage`).
function toastGenericError(client: QueryClient, error: ApiError, retry: () => void, isCurrent: () => boolean): void {
  const guarded = (run: () => void) => () => isCurrent() ? run() : undefined;
  if (error.isNetworkError) {
    toastError(apiErrorMessage(error, i18n.t), { action: { label: i18n.t("actions.retry"), onClick: guarded(retry) } });
  } else if (error.status === 429) {
    toastError(rateLimitMessage(error, i18n.t));
  } else if (error.traceId) {
    const traceId = error.traceId;
    const report = error.status >= 500 && error.status < 600 ? serverErrorAction(client, traceId) : undefined;
    toastErrorWithCode(apiErrorMessage(error, i18n.t), { label: i18n.t("copyCode", { ns: "errors" }), onClick: guarded(() => copyTraceId(traceId)) },
      report && { ...report, onClick: guarded(report.onClick) });
  } else {
    toastError(apiErrorMessage(error, i18n.t));
  }
}

/// El cliente HTTP solo transporta. Un 403 cambia la pantalla entera solo si viene de la consulta principal
/// (`meta.blocksView`); el de una consulta secundaria (opciones de un filtro, un conteo) queda en su lugar. Los términos
/// nuevos siguen su camino: bloquean desde cualquier consulta o mutación, y los resuelve `LegalAcceptanceGate`.
function publishesAccessError(error: ApiError, blocksView: boolean): boolean {
  return error.status === 403 && (error.code === legalAcceptanceRequired || blocksView);
}

const appDefaults: DefaultOptions = {
  queries: {
    staleTime: 30_000,
    retry: (failureCount, error) => failureCount < 2 && (!(error instanceof ApiError) || error.isNetworkError),
  },
};

/// La app usa el cliente de abajo; los tests crean uno por render con los mismos avisos y sus propias opciones.
export function createQueryClient(defaultOptions: DefaultOptions = appDefaults): QueryClient {
  // Un aviso con acción puede durar más que la entrada en caché. El vencimiento individual
  // conserva el reintento, pero clear() al cambiar de perfil invalida hasta los clics retenidos.
  let sessionRequests = new WeakSet<object>();
  class SessionClient extends QueryClient {
    override clear() {
      sessionRequests = new WeakSet();
      super.clear();
    }
  }
  const client: QueryClient = new SessionClient({
    queryCache: new QueryCache({
      onSuccess: (data, query) => {
        if (!sessionRequests.has(query)) return;
        const current = getAccessError();
        if (!current || query.queryKey[0] !== currentUserQueryKey[0] || !isOrganizationUnavailableError(current)) return;
        const me = data as MeResponse | undefined;
        const active = me?.organizations?.find((organization) => organization.id === me.activeTenantId);
        if (active && active.id === current.problem.tenantId && active.status === "Active") {
          clearAccessError();
        }
      },
      onError: (error, query) => {
        if (!(error instanceof ApiError)) return;
        const origin = sessionRequests;
        if (!origin.has(query)) return;
        if (publishesAccessError(error, query.meta?.blocksView === true)) publishAccessError(error);
        if (query.meta?.refreshesScreenOnForbidden === true && isPermissionLossError(error)) {
          void client.invalidateQueries({
            predicate: (active) => active !== query && (active.queryKey[0] === currentUserQueryKey[0] || active.meta?.blocksView === true),
          });
        }
        if (query.meta?.silent === true) return;

        // La pantalla dueña del acceso resuelve estos estados.
        if (error.status === 401 || error.status === 403) return;

        // Las queries no tienen un botón iniciador para mostrar la cuenta regresiva de un 429.
        if (isGenericApiError(error)) {
          toastGenericError(client, error, () => { void query.fetch().catch(() => undefined); }, () => sessionRequests === origin);
        } else toastError(apiErrorMessage(error, i18n.t));
      },
    }),
    mutationCache: new MutationCache({
      onError: (error, variables, _context, mutation) => {
        if (!(error instanceof ApiError)) return;
        const origin = sessionRequests;
        if (!origin.has(mutation)) return;
        const isCurrent = () => sessionRequests === origin;
        // Los términos nuevos bloquean la app; un 403 de pérdida de permiso al guardar vuelve a leer permisos y pantalla (290).
        if (publishesAccessError(error, false)) publishAccessError(error);
        if (mutation.meta?.handlesError !== true && isPermissionLossError(error)) {
          if (isOrganizationUnavailableError(error) && typeof error.problem.organizationName === "string" && typeof error.problem.tenantId === "string") {
            const me = client.getQueryData<MeResponse>(currentUserQueryKey);
            if (!me?.activeTenantId || me.activeTenantId === error.problem.tenantId) {
              publishAccessError(error);
            }
          }
          void client.invalidateQueries();
          return;
        }
        // Los errores de negocio los muestra la pantalla, en el formulario o en su aviso (actionErrorMessage).
        if (mutation.meta?.handlesError === true || !isGenericApiError(error)) return;
        // P2 (E9): la pantalla que dice el límite en el lugar de la acción, con su cuenta, no repite el aviso abajo.
        if (error.status === 429 && mutation.meta?.handlesRateLimit === true) return;
        // «Reintentar» repite la misma mutación con lo mismo: la clave idempotente se conserva ante red y 5xx, y
        // corren otra vez sus callbacks, así que la pantalla termina igual que si hubiera salido bien la primera vez.
        toastGenericError(client, error, () => { void mutation.execute(variables).catch(() => undefined); }, isCurrent);
      },
    }),
    defaultOptions,
  });
  client.getQueryCache().subscribe(event => {
    if (event.type === "added") sessionRequests.add(event.query);
  });
  client.getMutationCache().subscribe(event => {
    if (event.type === "added") sessionRequests.add(event.mutation);
  });
  return client;
}

/** Cliente compartido de la aplicación para mantener lecturas y avisos en una misma sesión. */
export const queryClient = createQueryClient();
