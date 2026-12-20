import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it } from "vitest";
import { currentUsers } from "@/test/mocks/currentUsers";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { useListOrigin, useListReturn } from "./useListReturn";
import { useQueryUpdate } from "./useQueryUpdate";

function Journey({ path, next, id }: { path: string; next?: string; id: string }) {
  const current = useLocation();
  const origin = useListOrigin(true);
  const back = useListReturn(path);
  const navigate = useNavigate();
  const update = useQueryUpdate();
  return <>
    <p>{current.pathname + current.search}</p>
    {next ? <button type="button" data-detail-id={id} onClick={() => void navigate(next, { state: origin(id) })}>{"Abrir"}</button> : null}
    <button type="button" onClick={() => update({ page: "2" })}>{"Filtrar"}</button>
    <button type="button" onClick={() => void navigate(back.to, { state: back.state })}>{"Volver"}</button>
  </>;
}

const me = currentUsers["business-e6-admin"];
const company = "/org/empresas/uno";
const roles = company + "?tab=roles";
const companies = "/org/empresas";
const list = companies + "?search=Delta&sort=name";
const editor = "/org/roles/dos";

it("al volver del rol conserva la pestaña y página, después vuelve a la empresa y fila de origen", async () => {
  const user = userEvent.setup();
  renderWithProviders(<MemoryRouter initialEntries={[list]}><Routes>
    <Route path={companies} element={<Journey path="/org" next={roles} id="uno" />} />
    <Route path={company} element={<Journey path={companies} next={editor} id="dos" />} />
    <Route path={editor} element={<Journey path={roles} id="tres" />} />
  </Routes></MemoryRouter>, { as: "business-e6-admin" });
  const open = () => screen.getByRole("button", { name: "Abrir" });
  const back = () => screen.getByRole("button", { name: "Volver" });
  await user.click(open());
  await user.click(screen.getByRole("button", { name: "Filtrar" }));
  await user.click(open());
  await user.click(back());
  expect(await screen.findByText(roles + "&page=2")).toBeInTheDocument();
  await waitFor(() => expect(open()).toHaveFocus());
  await user.click(back());
  expect(await screen.findByText(list)).toBeInTheDocument();
  await waitFor(() => expect(open()).toHaveFocus());
});

it.each([{ account: "otro" }, { organization: "otra" }, { path: "//otro.ejemplo" }, { access: "platform" }])(
  "descarta el origen si cambia el contexto %j", async (patch) => {
    const user = userEvent.setup();
    const state = { listOrigin: { path: companies, account: me.id, access: me.access, organization: me.activeTenantId, search: "?search=privado", id: "uno", ...patch } };
    renderWithProviders(<MemoryRouter initialEntries={[{ pathname: company, state }]}>
      <Journey path={companies} id="uno" />
    </MemoryRouter>, { as: "business-e6-admin" });
    await user.click(screen.getByRole("button", { name: "Volver" }));
    expect(await screen.findByText(companies)).toBeInTheDocument();
  },
);
