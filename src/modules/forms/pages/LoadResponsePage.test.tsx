import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { announceLegalAccepted } from "@/auth/legalAcceptedChannel";
import { holdSession } from "@/auth/sessionHold";
import { announceSignIn } from "@/auth/signInChannel";
import { configureHttpClient, resetHttpClient } from "@/shared/api/httpClient";
import { server } from "@/test/mocks/server";
import { FakeBroadcastChannel } from "@/test/utils/broadcastChannel";
import { asPhone } from "@/test/utils/phone";
import { emulatedScreen } from "@/test/utils/printMedia";
import type { FormEntry, FormEntryOption, FormEntryQuestion, FormEntrySubmitted, FormRecordDetailResponse, FormRecordNavigationRequest, SearchFormRecordsRequest } from "../api/types";
import { clearAllFormRecordStates } from "../hooks/useFormRecordViewState";
import { formsMember, mountForms } from "../test/support";

const id = "10000000-0000-4000-8000-000000000005";
const notes = "10000000-0000-4000-8000-000000000006";
const versionId = "10000000-0000-4000-8000-000000000007";
const newVersionId = "10000000-0000-4000-8000-000000000008";
const amount = "10000000-0000-4000-8000-000000000011";
const supplier = "10000000-0000-4000-8000-000000000012";
const path = `/org/formularios/${id}`;
const api = `/api/organization/forms/${id}`;
const entry: FormEntry = {
  versionId, name: "Pedido de materiales", versionNumber: 4, submitLabel: "Enviar", maxFileBytes: 5000000, titles: [],
  questions: [{ fieldId: notes, label: "Observaciones", type: "ShortText", required: true }],
};

const zone = "10000000-0000-4000-8000-000000000016";
const north = "10000000-0000-4000-8000-000000000017";
const south = "10000000-0000-4000-8000-000000000018";
const price = "10000000-0000-4000-8000-000000000019";
const gate = "10000000-0000-4000-8000-000000000020";
const aceros = { id: "10000000-0000-4000-8000-000000000021", text: "Aceros Rosario", fields: { [price]: "42.5" } } satisfies FormEntryOption;
const metal = { ...aceros, id: "10000000-0000-4000-8000-000000000022", text: "Metal del Sur" };
const dependentEntry: FormEntry = { ...entry, questions: [
  { fieldId: zone, type: "Choice", label: "Zona", required: true, choices: [{ choiceId: north, label: "Norte" }, { choiceId: south, label: "Sur" }] },
  { fieldId: supplier, type: "Choice", label: "Proveedor", required: false, catalogId: supplier, dependsOnFieldId: zone },
  { fieldId: amount, type: "Calculation", label: "Importe", required: false,
    calculation: { tokens: [{ kind: "catalogField", fieldId: supplier, catalogFieldId: price }], decimals: 2 } },
] };
const optionResult = (item: FormEntryOption, pageSize = 1) => HttpResponse.json({ items: [item], page: 1, pageSize, totalCount: 1 });
const choose = async (user: ReturnType<typeof mountForms>["user"], label: RegExp, item: string) => {
  await user.click(await screen.findByRole("button", { name: label }));
  await user.click(await screen.findByRole("option", { name: item }));
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((complete) => { resolve = complete; });
  return { promise, resolve };
}

beforeAll(async () => { await import("./LoadResponsePage"); });

