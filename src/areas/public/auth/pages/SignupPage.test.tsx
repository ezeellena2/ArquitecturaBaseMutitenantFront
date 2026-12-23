import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import type { ReactNode } from "react";
import { AuthContext, type AuthContextProps } from "react-oidc-context";
import { MemoryRouter } from "react-router";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { changeCulture, configureI18n } from "@/shared/i18n";
import { server } from "@/test/mocks/server";
import { SignupPage } from "./SignupPage";

vi.mock("@/shared/time/browserTimeZone", () => ({ browserTimeZone: () => "America/Argentina/Buenos_Aires" }));

beforeAll(async () => {
  await configureI18n([
    { code: "es-AR", languageCode: "es", fallbackCulture: null, isEnabled: true, isDefault: true },
    { code: "en-US", languageCode: "en", fallbackCulture: "es-AR", isEnabled: true, isDefault: false },
  ]);
});

const signinRedirect = vi.fn(() => Promise.resolve());
beforeEach(() => server.use(
  http.get("/api/auth/methods", () => HttpResponse.json({ channels: [{ key: "email", countries: [] }, { key: "google", countries: [] }] })),
  http.get("/api/auth/external/google/antiforgery", () => HttpResponse.json({ requestToken: "test-form-token" })),
));

function show(url = "/registro", completeAuthorization?: (url: string) => void) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const auth = { isAuthenticated: false, isLoading: false, signinRedirect } as unknown as AuthContextProps;
  const wrapper = ({ children }: { children: ReactNode }) => <AuthContext.Provider value={auth}><QueryClientProvider client={client}><MemoryRouter initialEntries={[url]}>{children}</MemoryRouter></QueryClientProvider></AuthContext.Provider>;
  return render(<SignupPage completeAuthorization={completeAuthorization} />, { wrapper });
}

