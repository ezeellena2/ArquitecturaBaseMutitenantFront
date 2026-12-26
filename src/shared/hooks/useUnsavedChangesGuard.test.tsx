import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { Link, RouterProvider, createMemoryRouter, useNavigate, useSearchParams } from "react-router";
import { useTranslation } from "react-i18next";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { holdLegalAcceptance } from "@/auth/legalHold";
import { holdSession } from "@/auth/sessionHold";
import { useUnsavedChangesGuard } from "./useUnsavedChangesGuard";
import { configureI18n } from "@/shared/i18n";
import { discardUnsavedWork, hasUnsavedWork } from "@/shared/lib/unsavedWork";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { Tabs, TabsList, TabsTrigger } from "@/shared/ui/tabs";
import { renderWithProviders } from "@/test/utils/renderWithProviders";

beforeAll(async () => {
  await configureI18n([
    { code: "es-AR", languageCode: "es", fallbackCulture: null, isEnabled: true, isDefault: true },
    { code: "en-US", languageCode: "en", fallbackCulture: "es-AR", isEnabled: true, isDefault: false },
  ]);
});

/// Una pantalla de edición mínima, que monta el `ConfirmDialog` como lo va a hacer la del rol: abierto
/// mientras la guarda frena una salida, "Salir sin guardar" sale y cerrarlo de cualquier otra forma se queda.
function Editor({ searchKeys, onNavigationAttempt }: { searchKeys?: readonly string[]; onNavigationAttempt?: () => void }) {
  const [dirty, setDirty] = useState(false);
  const guard = useUnsavedChangesGuard(dirty, searchKeys, onNavigationAttempt);
  const navigate = useNavigate();
  const { t } = useTranslation("errors");
  const [search, setSearch] = useSearchParams();

  return (
    <>
      <h1>{"Editar el rol"}</h1>
      <p>{dirty ? "Con cambios" : "Sin cambios"}</p>
      <button type="button" onClick={() => setDirty(true)}>
        {"Cambiar algo"}
      </button>
      <Tabs value={search.get("seccion") ?? "datos"} onValueChange={(seccion) => setSearch({ seccion })}>
        <TabsList><TabsTrigger value="datos">{"Datos"}</TabsTrigger><TabsTrigger value="permisos">{"Permisos"}</TabsTrigger></TabsList>
      </Tabs>
      <Link to="/roles">{"Volver al listado"}</Link>
      <Link to="?seccion=permisos">{"Ir a los permisos"}</Link>
      <button
        type="button"
        onClick={() => {
          guard.allowNextNavigation();
          void navigate("/roles/def");
        }}
      >
        {"Guardar y pasar al siguiente"}
      </button>
      <ConfirmDialog
        open={guard.isBlocked}
        onOpenChange={(next) => {
          if (!next) {
            guard.stay();
          }
        }}
        title={t("unsaved.title")}
        description={t("unsaved.description")}
        confirmLabel={t("unsaved.leave")}
        cancelLabel={t("unsaved.continueEditing")}
        destructive
        onConfirm={guard.leave}
      />
    </>
  );
}

function renderEditor(initialEntries = ["/roles/abc"], searchKeys?: readonly string[], onNavigationAttempt?: () => void) {
  const router = createMemoryRouter(
    [
      { path: "/roles", element: <h1>{"Listado de roles"}</h1> },
      { path: "/roles/:roleId", element: <Editor searchKeys={searchKeys} onNavigationAttempt={onNavigationAttempt} /> },
    ],
    { initialEntries, initialIndex: initialEntries.length - 1 },
  );

  renderWithProviders(<RouterProvider router={router} />);

  return router;
}

async function makeAChange() {
  await userEvent.click(await screen.findByRole("button", { name: "Cambiar algo" }));
  expect(screen.getByText("Con cambios")).toBeInTheDocument();
}

/// La sesión termina con cambios. `leave` toca «Salir sin guardar» con el puntero de verdad: un diálogo oculto encima lo dejaría
/// sin responder.
function holdUntilLeaving() {
  const result = vi.fn();
  act(() => { void holdSession({ access: "business", account: "lucia", signInHref: "/login/empresa", resume: async () => undefined }).then(result); });
  return { async leave() {
    await userEvent.click(within(screen.getByRole("dialog", { name: "Tu sesión se cerró" })).getByRole("button", { name: "Salir sin guardar" }));
    await waitFor(() => expect(result).toHaveBeenCalledExactlyOnceWith(undefined));
  } };
}

