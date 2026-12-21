import { useState } from "react";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { ApiError } from "@/shared/api/ApiError";
import { configureI18n } from "@/shared/i18n";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { CompactIdentity, CompactPhoneRow } from "./app/ListRow";
import { useQuickDetail } from "@/shared/hooks/useQuickDetail";
import { QuickDetail } from "./QuickDetail";

beforeAll(async () => {
  await configureI18n([{ code: "es-AR", languageCode: "es", fallbackCulture: null, isEnabled: true, isDefault: true }]);
});

type Item = { id: string; description: string };
function List({ scope = "empresa A", load, onMissing, fullRecord, refreshing = false, empty }: {
  refreshing?: boolean;
  empty?: boolean;
  fullRecord?: boolean;
  scope?: string;
  load: (signal: AbortSignal) => Promise<Item | undefined>;
  onMissing?: () => void | Promise<void>;
}) {
  const { open, close, selection } = useQuickDetail(scope, refreshing);
  return <>
    {!empty ? <ul inert={refreshing}><CompactPhoneRow identity={<CompactIdentity id="uno" title="Solo lectura" leading={null}
      onOpen={(trigger) => open("uno", trigger)} />} summary={scope} trailing={<button type="button">{"Acciones"}</button>} /></ul> : null}
    {selection ? <QuickDetail selection={selection} fullRecord={fullRecord} title="Consulta" queryKey={["roles", "uno"]} load={load}
      matches={(item) => item.id === selection.id} onClose={close} onMissing={async () => onMissing?.()}>
      {(item) => <p>{item.description}</p>}
    </QuickDetail> : null}
  </>;
}

const result = { id: "uno", description: "Descripción autorizada" };
const identity = () => screen.getByRole("button", { name: "Solo lectura" });

it.each([true, false])("sincroniza la ficha solo al leer el registro individual completo (%s)", async (fullRecord) => {
  const user = userEvent.setup();
  const { queryClient } = renderWithProviders(<List fullRecord={fullRecord} load={async () => result} />);
  const key = ["roles", "uno"];
  const old = { ...result, description: "Anterior" };
  queryClient.setQueryData(key, old);
  await user.click(identity());
  expect(await screen.findByText(result.description)).toBeVisible();
  expect(queryClient.getQueryData(key)).toEqual(fullRecord ? result : old);
});

it("solo consulta al abrir, devuelve el foco y no presenta una lectura previa al reabrir", async () => {
  const user = userEvent.setup();
  const load = vi.fn().mockResolvedValueOnce(result).mockImplementation(() => new Promise(() => {}));
  renderWithProviders(<List load={load} />);
  await user.click(screen.getByRole("button", { name: "Acciones" }));
  expect(load).not.toHaveBeenCalled();
  await user.click(identity());
  expect(await screen.findByText(result.description)).toBeInTheDocument();
  expect(await axe(screen.getByRole("dialog"))).toHaveNoViolations();
  await user.keyboard("{Escape}");
  await waitFor(() => expect(identity()).toHaveFocus());
  await user.click(identity());
  expect(load).toHaveBeenCalledTimes(2);
  expect(screen.queryByText(result.description)).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("Cargando");
});

it("aborta al cambiar el ámbito y descarta hasta una respuesta tardía del mismo identificador", async () => {
  const user = userEvent.setup();
  let finish!: (value: Item) => void;
  const load = vi.fn((_signal: AbortSignal) => new Promise<Item>((resolve) => { finish = resolve; }));
  const view = renderWithProviders(<List load={load} />);
  await user.click(identity());
  view.rerender(<List load={load} scope="empresa B" />);
  await waitFor(() => expect(load.mock.calls[0][0].aborted).toBe(true));
  await act(async () => { finish(result); });
  view.rerender(<List load={load} />);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.queryByText(result.description)).not.toBeInTheDocument();
});