describe("SignupPage", () => {
  const authorizeReturn = "/connect/authorize?client_id=web&redirect_uri=https%3A%2F%2Fgrupo-delta.localtest.me%3A5174%2Fauth%2Fcallback&state=public-state&code_challenge=pkce&access=consumer";

  it("el enlace de Google conserva el retorno y pide los términos sin volver a pedir el correo", async () => {
    show("/registro?channel=google&returnUrl=" + encodeURIComponent(authorizeReturn));
    const google = await screen.findByRole("button", { name: "Registrarte con Google" });
    await waitFor(() => expect(google).toBeEnabled());
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    expect((google as HTMLButtonElement).form?.elements.namedItem("returnTo")).toHaveValue(authorizeReturn);
    fireEvent.click(google);
    expect(await screen.findByRole("alert")).toBeVisible();
    fireEvent.click(screen.getByRole("link", { name: "Usar otro método" }));
    expect(await screen.findByRole("textbox", { name: "Correo electrónico" })).toBeVisible();
  });

  it("si Google no está disponible el enlace permite registrarse con correo", async () => {
    server.use(http.get("/api/auth/methods", () => HttpResponse.json({ channels: [{ key: "email", countries: [] }] })));
    show("/registro?channel=google");
    expect(await screen.findByRole("textbox", { name: "Correo electrónico" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Registrarte con Google" })).not.toBeInTheDocument();
    expect(screen.queryByText("o")).not.toBeInTheDocument();
  });

  it("tras verificar el registro continúa la autorización original, preservando callback, PKCE y state del subdominio", async () => {
    const completeAuthorization = vi.fn();
    signinRedirect.mockClear();
    server.use(
      http.post("/api/auth/signup", () => HttpResponse.json({ resendAfterSeconds: 60 }, { status: 202 })),
      http.post("/api/auth/signup/verify", () => new HttpResponse(null, { status: 204 })),
    );
    show(`/registro?${new URLSearchParams({ returnUrl: authorizeReturn })}`, completeAuthorization);
    expect(screen.getByRole("link", { name: "Ingresá" })).toHaveAttribute("href", `/login?${new URLSearchParams({ returnUrl: authorizeReturn })}`);
    const google = await screen.findByRole("button", { name: "Registrarte con Google" });
    expect(new FormData((google as HTMLButtonElement).form!).get("returnTo")).toBe(authorizeReturn);
    fireEvent.click(screen.getByRole("checkbox", { name: /Acepto los Términos/ }));
    fireEvent.change(screen.getByRole("textbox", { name: "Correo electrónico" }), { target: { value: "nueva@example.test" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));
    const first = await screen.findByRole("textbox", { name: "Código 1" });
    fireEvent.paste(first, { clipboardData: { getData: () => "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Verificar y crear la cuenta" }));
    await waitFor(() => expect(completeAuthorization).toHaveBeenCalledExactlyOnceWith(authorizeReturn));
    expect(signinRedirect).not.toHaveBeenCalled();
  });

  it("el callback técnico Google continúa la misma autorización sin emitir otra ni cambiar el origen del callback", async () => {
    const completeAuthorization = vi.fn();
    signinRedirect.mockClear();
    show(`/registro?${new URLSearchParams({ google: "complete", returnTo: authorizeReturn })}`, completeAuthorization);
    await waitFor(() => expect(completeAuthorization).toHaveBeenCalledExactlyOnceWith(authorizeReturn));
    expect(signinRedirect).not.toHaveBeenCalled();
  });

  it.each(["https://externo.test/connect/authorize", "//externo.test/connect/authorize", "/connect/authorizeevil", "/connect/authorize?state=bad\r\n"])("no continúa una autorización inválida: %s", async (returnTo) => {
    const completeAuthorization = vi.fn();
    signinRedirect.mockClear();
    show(`/registro?${new URLSearchParams({ google: "complete", returnTo })}`, completeAuthorization);
    await waitFor(() => expect(signinRedirect).toHaveBeenCalledOnce());
    expect(completeAuthorization).not.toHaveBeenCalled();
    expect(signinRedirect).toHaveBeenCalledWith(expect.objectContaining({ extraQueryParams: { access: "consumer" } }));
  });

  it("sin aceptar, Google y Crear cuenta quedan habilitados y al tocarlos piden la aceptación", async () => {
    let requests = 0;
    server.use(http.post("/api/auth/signup", () => { requests += 1; return HttpResponse.json({ resendAfterSeconds: 60 }, { status: 202 }); }));
    show();
    const google = await screen.findByRole("button", { name: "Registrarte con Google" });
    await waitFor(() => expect(google).toBeEnabled());
    const create = screen.getByRole("button", { name: "Crear cuenta" });
    expect(create).toBeEnabled();
    // Como el tablero Registro: el aviso no está al abrir; aparece al tocar sin marcar y se va al marcar.
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    fireEvent.change(screen.getByRole("textbox", { name: "Correo electrónico" }), { target: { value: "mariana@example.com" } });
    fireEvent.click(create);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Aceptá los Términos y la Política de privacidad.");
    expect(screen.getByRole("checkbox", { name: /Acepto los Términos/ }).closest("label")?.nextElementSibling).toBe(alert);
    expect(requests).toBe(0);

    fireEvent.click(screen.getByRole("checkbox", { name: /Acepto los Términos/ }));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole("checkbox", { name: /Acepto los Términos/ }));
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

  // Tableros Registro y M-Registro: título de 24 con interletra cerrada, Google de 14 y la aceptación de 14 en el color
  // del texto, con su casilla de 18 a 10 del texto.
  it("usa las medidas del tablero en el título, Google y la aceptación", async () => {
    show();
    expect(screen.getByRole("heading", { name: "Creá tu cuenta" })).toHaveClass("text-[1.5rem]", "leading-[1.2]", "tracking-[-0.02em]");
    expect(await screen.findByRole("button", { name: "Registrarte con Google" })).toHaveClass("text-[0.875rem]!", "gap-2.5!");
    const checkbox = screen.getByRole("checkbox", { name: /Acepto los Términos/ });
    expect(checkbox).toHaveClass("size-4.5");
    expect(checkbox.closest("label")).toHaveClass("items-center", "gap-2.5", "text-[0.875rem]", "text-[var(--t1)]");
    // Los dos enlaces de abajo, a 22 entre sí, como el resto de la columna (en el ingreso van a 8).
    expect(screen.getByRole("link", { name: "Ingresá" }).parentElement?.parentElement).toHaveClass("gap-5.5");
    // Los enlaces de texto, también los de la aceptación, son la variante link de Button, en --marca-tx.
    const acceptance = within(checkbox.closest("label")!);
    for (const link of [acceptance.getByRole("link", { name: "Términos" }), acceptance.getByRole("link", { name: "Política de privacidad" }),
      screen.getByRole("link", { name: "Ingresá" }), screen.getByRole("link", { name: "Registrala" })]) {
      expect(link).toHaveAttribute("data-variant", "link");
    }
  });

  it("reproduce Correo a 390: no pide nombre", async () => {
    const originalWidth = window.innerWidth;
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
    try {
      const { container } = show();
      expect(screen.getByRole("heading", { name: "Creá tu cuenta" })).toBeVisible();
      expect(screen.getByRole("checkbox", { name: /Acepto los Términos y la Política de privacidad/ })).not.toBeChecked();
      expect(await screen.findByRole("button", { name: "Registrarte con Google" })).toBeVisible();
      expect(screen.getByRole("button", { name: "Crear cuenta" })).toBeVisible();
      expect(screen.getByRole("textbox", { name: "Correo electrónico" })).toBeVisible();
      expect(screen.queryByRole("textbox", { name: /Nombre/ })).not.toBeInTheDocument();
      const login = screen.getByRole("link", { name: "Ingresá" });
      const registerBusiness = screen.getByRole("link", { name: "Registrala" });
      expect(registerBusiness).toHaveAttribute("href", "/registro/empresa");
      // .fila-links del tablero: el texto y el enlace a 6, sin depender del espacio (AuthLinkRow).
      expect(registerBusiness.parentElement).toHaveTextContent(/^¿Tenés una empresa\?Registrala$/);
      expect(registerBusiness.parentElement).toHaveClass("gap-1.5");
      expect(login.compareDocumentPosition(registerBusiness) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      const acceptance = screen.getByRole("checkbox", { name: /Acepto los Términos/ }).closest("label")!;
      expect(within(acceptance).getByRole("link", { name: "Términos" })).toHaveAttribute("href", "/terminos");
      expect(screen.getByRole("link", { name: "Política de privacidad" })).toHaveAttribute("href", "/privacidad");
      expect(await axe(container)).toHaveNoViolations();
    } finally {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: originalWidth });
    }
  });

  it("valida correo; al aceptar envía signup y muestra el código en la misma pantalla", async () => {
    let requests = 0;
    let body: unknown;
    server.use(http.post("/api/auth/signup", async ({ request }) => {
      requests++;
      body = await request.json();
      return HttpResponse.json({ resendAfterSeconds: 60 }, { status: 202 });
    }));
    show();
    fireEvent.click(screen.getByRole("checkbox", { name: /Acepto los Términos/ }));
    fireEvent.change(screen.getByRole("textbox", { name: "Correo electrónico" }), { target: { value: "mariana.lopez@gmail" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));
    expect(await screen.findByText("Ingresá un correo electrónico válido.")).toBeVisible();
    expect(requests).toBe(0);

    fireEvent.change(screen.getByRole("textbox", { name: "Correo electrónico" }), { target: { value: " MARIANA@Example.com " } });
    fireEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));
    expect(await screen.findByRole("heading", { name: "Revisá tu correo" })).toBeVisible();
    expect(screen.getByText("mariana@example.com").tagName).toBe("STRONG");
    expect(body).toEqual({ email: "mariana@example.com", acceptedTerms: true, culture: "es-AR", timeZoneId: "America/Argentina/Buenos_Aires" });
    expect(screen.getByRole("group", { name: "Código" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Reenviar en 60 s" })).toHaveClass("bg-[var(--superficie)]");
    expect(screen.getByRole("button", { name: "Reenviar en 60 s" })).not.toHaveClass("bg-background");
    // Tablero Registro y «Criterio · Botones»: el botón está activo con los casilleros vacíos; si falta el código, la franja
    // dice qué falta.
    expect(screen.getByRole("button", { name: "Verificar y crear la cuenta" })).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Verificar y crear la cuenta" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Escribí los 6 números del código.");
  });

  it("verifica el código, muestra error con intentos y luego permite entrar", async () => {
    let verifies = 0;
    let lastVerify: unknown;
    server.use(
      http.post("/api/auth/signup", () => HttpResponse.json({ resendAfterSeconds: 60 }, { status: 202 })),
      http.post("/api/auth/signup/verify", async ({ request }) => {
        verifies++;
        lastVerify = await request.json();
        return verifies === 1
          ? HttpResponse.json({ code: "Auth.LoginCode.Invalid", attemptsLeft: 4 }, { status: 400 })
          : new HttpResponse(null, { status: 204 });
      }),
    );
    signinRedirect.mockClear();
    show("/registro?returnUrl=%2Fcatalogo");
    fireEvent.click(screen.getByRole("checkbox", { name: /Acepto los Términos/ }));
    fireEvent.change(screen.getByRole("textbox", { name: "Correo electrónico" }), { target: { value: "mariana@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));
    const group = await screen.findByRole("group", { name: "Código" });
    expect(screen.getByRole("button", { name: "Usar otro correo" }).querySelector("svg")).not.toBeNull();
    fireEvent.paste(within(group).getByRole("textbox", { name: "Código 1" }), { clipboardData: { getData: () => "999999" } });
    fireEvent.click(screen.getByRole("button", { name: "Verificar y crear la cuenta" }));
    expect(await screen.findByText("El código no es válido.")).toBeVisible();
    expect(screen.getByText("Te quedan 4 intentos.")).toBeVisible();

    fireEvent.paste(within(group).getByRole("textbox", { name: "Código 1" }), { clipboardData: { getData: () => "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Verificar y crear la cuenta" }));
    await waitFor(() => expect(signinRedirect).toHaveBeenCalledWith({ extraQueryParams: { access: "consumer" }, state: { returnTo: "/catalogo" } }));
    expect(lastVerify).toEqual({ email: "mariana@example.com", code: "123456", acceptedTerms: true, culture: "es-AR", timeZoneId: "America/Argentina/Buenos_Aires" });
  });

  it("envía la cultura activa al registro sin agregar controles", async () => {
    await act(async () => { await changeCulture("en-US"); });
    let body: unknown;
    server.use(http.post("/api/auth/signup", async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({ resendAfterSeconds: 60 }, { status: 202 });
    }));
    try {
      show();
      fireEvent.click(screen.getByRole("checkbox", { name: /I accept the Terms/ }));
      fireEvent.change(screen.getByRole("textbox", { name: "Email address" }), { target: { value: "ana@example.test" } });
      fireEvent.click(screen.getByRole("button", { name: "Create account" }));
      await waitFor(() => expect(body).toMatchObject({ culture: "en-US" }));
    } finally {
      await act(async () => { await changeCulture("es-AR"); });
    }
  });

  it("muestra Registro cerrado sin formulario ni Google cuando responde Auth.Signup.Closed", async () => {
    server.use(http.post("/api/auth/signup", () => HttpResponse.json({ code: "Auth.Signup.Closed" }, { status: 403 })));
    show();
    fireEvent.click(screen.getByRole("checkbox", { name: /Acepto los Términos/ }));
    fireEvent.change(screen.getByRole("textbox", { name: "Correo electrónico" }), { target: { value: "mariana@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));

    expect(await screen.findByRole("heading", { name: "Por ahora no se pueden crear cuentas" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "Por ahora no se pueden crear cuentas" }).parentElement?.previousElementSibling?.querySelector("svg")).not.toBeNull();
    expect(screen.getByText("Si te invitaron a una organización, entrá con el enlace de la invitación.")).toBeVisible();
    expect(screen.getByRole("link", { name: "Ir al ingreso" })).toHaveAttribute("href", "/login");
    expect(screen.queryByRole("button", { name: "Registrarte con Google" })).not.toBeInTheDocument();
  });

  it("con los términos aceptados envía Google sin cancelar el envío ni validar el correo vacío", async () => {
    const emailRequested = vi.fn();
    server.use(http.post("/api/auth/signup", () => {
      emailRequested();
      return HttpResponse.json({ resendAfterSeconds: 60 }, { status: 202 });
    }));
    show("/registro?returnUrl=%2Fcatalogo");
    fireEvent.click(screen.getByRole("checkbox", { name: /Acepto los Términos/ }));
    const google = await screen.findByRole("button", { name: "Registrarte con Google" });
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
    expect(screen.getByRole("textbox", { name: "Correo electrónico" })).toHaveValue("");
    expect(form).toHaveAttribute("method", "post");
    expect(form).toHaveAttribute("action", "/api/auth/external/google");
    expect(Object.fromEntries(new FormData(form))).toEqual({
      __RequestVerificationToken: "test-form-token", signup: "true", acceptedTerms: "true", access: "consumer",
      returnTo: "/catalogo", culture: "es-AR", timeZoneId: "America/Argentina/Buenos_Aires",
    });
  });

  it("tras el callback técnico Google inicia OIDC sin nueva pantalla", async () => {
    signinRedirect.mockClear();
    show("/registro?google=complete&returnTo=%2Fcatalogo");
    await waitFor(() => expect(signinRedirect).toHaveBeenCalledWith({ extraQueryParams: { access: "consumer" }, state: { returnTo: "/catalogo" } }));
    expect(screen.getByRole("heading", { name: "Iniciando sesión…" })).toBeVisible();
  });

  it("muestra el estado cerrado del lienzo si Google vuelve con Auth.Signup.Closed", () => {
    show("/registro?error=Auth.Signup.Closed");
    expect(screen.getByRole("heading", { name: "Por ahora no se pueden crear cuentas" })).toBeVisible();
  });
});