describe("useUnsavedChangesGuard", () => {
  it.each([false, true])("notifica la salida antes de cambiar o bloquear la ruta, dirty=%s", async (dirty) => {
    const observed: string[] = [];
    const notify = vi.fn(() => observed.push(router.state.location.pathname));
    const router = renderEditor(undefined, undefined, notify);
    await screen.findByRole("button", { name: "Cambiar algo" });
    if (dirty) await makeAChange();
    await act(() => router.navigate("/roles"));
    expect(notify).toHaveBeenCalledOnce();
    expect(observed).toEqual(["/roles/abc"]);
    expect(router.state.location.pathname).toBe(dirty ? "/roles/abc" : "/roles");
  });
  it("notifica sólo la query que abandona el grupo elegido", async () => {
    const notify = vi.fn();
    const router = renderEditor(undefined, ["seccion"], notify);
    await makeAChange();
    await act(() => router.navigate("?page=2"));
    expect(notify).not.toHaveBeenCalled();
    await act(() => router.navigate("?seccion=permisos"));
    expect(notify).toHaveBeenCalledOnce();
    expect(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" })).toBeVisible();
  });
  it("bloquea sólo las claves query elegidas también al volver con el historial", async () => {
    const router = renderEditor(["/roles/abc?seccion=permisos", "/roles/abc?seccion=datos"], ["seccion"]);
    await makeAChange();
    await act(() => router.navigate("?seccion=datos&page=2"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await act(() => router.navigate(-2));
    expect(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" })).toBeVisible();
    expect(router.state.location.search).toBe("?seccion=datos&page=2");
  });
  // El aviso le devuelve el foco a la pestaña tocada: que lo reciba no puede volver a pedir la salida.
  it.each(["{Enter}", "{Escape}"])("después de tocar otra pestaña, «Seguir editando» deja seguir (%s)", async (key) => {
    const user = userEvent.setup();
    const router = renderEditor(["/roles/abc?seccion=datos"], ["seccion"]);
    await makeAChange();
    const permissions = screen.getByRole("tab", { name: "Permisos" });
    act(() => permissions.focus());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(permissions);
    await waitFor(() => expect(screen.getByRole("button", { name: "Seguir editando" })).toHaveFocus());
    await user.keyboard(key);

    await waitFor(() => expect(permissions).toHaveFocus());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Datos" })).toHaveAttribute("aria-selected", "true");
    expect(router.state.location.search).toBe("?seccion=datos");
    expect(screen.getByText("Con cambios")).toBeInTheDocument();
  });
  it("leaves right away when there is nothing to lose", async () => {
    const router = renderEditor();

    await userEvent.click(await screen.findByRole("link", { name: "Volver al listado" }));

    expect(await screen.findByRole("heading", { name: "Listado de roles" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/roles");
  });

  it("stops a way out while there are unsaved changes", async () => {
    const router = renderEditor();
    await makeAChange();

    await userEvent.click(screen.getByRole("link", { name: "Volver al listado" }));

    expect(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" })).toHaveTextContent("Se pierde lo que cambiaste acá.");
    expect(router.state.location.pathname).toBe("/roles/abc");
  });

  it("stays with the changes when the person keeps editing, and asks again on the next way out", async () => {
    const router = renderEditor();
    await makeAChange();
    await userEvent.click(screen.getByRole("link", { name: "Volver al listado" }));

    await userEvent.click(await screen.findByRole("button", { name: "Seguir editando" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe("/roles/abc");
    expect(screen.getByText("Con cambios")).toBeInTheDocument();

    // Quedarse no apaga la guarda: la próxima salida vuelve a preguntar.
    await userEvent.click(screen.getByRole("link", { name: "Volver al listado" }));
    expect(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" })).toBeInTheDocument();
  });

  it("leaves when the person discards the changes", async () => {
    const router = renderEditor();
    await makeAChange();
    await userEvent.click(screen.getByRole("link", { name: "Volver al listado" }));

    await userEvent.click(await screen.findByRole("button", { name: "Salir sin guardar" }));

    expect(await screen.findByRole("heading", { name: "Listado de roles" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/roles");
  });

  it("leaves through the browser's Back button when the person discards the changes", async () => {
    // Con el Atrás, `proceed()` no navega en el momento: vuelve a mover el historial más tarde. El
    // `ConfirmDialog` llama a "Salir sin guardar" y enseguida se cierra, en el mismo clic; si ese cierre hiciera
    // `reset()`, la salida se volvería a evaluar con los cambios todavía puestos y el diálogo reaparecería.
    const router = renderEditor(["/roles", "/roles/abc"]);
    await makeAChange();

    await act(() => router.navigate(-1));

    expect(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/roles/abc");

    await userEvent.click(screen.getByRole("button", { name: "Salir sin guardar" }));

    expect(await screen.findByRole("heading", { name: "Listado de roles" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/roles");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("lets exactly one navigation through after allowNextNavigation", async () => {
    // Es lo que usa el guardado: lo guardado ya no se pierde, así que volver al listado no pregunta. Pero
    // el permiso vale para esa salida y nada más.
    const router = renderEditor();
    await makeAChange();

    await userEvent.click(screen.getByRole("button", { name: "Guardar y pasar al siguiente" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/roles/def"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("Con cambios")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("link", { name: "Volver al listado" }));

    expect(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/roles/def");
  });

  it("does not ask when only the query string changes", async () => {
    // Guarda salidas de la pantalla, no cualquier cambio de la URL: en la misma ruta, lo escrito sigue ahí.
    const router = renderEditor();
    await makeAChange();

    await userEvent.click(screen.getByRole("link", { name: "Ir a los permisos" }));

    await waitFor(() => expect(router.state.location.search).toBe("?seccion=permisos"));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("asks the browser to confirm a reload only while there are unsaved changes", async () => {
    // Recargar o cerrar la pestaña no pasa por el router, así que ahí el que pregunta es el navegador.
    renderEditor();
    await screen.findByRole("button", { name: "Cambiar algo" });

    const whileClean = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(whileClean);
    expect(whileClean.defaultPrevented).toBe(false);

    await makeAChange();

    const whileDirty = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(whileDirty);
    expect(whileDirty.defaultPrevented).toBe(true);
  });

  it("anota lo que no se guardó mientras está en la pantalla, y al descartarlo el navegador no vuelve a preguntar", async () => {
    renderEditor();
    await screen.findByRole("button", { name: "Cambiar algo" });
    expect(hasUnsavedWork()).toBe(false);
    await makeAChange();
    expect(hasUnsavedWork()).toBe(true);

    discardUnsavedWork();
    const leaving = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(leaving);
    expect(leaving.defaultPrevented).toBe(false);
  });

  it("con «Tu sesión se cerró» a la vista, Atrás no abandona ni tapa el aviso", async () => {
    const notify = vi.fn();
    const router = renderEditor(["/roles", "/roles/abc"], undefined, notify);
    await makeAChange();
    const held = holdUntilLeaving();
    expect(await screen.findByRole("dialog", { name: "Tu sesión se cerró" })).toBeVisible();

    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe("/roles/abc");
    expect(notify).not.toHaveBeenCalled();
    await held.leave();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    // Después, Atrás vuelve a preguntar.
    await act(() => router.navigate(-1));
    expect(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" })).toBeVisible();
  });

  it("con el aviso a la vista, lo que se terminó de guardar sale de la pantalla", async () => {
    const router = renderEditor();
    await makeAChange();
    const held = holdUntilLeaving();
    expect(await screen.findByRole("dialog", { name: "Tu sesión se cerró" })).toBeVisible();

    // La respuesta de un guardado aceptado antes llega con el aviso puesto.
    act(() => screen.getByText("Guardar y pasar al siguiente").click());
    await waitFor(() => expect(router.state.location.pathname).toBe("/roles/def"));
    await held.leave();
  });

  it("si la pregunta ya estaba abierta, espera debajo del aviso y vuelve para contestarla", async () => {
    const router = renderEditor(["/roles", "/roles/abc"]);
    await makeAChange();
    await act(() => router.navigate(-1));
    expect(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" })).toBeVisible();

    const held = holdUntilLeaving();
    expect(await screen.findByRole("dialog", { name: "Tu sesión se cerró" })).toBeVisible();
    await act(() => router.navigate(-1));
    await held.leave();

    expect(await screen.findByRole("dialog", { name: "¿Salir sin guardar?" })).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Seguir editando" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe("/roles/abc");
  });

  it("al irse de la pantalla ya no queda nada anotado", async () => {
    renderEditor();
    await makeAChange();
    expect(hasUnsavedWork()).toBe(true);
    cleanup();
    expect(hasUnsavedWork()).toBe(false);
  });

  it("con «Actualizamos los términos» a la vista, Atrás no abandona ni tapa el aviso", async () => {
    const notify = vi.fn();
    const router = renderEditor(["/roles", "/roles/abc"], undefined, notify);
    await makeAChange();
    const result = vi.fn();
    act(() => { void holdLegalAcceptance({ access: "business", account: "lucia", acceptHref: "/aceptar-terminos?resume=1&access=business", check: async () => "pending" }).then(result); });
    expect(await screen.findByRole("dialog", { name: "Actualizamos los términos" })).toBeVisible();

    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe("/roles/abc");
    expect(notify).not.toHaveBeenCalled();

    await userEvent.click(within(screen.getByRole("dialog", { name: "Actualizamos los términos" })).getByRole("button", { name: "Salir sin guardar" }));
    await waitFor(() => expect(result).toHaveBeenCalledExactlyOnceWith(false));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
