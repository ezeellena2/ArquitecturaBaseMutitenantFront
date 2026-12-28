import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/shared/api/ApiError";
import { DataTable, type Column } from "./DataTable";

const formatDate = vi.hoisted(() => vi.fn(() => "27/09/2026"));
const formatDateTime = vi.hoisted(() => vi.fn(() => "27/09/2026, 12:00"));
const formatMoney = vi.hoisted(() => vi.fn(() => "$ 1.234,50"));
const formatDecimal = vi.hoisted(() => vi.fn(() => "12,50"));
const formatPercent = vi.hoisted(() => vi.fn(() => "12,5%"));
const formatEnum = vi.hoisted(() => vi.fn(() => "Activo"));

// El arnés carga módulos compartidos antes de registrar los mocks de este archivo.
vi.hoisted(() => vi.resetModules());

vi.mock("@/shared/format/useFormat", () => ({
  useFormat: () => ({
    isLoading: false,
    formatDate,
    formatDateTime,
    formatMoney,
    formatDecimal,
    formatPercent,
    formatEnum,
    formatEmpty: () => "—",
    formatBoolean: () => "Sí",
  }),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => ({
      "actions.retry": "Reintentar",
      "states.empty": "No hay nada para mostrar",
      "states.error": "Algo salió mal",
      "states.loading": "Cargando…",
      "format:emptyLabel": "Sin dato",
    })[key as "actions.retry" | "states.empty" | "states.error" | "states.loading" | "format:emptyLabel"] ?? key,
  }),
}));

interface Row {
  id: string;
  name: string;
  status: string | null;
  email: string;
  createdAtUtc: string;
  total: { amount: number; currency: string } | null;
  score: number;
  rate: number;
}

const rows: Row[] = [{
  id: "1",
  name: "Ana García",
  status: "Active",
  email: "ana@example.com",
  createdAtUtc: "2026-09-27T15:00:00Z",
  total: { amount: 1234.5, currency: "ARS" },
  score: 12.5,
  rate: 0.125,
}];

const columns: Column<Row>[] = [
  { id: "name", header: "Nombre", type: "text", value: (row) => row.name, mobile: "primary", sortable: true },
  { id: "email", header: "Correo", type: "text", value: (row) => row.email, priority: "low" },
  { id: "status", header: "Estado", type: "status", tones: { enum: "TestStatus", tones: { Active: "success" } }, value: (row) => row.status, mobile: "status" },
  { id: "createdAtUtc", header: "Fecha", type: "date", value: (row) => row.createdAtUtc, sortable: true },
  { id: "total", header: "Total", type: "money", value: (row) => row.total },
  { id: "score", header: "Puntaje", type: "decimal", digits: 2, value: (row) => row.score },
  { id: "rate", header: "Tasa", type: "percent", value: (row) => row.rate },
  { id: "actions", header: "Acciones", type: "actions", cell: (row) => <button type="button" aria-label={`Acciones de ${row.name}`}>{"⋮"}</button> },
];

