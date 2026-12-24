import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { addCivilDays } from "@/shared/format/civilDate";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { formDashboardSettingsQueryKey } from "../../api/records";
import type {
  FormDashboardBreakdownRowResponse,
  FormDashboardRequest,
  FormDashboardResponse,
  FormDashboardSettingsResponse,
  FormDetailResponse,
  FormRecordColumnsResponse,
  FormRespondentKind,
  UpdateFormDashboardSettingsRequest,
} from "../../api/types";
import { clearAllFormRecordStates } from "../../hooks/useFormRecordViewState";
import { formsMember, mountForms } from "../../test/support";

const toastMocks = vi.hoisted(() => ({ error: vi.fn() }));

vi.mock("@/shared/ui/sonner", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/shared/ui/sonner")>();
  return {
    ...actual,
    toastError: (...args: Parameters<typeof actual.toastError>) => {
      toastMocks.error(...args);
      return actual.toastError(...args);
    },
  };
});

const formId = "f-visita";
const fieldAmount = "00000000-0000-4000-8000-000000000501";
const fieldSale = "00000000-0000-4000-8000-000000000502";
const fieldReason = "00000000-0000-4000-8000-000000000503";
const fieldFaults = "00000000-0000-4000-8000-000000000504";
const fieldNotes = "00000000-0000-4000-8000-000000000505";
const dashboardPath = `/org/formularios/${formId}/tablero`;
const reader = formsMember(["forms.read", "formrecords.read"]);

const publishedForm: FormDetailResponse = {
  id: formId,
  name: "Visita a cliente",
  prefix: "VIS",
  prefixLocked: true,
  audience: "Both",
  submitLabel: "Enviar",
  questions: [],
  titles: [],
  activeVersion: { id: "v-4", number: 4, publishedAtUtc: "2026-10-08T17:20:00Z" },
  publication: null,
  canManage: true,
  canPublish: true,
  hasConnectedNumber: true,
  hasRecords: false,
  modifiedAtUtc: "2026-10-08T17:20:00Z",
  modifiedBy: "Lucía Fernández",
  version: 4,
};

const columnsResponse: FormRecordColumnsResponse = {
  formName: "Visita a cliente",
  prefix: "VIS",
  activeVersionNumber: 4,
  columns: [
    { key: `field:${fieldSale}`, fieldId: fieldSale, label: "¿Se concretó la venta?", type: "YesNo", retired: false, sortable: true, decimals: null, catalogField: null },
    { key: `field:${fieldAmount}`, fieldId: fieldAmount, label: "Monto estimado", type: "Number", retired: false, sortable: true, decimals: 2, catalogField: null },
    { key: `field:${fieldNotes}`, fieldId: fieldNotes, label: "Observaciones", type: "LongText", retired: false, sortable: true, decimals: null, catalogField: null },
  ],
  versions: [4, 3],
  searchLabels: ["Observaciones"],
};

function row(label: string, count: number, share: number | null, sum = "0", sumShare: number | null = null): FormDashboardBreakdownRowResponse {
  return { label, count, share, sums: { [fieldAmount]: sum }, sumShares: { [fieldAmount]: sumShare } };
}

/** Una fila de «Quién cargó»: dice si cargó una cuenta o un cliente, para nombrar como la planilla a quien llega sin nombre. */
function person(kind: FormRespondentKind, label: string, count: number, share: number | null, sum = "0", sumShare: number | null = null)
  : FormDashboardBreakdownRowResponse {
  return { ...row(label, count, share, sum, sumShare), kind };
}

// FRM-Tablero, «Por día»: del sábado 26/09/2026 al jueves 15/10/2026, con los días vacíos.
const dayCounts = [1, 0, 2, 1, 0, 1, 2, 1, 0, 1, 3, 1, 0, 2, 1, 1, 0, 2, 2, 3];
const dayTotals = ["125500", "0", "87900", "15700", "0", "54200", "212000", "31000", "0", "125500", "160300", "0", "0", "98400", "42000", "15800", "0", "76600", "54300", "118400"];

