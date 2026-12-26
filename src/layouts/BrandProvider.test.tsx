import { fireEvent, render, screen } from "@testing-library/react";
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
