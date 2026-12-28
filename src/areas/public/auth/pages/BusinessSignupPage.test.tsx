import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import type { ReactNode } from "react";
import { AuthContext, type AuthContextProps } from "react-oidc-context";
import { MemoryRouter } from "react-router";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import { BusinessSignupPage } from "./BusinessSignupPage";

vi.mock("@/shared/time/browserTimeZone", () => ({ browserTimeZone: () => "America/Argentina/Buenos_Aires" }));

beforeAll(async () => { await configureI18n(referenceDataFixture().cultures); });

const signinRedirect = vi.fn(() => Promise.resolve());

beforeEach(() => {
  signinRedirect.mockClear();
  server.use(
    http.get("/api/auth/methods", () => HttpResponse.json({ channels: [{ key: "email", countries: [] }] })),
    http.get("/api/auth/external/google/antiforgery", () => HttpResponse.json({ requestToken: "test-form-token" })),
  );
});

function show(url = "/registro/empresa", viewport = 390) {
  Object.defineProperty(window, "innerWidth", { configurable: true, value: viewport });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const auth = { isAuthenticated: false, isLoading: false, signinRedirect } as unknown as AuthContextProps;
  const wrapper = ({ children }: { children: ReactNode }) => <AuthContext.Provider value={auth}>
    <QueryClientProvider client={client}><MemoryRouter initialEntries={[url]}>{children}</MemoryRouter></QueryClientProvider>
  </AuthContext.Provider>;
  return render(<BusinessSignupPage />, { wrapper });
}