function dashboard(period: FormDashboardRequest["period"], total = 24): FormDashboardResponse {
  const days = dayCounts.map((count, index) => ({ start: addCivilDays("2026-09-26", index), count }));
  const buckets = period === "Week"
    ? [{ start: "2026-09-21", count: 3 }, { start: "2026-09-28", count: 7 }, { start: "2026-10-05", count: 6 }, { start: "2026-10-12", count: 8 }]
    : period === "Month"
      ? [{ start: "2026-09-01", count: 4 }, { start: "2026-10-01", count: 20 }]
      : days;
  return {
    period: period ?? "Day",
    total,
    buckets: total === 0 ? [] : buckets,
    numbers: [{
      fieldId: fieldAmount,
      label: "Monto estimado",
      decimals: 2,
      sum: "1217381",
      average: "50724.21",
      min: "0",
      max: "212000",
      buckets: period === "Day" || period == null ? dayTotals.map((value, index) => ({ start: days[index]!.start, total: value })) : [],
    }],
    choices: [
      { fieldId: fieldSale, label: "¿Se concretó la venta?", type: "YesNo", answered: 22,
        options: [row("true", 14, 0.64, "900000", 0.74), row("false", 8, 0.36, "317381", 0.26)] },
      { fieldId: fieldReason, label: "Motivo", type: "Choice", catalogName: "Motivos de visita", answered: 23,
        options: [row("Venta nueva", 15, 0.65), row("Reclamo", 4, 0.17), row("Seguimiento", 4, 0.17)] },
      { fieldId: fieldFaults, label: "Fallas", type: "MultiChoice", answered: 17,
        options: [row("Luz", 12, 0.71), row("Frío", 8, 0.47), row("Ruido", 8, 0.47), row("Puerta", 5, 0.29)] },
    ],
    // La fila sin nombre es la de las cuentas dadas de baja.
    respondents: respondents ?? [
      person("Member", "Paula Méndez", 7, 0.29, "212000", 0.17),
      person("Member", "Tomás Acosta", 6, 0.25, "300000", 0.25),
      person("Member", "", 4, 0.17, "100000", 0.08),
      person("Member", "Lucía Fernández", 3, 0.13),
      person("Member", "Martín Paz", 2, 0.08),
    ],
    respondentsOthers: row("Otras", 2, 0.08),
  };
}

let total = 24;
let respondents: FormDashboardBreakdownRowResponse[] | null = null;
let settings: FormDashboardSettingsResponse = { hiddenCards: [], countBy: {} };
let requests: FormDashboardRequest[] = [];
let saves: UpdateFormDashboardSettingsRequest[] = [];

beforeAll(async () => {
  await import("../../pages/FormRecordsPage");
});

beforeEach(() => {
  clearAllFormRecordStates();
  toastMocks.error.mockClear();
  total = 24;
  respondents = null;
  settings = { hiddenCards: [], countBy: {} };
  requests = [];
  saves = [];
  server.use(
    http.get("/api/organization/whatsapp/untaken", () => HttpResponse.json({ customers: 0, internal: null })),
    http.get(`/api/organization/forms/${formId}`, () => HttpResponse.json(publishedForm)),
    http.get(`/api/organization/forms/${formId}/records/columns`, () => HttpResponse.json(columnsResponse)),
    http.post(`/api/organization/forms/${formId}/records/facets`, () => HttpResponse.json({ total: 24, dimensions: [] })),
    http.post(`/api/organization/forms/${formId}/records/dashboard`, async ({ request }) => {
      const body = (await request.json()) as FormDashboardRequest;
      requests.push(body);
      return HttpResponse.json(dashboard(body.period, total));
    }),
    http.get(`/api/organization/forms/${formId}/dashboard-settings`, () => HttpResponse.json(settings)),
    http.put(`/api/organization/forms/${formId}/dashboard-settings`, async ({ request }) => {
      const body = (await request.json()) as UpdateFormDashboardSettingsRequest;
      saves.push(body);
      settings = { hiddenCards: body.hiddenCards ?? [], countBy: body.countBy ?? {} };
      return new HttpResponse(null, { status: 204 });
    }),
  );
});

const card = (name: string) => screen.getByRole("region", { name });
const marks = (region: HTMLElement) => [...region.querySelectorAll("[data-slot='dashboard-axis-mark']")].map((mark) => mark.textContent);
const breakdown = (region: HTMLElement) => within(region).getAllByRole("listitem").map((item) => item.textContent);

/** Abre un menú de Radix como lo hace el teclado (jsdom no lo abre con el clic). */
async function openMenu(user: ReturnType<typeof mountForms>["user"], trigger: HTMLElement) {
  trigger.focus();
  await user.keyboard("{Enter}");
  return screen.findByRole("menu");
}

