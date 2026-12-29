import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthContext, type AuthContextProps } from "react-oidc-context";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import type { MeResponse } from "@/shared/api/types";
import { examples } from "@/shared/brand/palette";
import { fixtureAuth } from "@/test/mocks/authContext";
import { businessUser, visualOwner } from "@/test/mocks/currentUsers";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import { configureI18n } from "@/shared/i18n";
import { BrandProvider } from "./BrandProvider";
import { BrandSelector } from "./components/BrandSelector";

beforeAll(async () => {
  await configureI18n([{ code: "es-AR", languageCode: "es", fallbackCulture: null, isEnabled: true, isDefault: true }]);
});
afterEach(() => { vi.unstubAllGlobals(); sessionStorage.clear(); });

function Location() {
  const location = useLocation();
  return <output>{location.pathname}{location.search}</output>;
}

function show(url: string) {
  return render(<MemoryRouter initialEntries={[url]}>
    <BrandProvider><BrandSelector /><input defaultValue="ana@example.test" /><Location /></BrandProvider>
  </MemoryRouter>);
}

it("empieza en Genérico y permite volver sin recargar ni perder el paso", () => {
  const first = show("/login");
  const generic = screen.getByRole("button", { name: "Genérico" });
  expect(generic).toHaveAttribute("aria-pressed", "true");
  expect(screen.queryByText("Nexobyte")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Nexobyte" }));
  expect(document.documentElement).toHaveAttribute("data-brand", "nexobyte");
  fireEvent.click(generic);
  expect(screen.getByRole("status")).toHaveTextContent("/login?marca=generico");
  first.unmount();
  show("/registro");
  expect(document.documentElement).toHaveAttribute("data-brand", "generico");
});

it("el enlace genérico prevalece sobre la marca elegida en esta pestaña", () => {
  show("/login/empresa?marca=del-sud").unmount();
  show("/login/empresa?marca=generico");
  expect(screen.getByRole("button", { name: "Genérico" })).toHaveAttribute("aria-pressed", "true");
});

it.each([["nexobyte", "Nexobyte"], ["tower-travel", "Tower Travel"], ["del-sud", "Droguería del Sud"]])(
  "recuerda %s al volver de la autorización en la misma pestaña", (key, name) => {
    const first = show("/login?marca=" + key);
    expect(screen.getByRole("button", { name })).toHaveAttribute("aria-pressed", "true");
    expect(document.title).toBe(name);
    expect(document.documentElement.hasAttribute("data-cabecera")).toBe(key === "del-sud");
    first.unmount();
    expect(document.documentElement).not.toHaveAttribute("data-brand");
    expect(document.documentElement).not.toHaveAttribute("data-cabecera");
    show("/login?returnUrl=%2Finvitacion");
    expect(document.documentElement).toHaveAttribute("data-brand", key);
    expect(document.documentElement.hasAttribute("data-cabecera")).toBe(key === "del-sud");
  },
);

it("cambia solo la marca, conserva el destino y el formulario, incluso sin almacenamiento", () => {
  vi.stubGlobal("sessionStorage", { getItem: () => { throw Error(); }, setItem: () => { throw Error(); } });
  show("/login/empresa?marca=del-sud&returnUrl=%2Finvitacion");
  const field = screen.getByRole("textbox");
  fireEvent.change(field, { target: { value: "otra@example.test" } });
  fireEvent.click(screen.getByRole("button", { name: "Tower Travel" }));
  expect(document.documentElement).toHaveAttribute("data-brand", "tower-travel");
  expect(screen.getByRole("textbox")).toHaveValue("otra@example.test");
  expect(screen.getByRole("status")).toHaveTextContent("/login/empresa?marca=tower-travel&returnUrl=%2Finvitacion");
});

it.each(["/login?marca=constructor", "/login?marca=https://otro.test", "/org?marca=nexobyte"])(
  "no aplica marcas ajenas al catálogo o fuera del ingreso en %s", (url) => {
    show(url);
    expect(document.documentElement).toHaveAttribute("data-brand", "generico");
  },
);

const acme = { ...businessUser, organizationBrand: { ...examples.night, version: 1, font: "poppins" } };
const beta = { ...visualOwner, organizationBrand: { ...examples.sky, version: 1 } };

function session(auth: AuthContextProps, account: MeResponse, path = "/org", client = new QueryClient()) {
  if (!client.getQueryData(currentUserQueryKey)) client.setQueryData(currentUserQueryKey, account);
  return <QueryClientProvider client={client}><AuthContext.Provider value={auth}>
    <MemoryRouter initialEntries={[path]}><BrandProvider><BrandSelector /></BrandProvider></MemoryRouter>
  </AuthContext.Provider></QueryClientProvider>;
}

const sheet = () => document.head.querySelector("style[data-organization-brand]");
const root = document.documentElement;

it("descarta una marca en caché de la misma persona en otra organización o de otra persona en la misma", () => {
  const auth = fixtureAuth("visual-owner");
  for (const account of [{ ...acme, id: beta.id }, { ...beta, id: acme.id }]) {
    const view = render(session(auth, account));
    expect(sheet()).toBeNull();
    expect(root).not.toHaveAttribute("data-cabecera");
    expect(root).not.toHaveAttribute("data-enlaces");
    view.unmount();
  }
});

it("pasa de Acme a Beta y a Personal, sin la muestra de ingreso ni la caché de otra organización", async () => {
  const client = new QueryClient();
  show("/login?marca=del-sud").unmount();
  const view = render(session(fixtureAuth("business-admin"), acme, "/org", client));
  expect(root.dataset.brand).toBe("generico");
  expect(root).not.toHaveAttribute("data-cabecera");
  await waitFor(() => expect(root).toHaveAttribute("data-enlaces"));
  expect(sheet()?.textContent).toContain("@media screen");
  expect(sheet()?.textContent).toContain(acme.organizationBrand.colors.primary);
  expect(sheet()?.textContent).toContain("Brand Poppins");
  expect(root.style.getPropertyValue("--marca")).toBe("");
  expect(screen.queryByRole("group")).not.toBeInTheDocument();
  const next = fixtureAuth("visual-owner");
  view.rerender(session(next, acme, "/org", client));
  expect(sheet()).toBeNull();
  expect(root).not.toHaveAttribute("data-enlaces");
  client.setQueryData(currentUserQueryKey, beta);
  await waitFor(() => expect(root).toHaveAttribute("data-cabecera"));
  expect(sheet()?.textContent).toContain(beta.organizationBrand.colors.topBar);
  expect(sheet()?.textContent).not.toContain("Poppins");
  view.rerender(session(fixtureAuth("consumer-empty"), beta));
  expect(sheet()).toBeNull();
  expect(root).not.toHaveAttribute("data-cabecera");
  expect(root.dataset.brand).toBe("generico");
  view.rerender(session({ ...next, isAuthenticated: false }, beta));
  expect(sheet()).toBeNull();
  expect(root.dataset.brand).toBe("generico");
  expect(sessionStorage.length).toBe(1);
  expect(sessionStorage.getItem("arquitecturabasemt.brand")).toBe("del-sud");
});

it.each(["/", "/empresas", "/terminos", "/privacidad", "/login", "/aceptar-terminos"])(
  "no pinta %s con la organización de la sesión", path => {
    render(session(fixtureAuth("business-admin"), acme, path));
    expect(sheet()).toBeNull();
    expect(root.dataset.brand).toBe("generico");
    expect(screen.queryByRole("group")).not.toBeInTheDocument();
  },
);

it.each(["/cuenta", "/mas", "/avisos", "/org/usuarios"])("conserva la marca de Empresa en %s y la limpia al salir", async path => {
  const view = render(session(fixtureAuth("visual-owner"), beta, path));
  await waitFor(() => expect(sheet()?.textContent).toContain(beta.organizationBrand.colors.topBar));
  view.rerender(session({ ...fixtureAuth("visual-owner"), isAuthenticated: false }, beta, path));
  expect(sheet()).toBeNull();
  expect(root).not.toHaveAttribute("data-cabecera");
});

it("recarga desde la sesión, tolera el servidor anterior y no aplica la marca a un operador", async () => {
  const client = new QueryClient();
  const auth = fixtureAuth("business-admin");
  render(session(auth, acme)).unmount();
  expect(sheet()).toBeNull();
  expect(sessionStorage.length).toBe(0);
  const view = render(session(auth, acme, "/org", client));
  await waitFor(() => expect(sheet()?.textContent).toContain(acme.organizationBrand.colors.primary));
  client.setQueryData(currentUserQueryKey, businessUser);
  await waitFor(() => expect(sheet()).toBeNull());
  view.rerender(session(fixtureAuth("platform-operator"), acme));
  expect(sheet()).toBeNull();
});

it("descarta la carga de la paleta si la persona salió antes de recibirla", async () => {
  const view = render(session(fixtureAuth("business-admin"), acme));
  view.rerender(session(fixtureAuth("consumer-empty"), acme));
  await vi.dynamicImportSettled();
  expect(sheet()).toBeNull();
  expect(root).not.toHaveAttribute("data-enlaces");
  expect(root).not.toHaveAttribute("data-cabecera");
});