describe("BusinessSignupPage", () => {
  it.each([
    ["es-AR", "CUIT de la empresa", "Crear organización", "Revisá el CUIT: son 11 números.", "Ese CUIT no es válido: revisá los números."],
    ["en-US", "Company tax ID (CUIT)", "Create organization", "Check the CUIT: it has 11 digits.", "That CUIT is invalid: check the numbers."],
  ])("distingue largo y verificador del CUIT del registro en %s", async (culture, label, submit, lengthError, checksumError) => {
    await changeCulture(culture);
    const bodies: unknown[] = [];
    server.use(
      http.get("/api/public-site/slug-availability", () => HttpResponse.json({ slug: "a10", availability: "Available" })),
      http.post("/api/auth/business-signup", async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json({ tenantId: "tenant-id", organizationName: "A10", slug: "a10", requiresApproval: true, firstCompanyId: "company-id", status: "PendingApproval", redirectUrl: null });
      }),
    );
    try {
      const { container } = show("/registro/empresa?google=complete", 390);
      const input = await screen.findByRole("textbox", { name: label });
      expect(input).toHaveAttribute("placeholder", referenceDataFixture().taxIdTypes.find((type) => type.code === "AR-CUIT")!.mask);
      expect(input).not.toHaveAttribute("maxlength");
      await waitFor(() => expect(screen.getByRole("button", { name: submit })).toBeEnabled());
      const textboxes = screen.getAllByRole("textbox");
      fireEvent.change(textboxes[0], { target: { value: "A10" } });
      fireEvent.change(textboxes[1], { target: { value: "a10" } });
      fireEvent.change(textboxes[2], { target: { value: "Empresa A10" } });
      fireEvent.change(input, { target: { value: "3333333333" } });
      fireEvent.click(screen.getByRole("button", { name: submit }));
      await waitFor(() => expect(input).toHaveAccessibleDescription(lengthError));
      fireEvent.change(input, { target: { value: "33333333333" } });
      await waitFor(() => expect(input).toHaveAccessibleDescription(checksumError));
      expect(bodies).toHaveLength(0);
      expect(await axe(container)).toHaveNoViolations();
      fireEvent.change(input, { target: { value: "33-33333333-9" } });
      await waitFor(() => expect(input).not.toHaveAttribute("aria-invalid", "true"));
      await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent(culture === "es-AR" ? "Disponible" : "Available"));
      fireEvent.click(screen.getByRole("button", { name: submit }));
      await waitFor(() => expect(bodies.at(-1)).toMatchObject({ taxId: { type: "AR-CUIT", number: "33333333339" } }));
    } finally { await changeCulture("es-AR"); }
  });
  it("después del código del operador reutiliza el estado privado de A1 sin abrir Tu organización", async () => {
    server.use(
      http.post("/api/auth/business-signup/code", () => HttpResponse.json({ resendAfterSeconds: 60 }, { status: 202 })),
      http.post("/api/auth/business-signup/verify", () => HttpResponse.json({ code: "Tenancy.Access.PlatformOnly" }, { status: 403 })),
    );
    const { container } = show();
    fireEvent.change(screen.getByRole("textbox", { name: "Tu correo electrónico" }), { target: { value: "operator@example.test" } });
    fireEvent.click(screen.getByRole("checkbox", { name: /Acepto los Términos/ }));
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    const first = await screen.findByRole("textbox", { name: "Código 1" });
    expect(screen.queryByRole("link", { name: "Ir a Plataforma" })).not.toBeInTheDocument();
    fireEvent.change(first, { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Verificar" }));
    expect(await screen.findByRole("heading", { name: "Esta cuenta es de un operador: solo entra a Plataforma" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Ir a Plataforma" })).toHaveAttribute("href", "/plataforma");
    expect(screen.getByRole("button", { name: "Salir" })).toBeVisible();
    expect(screen.queryByRole("heading", { name: "Tu organización" })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
  it("muestra la aprobación de términos y el alta por correo en móvil y escritorio", async () => {
    const originalWidth = window.innerWidth;
    try {
      for (const viewport of [390, 1440]) {
        const { unmount, container } = show("/registro/empresa", viewport);
        expect(screen.getByRole("heading", { name: "Registrá tu empresa" })).toBeVisible();
        expect(screen.getByText("Empresa", { exact: true })).toBeVisible();
        expect(screen.getByRole("checkbox", { name: /Acepto los Términos y la Política de privacidad/ })).not.toBeChecked();
        expect(screen.getByRole("button", { name: "Continuar" })).toBeEnabled();
        expect(screen.queryByRole("alert")).not.toBeInTheDocument();
        expect(screen.getByRole("textbox", { name: "Tu correo electrónico" })).toBeVisible();
        // Los enlaces de texto son la variante link de Button, en --marca-tx (como .lnk del tablero).
        const acceptance = within(screen.getByRole("checkbox", { name: /Acepto los Términos/ }).closest("label")!);
        for (const link of [acceptance.getByRole("link", { name: "Términos" }), acceptance.getByRole("link", { name: "Política de privacidad" }),
          screen.getByRole("link", { name: "Ingresá como empresa" })]) {
          expect(link).toHaveAttribute("data-variant", "link");
        }
        fireEvent.click(screen.getByRole("checkbox", { name: /Acepto los Términos/ }));
        expect(screen.queryByRole("button", { name: "Seguir con Google" })).not.toBeInTheDocument();
        expect(await axe(container)).toHaveNoViolations();
        unmount();
      }
    } finally {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: originalWidth });
    }
  });

  it("sin aceptar, Continuar y Google piden la aceptación debajo de la casilla y no envían nada", async () => {
    let requests = 0;
    server.use(
      http.get("/api/auth/methods", () => HttpResponse.json({ channels: [{ key: "email", countries: [] }, { key: "google", countries: [] }] })),
      http.post("/api/auth/business-signup/code", () => { requests += 1; return HttpResponse.json({ resendAfterSeconds: 60 }, { status: 202 }); }),
    );
    show();
    fireEvent.change(screen.getByRole("textbox", { name: "Tu correo electrónico" }), { target: { value: "mariana@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Aceptá los Términos y la Política de privacidad.");
    expect(screen.getByRole("checkbox", { name: /Acepto los Términos/ }).closest("label")?.nextElementSibling).toBe(alert);
    expect(requests).toBe(0);

    fireEvent.click(screen.getByRole("checkbox", { name: /Acepto los Términos/ }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox", { name: /Acepto los Términos/ }));
    const google = await screen.findByRole("button", { name: "Seguir con Google" });
    await waitFor(() => expect(google).toBeEnabled());
    const submitted = vi.fn((event: Event) => { event.preventDefault(); });
    document.addEventListener("submit", submitted);
    try {
      fireEvent.click(google);
    } finally {
      document.removeEventListener("submit", submitted);
    }
    expect(submitted).not.toHaveBeenCalled();
    expect(await screen.findByRole("alert")).toHaveTextContent("Aceptá los Términos y la Política de privacidad.");
  });

  it("verifica el correo y crea organización con slug disponible y CUIT opcional", async () => {
    let signupBody: unknown;
    let createBody: unknown;
    let createAuthorization: string | null = "unset";
    server.use(
      http.post("/api/auth/business-signup/code", async ({ request }) => {
        signupBody = await request.json();
        return HttpResponse.json({ resendAfterSeconds: 60 }, { status: 202 });
      }),
      http.post("/api/auth/business-signup/verify", () => new HttpResponse(null, { status: 204 })),
      http.get("/api/public-site/slug-availability", () => HttpResponse.json({ slug: "acme", availability: "Available" })),
      http.post("/api/auth/business-signup", async ({ request }) => {
        createBody = await request.json();
        createAuthorization = request.headers.get("authorization");
        return HttpResponse.json({ tenantId: "tenant-id", organizationName: "Acme", slug: "acme",
          requiresApproval: false, firstCompanyId: "company-id", status: "Active" });
      }),
    );

    show();
    fireEvent.click(screen.getByRole("checkbox", { name: /Acepto los Términos/ }));
    fireEvent.change(screen.getByRole("textbox", { name: "Tu correo electrónico" }), { target: { value: " ANA@Example.com " } });
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    expect(await screen.findByRole("heading", { name: "Revisá tu correo" })).toBeVisible();
    expect(signupBody).toMatchObject({ email: "ana@example.com", acceptedTerms: true,
      culture: "es-AR", timeZoneId: "America/Argentina/Buenos_Aires" });
    const codeGroup = screen.getByRole("group", { name: "Código" });
    // Tablero Registro-Empresa y «Criterio · Botones»: «Verificar» está activo; si falta el código, la franja dice qué falta.
    expect(screen.getByRole("button", { name: "Verificar" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Verificar" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Escribí los 6 números del código.");
    fireEvent.paste(within(codeGroup).getByRole("textbox", { name: "Código 1" }), { clipboardData: { getData: () => "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Verificar" }));
    expect(await screen.findByRole("heading", { name: "Tu organización" })).toBeVisible();

    fireEvent.change(screen.getByRole("textbox", { name: "Nombre de la organización" }), { target: { value: "Acme" } });
    fireEvent.change(screen.getByRole("textbox", { name: /Dirección de tu página/ }), { target: { value: "ACME" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Primera empresa" }), { target: { value: "Acme Argentina" } });
    expect(await screen.findByRole("status")).toHaveTextContent("Disponible");
    expect(screen.getByText(".localtest.me:5174")).toBeVisible();
    // Tablero Registro-Empresa: el dominio en una caja gris aparte, no como texto dentro del campo.
    expect(screen.getByText(".localtest.me:5174")).toHaveClass("bg-[var(--s2)]", "border-l");
    // Lienzo v104 (.in-pre): el campo mide 44 con radio 10, en la compu y en el teléfono; el texto ocupa todo su alto,
    // sin el alto ni el radio de los campos del teléfono.
    const slugInput = screen.getByRole("textbox", { name: /Dirección de tu página/ });
    expect(slugInput.parentElement).toHaveClass("h-11", "rounded-[0.625rem]");
    expect(slugInput.parentElement).not.toHaveClass("max-md:h-12");
    expect(slugInput).toHaveClass("h-full", "max-md:h-full", "rounded-none", "max-md:rounded-none");
    expect(slugInput).not.toHaveClass("h-11");
    fireEvent.click(screen.getByRole("button", { name: "Crear organización" }));

    expect(await screen.findByRole("heading", { name: "Acme está lista" })).toBeVisible();
    expect(createBody).toEqual({ organizationName: "Acme", slug: "acme", firstCompanyName: "Acme Argentina",
      taxId: null, acceptedTerms: true });
    expect(createAuthorization).toBeNull();
    expect(signinRedirect).not.toHaveBeenCalled();
  });

  // Tablero Registro-Empresa: el código incorrecto dice los intentos que quedan, como el ingreso y el registro de personas.
  it("con el código incorrecto dice los intentos que quedan", async () => {
    server.use(
      http.post("/api/auth/business-signup/code", () => HttpResponse.json({ resendAfterSeconds: 60 }, { status: 202 })),
      http.post("/api/auth/business-signup/verify", () => HttpResponse.json({ code: "Auth.LoginCode.Invalid", attemptsLeft: 4 }, { status: 400 })),
    );
    show();
    fireEvent.click(screen.getByRole("checkbox", { name: /Acepto los Términos/ }));
    fireEvent.change(screen.getByRole("textbox", { name: "Tu correo electrónico" }), { target: { value: "ana@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    fireEvent.paste(await screen.findByRole("textbox", { name: "Código 1" }), { clipboardData: { getData: () => "482193" } });
    fireEvent.click(screen.getByRole("button", { name: "Verificar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("El código no es válido.Te quedan 4 intentos.");
    expect(screen.getByRole("textbox", { name: "Código 1" })).toHaveAttribute("aria-invalid", "true");
  });

  it("desde el aviso de ingreso ofrece solo el alta con Google y conserva el acceso de empresa", async () => {
    server.use(http.get("/api/auth/methods", () => HttpResponse.json({ channels: [{ key: "google", countries: [] }] })));
    show("/registro/empresa?channel=google");
    const google = await screen.findByRole("button", { name: "Seguir con Google" });
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    expect((google as HTMLButtonElement).form?.elements.namedItem("access")).toHaveValue("business");
    expect(screen.getByRole("link", { name: "Usar otro método" })).toHaveAttribute("href", "/registro/empresa");
  });

  it("tras perder la respuesta solo reutiliza la clave de la misma organización", async () => {
    const keys: (string | null)[] = [];
    server.use(
      http.get("/api/public-site/slug-availability", () => HttpResponse.json({ slug: "acme", availability: "Available" })),
      http.post("/api/auth/business-signup", ({ request }) => {
        keys.push(request.headers.get("Idempotency-Key"));
        return HttpResponse.error();
      }),
    );
    show("/registro/empresa?google=complete");
    const name = await screen.findByRole("textbox", { name: "Nombre de la organización" });
    fireEvent.change(name, { target: { value: "Acme" } });
    fireEvent.change(screen.getByRole("textbox", { name: /Dirección de tu página/ }), { target: { value: "acme" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Primera empresa" }), { target: { value: "Acme Argentina" } });
    expect(await screen.findByRole("status")).toHaveTextContent("Disponible");
    const create = screen.getByRole("button", { name: "Crear organización" });
    for (const attempt of [1, 2, 3]) {
      if (attempt === 3) fireEvent.change(name, { target: { value: "Acme Sur" } });
      fireEvent.click(create);
      await waitFor(() => { expect(keys).toHaveLength(attempt); expect(create).toBeEnabled(); });
    }
    expect(keys[0]).toBeTruthy();
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
  });

  it("después de Google, «Recibimos el pedido» dice el correo al que avisamos, en negrita como el tablero", async () => {
    server.use(
      http.get("/api/public-site/slug-availability", () => HttpResponse.json({ slug: "acme", availability: "Available" })),
      http.post("/api/auth/business-signup", () => HttpResponse.json({ tenantId: "tenant-id", organizationName: "Acme",
        slug: "acme", requiresApproval: true, firstCompanyId: "company-id", status: "PendingApproval",
        notificationEmail: "valentina.ruiz@gmail.com" })),
    );
    show("/registro/empresa?google=complete");
    expect(await screen.findByRole("heading", { name: "Tu organización" })).toBeVisible();
    fireEvent.change(screen.getByRole("textbox", { name: "Nombre de la organización" }), { target: { value: "Acme" } });
    fireEvent.change(screen.getByRole("textbox", { name: /Dirección de tu página/ }), { target: { value: "acme" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Primera empresa" }), { target: { value: "Acme Argentina" } });
    expect(await screen.findByRole("status")).toHaveTextContent("Disponible");
    fireEvent.click(screen.getByRole("button", { name: "Crear organización" }));

    expect(await screen.findByRole("heading", { name: "Recibimos el pedido" })).toBeVisible();
    const detail = screen.getByText((_, element) => element?.tagName === "P"
      && element.textContent === "Revisamos Acme y te avisamos a valentina.ruiz@gmail.com cuando esté aprobada.");
    expect(within(detail).getByText("valentina.ruiz@gmail.com").tagName).toBe("STRONG");
  });

  it("tablero Registro-Empresa: obligatorios, mensajes del tablero, límite en rojo con el tope y sin «¿Tu empresa ya está registrada?»", async () => {
    server.use(
      http.get("/api/public-site/slug-availability", () => HttpResponse.json({ slug: "omega", availability: "Available" })),
      http.post("/api/auth/business-signup", () => HttpResponse.json({ code: "Tenancy.Organization.LimitReached", detail: "x", limit: 3 }, { status: 409 })),
    );
    show("/registro/empresa?google=complete");
    expect(await screen.findByRole("heading", { name: "Tu organización" })).toBeVisible();
    expect(screen.queryByText("¿Tu empresa ya está registrada?")).not.toBeInTheDocument();
    for (const name of ["Nombre de la organización", "Primera empresa"]) expect(screen.getByRole("textbox", { name })).toHaveAttribute("aria-required", "true");
    expect(screen.getByRole("textbox", { name: /Dirección de tu página/ })).toHaveAttribute("aria-required", "true");
    expect(await screen.findByRole("textbox", { name: "CUIT de la empresa" })).not.toHaveAttribute("aria-required");

    await waitFor(() => expect(screen.getByRole("button", { name: "Crear organización" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Crear organización" }));
    expect(await screen.findByText("Escribí el nombre de la organización.")).toBeVisible();
    expect(screen.getByText("Elegí la dirección de tu página.")).toBeVisible();
    expect(screen.getByText("Escribí el nombre de la primera empresa.")).toBeVisible();
    fireEvent.change(screen.getByRole("textbox", { name: "CUIT de la empresa" }), { target: { value: "301234" } });
    expect(await screen.findByText("Revisá el CUIT: son 11 números.")).toBeVisible();
    fireEvent.change(screen.getByRole("textbox", { name: "CUIT de la empresa" }), { target: { value: "" } });

    fireEvent.change(screen.getByRole("textbox", { name: "Nombre de la organización" }), { target: { value: "Grupo Omega" } });
    fireEvent.change(screen.getByRole("textbox", { name: /Dirección de tu página/ }), { target: { value: "omega" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Primera empresa" }), { target: { value: "Omega S.A." } });
    expect(await screen.findByRole("status")).toHaveTextContent("Disponible");
    fireEvent.click(screen.getByRole("button", { name: "Crear organización" }));
    const limit = await screen.findByRole("alert");
    expect(limit).toHaveTextContent("Llegaste al límite de 3 organizaciones propias.");
    // Lienzo v104 y 210: la franja común de error (FormError), blanca con el filo rojo, y la segunda línea más clara.
    expect(limit).toHaveClass("bg-[var(--superficie)]", "border-l-[var(--peligro)]", "rounded-[0.5rem]");
    expect(limit.querySelector("svg")).toHaveClass("size-4");
    expect(within(limit).getByText("Si necesitás más, escribinos para ampliar el límite.")).toHaveClass("opacity-85");
  });

  it("muestra el rechazo del slug y no permite crear la organización", async () => {
    server.use(http.get("/api/public-site/slug-availability", () => HttpResponse.json({ slug: "admin", availability: "Reserved" })));
    const created = vi.fn();
    server.use(http.post("/api/auth/business-signup", () => { created(); return HttpResponse.json({}); }));
    show("/registro/empresa?google=complete");
    expect(await screen.findByRole("heading", { name: "Tu organización" })).toBeVisible();
    fireEvent.change(screen.getByRole("textbox", { name: "Nombre de la organización" }), { target: { value: "Acme" } });
    fireEvent.change(screen.getByRole("textbox", { name: /Dirección de tu página/ }), { target: { value: "admin" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Primera empresa" }), { target: { value: "Acme Argentina" } });
    expect(await screen.findByText("Esa dirección está reservada.")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Crear organización" }));
    await waitFor(() => expect(created).not.toHaveBeenCalled());
  });

  it("con los términos aceptados envía Google empresarial sin cancelar el envío ni validar el correo vacío", async () => {
    const emailRequested = vi.fn();
    server.use(
      http.get("/api/auth/methods", () => HttpResponse.json({ channels: [
        { key: "email", countries: [] }, { key: "google", countries: [] },
      ] })),
      http.post("/api/auth/business-signup/code", () => {
        emailRequested();
        return HttpResponse.json({ resendAfterSeconds: 60 }, { status: 202 });
      }),
    );
    show();
    fireEvent.click(screen.getByRole("checkbox", { name: /Acepto los Términos/ }));
    const google = await screen.findByRole("button", { name: "Seguir con Google" });
    await waitFor(() => expect(google).toBeEnabled());
    const submitted = vi.fn();
    const observeSubmit = (event: Event) => {
      submitted(event.target, event.defaultPrevented);
      // React ya recibió el evento; sólo cancelamos la navegación que jsdom no implementa.
      event.preventDefault();
    };
    document.addEventListener("submit", observeSubmit);
    try {
      await act(async () => { fireEvent.click(google); });
    } finally {
      document.removeEventListener("submit", observeSubmit);
    }

    const form = (google as HTMLButtonElement).form!;
    expect(submitted).toHaveBeenCalledExactlyOnceWith(form, false);
    expect(emailRequested).not.toHaveBeenCalled();
    expect(screen.queryByText("Ingresá un correo electrónico válido.")).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Tu correo electrónico" })).toHaveValue("");
    expect(form).toHaveAttribute("method", "post");
    expect(form).toHaveAttribute("action", "/api/auth/external/google");
    expect(Object.fromEntries(new FormData(form))).toEqual({
      __RequestVerificationToken: "test-form-token", signup: "true", acceptedTerms: "true", access: "business",
      returnTo: "/registro/empresa", culture: "es-AR", timeZoneId: "America/Argentina/Buenos_Aires",
    });
  });
});