describe("listas dependientes en la carga", () => {
  function capture(posted: unknown[]) {
    return http.post(`${api}/records`, async ({ request }) => {
      posted.push(JSON.parse(String((await request.formData()).get("answers"))));
      return HttpResponse.json({ recordId: id, displayNumber: "PED-000015", submittedAtUtc: "2026-12-11T12:20:00Z", calculations: [] }, { status: 201 });
    });
  }

  function open(options: (url: URL) => Response | Promise<Response>, definition = dependentEntry) {
    const posted: unknown[] = [];
    server.use(http.get(`${api}/entry`, () => HttpResponse.json(definition)),
      http.get(`${api}/entry/questions/${supplier}/options`, ({ request }) => options(new URL(request.url))), capture(posted));
    return { ...mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/cargar`), posted };
  }

  it("elige y calcula la única opción antes de abrir el Picker normal, y envía su id", async () => {
    const calls: URL[] = [];
    const { user, posted } = open((url) => { calls.push(url); return optionResult(aceros); });
    await choose(user, /^Zona/u, "Norte");
    expect(await screen.findByRole("button", { name: /Proveedor.*Aceros Rosario/u })).toBeVisible();
    expect(await screen.findByText("42,50")).toBeVisible();
    expect(calls).toHaveLength(1);
    expect(Object.fromEntries(calls[0].searchParams)).toEqual({ page: "1", pageSize: "1", dependsOn: north });
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByRole("heading", { name: "Enviada" })).toBeVisible();
    expect(posted).toEqual([[{ fieldId: zone, value: north }, { fieldId: supplier, value: aceros.id }]]);
  });

  it("avisa el dato que falta y bloquea el envío desde que tiene un origen seleccionado", async () => {
    const response = deferred<Response>();
    const { user, posted } = open(() => response.promise);
    await choose(user, /^Zona/u, "Norte");
    const submit = screen.getByRole("button", { name: "Enviar" });
    expect(submit).toHaveAttribute("aria-disabled", "true");
    await user.click(submit);
    response.resolve(HttpResponse.json({ code: "Forms.Offer.RecipientDataMissing", dataName: "Sucursal", status: 409 }, { status: 409 }));
    await waitFor(() => expect(submit).toHaveAccessibleDescription("Te falta el dato «Sucursal»."));
    expect(screen.getByRole("alert")).toHaveTextContent("Te falta el dato «Sucursal».");
    expect(screen.getByRole("button", { name: /^Proveedor/u })).toHaveAccessibleDescription("Te falta el dato «Sucursal».");
    await user.click(submit);
    expect(posted).toEqual([]);
  });

  it("descarta una respuesta tardía de la zona anterior", async () => {
    const started = deferred<void>();
    const late = deferred<Response>();
    const { user, posted } = open((url) => {
      if (url.searchParams.get("dependsOn") !== north) return optionResult(metal);
      started.resolve();
      return late.promise;
    });
    await choose(user, /^Zona/u, "Norte");
    await started.promise;
    await choose(user, /^Zona/u, "Sur");
    expect(await screen.findByRole("button", { name: /Proveedor.*Metal del Sur/u })).toBeVisible();
    late.resolve(optionResult(aceros));
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByRole("heading", { name: "Enviada" })).toBeVisible();
    expect(posted).toEqual([[{ fieldId: zone, value: south }, { fieldId: supplier, value: metal.id }]]);
  });

  it("no consulta la dependiente oculta y la consulta al mostrarla con su origen elegido", async () => {
    const calls = vi.fn(() => optionResult(aceros));
    const { user, posted } = open(calls, { ...dependentEntry, questions: [
      { fieldId: gate, type: "YesNo", label: "¿Comprar?", required: false },
      ...dependentEntry.questions.map<FormEntryQuestion>((question) => question.fieldId !== supplier ? question : { ...question,
        visibleIf: [{ fieldId: gate, operator: "in", values: ["true"] }],
      }),
    ] });
    await choose(user, /^Zona/u, "Norte");
    expect(screen.queryByRole("button", { name: /^Proveedor/u })).not.toBeInTheDocument();
    expect(calls).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /¿Comprar\?.*Elegí una opción/u })).toBeVisible();
    await choose(user, /^¿Comprar\?/u, "Sí");
    expect(await screen.findByRole("button", { name: /Proveedor.*Aceros Rosario/u })).toBeVisible();
    expect(calls).toHaveBeenCalledTimes(1);
    await choose(user, /^¿Comprar\?/u, "No");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByRole("heading", { name: "Enviada" })).toBeVisible();
    expect(posted).toEqual([[{ fieldId: gate, value: false }, { fieldId: zone, value: north }]]);
  });

  it("conserva el vaciado explícito de la opción única al renderizar y enviar", async () => {
    const { user, posted } = open((url) => optionResult(aceros, Number(url.searchParams.get("pageSize"))));
    await choose(user, /^Zona/u, "Norte");
    await choose(user, /Proveedor.*Aceros Rosario/u, "Sin respuesta");
    expect(screen.queryByRole("button", { name: /Proveedor.*Aceros Rosario/u })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByRole("heading", { name: "Enviada" })).toBeVisible();
    expect(posted).toEqual([[{ fieldId: zone, value: north }]]);
  });
});

function setupRecords(own = `${api}/own-records`) {
  server.use(
    http.get(`${own}/columns`, () => HttpResponse.json({ formName: entry.name, prefix: "PED", activeVersionNumber: 4,
      canLoad: true, columns: [], versions: [4], searchLabels: [] })),
    http.post(`${own}/facets`, () => HttpResponse.json({ total: 0, dimensions: [] })),
    http.post(`${own}/search`, () => HttpResponse.json({ items: [], page: 1, pageSize: 20, totalCount: 0, totalPages: 0,
      hasNext: false, hasPrevious: false })),
  );
}

describe("las migas de la carpeta desde la que se entró (CM1)", () => {
  const crumbs = () => screen.getByRole("navigation", { name: "Migas de pan" });
  const fromVisitas = { organizationId: "empresa-a", rootId: "f-ventas", rootName: "Ventas", subfolderId: "f-visitas", subfolderName: "Visitas" };

  /** Entra como desde el panel de la carpeta: la ruta lleva de dónde se vino. `root` es su carpeta en el menú de hoy; `null`, si ya no está. */
  async function enter(permissions: Parameters<typeof formsMember>[0], to: string, fromFolder = fromVisitas, root: string | null = "Ventas") {
    server.use(http.get("/api/organization/forms/folders/menu", () => HttpResponse.json({ canManageFolders: false,
      folders: root === null ? [] : [{ id: "f-ventas", name: root, icon: "💼", systemKey: null, version: 1 }] })));
    const mounted = mountForms(formsMember(permissions, ["forms"]), "/org");
    await screen.findByRole("heading", { level: 1 });
    await act(() => mounted.router.navigate(to, { state: { fromFolder } }));
    return mounted;
  }

  it("lleva la carpeta al pasar de Respuestas a Diseño", async () => {
    setupRecords();
    setupRecords(`${api}/records`);
    const { user, router } = await enter(["forms.read", "formrecords.read"], `${path}/respuestas`);
    await user.click(await screen.findByRole("tab", { name: /Diseño/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe(path));
    expect(router.state.location.state).toMatchObject({ fromFolder: fromVisitas });
  });

  it.each([
    ["solo ve respuestas", ["formrecords.read"], `${path}/respuestas`],
    ["ve respuestas y administra reglas", ["formrecords.read", "formrules.manage"], `${path}/respuestas`],
    ["ve lo que cargó", ["formrecords.create"], `${path}/respuestas`],
    ["carga", ["formrecords.create"], `${path}/cargar`],
    ["aprueba", ["formapprovals.decide"], `${path}/respuestas?vista=por-aprobar&respuesta=task-1`],
  ] as const)("quien %s las ve", async (_who, permissions, to) => {
    setupRecords();
    setupRecords(`${api}/records`);
    const task = { taskId: "task-1", recordId: "record-1", displayNumber: "PED-000001", submittedAtUtc: "2026-12-11T19:15:00Z", roleName: "Supervisión", respondent: null };
    server.use(
      http.get(`${api}/entry`, () => HttpResponse.json(entry)),
      http.post("/api/organization/forms/documents/facets", () => HttpResponse.json({ total: 0, states: [], forms: [], companies: [] })),
      http.get(`${api}/approvals`, () => HttpResponse.json({ items: [task], page: 1, pageSize: 10, totalCount: 1, totalPages: 1, hasPrevious: false, hasNext: false })),
      http.get(`${api}/approvals/task-1`, () => HttpResponse.json({ ...task, formName: entry.name, reasonRequired: true, version: 1 })),
      http.get(`${api}/approvals/task-1/continuation`, () => HttpResponse.json({ items: [], position: 1, total: 1 })),
    );
    await enter(permissions, to);
    await waitFor(() => expect(crumbs()).toHaveTextContent("Inicio/Ventas/Visitas/Pedido de materiales"));
  });

  it("siguen al filtrar la planilla, al cerrar el panel de carga y al pasarlo a pantalla completa", async () => {
    setupRecords();
    server.use(http.get(`${api}/entry`, () => HttpResponse.json(entry)));
    const { user, router } = await enter(["formrecords.create"], `${path}/respuestas`);
    const whole = "Inicio/Ventas/Visitas/Pedido de materiales";
    await waitFor(() => expect(crumbs()).toHaveTextContent(whole));
    // Ordenar o filtrar reemplaza la dirección sin repetir de dónde se vino.
    await act(() => router.navigate({ search: "?sort=number" }, { replace: true }));
    await user.click(await screen.findByRole("button", { name: "Agregar respuesta" }));
    const panel = await screen.findByRole("dialog", { name: "Nueva respuesta" });
    await within(panel).findByRole("textbox", { name: /Observaciones/ });
    await user.click(within(panel).getByRole("button", { name: "Cancelar" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Nueva respuesta" })).not.toBeInTheDocument());
    expect(crumbs()).toHaveTextContent(whole);

    await user.click(screen.getByRole("button", { name: "Agregar respuesta" }));
    await user.click(await screen.findByRole("button", { name: "Pantalla completa" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`${path}/cargar`));
    await screen.findByRole("textbox", { name: /Observaciones/ });
    expect(crumbs()).toHaveTextContent(whole);
  });

  it.each([
    ["el nombre de hoy si la carpeta cambió de nombre", "Comercial", "Inicio/Comercial/Visitas/Pedido de materiales"],
    ["las de siempre si la carpeta ya no está", null, "Inicio/Gestión de formularios/Formularios/Pedido de materiales"],
  ] as const)("muestran %s", async (_case, root, shown) => {
    setupRecords();
    server.use(http.get(`${api}/entry`, () => HttpResponse.json(entry)));
    await enter(["formrecords.create"], `${path}/respuestas`, fromVisitas, root);
    await waitFor(() => expect(crumbs()).toHaveTextContent(shown));
  });

  it.each([["empresa-a", true], ["otra-empresa", false]] as const)("con el historial de la organización %s nombra la carpeta: %s", async (organizationId, shown) => {
    server.use(http.get(`${api}/entry`, () => HttpResponse.json({ code: "Forms.Definition.NotFound" }, { status: 404 })));
    await enter(["formrecords.create"], `${path}/cargar`, { ...fromVisitas, organizationId });
    expect(await screen.findByRole("heading", { level: 1, name: "No encontramos esta página" })).toBeVisible();
    expect(crumbs().textContent?.includes("Ventas")).toBe(shown);
  });
});

describe("carga de una respuesta · F8", () => {
  afterEach(() => { clearAllFormRecordStates(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
  it("si la sesión se cierra al enviar, espera con todo lo escrito y se envía una sola vez cuando vuelve a ingresar", async () => {
    vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel);
    const posted: { token: string | null; key: string | null; answers: unknown }[] = [];
    server.use(http.get(`${api}/entry`, () => HttpResponse.json(entry)), http.post(`${api}/records`, async ({ request }) => {
      const token = request.headers.get("authorization");
      posted.push({ token, key: request.headers.get("idempotency-key"), answers: JSON.parse(String((await request.formData()).get("answers"))) });
      return token === "Bearer nueva" ? HttpResponse.json({ recordId: id, displayNumber: "PED-000015", submittedAtUtc: "2026-12-11T12:20:00Z", calculations: [] }, { status: 201 })
        : HttpResponse.json({ code: "Http.Unauthorized" }, { status: 401 });
    }));
    try {
      const { user } = mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/cargar`);
      await user.type(await screen.findByRole("textbox", { name: /^Observaciones/u }), "Veinte bolsas de cemento");
      const resume = vi.fn(async (): Promise<string | undefined> => "nueva").mockResolvedValueOnce(undefined);
      configureHttpClient({ getAccessToken: () => "vieja", renewAccessToken: async () => undefined,
        onSessionExpired: () => holdSession({ access: "business", account: "lucia", signInHref: "/login/empresa", resume }) });
      await user.click(screen.getByRole("button", { name: "Enviar" }));

      expect(await screen.findByRole("dialog", { name: "Tu sesión se cerró" })).toBeVisible();
      expect(screen.getByRole("textbox", { name: /^Observaciones/u, hidden: true })).toHaveValue("Veinte bolsas de cemento");
      announceSignIn("business", "lucia");

      expect(await screen.findByRole("heading", { name: "Enviada" })).toBeVisible();
      expect(posted.map(({ token }) => token)).toEqual(["Bearer vieja", "Bearer nueva"]);
      expect(posted[1].answers).toEqual([{ fieldId: notes, value: "Veinte bolsas de cemento" }]);
      expect(posted[1].key).toBe(posted[0].key);
    } finally {
      resetHttpClient();
      FakeBroadcastChannel.reset();
      vi.unstubAllGlobals();
    }
  });

  it("si se publican términos nuevos al enviar, conserva lo escrito y envía una sola vez al aceptarlos", async () => {
    vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel);
    const me = formsMember(["formrecords.create"], ["forms"]);
    let accepted = false;
    const posted: { key: string | null; answers: unknown }[] = [];
    server.use(
      http.get(`${api}/entry`, () => HttpResponse.json(entry)),
      http.post(`${api}/records`, async ({ request }) => {
        posted.push({ key: request.headers.get("idempotency-key"), answers: JSON.parse(String((await request.formData()).get("answers"))) });
        return accepted
          ? HttpResponse.json({ recordId: id, displayNumber: "PED-000015", submittedAtUtc: "2026-12-11T12:20:00Z", calculations: [] }, { status: 201 })
          : HttpResponse.json({ code: "Legal.AcceptanceRequired", status: 403 }, { status: 403 });
      }),
    );
    try {
      const { user } = mountForms(me, `${path}/cargar`);
      server.use(http.get("/api/me", () => HttpResponse.json(accepted ? me : { ...me, pendingLegalDocuments: [{ id: "terms-v2", kind: "Terms", version: 2 }] })));
      await user.type(await screen.findByRole("textbox", { name: /^Observaciones/u }), "Veinte bolsas de cemento");
      await user.click(screen.getByRole("button", { name: "Enviar" }));

      expect(await screen.findByRole("dialog", { name: "Actualizamos los términos" })).toBeVisible();
      expect(screen.getByRole("textbox", { name: /^Observaciones/u, hidden: true })).toHaveValue("Veinte bolsas de cemento");
      accepted = true;
      announceLegalAccepted("business", me.id);

      expect(await screen.findByRole("heading", { name: "Enviada" })).toBeVisible();
      expect(posted).toHaveLength(2);
      expect(posted[1].answers).toEqual([{ fieldId: notes, value: "Veinte bolsas de cemento" }]);
      expect(posted[1].key).toBe(posted[0].key);
    } finally {
      FakeBroadcastChannel.reset();
      vi.unstubAllGlobals();
    }
  });

  it("mantiene lo escrito al pasar del panel a la página y pregunta antes de salir", async () => {
    setupRecords();
    server.use(http.get(`${api}/entry`, () => HttpResponse.json(entry)));
    const { container, user, router } = mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/respuestas`);
    await user.click(await screen.findByRole("button", { name: "Agregar respuesta" }));
    const panel = await screen.findByRole("dialog", { name: "Nueva respuesta" });
    await user.type(await within(panel).findByRole("textbox", { name: /Observaciones/ }), "Retira el cliente");
    await user.click(within(panel).getByRole("button", { name: "Pantalla completa" }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`${path}/cargar`));
    expect(await screen.findByRole("textbox", { name: /Observaciones/ })).toHaveValue("Retira el cliente");
    expect(router.state.location.state).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(await screen.findByRole("heading", { name: "¿Salir sin enviar?" })).toBeVisible();
  });

  it("en el teléfono, la banda guarda su lugar mientras llega el formulario", async () => {
    const restore = asPhone();
    try {
      const held = deferred<void>();
      server.use(http.get(`${api}/entry`, async () => {
        await held.promise;
        return HttpResponse.json(entry);
      }));
      mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/cargar`);
      await screen.findByRole("heading", { level: 1, name: "Nueva respuesta" });
      const cover = () => document.querySelector("[data-slot=page-cover]");
      expect(cover()).toHaveTextContent(/^$/u);
      held.resolve();
      expect(await screen.findByRole("textbox", { name: /Observaciones/ })).toBeVisible();
      expect(cover()).toHaveTextContent("Pedido de materiales · Versión 4");
    } finally {
      restore();
    }
  });

  it("mantiene la carga abierta al pasar del panel al ancho del teléfono", async () => {
    const viewport = emulatedScreen(1440);
    setupRecords();
    const keys: (string | null)[] = [];
    server.use(
      http.get(`${api}/entry`, () => HttpResponse.json(entry)),
      http.post(`${api}/records`, ({ request }) => {
        keys.push(request.headers.get("idempotency-key"));
        return keys.length === 1 ? HttpResponse.error() : HttpResponse.json({
          recordId: "record-3", displayNumber: "PED-000003", submittedAtUtc: "2026-12-11T12:20:00Z", calculations: [],
        } satisfies FormEntrySubmitted, { status: 201 });
      }),
    );
    const { user, router } = mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/respuestas`);
    await user.click(await screen.findByRole("button", { name: "Agregar respuesta" }));
    const panel = await screen.findByRole("dialog", { name: "Nueva respuesta" });
    await user.type(await within(panel).findByRole("textbox", { name: /Observaciones/ }), "Retira el cliente");
    await user.click(within(panel).getByRole("button", { name: "Enviar" }));
    expect(await within(panel).findByText(/Revisá la conexión/)).toBeVisible();
    viewport.resize(390);
    await waitFor(() => expect(router.state.location.pathname).toBe(`${path}/cargar`));
    expect(await screen.findByRole("textbox", { name: /Observaciones/ })).toHaveValue("Retira el cliente");
    expect(screen.queryByRole("heading", { name: "¿Salir sin enviar?" })).not.toBeInTheDocument();
    viewport.resize(320);
    const submit = screen.getByRole("button", { name: "Enviar" });
    expect(submit).toHaveClass("w-full");
    expect(screen.getByRole("checkbox", { name: "Mantener las respuestas para la siguiente" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Cancelar" })).not.toBeInTheDocument();
    // Chromium devuelve una promesa: el efecto no puede tomarla como su limpieza.
    const scrolled = vi.spyOn(Element.prototype, "scrollIntoView").mockImplementation(() => Promise.resolve() as unknown as void);
    await user.click(submit);
    expect(await screen.findByRole("heading", { level: 1, name: "PED-000003" })).toBeVisible();
    // Se envía desde el final del formulario: la confirmación tiene que quedar a la vista.
    expect(scrolled.mock.contexts.some((element) => (element as Element).textContent?.startsWith("Enviada"))).toBe(true);
    scrolled.mockRestore();
    const confirmation = screen.getByRole("region", { name: "Enviada" });
    expect(within(confirmation).getByText(/Se guardó el 11\/12\/2026,/)).toBeVisible();
    expect(document.querySelector("[data-slot='page-cover']")).toHaveTextContent("Pedido de materiales · Versión 4");
    const actions = screen.getByRole("button", { name: "Cargar otra" }).parentElement!;
    expect(actions).toHaveClass("grid");
    expect(Array.from(actions.children, (button) => button.textContent)).toEqual(["Cargar otra", "Volver a Formularios", "Ver en la planilla"]);
    expect(keys).toHaveLength(2);
    expect(keys[0]).not.toBeNull();
    expect(keys[1]).toBe(keys[0]);
  });

  it("muestra el recibo en la página cuando el panel se amplía durante el envío", async () => {
    const viewport = emulatedScreen(1440);
    const started = deferred<void>();
    const receipt = deferred<Response>();
    setupRecords();
    server.use(http.get(`${api}/entry`, () => HttpResponse.json(entry)),
      http.post(`${api}/records`, () => { started.resolve(); return receipt.promise; }));
    const { user, router } = mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/respuestas`);
    await user.click(await screen.findByRole("button", { name: "Agregar respuesta" }));
    const panel = await screen.findByRole("dialog", { name: "Nueva respuesta" });
    await user.type(await within(panel).findByRole("textbox", { name: /Observaciones/ }), "Retira el cliente");
    await user.click(within(panel).getByRole("button", { name: "Enviar" }));
    await started.promise;
    viewport.resize(390);
    await waitFor(() => expect(router.state.location.pathname).toBe(`${path}/cargar`));
    receipt.resolve(HttpResponse.json({
      recordId: id, displayNumber: "PED-000004", submittedAtUtc: "2026-12-11T12:20:00Z", calculations: [],
    } satisfies FormEntrySubmitted, { status: 201 }));
    expect(await screen.findByRole("heading", { name: "Enviada" })).toBeVisible();
    expect(screen.getByRole("textbox", { name: /Observaciones/ })).toHaveValue("Retira el cliente");
    expect(screen.queryByRole("button", { name: "Enviar" })).not.toBeInTheDocument();
  });

  it("abre la respuesta fuera del filtro en la vista rápida y mantiene el filtro de la planilla", async () => {
    setupRecords();
    const recordId = "10000000-0000-4000-8000-000000000013";
    const displayNumber = "PED-000013";
    const submittedAtUtc = "2026-12-11T12:20:00Z";
    const own = `${api}/own-records`;
    server.use(
      http.get(`${api}/entry`, () => HttpResponse.json(entry)),
      http.post(`${api}/records`, () => HttpResponse.json({ recordId, displayNumber, submittedAtUtc, calculations: [] }, { status: 201 })),
      http.post(`${own}/${recordId}/navigation`, () => HttpResponse.json({ code: "Forms.Record.NotFound" }, { status: 404 })),
      http.get(`${own}/${recordId}`, () => HttpResponse.json({ id: recordId, displayNumber, submittedAtUtc, versionNumber: 4,
        channel: "web", respondent: { kind: "Member" }, companies: [], formName: entry.name, questions: [], titles: [], values: {},
      } satisfies FormRecordDetailResponse)),
    );
    const { user, router } = mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/respuestas?versions=3`);
    await user.click(await screen.findByRole("button", { name: "Agregar respuesta" }));
    const panel = await screen.findByRole("dialog", { name: "Nueva respuesta" });
    await user.type(await within(panel).findByRole("textbox", { name: /Observaciones/ }), "Retira");
    await user.click(within(panel).getByRole("button", { name: "Enviar" }));
    const detail = await screen.findByRole("dialog", { name: new RegExp(displayNumber) });
    expect(within(detail).queryByText(/\d+ de \d+/)).not.toBeInTheDocument();
    expect(new URLSearchParams(router.state.location.search).get("versions")).toBe("3");
    expect(screen.queryByRole("link", { name: displayNumber })).not.toBeInTheDocument();
  });

  it("vuelve a la posición de la respuesta nueva en la planilla con el orden y los filtros vigentes", async () => {
    setupRecords();
    const own = `${api}/own-records`;
    const created = { recordId: "record-11", displayNumber: "PED-000011", submittedAtUtc: "2026-12-11T12:20:00Z",
      calculations: [] } satisfies FormEntrySubmitted;
    const requests: FormRecordNavigationRequest[] = [];
    server.use(
      http.get(`${api}/entry`, () => HttpResponse.json(entry)),
      http.post(`${api}/records`, () => HttpResponse.json(created, { status: 201 })),
      http.post(`${own}/${created.recordId}/navigation`, async ({ request }) => {
        requests.push(await request.json() as FormRecordNavigationRequest);
        return HttpResponse.json({ position: 11, total: 11 });
      }),
      http.post(`${own}/search`, async ({ request }) => {
        const { page, pageSize } = await request.json() as SearchFormRecordsRequest;
        const items = page === 2 ? [{ id: created.recordId, displayNumber: created.displayNumber, versionNumber: 4,
          submittedAtUtc: created.submittedAtUtc, channel: "web", respondent: { kind: "Member" }, companies: [], values: {} }] : [];
        return HttpResponse.json({ items, page, pageSize, totalCount: 11, totalPages: 2, hasNext: page === 1, hasPrevious: page === 2 });
      }),
    );
    const { user, router } = mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/respuestas?sort=submittedAtUtc&versions=4`);
    await user.click(await screen.findByRole("button", { name: "Agregar respuesta" }));
    const panel = await screen.findByRole("dialog", { name: "Nueva respuesta" });
    await user.type(await within(panel).findByRole("textbox", { name: /Observaciones/ }), "Retira");
    await user.click(within(panel).getByRole("button", { name: "Enviar" }));
    const returned = await screen.findByRole("link", { name: created.displayNumber });
    expect(requests).toEqual([{ sort: "submittedAtUtc", filters: { versions: [4] } }]);
    expect(router.state.location.search).toBe("?sort=submittedAtUtc&versions=4");
    await waitFor(() => expect(returned).toHaveFocus());
  });

  it("marca un campo obligatorio y conserva la respuesta al adoptar otra versión", async () => {
    let active = entry;
    const versions: FormDataEntryValue[] = [];
    server.use(
      http.get(`${api}/entry`, () => HttpResponse.json(active)),
      http.post(`${api}/records`, async ({ request }) => {
        const data = await request.formData();
        versions.push(data.get("versionId")!);
        if (versions.length === 1) {
          active = { ...entry, versionId: newVersionId, versionNumber: 5 };
          return HttpResponse.json({ code: "Forms.Entry.VersionChanged" }, { status: 409 });
        }
        expect(JSON.parse(String(data.get("answers")))).toEqual([{ fieldId: notes, value: "Retiro" }]);
        return HttpResponse.json({ recordId: "record-1", displayNumber: "PED-000001", submittedAtUtc: "2026-12-11T12:20:00Z",
          calculations: [] } satisfies FormEntrySubmitted, { status: 201 });
      }),
    );
    const { user } = mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/cargar`);
    const input = await screen.findByRole("textbox", { name: /Observaciones/ });
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveFocus();
    await user.type(input, "Retiro");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    await user.click(await screen.findByRole("button", { name: "Pasar a la versión nueva" }));
    expect(await screen.findByRole("textbox", { name: /Observaciones/ })).toHaveValue("Retiro");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByRole("heading", { name: "Enviada" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Ver en la planilla" })).toHaveAttribute("href", `${path}/respuestas?respuesta=record-1`);
    expect(versions).toEqual([versionId, newVersionId]);
  });

  it("en el primer intento marca el número con decimales junto con los demás errores, sin mandar nada", async () => {
    let sends = 0;
    server.use(
      http.get(`${api}/entry`, () => HttpResponse.json({ ...entry, questions: [...entry.questions,
        { fieldId: amount, label: "Cantidad", type: "Number", required: true }] } satisfies FormEntry)),
      http.post(`${api}/records`, () => { sends++; return HttpResponse.json({}, { status: 400 }); }),
    );
    const { user } = mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/cargar`);
    await user.type(await screen.findByRole("textbox", { name: /Cantidad/ }), "2,5");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(screen.getByText("Escribí un número sin decimales.")).toBeVisible();
    expect(screen.getByText("Completá esta respuesta.")).toBeVisible();
    await user.clear(screen.getByRole("textbox", { name: /Cantidad/ }));
    await user.type(screen.getByRole("textbox", { name: /Cantidad/ }), "12345678901234567890");
    expect(screen.getByText("El número es demasiado grande: puede tener hasta 15 cifras enteras.")).toBeVisible();
    expect(sends).toBe(0);
  });

  it("conserva inválida una respuesta numérica ambigua al adoptar la versión nueva", async () => {
    const original: FormEntry = { ...entry, questions: [...entry.questions,
      { fieldId: amount, label: "Importe", type: "Number", required: false, decimals: 2 },
    ] };
    let active = original;
    let sends = 0;
    server.use(
      http.get(`${api}/entry`, () => HttpResponse.json(active)),
      http.post(`${api}/records`, () => {
        sends++;
        active = { ...original, versionId: newVersionId, versionNumber: 5 };
        return HttpResponse.json({ code: "Forms.Entry.VersionChanged" }, { status: 409 });
      }),
    );
    const { user } = mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/cargar`);
    await user.type(await screen.findByRole("textbox", { name: /Observaciones/ }), "Retiro");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    const adopt = await screen.findByRole("button", { name: "Pasar a la versión nueva" });
    await user.type(screen.getByRole("textbox", { name: /Importe/ }), "1.500");
    await user.click(adopt);
    await screen.findByText(/versión 5/i);
    const input = await screen.findByRole("textbox", { name: /Importe/ });
    expect(input).toHaveValue("1.500");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(sends).toBe(1);
  });
  it("repite el envío incierto con la misma clave al pasar a pantalla completa", async () => {
    setupRecords();
    const keys: (string | null)[] = [];
    server.use(
      http.get(`${api}/entry`, () => HttpResponse.json(entry)),
      http.post(`${api}/records`, ({ request }) => {
        keys.push(request.headers.get("idempotency-key"));
        return keys.length === 1 ? HttpResponse.error() : HttpResponse.json({
          recordId: "record-3", displayNumber: "PED-000003", submittedAtUtc: "2026-12-11T12:20:00Z", calculations: [],
        } satisfies FormEntrySubmitted, { status: 201 });
      }),
    );
    const { user } = mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/respuestas`);
    await user.click(await screen.findByRole("button", { name: "Agregar respuesta" }));
    const panel = await screen.findByRole("dialog", { name: "Nueva respuesta" });
    await user.type(await within(panel).findByRole("textbox", { name: /Observaciones/ }), "Retira");
    await user.click(within(panel).getByRole("button", { name: "Enviar" }));
    expect(await within(panel).findByText(/Revisá la conexión/)).toBeVisible();
    await user.click(within(panel).getByRole("button", { name: "Pantalla completa" }));
    await user.click(await screen.findByRole("button", { name: "Enviar" }));
    expect(await screen.findByRole("heading", { name: "Enviada" })).toBeVisible();
    expect(keys).toHaveLength(2);
    expect(keys[0]).not.toBeNull();
    expect(keys[1]).toBe(keys[0]);
  });

  it("Mantener crea una nueva respuesta y Enviada lee el cálculo sellado de cada ítem", async () => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(1000);
    const block = "10000000-0000-4000-8000-000000000009";
    const calc = "10000000-0000-4000-8000-000000000010";
    const keys: (string | null)[] = [];
    const completeEntry: FormEntry = { ...entry, questions: [...entry.questions,
      { fieldId: block, label: "Productos", type: "Rows", required: true, rows: { minRows: 2, maxRows: 3 } },
      { fieldId: calc, label: "Importe", type: "Calculation", required: false, rowsOf: block },
    ] };
    server.use(
      http.get(`${api}/entry`, () => HttpResponse.json(completeEntry)),
      http.post(`${api}/records`, async ({ request }) => {
        const raw = await request.formData();
        expect(JSON.parse(String(raw.get("answers")))).toMatchObject([{ fieldId: notes, value: "Retira" }, { fieldId: block, rows: [[], []] }]);
        keys.push(request.headers.get("idempotency-key"));
        return HttpResponse.json({ recordId: `record-${keys.length}`, displayNumber: `PED-00000${keys.length}`, submittedAtUtc: "2026-12-11T12:20:00Z",
          calculations: [{ fieldId: calc, rowIndex: 1, value: { kind: "number", number: "46" } },
            { fieldId: calc, rowIndex: 0, value: { kind: "number", number: "25" } }],
        } satisfies FormEntrySubmitted, { status: 201 });
      }),
    );
    const { user } = mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/cargar`);
    const input = await screen.findByRole("textbox", { name: /Observaciones/ });
    await user.type(input, "Retira");
    const keep = screen.getByRole("checkbox", { name: /Mantener las respuestas/ });
    // La banda dice qué se carga y las acciones van al pie, que baja de renglón si no entran.
    expect(document.querySelector("[data-slot='page-cover']")).toHaveTextContent("Nueva respuestaPedido de materiales · Versión 4");
    const footer = document.querySelector<HTMLElement>("[data-slot='page-actions']")!;
    expect(footer).toContainElement(keep);
    expect(within(footer).getAllByRole("button").map((button) => button.textContent)).toEqual(["Cancelar", "Enviar"]);
    await user.click(keep);
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    await waitFor(() => expect(input).toHaveFocus());
    expect(input).toHaveValue("Retira");
    expect(screen.getByRole("button", { name: "Agregar ítem" })).toBeVisible();
    await user.click(keep);
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByRole("heading", { name: "Enviada" })).toBeVisible();
    const product = screen.getByRole("table", { name: "Productos" });
    const [, first, second] = within(product).getAllByRole("row");
    expect(await within(first).findByText("25")).toBeVisible();
    expect(within(second).getByText("46")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Agregar ítem" })).not.toBeInTheDocument();
    expect(keys).toHaveLength(2);
    expect(keys[1]).not.toBe(keys[0]);
  });

  it("muestra en su campo la opción retirada y, si se da de baja el formulario, impide enviar", async () => {
    let sends = 0;
    server.use(
      http.get(`${api}/entry`, () => HttpResponse.json(entry)),
      http.post(`${api}/records`, () => {
        sends++;
        return sends === 1 ? HttpResponse.json({ code: "Forms.Record.OptionWithdrawn", errors: {
          [`questions.${notes}`]: ["Esta opción ya no está disponible. Elegí otra."],
        } }, { status: 409 }) : HttpResponse.json({ code: "Forms.Entry.Deactivated", detail: "El formulario se dio de baja." },
          { status: 409 });
      }),
    );
    const { user } = mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/cargar`);
    const field = await screen.findByRole("textbox", { name: /Observaciones/ });
    await user.type(field, "Anterior");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByText("Esta opción ya no está disponible. Elegí otra.")).toBeVisible();
    expect(field).toHaveFocus();
    await user.clear(field);
    await user.type(field, "Vigente");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByText("El formulario se dio de baja.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Enviar" })).not.toBeInTheDocument();
    expect(field).toHaveValue("Vigente");
  });

  it("puede quitar la opción única retirada de una pregunta opcional y conservar el resto de la carga", async () => {
    const old = { id: "proveedor-a", text: "Proveedor original" };
    const withCatalog: FormEntry = { ...entry, questions: [...entry.questions,
      { fieldId: supplier, label: "Proveedor", type: "Choice", required: false, catalogId: "catalogo-a", options: { total: 1, single: old } },
    ] };
    const answers: unknown[] = [];
    server.use(
      http.get(`${api}/entry`, () => HttpResponse.json(withCatalog)),
      http.get(`${api}/entry/questions/${supplier}/options`, () => HttpResponse.json({ items: [], totalCount: 0, hasNext: false })),
      http.post(`${api}/records`, async ({ request }) => {
        answers.push(JSON.parse(String((await request.formData()).get("answers"))));
        if (answers.length === 1) return HttpResponse.json({ code: "Forms.Record.OptionWithdrawn", errors: {
          [`questions.${supplier}`]: ["Esta opción ya no está disponible. Elegí otra."],
        } }, { status: 409 });
        return HttpResponse.json({ recordId: "record-1", displayNumber: "PED-000001", submittedAtUtc: "2026-12-11T12:20:00Z",
          calculations: [] } satisfies FormEntrySubmitted, { status: 201 });
      }),
    );
    const { user } = mountForms(formsMember(["formrecords.create"], ["forms"]), `${path}/cargar`);
    const observations = await screen.findByRole("textbox", { name: /Observaciones/ });
    await user.type(observations, "Conservar");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    await screen.findByText("Esta opción ya no está disponible. Elegí otra.");
    await user.click(screen.getByRole("button", { name: /Proveedor original/ }));
    await user.click(await screen.findByRole("option", { name: "Sin respuesta" }));
    expect(observations).toHaveValue("Conservar");
    await user.click(screen.getByRole("button", { name: "Enviar" }));
    expect(await screen.findByRole("heading", { name: "Enviada" })).toBeVisible();
    expect(answers).toEqual([[{ fieldId: notes, value: "Conservar" }, { fieldId: supplier, value: old.id }],
      [{ fieldId: notes, value: "Conservar" }]]);
  });

});