describe("DataTable", () => {
  it("delega cada tipo a shared/ui/format y conserva tooltip, vacío y alineación", () => {
    render(<DataTable columns={columns} rows={[rows[0], { ...rows[0], id: "2", total: null }]} rowKey={(row) => row.id} />);

    expect(screen.getAllByRole("row")).toHaveLength(3);
    expect(screen.getAllByText("27/09/2026")[0]).toHaveAttribute("title", "27/09/2026, 12:00");
    expect(formatDate).toHaveBeenCalledWith(rows[0].createdAtUtc);
    expect(formatMoney).toHaveBeenCalledWith(rows[0].total);
    expect(formatDecimal).toHaveBeenCalledWith(12.5, 2);
    expect(formatPercent).toHaveBeenCalledWith(0.125);
    expect(formatEnum).toHaveBeenCalledWith("TestStatus", "Active");
    expect(screen.getAllByText("$ 1.234,50")[0]).toHaveAccessibleName("$ 1.234,50 ARS");
    expect(screen.getByRole("img", { name: "Sin dato" })).toHaveTextContent("—");
    expect(screen.getAllByRole("cell")[4]).toHaveClass("text-right", "tabular-nums");
  });

  it("expone aria-sort y avisa el orden nuevo ya armado, sin ordenar filas en el cliente", async () => {
    const onSortChange = vi.fn();
    const { rerender } = render(<DataTable columns={columns} rows={rows} rowKey={(row) => row.id} sort="name" onSortChange={onSortChange} />);
    expect(screen.getByRole("columnheader", { name: "Nombre" })).toHaveAttribute("aria-sort", "ascending");
    expect(screen.getByRole("columnheader", { name: "Fecha" })).toHaveAttribute("aria-sort", "none");
    expect(screen.getByRole("columnheader", { name: "Correo" })).not.toHaveAttribute("aria-sort");

    // El segundo toque invierte.
    await userEvent.click(screen.getByRole("button", { name: "Nombre" }));
    expect(onSortChange).toHaveBeenLastCalledWith("-name");
    rerender(<DataTable columns={columns} rows={rows} rowKey={(row) => row.id} sort="-name" onSortChange={onSortChange} />);
    expect(screen.getByRole("columnheader", { name: "Nombre" })).toHaveAttribute("aria-sort", "descending");
    await userEvent.click(screen.getByRole("button", { name: "Nombre" }));
    expect(onSortChange).toHaveBeenLastCalledWith("name");
  });

  // 264: el primer toque ordena en el sentido útil: el texto de la A a la Z, los números de mayor a menor, las fechas de la
  // más reciente a la más vieja, el «Sí» primero y un estado por su circuito.
  it("el primer toque de cada columna ordena en el sentido útil", async () => {
    const onSortChange = vi.fn();
    const all: Column<Row>[] = [
      { id: "name", header: "Nombre", type: "text", value: (row) => row.name, mobile: "primary", sortable: true },
      { id: "status", header: "Estado", type: "status", tones: { enum: "TestStatus", tones: { Active: "success" } }, value: (row) => row.status, mobile: "status", sortable: true },
      { id: "createdAtUtc", header: "Fecha", type: "dateTime", value: (row) => row.createdAtUtc, sortable: true },
      { id: "total", header: "Total", type: "money", value: (row) => row.total, sortable: true },
      { id: "score", header: "Puntaje", type: "decimal", digits: 2, value: (row) => row.score, sortable: true },
      { id: "active", header: "Activo", type: "boolean", value: () => true, sortable: true },
      { id: "custom", header: "Propio", type: "custom", cell: (row) => row.name, sortable: true },
      { id: "count", header: "Cuenta", type: "custom", cell: (row) => row.score, sortable: true, sortAs: "number" },
    ];
    render(<DataTable columns={all} rows={rows} rowKey={(row) => row.id} sort="-createdAtUtc" onSortChange={onSortChange} />);
    const firstOf = async (name: string) => { await userEvent.click(screen.getByRole("button", { name })); return onSortChange.mock.lastCall?.[0]; };

    expect(await firstOf("Nombre")).toBe("name");
    expect(await firstOf("Estado")).toBe("status");
    expect(await firstOf("Total")).toBe("-total");
    expect(await firstOf("Puntaje")).toBe("-score");
    expect(await firstOf("Activo")).toBe("-active");
    expect(await firstOf("Propio")).toBe("custom");
    expect(await firstOf("Cuenta")).toBe("-count");
    // La que ya ordena se invierte.
    expect(await firstOf("Fecha")).toBe("createdAtUtc");
  });

  it("muestra carga, vacío y error con reintento traducido", async () => {
    const onRetry = vi.fn();
    const { rerender } = render(<DataTable columns={columns} rows={[]} rowKey={(row) => row.id} isLoading />);
    expect(screen.getByRole("status")).toHaveTextContent("Cargando…");

    rerender(<DataTable columns={columns} rows={[]} rowKey={(row) => row.id} emptyTitle="Sin usuarios" emptyAction={<button type="button">{"Limpiar"}</button>} />);
    expect(screen.getByText("Sin usuarios")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Limpiar" })).toBeInTheDocument();
    // «Criterio · Tablas» («Ninguno coincide») y tablero Roles: la tabla conserva sus encabezados y el aviso va debajo, en
    // el cuerpo de la tabla, sin un recuadro punteado propio.
    expect(screen.getByRole("columnheader", { name: "Nombre" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: /Sin usuarios/ })).toHaveAttribute("colspan", String(columns.length));
    expect(screen.getByRole("cell", { name: /Sin usuarios/ }).closest("tr")).toHaveClass("border-b-0");
    expect(screen.getByText("Sin usuarios").parentElement).not.toHaveClass("border-dashed");

    rerender(<DataTable columns={columns} rows={[]} rowKey={(row) => row.id} error="No se pudo cargar" errorDescription="Código 123" onRetry={onRetry} />);
    expect(screen.getByText("No se pudo cargar")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Nombre" })).toBeInTheDocument();
    expect(screen.getByText("Código 123")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("un 429 con espera impide reintentar desde la tabla", async () => {
    const retry = vi.fn();
    const failure = new ApiError(429, { code: "Security.RateLimit.Exceeded", retryAfter: 42 });
    render(<DataTable columns={columns} rows={[]} rowKey={(row) => row.id} error="Esperá" failure={failure} onRetry={retry} />);
    const button = screen.getByRole("button", { name: "retryIn" });
    expect(button).toBeDisabled();
    await userEvent.setup().click(button);
    expect(retry).not.toHaveBeenCalled();
  });

  // Un error que ya dice la app entera llega sin texto (`apiErrorMessage`): la tabla no cargó, no es que no haya datos.
  it("un error sin texto también dice que no cargó, con «Reintentar», y no que no hay nada", () => {
    render(<DataTable columns={columns} rows={[]} rowKey={(row) => row.id} isLoading error="" onRetry={vi.fn()} emptyTitle="Sin usuarios" />);
    expect(screen.getByText("Algo salió mal")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reintentar" })).toBeInTheDocument();
    expect(screen.queryByText("Sin usuarios")).not.toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  // Una planilla con muchas columnas es más ancha que la ventana: lo que dice sin filas queda en lo que se ve.
  it("en una tabla más ancha que su caja, el aro, el vacío y el error ocupan lo visible y no el ancho total", () => {
    const wide = columns.map((column) => ({ ...column, minWidth: "40rem" }));
    const { container, rerender } = render(<DataTable columns={wide} rows={[]} rowKey={(row) => row.id} isLoading />);
    const expectVisible = (content: Element | null) => {
      expect(content?.closest("[data-slot=table-notice]")).toHaveClass("sticky", "left-0", "w-[100cqw]");
      expect(container.querySelector("[data-slot=table-container]")).toHaveClass("has-data-[slot=table-notice]:[container-type:inline-size]");
    };
    expectVisible(container.querySelector("[data-slot=first-load]"));
    rerender(<DataTable columns={wide} rows={[]} rowKey={(row) => row.id} emptyTitle="Sin usuarios" />);
    expectVisible(screen.getByText("Sin usuarios"));
    rerender(<DataTable columns={wide} rows={[]} rowKey={(row) => row.id} error="No se pudo cargar" />);
    expectVisible(screen.getByText("No se pudo cargar"));
  });

  // «Criterio · Tablas», Cuando vuelve a leer (base de la 12): las filas quedan atenuadas y fuera de alcance, y una línea
  // corre bajo el encabezado hasta que llega lo nuevo.
  it("mientras vuelve a leer atenúa las filas, las deja fuera de alcance y corre la línea bajo el encabezado", () => {
    const { container, rerender } = render(<DataTable columns={columns} rows={rows} rowKey={(row) => row.id} isFetching />);
    const table = screen.getByRole("table", { hidden: true });
    expect(table).toHaveAttribute("aria-busy", "true");
    expect(within(table).getByText("Ana García")).toBeInTheDocument();
    const header = container.querySelector("thead")!;
    const body = container.querySelector("tbody")!;
    expect(header).toHaveClass("tabla-relee");
    expect(body).toHaveClass("opacity-50");
    expect(body).toHaveAttribute("inert");

    rerender(<DataTable columns={columns} rows={rows} rowKey={(row) => row.id} />);
    expect(screen.getByRole("table")).not.toHaveAttribute("aria-busy");
    expect(container.querySelector("thead")).not.toHaveClass("tabla-relee");
    expect(container.querySelector("tbody")).not.toHaveAttribute("inert");
  });

  // Tablero «Criterio · Tablas» y Usuarios: encabezado de 40, filas de 40 (52 con segunda línea), 16 px a los
  // costados y 12 entre columnas, iguales en el encabezado y en las filas, y ⋮ en una columna de 50.
  it("usa encabezado arena de 40, filas de 40 y los mismos márgenes que el tablero", () => {
    render(<DataTable columns={columns} rows={rows} rowKey={(row) => row.id} />);
    expect(screen.getByRole("table")).toHaveClass("text-[0.8125rem]");
    const header = screen.getByRole("columnheader", { name: "Nombre" });
    expect(header).toHaveClass("h-10", "bg-[var(--cab)]", "text-[0.8125rem]", "normal-case", "whitespace-normal", "px-1.5", "first:pl-4", "last:pr-4");
    // La cebra empieza con una fila blanca, como el tablero.
    expect(screen.getAllByRole("row")[1]).toHaveClass("h-10", "even:bg-[var(--fila-alterna)]");
    expect(screen.getAllByRole("row")[1]).not.toHaveClass("odd:bg-[var(--fila-alterna)]");
    // Con ⋮ la fila de una línea sigue midiendo 40: la celda del ⋮ no suma relleno arriba y abajo.
    expect(screen.getByRole("button", { name: "Acciones de Ana García" }).closest("td")).toHaveClass("py-0");
    expect(screen.getByRole("button", { name: "Acciones de Ana García" }).closest("td")).not.toHaveClass("py-2");
    expect(screen.getAllByRole("cell")[0]).toHaveClass("px-1.5", "py-2", "first:pl-4", "last:pr-4");
    expect(screen.getByRole("columnheader", { name: "Acciones" })).toHaveClass("w-12.5", "last:pr-3", "text-right");
  });

  // «Criterio · Tablas» (base de la 12): un dato por celda; un texto largo baja de renglón y la fila crece (174), sin «…»
  // ni tooltip, y las filas miden 40 como mínimo.
  it("un texto largo se ve entero: la celda baja de renglón, sin cortar con «…» ni tooltip", () => {
    const long = "Cerramos el pedido de octubre; la entrega queda para el lunes 9, después de las 14.";
    render(<DataTable columns={[columns[0], { id: "notes", header: "Observaciones", type: "text", value: () => long }]} rows={rows} rowKey={(row) => row.id} />);

    const cell = screen.getByText(long).closest("td")!;
    expect(cell).toHaveClass("whitespace-normal", "[overflow-wrap:anywhere]");
    expect(cell).not.toHaveClass("truncate", "whitespace-nowrap", "overflow-hidden");
    expect(cell.querySelector("[title]")).toBeNull();
    expect(cell.querySelector(".truncate")).toBeNull();
    expect(screen.getAllByRole("row")[1]).toHaveClass("h-10");
    expect(document.querySelector('[data-slot="cell-detail"]')).toBeNull();
  });

  // «Criterio · Tablas» (137): una línea fina entre columnas, en el encabezado y en el cuerpo, que una columna fija se
  // lleva al desplazar (es la de la celda, no un borde); la tabla cierra abajo con la línea de su última fila.
  it("dibuja la línea entre columnas y cierra abajo con la línea de la última fila", () => {
    const { container } = render(<div><DataTable columns={columns} rows={rows} rowKey={(row) => row.id} /><nav>{"1–1 de 1"}</nav></div>);

    const [firstHead, secondHead] = screen.getAllByRole("columnheader");
    expect(firstHead).toHaveClass("not-first:shadow-[inset_1px_0_0_var(--borde-cab)]");
    expect(secondHead).toHaveClass("not-first:shadow-[inset_1px_0_0_var(--borde-cab)]");
    expect(screen.getAllByRole("cell")[1]).toHaveClass("not-first:shadow-[inset_1px_0_0_var(--borde)]");
    expect(screen.getAllByRole("cell")[1]).not.toHaveClass("border-l");
    // La última fila conserva su línea; solo se la saca cuando la tabla toca el borde de su caja.
    expect(container.querySelector("tbody")).not.toHaveClass("[&_tr:last-child]:border-0");
    expect(container.querySelector("[data-slot='table-container']")).toHaveClass("last:[&_tbody>tr:last-child]:border-b-0");
  });

  // «Criterio · Tablas» (142): la fila abierta, la de la vista rápida o la que espera una decisión, lleva el tinte de la
  // marca y una barra de 3 px al inicio, y el lector la anuncia como la actual.
  it("la fila abierta lleva el tinte de la marca y la barra de 3 px al inicio", () => {
    const { rerender } = render(<DataTable columns={columns} rows={rows} rowKey={(row) => row.id} openRowKey={rows[0].id} />);

    const row = screen.getAllByRole("row")[1];
    expect(row).toHaveAttribute("aria-current", "true");
    expect(row).toHaveClass("bg-[var(--marca-t)]");
    const [first, second] = within(row).getAllByRole("cell");
    expect(first).toHaveClass("shadow-[inset_3px_0_0_var(--marca)]");
    expect(second).not.toHaveClass("shadow-[inset_3px_0_0_var(--marca)]");

    rerender(<DataTable columns={columns} rows={rows} rowKey={(row) => row.id} openRowKey={null} />);
    expect(screen.getAllByRole("row")[1]).not.toHaveAttribute("aria-current");
    expect(screen.getAllByRole("row")[1]).not.toHaveClass("bg-[var(--marca-t)]");
  });

  // «Criterio · Tablas · base 2» (264): la columna que ordena muestra ↑ o ↓ en el color de la marca, después del título y
  // antes en una de números; las demás, ↕ solo al pasar el mouse o con el foco, con 44 px para tocar.
  it("la columna que ordena muestra ↑ o ↓ en la marca y las demás ↕ al pasar el mouse", () => {
    const withNumber: Column<Row>[] = [...columns.slice(0, -1), { id: "points", header: "Puntos", type: "decimal", digits: 2, value: (row) => row.score, sortable: true }];
    const { rerender } = render(<DataTable columns={withNumber} rows={rows} rowKey={(row) => row.id} sort="name" onSortChange={vi.fn()} />);
    const header = screen.getByRole("columnheader", { name: /Nombre/ });
    expect(header).toHaveAttribute("aria-sort", "ascending");
    const up = within(header).getByText("↑");
    expect(up).toHaveAttribute("aria-hidden", "true");
    expect(up).toHaveClass("text-[var(--cab-acento)]");
    expect(up.previousSibling).toHaveTextContent("Nombre");
    const button = within(header).getByRole("button", { name: "Nombre" });
    expect(button).toHaveClass("after:h-11");

    // La ↕ es una pista de CSS, no texto del encabezado.
    const idle = screen.getByRole("columnheader", { name: /Fecha/ }).querySelector('[data-slot="sort-hint"]');
    expect(idle).toHaveClass("text-[var(--t2)]", "opacity-0", "group-hover:opacity-100", "group-focus-visible:opacity-100", "before:content-['↕']");
    expect(screen.getByRole("columnheader", { name: /Fecha/ })).toHaveTextContent(/^Fecha$/);

    rerender(<DataTable columns={withNumber} rows={rows} rowKey={(row) => row.id} sort="-points" onSortChange={vi.fn()} />);
    const points = screen.getByRole("columnheader", { name: /Puntos/ });
    expect(points).toHaveAttribute("aria-sort", "descending");
    const down = within(points).getByText("↓");
    expect(down.nextSibling).toHaveTextContent("Puntos");
    expect(screen.getByRole("columnheader", { name: /Nombre/ }).querySelector('[data-slot="sort-hint"]')).toHaveClass("opacity-0");

    // Un orden que no es una columna (el compuesto con que abre la lista): ninguna flecha a la vista.
    rerender(<DataTable columns={withNumber} rows={rows} rowKey={(row) => row.id} sort="email" onSortChange={vi.fn()} />);
    expect(screen.queryByText("↑")).toBeNull();
    expect(screen.queryByText("↓")).toBeNull();
  });

  // La primera carga (160): el encabezado y el aro en el alto de ocho filas, sin filas esqueleto; al llegar las filas, la
  // tabla no cambia de alto.
  it("la primera carga dibuja el encabezado y el aro en el alto de ocho filas", () => {
    const { container, rerender } = render(<DataTable columns={columns} rows={[]} rowKey={(row) => row.id} isLoading />);

    expect(screen.getAllByRole("columnheader").length).toBe(columns.length);
    const loading = container.querySelector("[data-slot='first-load']")!;
    expect(loading.closest("td")).toHaveClass("h-80");
    expect(loading.closest("td")).toHaveAttribute("colspan", String(columns.length));
    expect(within(loading as HTMLElement).getByRole("status")).toHaveTextContent("Cargando…");
    expect(container.querySelector("[data-slot='skeleton']")).toBeNull();

    rerender(<DataTable columns={columns} rows={rows} rowKey={(row) => row.id} />);
    expect(container.querySelector("[data-slot='first-load']")).toBeNull();
    expect(screen.getByText("Ana García")).toBeInTheDocument();
  });

  it("muestra el estado con un punto y texto, sin pastilla", () => {
    render(<DataTable columns={columns} rows={rows} rowKey={(row) => row.id} />);

    const state = screen.getByText("Activo").parentElement!;
    expect(state).toHaveClass("inline-flex", "items-center");
    expect(state).not.toHaveClass("rounded-full", "bg-[var(--ok-t)]");
    expect(state?.querySelector('[data-slot="status-dot"]')).toHaveClass("size-2", "bg-[var(--punto-ok)]");
  });

  it("los grupos comparten un encabezado y conservan filas y detalles de la tabla habitual", () => {
    render(<DataTable columns={columns} rows={rows} rowKey={(row) => row.id}
      rowGroups={[{ key: "pending", rows, header: <span>{"Invitaciones vencidas · Usuarios · 1000"}</span>, footer: <a href="/usuarios?state=Expired">{"Ver todos"}</a> }]} />);
    expect(screen.getAllByRole("columnheader")).toHaveLength(columns.length);
    expect(screen.getByText("Invitaciones vencidas · Usuarios · 1000").closest("td")).toHaveAttribute("colspan", String(columns.length));
    expect(screen.getByText("Ana García")).toBeVisible();
    expect(screen.getByRole("link", { name: "Ver todos" })).toHaveAttribute("href", "/usuarios?state=Expired");
  });

  it("a 390 px deja visibles el principal, estado y ⋮; a 768 oculta solo prioridad baja", () => {
    render(<DataTable columns={columns} rows={rows} rowKey={(row) => row.id} />);
    expect(screen.getByRole("columnheader", { name: "Nombre" })).not.toHaveClass("hidden");
    expect(screen.getByRole("columnheader", { name: "Estado" })).not.toHaveClass("hidden");
    expect(screen.getByRole("columnheader", { name: "Acciones" })).not.toHaveClass("hidden");
    expect(within(screen.getByRole("columnheader", { name: "Acciones" })).getByText("Acciones")).toHaveClass("sr-only");
    expect(screen.getByRole("columnheader", { name: "Fecha" })).toHaveClass("hidden", "md:table-cell");
    expect(screen.getByRole("columnheader", { name: "Correo" })).toHaveClass("hidden", "lg:table-cell");
    expect(screen.getByRole("button", { name: "Acciones de Ana García" }).closest("td")).not.toHaveClass("hidden");
    // El estado va a la izquierda, como en el tablero; solo los números y montos van a la derecha.
    expect(screen.getByRole("columnheader", { name: "Estado" })).not.toHaveClass("text-right");
  });

  it("con una columna pinned deja esa columna fija a la izquierda, desplaza a lo ancho y conserva el borde en la fila abierta", () => {
    const pinnedColumns: Column<Row>[] = [
      { id: "name", header: "N°", type: "custom", width: "7rem", pinned: "left", mobile: "primary", sortable: true, sortAs: "number", cell: (row) => row.name },
      { id: "email", header: "Correo", type: "text", minWidth: "12rem", value: (row) => row.email },
      { id: "createdAtUtc", header: "Recibida", type: "dateTime", minWidth: "9.5rem", value: (row) => row.createdAtUtc, sortable: true },
    ];
    render(<DataTable columns={pinnedColumns} rows={rows} rowKey={(row) => row.id} openRowKey={rows[0].id} />);

    const table = screen.getByRole("table");
    expect(table).not.toHaveClass("table-fixed");
    const [firstHead, secondHead] = screen.getAllByRole("columnheader");
    expect(firstHead).toHaveAttribute("data-pinned", "left");
    expect(firstHead).toHaveClass("sticky");
    expect(firstHead.style.width).toBe("7rem");
    expect(secondHead).not.toHaveAttribute("data-pinned");
    expect(secondHead.style.minWidth).toBe("12rem");

    const [firstCell] = within(screen.getAllByRole("row")[1]).getAllByRole("cell");
    expect(firstCell).toHaveAttribute("data-pinned", "left");
    expect(firstCell).toHaveClass("sticky", "shadow-[inset_3px_0_0_var(--marca)]", "inset-shadow-[-1px_0_0_var(--borde)]");
  });
});
