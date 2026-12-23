import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { BrandProvider } from "./BrandProvider";
import { AuthLayout } from "./AuthLayout";

beforeAll(async () => {
  await configureI18n([
    { code: "es-AR", languageCode: "es", fallbackCulture: null, isEnabled: true, isDefault: true },
    { code: "en-US", languageCode: "en", fallbackCulture: "es-AR", isEnabled: true, isDefault: false },
  ]);
});
afterEach(async () => {
  sessionStorage.clear();
  await act(async () => { await changeCulture("es-AR"); });
});

function show(access: "consumer" | "business") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter><AuthLayout access={access}><h1>{"Ingresá a tu cuenta"}</h1></AuthLayout></MemoryRouter></QueryClientProvider>);
}

describe("AuthLayout", () => {
  it("divide escritorio en formulario y panel; en teléfono deja una columna", async () => {
    const { container } = show("consumer");

    expect(container.firstElementChild).toHaveClass("md:grid-cols-2");
    expect(screen.getByRole("main")).toHaveClass("md:items-center");
    expect(screen.getByRole("heading", { name: "Ingresá a tu cuenta" })).toBeVisible();
    expect(screen.getByTestId("auth-brand-panel")).toHaveClass("hidden", "md:flex");
    expect(screen.getByRole("link", { name: "ArquitecturaBase" })).toHaveAttribute("href", "/");
    // La marca, con el espaciado del tablero (.auth-top, -0.01em): `tracking-tight` la apretaba 3 a 4 px.
    expect(screen.getByRole("link", { name: "ArquitecturaBase" })).toHaveClass("tracking-[-0.01em]");
    // 173 («Criterio · Marco»): la marca es el nombre, en negrita, sin el cuadrado con degradé.
    expect(screen.getByRole("link", { name: "ArquitecturaBase" }).querySelector(".brand-mark, span")).toBeNull();
    expect(screen.getByTestId("auth-brand-panel").querySelectorAll("li svg")).toHaveLength(3);
    expect(screen.getByRole("link", { name: "Términos" })).toHaveAttribute("href", "/terminos");
    expect(screen.getByRole("link", { name: "Privacidad" })).toHaveAttribute("href", "/privacidad");
    expect(await screen.findByRole("button", { name: "Español" })).toHaveAttribute("aria-pressed", "true");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("V7E mantiene el formulario al cambiar la marca desde la cabecera", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const user = userEvent.setup();
    render(<QueryClientProvider client={client}><MemoryRouter initialEntries={["/login?marca=generico"]}><BrandProvider>
      <AuthLayout access="consumer"><input aria-label="Correo" /></AuthLayout>
    </BrandProvider></MemoryRouter></QueryClientProvider>);
    const header = screen.getByRole("banner");
    expect(header).toContainElement(screen.getByRole("link", { name: "Portal" }));
    expect(header).toContainElement(screen.getByRole("group", { name: "Marca visual" }));
    expect(screen.getByTestId("auth-brand-panel").querySelector("img")).toHaveAttribute("src", "/brands/generico-cover.svg");
    const field = screen.getByRole("textbox", { name: "Correo" });
    await user.type(field, "ana@example.test");
    await user.click(screen.getByRole("button", { name: "Tower Travel" }));
    expect(screen.getByTestId("auth-brand-panel").querySelector("img")).toHaveAttribute("src", "/brands/tower-travel-cover.svg");
    expect(screen.getByRole("main")).toContainElement(field);
    expect(field).toHaveValue("ana@example.test");
  });

  it("E21 usa la portada seleccionada sin lema al aceptar términos", () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><BrandProvider>
      <AuthLayout access="consumer" brandPanel="blank"><h1>{"Términos"}</h1></AuthLayout>
    </BrandProvider></MemoryRouter></QueryClientProvider>);
    const panel = screen.getByTestId("auth-brand-panel");
    expect(panel.querySelector("img")).toHaveAttribute("alt", "");
    expect(panel).toHaveTextContent(/^$/);
  });

  it("el panel cambia al mensaje aprobado para la puerta de empresas", () => {
    show("business");
    expect(screen.getByText("Para empresas")).toBeInTheDocument();
    expect(screen.getByText("Tu grupo y todas sus empresas en un solo lugar.")).toBeInTheDocument();
    expect(screen.getByText("Usuarios con roles por organización y por empresa.")).toBeInTheDocument();
    const panel = screen.getByTestId("auth-brand-panel");
    expect(panel.querySelector("ul")).toHaveClass("font-normal", "text-[var(--superficie)]/90");
    expect(panel.querySelector("li:first-child svg path")?.getAttribute("d"))
      .toBe("M4 21V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v16");
  });

  // Tablero Registro-Empresa: el rótulo de arriba es texto plano, sin pastilla, y el registro de empresa cambia el
  // párrafo por «Quedás como Dueño…».
  it("el rótulo va como texto plano y el párrafo se puede cambiar", () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><MemoryRouter><AuthLayout access="business" panelIntro="Quedás como Dueño: sumás las empresas.">
      <h1>{"Tu organización"}</h1></AuthLayout></MemoryRouter></QueryClientProvider>);

    const kicker = screen.getByText("Para empresas");
    expect(kicker).toHaveClass("text-[0.8125rem]", "font-semibold");
    expect(kicker).not.toHaveClass("rounded-full", "px-3");
    expect(screen.getByText("Quedás como Dueño: sumás las empresas.")).toBeInTheDocument();
    expect(screen.queryByText(/Con la misma cuenta/)).not.toBeInTheDocument();
  });

  it("usa el candado simple del tablero para el acceso personal", () => {
    show("consumer");
    const lock = screen.getByTestId("auth-brand-panel").querySelector("li:nth-child(3) svg");
    expect(lock?.querySelector("rect")?.getAttribute("x")).toBe("5");
    expect(lock?.querySelector("rect")?.getAttribute("y")).toBe("10.5");
  });

  it("ofrece idiomas desde culturas habilitadas y aplica la cultura elegida", async () => {
    const user = userEvent.setup();
    show("consumer");
    const english = await screen.findByRole("button", { name: "English" });
    await user.click(english);
    await waitFor(() => { expect(screen.getByRole("button", { name: "English" })).toHaveAttribute("aria-pressed", "true"); });
    expect(document.documentElement.lang).toBe("en");
  });
});
