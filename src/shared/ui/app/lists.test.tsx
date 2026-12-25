import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { configureI18n } from "@/shared/i18n";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { DataTable, type Column } from "../DataTable";
import { FilterBar } from "../FilterBar";
import { Page } from "../Page";
import { Pagination } from "../Pagination";
import { StatusDotMark } from "../StatusDot";
import { AppChromeProvider } from "./AppChrome";
import { CompactIdentity, CompactPhoneRow, ListCard, ListRow, RowAvatar } from "./ListRow";

beforeAll(async () => {
  await configureI18n([{ code: "es-AR", languageCode: "es", fallbackCulture: null, isEnabled: true, isDefault: true }]);
});

it("permite bajar el alcance sin desplazar el menú ni comprimir el estado de la identidad", () => {
  const name = "Administración regional";
  const status = "Invitación pendiente";
  const identity = <CompactIdentity id="1" title={name} leading="A" status={status} onOpen={vi.fn()} />;
  render(<ul><CompactPhoneRow identity={identity} summary="Organización" trailing={<button>{"Acciones"}</button>} /></ul>);

  const button = screen.getByRole("button", { name: /Administración regional/ });
  expect(button).toHaveAccessibleDescription(status);
  expect(screen.getByText(status)).toHaveClass("shrink-0", "max-w-full");
  const group = screen.getByText("Organización").parentElement;
  expect(group).toHaveClass("flex-wrap");
  expect(group).toContainElement(button);
  expect(group).not.toContainElement(screen.getByRole("button", { name: "Acciones" }));
  // El dato que baja de renglón no queda pegado a la línea de abajo; en un renglón, su relleno entra en el alto del nombre.
  expect(screen.getByText("Organización")).toHaveClass("py-1");
  // Baja debajo del nombre: la caja guarda la misma sangría que la identidad, que la recupera.
  expect(group).toHaveClass("pl-(--sangria)", "[&>div:first-child]:-ml-(--sangria)");
  expect(screen.getByText("Organización")).not.toHaveClass("ml-auto");
});

it("sin nada a la derecha, el dato no queda pegado al borde", () => {
  const identity = <CompactIdentity id="1" title="Carla" leading="C" onOpen={vi.fn()} />;
  render(<ul><CompactPhoneRow identity={identity} summary="27/09" /></ul>);
  expect(screen.getByRole("listitem")).toHaveClass("pr-3", "has-[>:nth-child(2)]:pr-1", "[ul:has([data-slot=row-actions])_&:not(:has(>:nth-child(2)))]:pr-14",
    "md:[ul:has([data-slot=row-actions])_&:not(:has(>:nth-child(2)))]:pr-11");
});

// A 320, «Falta medio de pago» quedaba debajo del ícono. Los renglones de abajo arrancan donde el nombre: el botón sale
// hacia la izquierda lo que miden su ícono y los 8 de separación, y en un renglón todo queda igual.
it("el estado que baja de renglón arranca debajo del nombre, mida lo que mida el ícono", () => {
  render(<CompactIdentity id="1" title="Carla Bianchi" leading={<RowAvatar name="Carla" />} status="Invitación vencida" onOpen={vi.fn()} />);

  const button = screen.getByRole("button", { name: "Carla Bianchi" });
  expect(button).toHaveClass("-ml-(--sangria)");
  expect(button.parentElement).toHaveClass("pl-(--sangria)", "[--sangria:2.5rem]", "has-[>button>.size-9]:[--sangria:2.75rem]",
    "has-[>button>.size-11]:[--sangria:3.25rem]");
});

// A 320, «Conector de / stock» dejaba el punto pegado a la fecha de al lado, como si fuera el estado del vencimiento.
it("el punto de lo habitual va dentro del nombre y su palabra la dice el lector", () => {
  render(<CompactIdentity id="1" title="Conector de stock" leading="C" mark={<StatusDotMark tone="success" />}
    status={<span className="sr-only">{"Activa"}</span>} onOpen={vi.fn()} />);

  const button = screen.getByRole("button", { name: "CConector de stock" });
  expect(button).toHaveAccessibleDescription("Activa");
  expect(screen.getByText("Conector de stock").querySelector("[data-slot='status-dot']")).toBeInTheDocument();
  expect(screen.getByText("Conector de stock").textContent).toBe("Conector de stock\u00a0");
});

const phone = { phone: true, parent: { to: "/mas", label: "Volver a Más" }, subtitle: "Administración", hideBottomNav: () => {} };