async function cardAction(user: ReturnType<typeof mountForms>["user"], title: string, option: string) {
  const menu = await openMenu(user, within(card(title)).getByRole("button", { name: `Acciones de ${title}` }));
  await user.click(within(menu).getByRole("menuitem", { name: option }));
}

describe("El tablero de respuestas (E15 · F8)", () => {
  it("indica que el formulario está de baja y conserva el total en teléfono", async () => {
    const restore = asPhone();
    try {
      server.use(http.get(`/api/organization/forms/${formId}/records/columns`, () =>
        HttpResponse.json({ ...columnsResponse, deactivatedAtUtc: "2026-10-09T13:12:00Z" })));
      mountForms(reader, dashboardPath);
      await waitFor(() => expect(document.querySelector("[data-slot='page-cover']")).toHaveTextContent("De baja · versión 4 · 24 respuestas"));
      expect(screen.queryByText(/Versión 4 publicada/)).not.toBeInTheDocument();
    } finally {
      restore();
    }
  });

  it("conserva la moneda y todos los dígitos del total de un cálculo", async () => {
    server.use(http.post(`/api/organization/forms/${formId}/records/dashboard`, () => {
      const data = dashboard("Day");
      return HttpResponse.json({
        ...data,
        numbers: [{
          ...data.numbers[0]!,
          label: "Total del pedido",
          currency: "ARS",
          sum: "1234567890123456.78",
          buckets: [
            { start: "2026-10-15", total: "1234567890123456.78" },
            { start: "2026-10-16", total: "1234567890123456.79" },
          ],
        }],
      } satisfies FormDashboardResponse);
    }));
    const { user } = mountForms(reader, dashboardPath);
    const kpi = await screen.findByRole("group", { name: "Total del pedido" });
    // Un importe largo nunca comparte un renglón de cuatro.
    expect(kpi.querySelector("[data-slot='dashboard-kpi-cell']")!.parentElement).not.toHaveClass("@3xl:grid-cols-4");
    expect(kpi).toHaveTextContent(/Total\$\s*1\.234\.567\.890\.123\.456,78/);
    const totalCard = card("Total del pedido, por día");
    expect(within(totalCard).getByRole("listitem", { name: /15\/10\/2026/ })).toHaveAccessibleName(/\$\s*1\.234\.567\.890\.123\.456,78/);
    await cardAction(user, "Total del pedido, por día", "Ver como tabla");
    expect(within(totalCard).getByRole("cell", { name: /\$\s*1\.234\.567\.890\.123\.456,78/ })).toBeVisible();
    await user.click(within(totalCard).getByRole("button", { name: "Total" }));
    const [, firstRow] = within(totalCard).getAllByRole("row");
    expect(firstRow).toHaveTextContent("16/10/2026");
  });

  it("arriba dice las respuestas y las cuatro cifras de cada número en un renglón; abajo, una tarjeta por gráfico, con los lunes en el eje", async () => {
    const { container, user } = mountForms(reader, dashboardPath);
    const received = await screen.findByRole("region", { name: "Cuántas llegaron, por día" });
    expect(requests[0]).toEqual({ period: "Day" });
    expect(screen.getByRole("tab", { name: "Tablero", selected: true })).toBeVisible();

    // 263: «Respuestas» y, de «Monto estimado», el total, el promedio, el mínimo y el máximo, ninguno debajo de otro.
    const group = screen.getByRole("group", { name: "Monto estimado" });
    const cells = [...group.querySelectorAll("[data-slot='dashboard-kpi-cell']")];
    expect(cells.map((cell) => cell.textContent)).toEqual(["Total1.217.381,00", "Promedio50.724,21", "Mínimo0,00", "Máximo212.000,00"]);
    expect(new Set(cells.map((cell) => cell.parentElement))).toHaveProperty("size", 1);
    expect(cells[0]!.parentElement).toHaveClass("grid-cols-2", "@3xl:grid-cols-4");
    // Los cortes miran el ancho disponible: a 768, con el menú y el panel abiertos, el contenido mide menos que un teléfono.
    expect(group).toHaveClass("@container");
    expect(received.parentElement).toHaveClass("grid-cols-1", "@3xl:grid-cols-2");
    expect(received.parentElement!.parentElement).toHaveClass("@container");
    expect(container.querySelector("[data-slot='dashboard-kpi']")).toHaveTextContent("Respuestas24");

    // Por día: la fecha completa en el cartel de cada barra y una marca por semana, en los lunes (205).
    expect(within(received).getAllByRole("listitem")[0]).toHaveAccessibleName("26/09/2026 · 1 respuesta");
    expect(within(received).getAllByRole("listitem")[1]).toHaveAccessibleName("27/09/2026 · 0 respuestas");
    expect(marks(received)).toEqual(["28/09/2026", "05/10/2026", "12/10/2026"]);
    await user.hover(within(received).getAllByRole("listitem")[7]!);
    expect(received.querySelector("[data-slot='dashboard-bar-tip']")).toHaveTextContent("03/10/2026 · 1 respuesta");

    // El total de un número: el cartel con sus decimales y la cifra compacta solo en las dos más altas que no se pisan.
    const amount = card("Monto estimado, por día");
    expect(within(amount).getAllByRole("listitem")[0]).toHaveAccessibleName("26/09/2026 · 125.500,00");
    expect(within(amount).getByText("De la pregunta Monto estimado · total")).toBeVisible();
    expect([...amount.querySelectorAll("[data-slot='dashboard-bars'] span")].map((figure) => figure.textContent)).toEqual(["212 mil", "160,3 mil"]);

    // Los repartos, con la parte que calculó el back: el sí o no con su palabra, el catálogo y «elegir varias».
    expect(breakdown(card("¿Se concretó la venta?"))).toEqual(["Sí14 · 64%", "No8 · 36%"]);
    expect(within(card("Motivo")).getByText("Del catálogo Motivos de visita · cuántas veces salió cada opción")).toBeVisible();
    expect(within(card("Fallas")).getByText("Cada opción elegida, en cada respuesta")).toBeVisible();
    expect(breakdown(card("Quién cargó"))).toEqual([
      "Paula Méndez7 · 29%", "Tomás Acosta6 · 25%", "Persona sin información4 · 17%", "Lucía Fernández3 · 13%", "Martín Paz2 · 8%", "Otras2 · 8%",
    ]);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("en «Quién cargó» nombra como la planilla a quien llega sin nombre: «Cliente» si es un cliente y, si no, «Persona sin información»", async () => {
    respondents = [person("Contact", "", 3, 0.5), person("Member", "", 2, 0.33), person("Contact", "Rosa Díaz", 1, 0.17)];
    mountForms(reader, dashboardPath);
    await screen.findByRole("region", { name: "Cuántas llegaron, por día" });
    expect(breakdown(card("Quién cargó"))).toEqual(["Cliente3 · 50%", "Persona sin información2 · 33%", "Rosa Díaz1 · 17%", "Otras2 · 8%"]);
  });

  it("la cantidad y el porcentaje de un reparto quedan en un renglón, con las barras de todas las filas del mismo largo", async () => {
    respondents = [person("Contact", "Rosa Díaz", 15, 0.6522), person("Member", "Martín Paz", 128, 0.3478)];
    const { user } = mountForms(reader, dashboardPath);
    await screen.findByRole("region", { name: "Cuántas llegaron, por día" });
    const respondentsCard = card("Quién cargó");
    expect(breakdown(respondentsCard)).toEqual(["Rosa Díaz15 · 65,22%", "Martín Paz128 · 34,78%", "Otras2 · 8%"]);

    // La barra va debajo del nombre y la cifra, a todo el ancho de la fila (V4D-Tablero).
    for (const item of within(respondentsCard).getAllByRole("listitem")) {
      expect(item).toHaveClass("flex-col");
      expect(item.lastElementChild?.querySelector("i")).not.toBeNull();
    }
    const figure = within(respondentsCard).getAllByRole("listitem")[0]!.querySelector("[data-slot='dashboard-breakdown-figure']")!;
    expect([...figure.children].map((part) => [part.textContent, part.className])).toEqual([["15", "whitespace-nowrap"], ["65,22%", "whitespace-nowrap"]]);

    // En la tabla, la columna del porcentaje deja «100,00%» en un renglón.
    await cardAction(user, "Quién cargó", "Ver como tabla");
    const share = within(within(card("Quién cargó")).getByRole("table")).getByRole("columnheader", { name: /%/ });
    expect(share.style.width).toBe("6rem");
  });

  it("agrupa por semana y por mes: la marca lleva el primer día y el cartel, el rango (205)", async () => {
    const { user } = mountForms(reader, dashboardPath);
    await screen.findByRole("region", { name: "Cuántas llegaron, por día" });
    // «Día | Semana | Mes» son vistas del mismo tablero: el segmentado de FRM-Tablero, en la barra de filtros (spec E15).
    const groupBy = within(screen.getByRole("search")).getByRole("group", { name: "Agrupar por" });
    expect(within(groupBy).getAllByRole("button").map((button) => button.textContent)).toEqual(["Día", "Semana", "Mes"]);
    expect(within(groupBy).getByRole("button", { name: "Día" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("button", { name: /^Agrupar por/ })).not.toBeInTheDocument();
    // No se encoge en la barra ni parte «Semana» en dos renglones (la verificación de la E15 lo vio así a 1440).
    expect(groupBy.parentElement).toHaveClass("w-max", "min-w-48", "shrink-0");
    expect(await axe(document.body)).toHaveNoViolations();
    await user.click(within(groupBy).getByRole("button", { name: "Semana" }));
    const weekly = await screen.findByRole("region", { name: "Cuántas llegaron, por semana" });
    expect(requests.at(-1)).toEqual({ period: "Week" });
    expect(within(groupBy).getByRole("button", { name: "Semana" })).toHaveAttribute("aria-pressed", "true");
    expect(within(groupBy).getByRole("button", { name: "Día" })).toHaveAttribute("aria-pressed", "false");
    expect(within(weekly).getAllByRole("listitem")[0]).toHaveAccessibleName("21/09/2026 – 27/09/2026 · 3 respuestas");
    expect(marks(weekly)).toEqual(["21/09/2026", "28/09/2026", "05/10/2026", "12/10/2026"]);
    expect(card("Monto estimado, por semana")).toBeVisible();

    await user.click(within(groupBy).getByRole("button", { name: "Mes" }));
    const monthly = await screen.findByRole("region", { name: "Cuántas llegaron, por mes" });
    expect(within(monthly).getAllByRole("listitem")[0]).toHaveAccessibleName("01/09/2026 – 30/09/2026 · 4 respuestas");
    expect(marks(monthly)).toEqual(["01/09/2026", "01/10/2026"]);
  });

  it("quita, devuelve, cuenta el total de un número y vuelve al automático, y guarda cada cambio de la persona", async () => {
    const { user } = mountForms(reader, dashboardPath);
    await screen.findByRole("region", { name: "Cuántas llegaron, por día" });

    await cardAction(user, "¿Se concretó la venta?", "Quitar del tablero");
    await waitFor(() => expect(screen.queryByRole("region", { name: "¿Se concretó la venta?" })).not.toBeInTheDocument());
    await waitFor(() => expect(saves.at(-1)).toEqual({ hiddenCards: [`choice:${fieldSale}`], countBy: {} }));

    await cardAction(user, "Quién cargó", "Contar: total de Monto estimado");
    const people = card("Quién cargó");
    expect(within(people).getByText("Total de Monto estimado por persona")).toBeVisible();
    expect(breakdown(people)[0]).toBe("Paula Méndez212.000,00 · 17%");
    await waitFor(() => expect(saves.at(-1)).toEqual({ hiddenCards: [`choice:${fieldSale}`], countBy: { respondents: `sum:${fieldAmount}` } }));
    // Lo que cuenta se ve en el menú: la opción elegida lo dice.
    const peopleMenu = await openMenu(user, within(people).getByRole("button", { name: "Acciones de Quién cargó" }));
    expect(within(peopleMenu).getByRole("menuitem", { name: "Contar: total de Monto estimado (elegida)" })).toBeVisible();
    expect(within(peopleMenu).getByRole("menuitem", { name: "Contar: cantidad" })).toBeVisible();
    await user.keyboard("{Escape}");

    // «Agregar gráfico» devuelve lo quitado.
    const addMenu = await openMenu(user, screen.getByRole("button", { name: "Agregar gráfico" }));
    expect(within(addMenu).getAllByRole("menuitem").map((item) => item.textContent)).toEqual(["¿Se concretó la venta?", "Volver al automático"]);
    await user.click(within(addMenu).getByRole("menuitem", { name: "¿Se concretó la venta?" }));
    expect(await screen.findByRole("region", { name: "¿Se concretó la venta?" })).toBeVisible();
    await waitFor(() => expect(saves.at(-1)).toEqual({ hiddenCards: [], countBy: { respondents: `sum:${fieldAmount}` } }));

    // «Volver al automático» lo deja como al principio.
    const resetMenu = await openMenu(user, screen.getByRole("button", { name: "Agregar gráfico" }));
    await user.click(within(resetMenu).getByRole("menuitem", { name: "Volver al automático" }));
    await waitFor(() => expect(saves.at(-1)).toEqual({ hiddenCards: [], countBy: {} }));
    expect(within(card("Quién cargó")).getByText("Cantidad por persona")).toBeVisible();
    expect(saves).toHaveLength(4);
  });

  it("si el back rechaza el ajuste lo avisa y vuelve a lo guardado", async () => {
    server.use(http.put(`/api/organization/forms/${formId}/dashboard-settings`, () => HttpResponse.json(
      { status: 400, code: "Forms.Dashboard.SettingsInvalid", title: "Error", detail: "No pudimos guardar el tablero.", traceId: "00-1" },
      { status: 400, headers: { "Content-Type": "application/problem+json" } },
    )));
    const { user } = mountForms(reader, dashboardPath);
    await screen.findByRole("region", { name: "Cuántas llegaron, por día" });
    await cardAction(user, "Motivo", "Quitar del tablero");
    await waitFor(() => expect(toastMocks.error).toHaveBeenCalledWith("No pudimos guardar el tablero."));
    expect(await screen.findByRole("region", { name: "Motivo" })).toBeVisible();

    // Sin conexión, el aviso no ofrece «Reintentar»: repetir un PUT viejo pisaría lo que se cambie después.
    server.use(http.put(`/api/organization/forms/${formId}/dashboard-settings`, () => HttpResponse.error()));
    await cardAction(user, "Fallas", "Quitar del tablero");
    await waitFor(() => expect(toastMocks.error).toHaveBeenLastCalledWith("No pudimos conectarnos. Revisá tu conexión."));
    expect(toastMocks.error).toHaveBeenCalledTimes(2);
    expect(await screen.findByRole("region", { name: "Fallas" })).toBeVisible();
  });

  it("al terminar el guardado queda lo guardado, aunque una relectura que salió durante el PUT haya traído lo de antes", async () => {
    let release: (() => void) | null = null;
    let held = false;
    server.use(http.put(`/api/organization/forms/${formId}/dashboard-settings`, async ({ request }) => {
      const body = (await request.json()) as UpdateFormDashboardSettingsRequest;
      if (!held) {
        held = true;
        await new Promise<void>((resolve) => { release = resolve; });
      }
      saves.push(body);
      settings = { hiddenCards: body.hiddenCards ?? [], countBy: body.countBy ?? {} };
      return new HttpResponse(null, { status: 204 });
    }));
    const { client, user } = mountForms(reader, dashboardPath);
    await screen.findByRole("region", { name: "Cuántas llegaron, por día" });

    await cardAction(user, "Motivo", "Quitar del tablero");
    await waitFor(() => expect(release).not.toBeNull());
    expect(screen.queryByRole("region", { name: "Motivo" })).not.toBeInTheDocument();
    // Con el PUT en curso, otra consulta relee los ajustes y trae los de antes del guardado.
    await act(async () => {
      await client.invalidateQueries({ queryKey: formDashboardSettingsQueryKey(formId) });
    });
    expect(await screen.findByRole("region", { name: "Motivo" })).toBeVisible();

    await act(async () => release?.());
    await waitFor(() => expect(screen.queryByRole("region", { name: "Motivo" })).not.toBeInTheDocument());
    // El cambio siguiente sale de lo guardado: no devuelve «Motivo».
    await cardAction(user, "Fallas", "Quitar del tablero");
    await waitFor(() => expect(saves).toHaveLength(2));
    expect([...saves[1]!.hiddenCards!].sort()).toEqual([`choice:${fieldReason}`, `choice:${fieldFaults}`].sort());
  });

  it("ve una tarjeta como tabla, que ordena en el navegador con «Otras» siempre al final (264)", async () => {
    const { container, user } = mountForms(reader, dashboardPath);
    await screen.findByRole("region", { name: "Cuántas llegaron, por día" });
    await cardAction(user, "Quién cargó", "Ver como tabla");

    const table = within(card("Quién cargó")).getByRole("table");
    const names = () => within(table).getAllByRole("row").slice(1).map((line) => within(line).getAllByRole("cell")[0]!.textContent);
    expect(within(table).getAllByRole("columnheader").map((header) => header.textContent)).toEqual(expect.arrayContaining([
      expect.stringContaining("Persona"), expect.stringContaining("Respuestas"), expect.stringContaining("%"),
    ]));
    expect(within(table).getByRole("columnheader", { name: /Respuestas/ })).toHaveAttribute("aria-sort", "descending");
    expect(names()).toEqual(["Paula Méndez", "Tomás Acosta", "Persona sin información", "Lucía Fernández", "Martín Paz", "Otras"]);

    await user.click(within(table).getByRole("button", { name: /Persona/ }));
    expect(names()).toEqual(["Lucía Fernández", "Martín Paz", "Paula Méndez", "Persona sin información", "Tomás Acosta", "Otras"]);
    expect(await axe(container)).toHaveNoViolations();

    // Una de período, en orden de fecha y con su cartel.
    await cardAction(user, "Cuántas llegaron, por día", "Ver como tabla");
    const days = within(card("Cuántas llegaron, por día")).getByRole("table");
    expect(within(within(days).getAllByRole("row")[1]!).getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["26/09/2026", "1 respuesta"]);

    await cardAction(user, "Quién cargó", "Ver como gráfico");
    expect(within(card("Quién cargó")).queryByRole("table")).not.toBeInTheDocument();
  });

  it("en una tarjeta angosta la tabla deja solo la cifra y vuelve a su orden, y «Por estado» dibuja su parte del total", async () => {
    const width = vi.spyOn(Element.prototype, "clientWidth", "get").mockReturnValue(600);
    // El navegador avisa el ancho nuevo de la tarjeta; jsdom no mide.
    const resized = new Set<(width: number) => void>();
    vi.stubGlobal("ResizeObserver", class {
      private readonly notify: (width: number) => void;
      constructor(callback: ResizeObserverCallback) {
        this.notify = (next) => callback([{ contentRect: { width: next } } as ResizeObserverEntry], this as unknown as ResizeObserver);
      }
      observe() { resized.add(this.notify); }
      unobserve() { resized.delete(this.notify); }
      disconnect() { resized.delete(this.notify); }
    });
    try {
      server.use(http.post(`/api/organization/forms/${formId}/records/dashboard`, () => HttpResponse.json({
        ...dashboard("Day"), states: [{ state: "Received", count: 18 }, { state: "Approved", count: 6 }],
      } satisfies FormDashboardResponse)));
      const { user } = mountForms(reader, dashboardPath);
      await screen.findByRole("region", { name: "Por estado" });
      expect([...card("Por estado").querySelectorAll("i")].map((bar) => bar.style.width)).toEqual(["75%", "25%"]);

      await cardAction(user, "Quién cargó", "Ver como tabla");
      const table = within(card("Quién cargó")).getByRole("table");
      await user.click(within(table).getByRole("button", { name: /%/ }));
      expect(within(table).getByRole("columnheader", { name: /%/ })).toHaveAttribute("aria-sort");
      act(() => { for (const notify of resized) notify(260); });
      expect(within(table).getAllByRole("columnheader")).toHaveLength(2);
      expect(within(table).getByRole("columnheader", { name: /Respuestas/ })).toHaveAttribute("aria-sort", "descending");
      expect(within(within(table).getAllByRole("row")[1]!).getAllByRole("cell").map((cell) => cell.textContent)).toEqual(["Paula Méndez", "7"]);
    } finally {
      vi.unstubAllGlobals();
      width.mockRestore();
    }
  });

  it("usa los filtros de la planilla, lo privado solo en el cuerpo del pedido", async () => {
    const { router, user } = mountForms(reader, `${dashboardPath}?versions=3`);
    await screen.findByRole("region", { name: "Cuántas llegaron, por día" });
    expect(requests[0]).toEqual({ period: "Day", filters: { versions: [3] } });

    await user.type(screen.getByRole("searchbox", { name: "Buscar en textos largos" }), "compresor");
    await waitFor(() => expect(requests.at(-1)).toEqual({ period: "Day", filters: { search: "compresor", versions: [3] } }));
    expect(router.state.location.search).not.toContain("compresor");

    // El estado del módulo es el de la planilla: «Respuestas» llega con los mismos filtros.
    await user.click(screen.getByRole("tab", { name: /Respuestas/ }));
    expect(router.state.location.pathname).toBe(`/org/formularios/${formId}/respuestas`);
  });

  it("sin respuestas dice que todavía no hay, y sin coincidencias ofrece limpiar los filtros", async () => {
    total = 0;
    const empty = mountForms(reader, dashboardPath);
    expect(await screen.findByText("Todavía no hay respuestas")).toBeVisible();
    expect(empty.container.querySelector("[data-slot='dashboard-card']")).toBeNull();
    expect(await axe(empty.container)).toHaveNoViolations();
    empty.unmount();

    clearAllFormRecordStates();
    const filtered = mountForms(reader, `${dashboardPath}?versions=3`);
    expect(await screen.findByText("Ninguna respuesta con estos filtros")).toBeVisible();
    total = 24;
    await filtered.user.click(screen.getByRole("button", { name: "Limpiar filtros" }));
    expect(await screen.findByRole("region", { name: "Cuántas llegaron, por día" })).toBeVisible();
    expect(requests.at(-1)).toEqual({ period: "Day" });
  });

  it("al limpiar los filtros no dice que no hay respuestas mientras llega el tablero sin filtros", async () => {
    let releaseUnfiltered = () => {};
    const unfilteredGate = new Promise<void>((resolve) => { releaseUnfiltered = resolve; });
    server.use(http.post(`/api/organization/forms/${formId}/records/dashboard`, async ({ request }) => {
      const body = (await request.json()) as FormDashboardRequest;
      if (body.filters) return HttpResponse.json(dashboard(body.period, 0));
      await unfilteredGate;
      return HttpResponse.json(dashboard(body.period, 24));
    }));
    const { container, user } = mountForms(reader, `${dashboardPath}?versions=3`);
    expect(await screen.findByText("Ninguna respuesta con estos filtros")).toBeVisible();

    // Mientras llega el tablero sin filtros, se ve la carga, no el vacío de antes.
    await user.click(screen.getByRole("button", { name: "Limpiar filtros" }));
    expect(screen.queryByText("Todavía no hay respuestas")).not.toBeInTheDocument();
    expect(container.querySelector("[data-slot='dashboard-loading']")).not.toBeNull();
    releaseUnfiltered();
    expect(await screen.findByRole("region", { name: "Cuántas llegaron, por día" })).toBeVisible();

    // Tampoco mientras sale el pedido sin la búsqueda que se borró.
    await user.type(screen.getByRole("searchbox", { name: "Buscar en textos largos" }), "nada");
    expect(await screen.findByText("Ninguna respuesta con estos filtros")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Limpiar filtros" }));
    expect(screen.queryByText("Todavía no hay respuestas")).not.toBeInTheDocument();
    expect(await screen.findByRole("region", { name: "Cuántas llegaron, por día" })).toBeVisible();
  });

  it("en el teléfono: «Día | Semana | Mes» arriba, «Agregar gráfico» en la barra, la primera y la última fecha en el eje", async () => {
    const restore = asPhone();
    try {
      settings = { hiddenCards: [`choice:${fieldFaults}`], countBy: {} };
      const { container, user } = mountForms(reader, dashboardPath);
      const received = await screen.findByRole("region", { name: "Cuántas llegaron, por día" });
      expect(container.querySelector("[data-slot='page-cover']")).toHaveTextContent("24 respuestas");
      expect(screen.getByRole("group", { name: "Agrupar por" })).toBeVisible();
      expect(screen.queryByRole("region", { name: "Fallas" })).not.toBeInTheDocument();
      const shown = marks(received);
      expect(shown[0]).toBe("26/09/2026");
      expect(shown.at(-1)).toBe("15/10/2026");
      expect(shown.length).toBeLessThanOrEqual(4);
      expect(await axe(container)).toHaveNoViolations();

      await user.click(screen.getByRole("button", { name: "Agregar gráfico" }));
      const sheet = await screen.findByRole("dialog", { name: "Agregar gráfico" });
      await user.click(within(sheet).getByRole("menuitem", { name: "Fallas" }));
      expect(await screen.findByRole("region", { name: "Fallas" })).toBeVisible();
      await waitFor(() => expect(saves.at(-1)).toEqual({ hiddenCards: [], countBy: {} }));

      // El segmentado va arriba, a todo el ancho (M-FRM-Tablero), y cambia el período sin abrir otra pantalla.
      const periods = screen.getByRole("group", { name: "Agrupar por" });
      expect(periods).toHaveClass("w-full");
      await user.click(within(periods).getByRole("button", { name: "Mes" }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(await screen.findByRole("region", { name: "Cuántas llegaron, por mes" })).toBeVisible();
      expect(requests.at(-1)).toEqual({ period: "Month" });
    } finally {
      restore();
    }
  });
});