it.each(["ausente", "ajeno", "403", "404"])("cierra sin exponer datos ante un registro %s", async (failure) => {
  const user = userEvent.setup();
  const onMissing = vi.fn();
  const load = async () => {
    if (failure === "ausente") return undefined;
    if (failure === "ajeno") return { ...result, id: "dos" };
    throw new ApiError(Number(failure), {});
  };
  const { queryClient } = renderWithProviders(<List fullRecord load={load} onMissing={onMissing} />);
  await user.click(identity());
  await waitFor(() => expect(identity()).toHaveFocus());
  expect(screen.queryByText(result.description)).not.toBeInTheDocument();
  expect(queryClient.getQueryData(["roles", "uno"])).toBeUndefined();
  expect(onMissing).toHaveBeenCalledTimes(failure === "403" ? 0 : 1);
});

function MissingRow({ done = false, search = false, scope }: { done?: boolean; search?: boolean; scope?: string }) {
  const [missing, setMissing] = useState(false);
  return <>
    <div role="tablist"><button type="button" role="tab" aria-selected>{"Roles"}</button></div>
    {search ? <input type="search" aria-label="Buscar" /> : null}
    <List scope={scope} load={async () => undefined} refreshing={missing && !done} empty={done} onMissing={() => setMissing(true)} />
  </>;
}

it.each([true, false])("al vaciar la lista vuelve a la búsqueda o la pestaña activa (buscador %s)", async (search) => {
  const user = userEvent.setup();
  const view = renderWithProviders(<MissingRow search={search} />);
  await user.click(identity());
  await waitFor(() => expect(identity().closest("ul")).toHaveAttribute("inert"));
  const fallback = screen.getByRole(search ? "searchbox" : "tab");
  expect(fallback).not.toHaveFocus();
  view.rerender(<MissingRow search={search} done />);
  expect(fallback).toHaveFocus();
});

it("V7C revisión espera a la recarga incluso si la lista no llega a marcarse inerte", async () => {
  const user = userEvent.setup();
  let finish!: () => void;
  const reload = new Promise<void>((resolve) => { finish = resolve; });
  const list = (empty: boolean) => <>
    <input type="search" aria-label="Buscar" />
    <List load={async () => undefined} empty={empty} onMissing={() => reload} />
  </>;
  const view = renderWithProviders(list(false));
  await user.click(identity());
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(identity()).not.toHaveFocus();
  view.rerender(list(true));
  await act(async () => { finish(); });
  await waitFor(() => expect(screen.getByRole("searchbox")).toHaveFocus());
});

it("respeta el foco elegido por la persona durante la recarga", async () => {
  const user = userEvent.setup();
  const view = renderWithProviders(<MissingRow search />);
  await user.click(identity());
  await waitFor(() => expect(identity().closest("ul")).toHaveAttribute("inert"));
  await user.click(screen.getByRole("tab"));
  view.rerender(<MissingRow search done />);
  expect(screen.getByRole("tab")).toHaveFocus();
});

it("descarta el retorno de la lista anterior si cambia la empresa durante la recarga", async () => {
  const user = userEvent.setup();
  const view = renderWithProviders(<MissingRow />);
  await user.click(identity());
  await waitFor(() => expect(identity().closest("ul")).toHaveAttribute("inert"));
  view.rerender(<MissingRow scope="empresa B" />);
  view.rerender(<MissingRow scope="empresa B" done />);
  expect(screen.getByRole("tab")).not.toHaveFocus();
});

it("permite reintentar una lectura fallida sin cerrar la consulta", async () => {
  const user = userEvent.setup();
  const load = vi.fn().mockRejectedValueOnce(new ApiError(500, {})).mockResolvedValueOnce(result);
  renderWithProviders(<List load={load} />);
  await user.click(identity());
  await user.click(await screen.findByRole("button", { name: "Reintentar" }));
  expect(await screen.findByText(result.description)).toBeInTheDocument();
  expect(load).toHaveBeenCalledTimes(2);
});