interface Row { id: string; name: string; email: string }
const rows: Row[] = [{ id: "1", name: "Tomás Acosta", email: "tomas@delta.test" }];
const columns: Column<Row>[] = [{ id: "name", header: "Usuario", type: "text", mobile: "primary", value: (row) => row.name }];

// Tableros M-Usuarios, M-Roles y M-Auditoria-Org: en el teléfono las listas son filas de borde a borde, los filtros
// son íconos en la barra y el paginado es «Cargar más».
describe("listas en el teléfono", () => {
  it("la fila lleva a la ficha, con el círculo, un dato a la derecha y hasta tres líneas", () => {
    render(<MemoryRouter><ul><ListRow to="/org/usuarios/1" leading={<RowAvatar name="Tomás Acosta" />} title="Tomás Acosta" meta="1 usuario"
      lines={["tomas@delta.test", "Activo"]} /></ul></MemoryRouter>);

    expect(screen.getByRole("link", { name: /Tomás Acosta/ })).toHaveAttribute("href", "/org/usuarios/1");
    expect(screen.getByText("1 usuario")).toHaveClass("text-[0.78125rem]", "text-[var(--t3)]");
    // 173: una persona lleva su cuadrado relleno de la marca, sin círculo ni degradé, como en la compu.
    expect(screen.getByText("T")).toHaveAttribute("data-slot", "avatar");
    expect(screen.getByText("T")).toHaveClass("size-11", "rounded-[0.5rem]", "bg-[var(--marca)]");
  });

  // Tableros M-Roles y M-Empresas (.ap-fila .ap-ib): en una fila sin círculo el ⋮ va gris y 4 más afuera; en la de una
  // persona (M-Usuarios, M-Empresa), casi negro y en su lugar.
  it("el ⋮ de una fila sin círculo va gris y 4 más afuera; el de una persona, no", () => {
    render(<MemoryRouter><ul>
      <ListRow title="Recursos humanos" trailing={<button type="button" data-slot="row-actions">{"⋮"}</button>} />
      <ListRow leading={<RowAvatar name="Tomás Acosta" />} title="Tomás Acosta" trailing={<button type="button" data-slot="row-actions">{"⋮"}</button>} />
    </ul></MemoryRouter>);

    const [plain, person] = screen.getAllByRole("listitem");
    expect(plain).toHaveClass("[&>[data-slot=row-actions]]:text-[var(--t2)]", "[&>[data-slot=row-actions]]:-mr-1");
    expect(person).not.toHaveClass("[&>[data-slot=row-actions]]:text-[var(--t2)]");
    expect(person).not.toHaveClass("[&>[data-slot=row-actions]]:-mr-1");
    // M-Roles y M-Empresas (.ap-fila: 14 entre el texto y el ⋮, más los 10 del texto): «1 usuario» queda a 24 del ⋮. En la
    // de una persona (.w-conv), el texto y el ⋮ quedan a 14, como ya están.
    expect(plain).toHaveClass("gap-3.5");
    expect(person).toHaveClass("gap-1");
  });

  // Tablero M-Usuarios (.w-av.g): una invitación sin nombre lleva «@» en gris, sin el degradé.
  it("una invitación sin nombre lleva «@» en gris", () => {
    render(<RowAvatar name="" invitation />);

    expect(screen.getByText("@")).toHaveAttribute("data-slot", "avatar");
    expect(screen.getByText("@")).toHaveClass("size-11", "bg-[var(--s3)]", "text-[var(--t2)]");
    expect(screen.getByText("@")).not.toHaveClass("bg-linear-to-br");
  });

  // Tableros M-* (.ap-fila y .w-conv): las líneas con la altura normal de la letra, 80 px por fila de tres líneas. Con el
  // círculo de una persona (M-Usuarios, M-Empresa), el círculo va arriba, el correo en gris claro y la tercera línea en 12,5.
  it("las líneas van con la altura normal de la letra; la fila de una persona lleva el círculo arriba y la tercera línea en 12,5", () => {
    const { unmount } = render(<MemoryRouter><ul><ListRow to="/org/usuarios/1" leading={<RowAvatar name="Tomás Acosta" />} title="Tomás Acosta"
      lines={["tomas@delta.test", "Activo"]} /></ul></MemoryRouter>);
    const person = screen.getByRole("link", { name: /Tomás Acosta/ });
    expect(person).toHaveClass("items-start");
    expect(screen.getByText("tomas@delta.test").parentElement).toHaveClass("leading-[normal]");
    expect(screen.getByText("tomas@delta.test")).toHaveClass("text-[0.875rem]", "text-[var(--t3)]");
    expect(screen.getByText("Activo")).toHaveClass("text-[0.78125rem]", "text-[var(--t3)]");
    unmount();

    render(<MemoryRouter><ul><ListRow to="/org/roles/1" title="Dueño" lines={["De sistema", "12 permisos"]} /></ul></MemoryRouter>);
    expect(screen.getByRole("link", { name: /Dueño/ })).toHaveClass("items-center");
    expect(screen.getByText("De sistema")).toHaveClass("text-[0.875rem]", "text-[var(--t2)]");
    expect(screen.getByText("12 permisos")).toHaveClass("text-[0.8125rem]", "text-[var(--t3)]");
  });

  it("la tabla es una lista de filas cuando la pantalla da una fila de teléfono", () => {
    render(<MemoryRouter><AppChromeProvider value={phone}>
      <DataTable columns={columns} rows={rows} rowKey={(row) => row.id} mobileRow={(row) => <ListRow title={row.name} lines={[row.email]} />} />
    </AppChromeProvider></MemoryRouter>);

    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByRole("listitem")).toHaveTextContent("Tomás Acostatomas@delta.test");
  });

  // Tableros M-Usuarios y M-FRM-Catalogos: el filtro abre «Filtros» a pantalla completa, sin cantidades; cada opción se
  // aplica al tocarla y «Listo» vuelve a la lista. Con algo aplicado, el ícono de la barra lleva un punto.
  it("los filtros son íconos en la barra y se eligen en «Filtros», a pantalla completa", async () => {
    const onChange = vi.fn();
    const onSearchChange = vi.fn();
    const onClear = vi.fn();
    const props = { label: "Filtrar usuarios", searchLabel: "Buscar por nombre o correo", searchValue: "", onSearchChange, clearLabel: "Limpiar", onClear, screen: "Usuarios" };
    const states = [{ value: "all", label: "Todos" }, { value: "Active", label: "Activos" }];
    const { rerender } = renderWithProviders(<MemoryRouter><AppChromeProvider value={phone}><Page title="Usuarios">
      <FilterBar {...props} filters={[{ key: "state", label: "Estado: todos", menuLabel: "Filtrar por estado", value: "", active: false, onChange, options: states }]} />
    </Page></AppChromeProvider></MemoryRouter>);

    const bar = screen.getByRole("heading", { level: 1, name: "Usuarios" }).closest("header")!;
    expect(screen.queryByRole("search")).not.toBeInTheDocument();
    await userEvent.click(within(bar).getByRole("button", { name: "Buscar por nombre o correo" }));
    await userEvent.type(screen.getByRole("searchbox", { name: "Buscar por nombre o correo" }), "L");
    expect(onSearchChange).toHaveBeenLastCalledWith("L");

    const trigger = within(bar).getByRole("button", { name: "Filtrar usuarios" });
    expect(trigger.querySelector("[data-slot='filter-dot']")).toBeNull();
    await userEvent.click(trigger);
    const sheet = await screen.findByRole("dialog", { name: "Filtros" });
    expect(sheet).toHaveAccessibleDescription("Usuarios");
    expect(sheet).toHaveClass("max-md:inset-0", "max-md:h-dvh", "max-md:rounded-none");
    expect(within(sheet).getByText("Estado")).toBeVisible();
    // Cada filtro es la pieza para elegir (262): su campo dice lo elegido y abre la lista a pantalla completa.
    const state = within(sheet).getByRole("button", { name: "Estado Todos" });
    expect(sheet).not.toHaveTextContent(/\d/);
    await userEvent.click(state);
    await userEvent.click(await screen.findByRole("option", { name: "Activos" }));
    expect(onChange).toHaveBeenCalledWith("Active");
    // Cada cambio se aplica enseguida: la pantalla sigue abierta hasta «Listo».
    expect(screen.getByRole("dialog", { name: "Filtros" })).toBeVisible();
    expect(within(sheet).getByRole("button", { name: "Limpiar todo" })).toBeDisabled();
    await userEvent.click(within(sheet).getByRole("button", { name: "Listo" }));
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    rerender(<MemoryRouter><AppChromeProvider value={phone}><Page title="Usuarios">
      <FilterBar {...props} filters={[{ key: "state", label: "Estado: todos", menuLabel: "Filtrar por estado", value: "Active", active: true, onChange, options: states }]} />
    </Page></AppChromeProvider></MemoryRouter>);
    expect(within(bar).getByRole("button", { name: "Filtrar usuarios" }).querySelector("[data-slot='filter-dot']")).not.toBeNull();
    await userEvent.click(within(bar).getByRole("button", { name: "Filtrar usuarios" }));
    await userEvent.click(within(await screen.findByRole("dialog", { name: "Filtros" })).getByRole("button", { name: "Limpiar todo" }));
    expect(onClear).toHaveBeenCalledOnce();
  });

  // Tableros M-Roles, M-Empresas y M-Auditoria-Org: solo el filtro en la barra; M-Empresa, ni la lupa ni el filtro.
  it("cada lista lleva en la barra solo los íconos de su tablero", () => {
    const props = { label: "Filtrar roles", searchLabel: "Buscar roles", searchValue: "", onSearchChange: vi.fn(), clearLabel: "Limpiar", onClear: vi.fn(),
      filters: [{ key: "scope", label: "Vale en: todos", menuLabel: "Filtrar por dónde vale", value: "", active: false, onChange: vi.fn(), options: [{ value: "all", label: "Todos" }] }] };
    const { unmount } = render(<MemoryRouter><AppChromeProvider value={phone}><Page title="Roles"><FilterBar {...props} phoneTools="filter" /></Page></AppChromeProvider></MemoryRouter>);
    const bar = screen.getByRole("heading", { level: 1, name: "Roles" }).closest("header")!;
    expect(within(bar).queryByRole("button", { name: "Buscar roles" })).not.toBeInTheDocument();
    expect(within(bar).getByRole("button", { name: "Filtrar roles" })).toBeInTheDocument();
    unmount();

    render(<MemoryRouter><AppChromeProvider value={phone}><Page title="Delta S.A."><FilterBar {...props} phoneTools="none" /></Page></AppChromeProvider></MemoryRouter>);
    const company = screen.getByRole("heading", { level: 1, name: "Delta S.A." }).closest("header")!;
    expect(within(company).queryByRole("button", { name: "Buscar roles" })).not.toBeInTheDocument();
    expect(within(company).queryByRole("button", { name: "Filtrar roles" })).not.toBeInTheDocument();
  });

  it("el paginado es «Cargar más», que pide la página más grande que sigue", async () => {
    const onPageSizeChange = vi.fn();
    renderWithProviders(<AppChromeProvider value={phone}>
      <Pagination page={1} pageSize={10} totalCount={11} totalPages={2} hasPrevious={false} hasNext onPageChange={vi.fn()} onPageSizeChange={onPageSizeChange} />
    </AppChromeProvider>);

    await userEvent.click(screen.getByRole("button", { name: "Cargar más" }));
    expect(onPageSizeChange).toHaveBeenCalledWith(20);
  });
});

