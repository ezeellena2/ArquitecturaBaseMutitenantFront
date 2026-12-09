import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { configureI18n } from "@/shared/i18n";
import { emulatedScreen } from "@/test/utils/printMedia";
import { businessNavigation } from "./navigation/business";
import { PrivateLayoutFrame } from "./PrivateLayoutFrame";

vi.mock("@/auth/useCurrentUser", () => ({ useCurrentUser: () => ({ data: { displayName: "Ana", email: "ana@example.com", activeTenantId: "empresa-a", organizations: [{ id: "empresa-a", name: "Empresa A" }], features: [], effectivePermissions: { platform: [], organization: [], companies: {} } } }) }));
vi.mock("@/auth/useLiveNotices", () => ({ useLiveNotices: vi.fn() }));
vi.mock("@/tenancy/AccessMenu", () => ({ AccessMenu: () => <button type="button">{"Cuenta"}</button> }));

beforeAll(async () => {
  await configureI18n([{ code: "es-AR", languageCode: "es", fallbackCulture: null, isEnabled: true, isDefault: true }]);
});
afterEach(() => vi.unstubAllGlobals());

/// Lo que la persona tiene a medio escribir en la pantalla: si el marco cambia de rama, se vuelve a montar y se pierde.
function Draft() {
  const [value, setValue] = useState("");
  return <input aria-label="Borrador" value={value} onChange={(event) => setValue(event.target.value)} />;
}

function renderFrame() {
  return render(<MemoryRouter initialEntries={["/org"]}><PrivateLayoutFrame navigation={businessNavigation} scope="business"><Draft /></PrivateLayoutFrame></MemoryRouter>);
}

// KAN-106: lo que se ve en papel lo deciden las clases `print:` de cada rama; imprimir no cambia de rama, porque eso
// vuelve a montar la pantalla y pierde lo que no se guardó.
describe("PrivateLayoutFrame al imprimir", () => {
  it("en la compu, una hoja A4 vertical no lo vuelve teléfono ni pierde el borrador", async () => {
    const screenMedia = emulatedScreen(1440);
    renderFrame();
    await userEvent.type(screen.getByRole("textbox", { name: "Borrador" }), "hola");

    screenMedia.print(718);
    expect(screen.queryByRole("navigation", { name: "Secciones" })).not.toBeInTheDocument();
    expect(screen.getByRole("complementary", { name: "Navegación principal" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Borrador" })).toHaveValue("hola");

    screenMedia.endPrint();
    expect(screen.getByRole("textbox", { name: "Borrador" })).toHaveValue("hola");
  });

  it("en el teléfono, una hoja apaisada no lo vuelve compu ni pierde el borrador", async () => {
    const screenMedia = emulatedScreen(390);
    renderFrame();
    await userEvent.type(screen.getByRole("textbox", { name: "Borrador" }), "hola");

    screenMedia.print(1000);
    expect(screen.getByRole("navigation", { name: "Secciones" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Borrador" })).toHaveValue("hola");

    screenMedia.endPrint();
    expect(screen.getByRole("textbox", { name: "Borrador" })).toHaveValue("hola");
  });

  it("sin imprimir, achicar la ventana sigue pasando al teléfono", () => {
    const screenMedia = emulatedScreen(1440);
    renderFrame();
    expect(screen.queryByRole("navigation", { name: "Secciones" })).not.toBeInTheDocument();

    screenMedia.resize(390);
    expect(screen.getByRole("navigation", { name: "Secciones" })).toBeInTheDocument();
  });
});