// Tableros M-Filas-Base2, M-Usuarios-Base2 y Criterio-Tablas (263 y 291): la fila del teléfono es una tarjeta con el nombre y
// sus datos en la pieza común `DetailGrid` (2fr/3fr), sin datos unidos con «·» debajo del nombre; el ⋮ va arriba a la derecha.
describe("la tarjeta del teléfono", () => {
  it("nombra cada dato en la pieza común DetailGrid (2fr/3fr)", () => {
    render(<MemoryRouter><ul><ListCard to="/org/roles/1" title="Recursos humanos" fields={[
      { label: "Tipo", value: "Personalizado" }, { label: "Vale en", value: "Toda la organización" },
      { label: "Fecha y hora", value: "27/09/2026, 10:42", wide: true },
    ]} trailing={<button type="button" data-slot="row-actions">{"⋮"}</button>} /></ul></MemoryRouter>);

    const card = screen.getByRole("listitem");
    expect(screen.getByRole("link", { name: /Recursos humanos/ })).toHaveAttribute("href", "/org/roles/1");
    expect(within(card).getByText("Recursos humanos")).toHaveClass("text-base", "font-semibold");
    const terms = within(card).getAllByRole("term").map((term) => term.textContent);
    expect(terms).toEqual(["Tipo", "Vale en", "Fecha y hora"]);
    expect(card.querySelector("dl")).toHaveClass("grid-cols-[minmax(min-content,2fr)_3fr]", "-mr-9");
    expect(within(card).getByText("Tipo")).toHaveClass("bg-[var(--fila-alterna)]");
    expect(card.textContent).not.toContain("·");
    expect(within(card).getByRole("button", { name: "⋮" }).parentElement).toHaveClass("absolute", "top-1", "right-1");
  });

  it("sin datos no dibuja la grilla, y con el círculo de una persona lo pone a la izquierda", () => {
    render(<MemoryRouter><ul><ListCard leading={<RowAvatar name="Tomás Acosta" />} title="Tomás Acosta" fields={[]} /></ul></MemoryRouter>);

    expect(screen.getByRole("listitem").querySelector("dl")).toBeNull();
    expect(screen.getByText("T")).toHaveAttribute("data-slot", "avatar");
  });
});
