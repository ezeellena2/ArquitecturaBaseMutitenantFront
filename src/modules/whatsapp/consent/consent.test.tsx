import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { act, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { beforeAll, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import type { MeResponse } from "@/shared/api/types";
import { server } from "@/test/mocks/server";
import { asPhone } from "@/test/utils/phone";
import { rereadAll } from "@/test/utils/rereadAll";
import assistantEn from "../../assistant/locales/en/assistant.json";
import assistantEs from "../../assistant/locales/es/assistant.json";
import en from "../locales/en/consent.json";
import es from "../locales/es/consent.json";
import { mountWhatsApp, whatsappOwner, whatsappPerson } from "../test/support";
import { ownConsentQuery, type OwnConsent, type OwnConsentPhone, type PersonalConsent } from "./api";
import { choosePhone } from "./choosePhone";
import { noticeVersion } from "./notice";

beforeAll(async () => {
  await Promise.all([import("./pages/OrganizationConsentPage"), import("./pages/PersonalConsentPage"), import("./components/AccountConsentSection"),
    import("./components/MemberConsentTab"), import("@/areas/personal/account/pages/AccountPage"), import("@/areas/business/users/pages/UserDetailPage"), import("@/areas/public/errors/pages/OtherAccessPage")]);
});

const noticeSource = path.resolve(import.meta.dirname,
  "../../../../../ArquitecturaBaseMutitenant/src/ArquitecturaBaseMultitenant.Infrastructure/Modules/Assistant/Persistence/Readers/AssistantNoticeReader.cs");
const ownPath = "/api/me/whatsapp/assistant";
const employee: MeResponse = { ...whatsappOwner, features: ["whatsapp", "assistant"],
  effectivePermissions: { ...whatsappOwner.effectivePermissions, organization: [...whatsappOwner.effectivePermissions.organization, "assistant.use"] } };
const organization = employee.organizations.find(({ id }) => id === employee.activeTenantId)!.name;
const first: OwnConsentPhone = { id: "11111111-1111-4111-8111-111111111111", ending: "6203" };
const second: OwnConsentPhone = { id: "22222222-2222-4222-8222-222222222222", ending: "8812" };
const offered = (...phones: OwnConsentPhone[]): OwnConsent => ({ enabled: true, phones, noticeVersion });
const allowedAtUtc = "2026-12-26T15:00:00Z";

/** El servidor de la persona: guarda lo que se decide y cuenta los pedidos. */
function ownServer(initial: OwnConsent) {
  const api = { state: initial, reads: 0, writes: [] as { phoneId: string; allowed: boolean; noticeVersion?: string }[] };
  server.use(
    http.get(ownPath, () => { api.reads += 1; return HttpResponse.json(api.state); }),
    http.put(ownPath, async ({ request }) => {
      const body = await request.json() as (typeof api.writes)[number];
      api.writes.push(body);
      api.state = { ...api.state, phones: api.state.phones.map((phone) => phone.id === body.phoneId
        ? { ...phone, allowedAtUtc: body.allowed ? allowedAtUtc : null, pendingQuestionAtUtc: null } : phone) };
      return HttpResponse.json(api.state);
    }),
  );
  return api;
}
const box = () => screen.findByRole("region", { name: "Tu Asistente por WhatsApp" });

describe("permitirlo desde Empresa", () => {
  it("desde Mi cuenta: muestra el aviso entero antes del botón, lo permite y vuelve a decirlo una sola vez", async () => {
    const api = ownServer(offered(first));
    const { container, user, router } = mountWhatsApp(employee, "/cuenta");
    expect(await box()).toHaveTextContent(`No está permitido. Si lo permitís, te contesta solo a vos y con los permisos que tenés en ${organization}.`);
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole("link", { name: "Permitir el WhatsApp terminado en 6203" }));
    const allow = await screen.findByRole("button", { name: "Permitir" });
    expect(screen.getByText(`${organization} · El teléfono terminado en 6203`)).toBeVisible();
    expect(allow).toHaveAccessibleDescription(/Tus consultas las procesa un proveedor de IA; no subas datos sensibles\..*Al permitirlo, aceptás este aviso para toda tu cuenta, no solo para WhatsApp\./u);
    expect(screen.getByText("Lo delicado se sigue confirmando en la app")).toBeVisible();
    expect(screen.getByText(/si está habilitado, confirmás cambios simples con un botón/)).toBeVisible();
    expect(screen.getByText(/Quien tenga ese teléfono desbloqueado puede preguntar y confirmar cambios simples en tu nombre/)).toBeVisible();
    expect(api.writes).toEqual([]);
    expect(await axe(container)).toHaveNoViolations();
    await user.click(allow);
    expect(await screen.findByText("Listo. Ya podés preguntar desde tu WhatsApp.")).toBeVisible();
    expect(await box()).toHaveTextContent("Lo permitiste el 26/12/2026.");
    expect(api.writes).toEqual([{ phoneId: first.id, allowed: true, noticeVersion }]);
    expect(router.state.location.pathname).toBe("/cuenta");
    await waitFor(() => expect(router.state.location.state).toBeNull());
  });

  it("desde el enlace elige el teléfono que preguntó y dice a qué hora fue lo que va a contestar", async () => {
    const api = ownServer(offered(first, { ...second, pendingQuestionAtUtc: "2026-12-26T13:41:00Z" }));
    const { user } = mountWhatsApp(employee, `/org/asistente/whatsapp?tenant=${employee.activeTenantId}`);
    expect(await screen.findByText(`${organization} · El teléfono terminado en 8812`)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Permitir" }));
    expect(await screen.findByText("Listo. Lo que preguntaste a las 10:41 te llega por WhatsApp.")).toBeVisible();
    expect(api.writes.map(({ phoneId }) => phoneId)).toEqual([second.id]);
  });

  it("dos toques seguidos mandan un solo pedido", async () => {
    ownServer(offered(first));
    let writes = 0; let release!: () => void;
    const held = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.put(ownPath, async () => { writes += 1; await held; return HttpResponse.json(offered({ ...first, allowedAtUtc })); }));
    mountWhatsApp(employee, "/org/asistente/whatsapp");
    const allow = await screen.findByRole("button", { name: "Permitir" });
    act(() => { allow.click(); allow.click(); });
    await waitFor(() => expect(writes).toBe(1));
    release();
    expect(await screen.findByText("Listo. Ya podés preguntar desde tu WhatsApp.")).toBeVisible();
    expect(writes).toBe(1);
  });

  it("si el servidor pide otro aviso que el de esta pantalla, no deja permitirlo y pide recargar", async () => {
    const api = ownServer({ ...offered(first), noticeVersion: "otra" });
    const { container, user } = mountWhatsApp(employee, "/org/asistente/whatsapp");
    expect(await screen.findByText("El aviso cambió. Recargá la página y leelo antes de permitirlo.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Recargar" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Permitir" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Permitir" }));
    expect(api.writes).toEqual([]);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("si el aviso cambia mientras lo lee, manda la versión que leyó y no lo da por aceptado", async () => {
    const api = ownServer(offered(first));
    const sent: unknown[] = [];
    server.use(http.put(ownPath, async ({ request }) => {
      sent.push((await request.json() as { noticeVersion: string }).noticeVersion);
      api.state = { ...api.state, noticeVersion: "otra" };
      return HttpResponse.json({ code: "Assistant.Notice.AcceptanceRequired", detail: "Leé el aviso.", errors: { noticeVersion: ["Leé el aviso."] } }, { status: 400 });
    }));
    const { user } = mountWhatsApp(employee, "/org/asistente/whatsapp");
    await user.click(await screen.findByRole("button", { name: "Permitir" }));
    expect(await screen.findByText("El aviso cambió. Recargá la página y leelo antes de permitirlo.")).toBeVisible();
    await waitFor(() => expect(api.reads).toBe(2));
    expect(screen.getByRole("button", { name: "Permitir" })).toBeDisabled();
    expect(sent).toEqual([noticeVersion]);
  });

  it("una lectura nueva no cambia el teléfono que se está por permitir; si ya quedó permitido, lleva a Mi cuenta", async () => {
    const api = ownServer(offered(first, second));
    const { client, router } = mountWhatsApp(employee, "/org/asistente/whatsapp");
    expect(await screen.findByText(`${organization} · El teléfono terminado en 6203`)).toBeVisible();
    api.state = offered(first, { ...second, pendingQuestionAtUtc: "2026-12-26T13:41:00Z" });
    await rereadAll(client);
    expect(api.reads).toBe(2);
    expect(screen.getByText(`${organization} · El teléfono terminado en 6203`)).toBeVisible();
    api.state = offered({ ...first, allowedAtUtc }, second);
    await rereadAll(client);
    expect(await box()).toHaveTextContent("Podés preguntar desde el WhatsApp terminado en 6203");
    expect(router.state.location.pathname).toBe("/cuenta");
  });

  it("si no se pudo guardar lo dice ahí y deja probar de nuevo; si se apagó mientras tanto, la pantalla deja de existir", async () => {
    const api = ownServer(offered(first));
    server.use(http.put(ownPath, () => HttpResponse.json({ code: "General.UnexpectedError" }, { status: 500 })));
    const { user } = mountWhatsApp(employee, "/org/asistente/whatsapp");
    await user.click(await screen.findByRole("button", { name: "Permitir" }));
    expect(await screen.findByText("No pudimos guardarlo. Probá de nuevo.")).toBeVisible();
    server.use(http.put(ownPath, () => { api.state = { enabled: false, phones: [] }; return HttpResponse.json({ code: "Tenancy.Access.Wrong" }, { status: 403 }); }));
    await user.click(screen.getByRole("button", { name: "Permitir" }));
    expect(await screen.findByText("No encontramos esta página")).toBeVisible();
  });

  it("ya permitido, el enlace lleva a Mi cuenta; apagado, no existe y Mi cuenta no muestra nada", async () => {
    const api = ownServer(offered({ ...first, allowedAtUtc }));
    const { router, unmount } = mountWhatsApp(employee, "/org/asistente/whatsapp");
    expect(await box()).toHaveTextContent("Podés preguntar desde el WhatsApp terminado en 6203");
    expect(router.state.location.pathname).toBe("/cuenta");
    unmount();
    api.state = { enabled: false, phones: [] };
    const off = mountWhatsApp(employee, "/org/asistente/whatsapp");
    expect(await screen.findByText("No encontramos esta página")).toBeVisible();
    off.unmount();
    api.reads = 0;
    mountWhatsApp(employee, "/cuenta");
    await screen.findByRole("region", { name: "Cómo entrás" });
    await waitFor(() => expect(api.reads).toBe(1));
    expect(screen.queryByText("Tu Asistente por WhatsApp")).not.toBeInTheDocument();
  });

  it.each([
    ["sin permiso para usar el Asistente", { ...employee, effectivePermissions: whatsappOwner.effectivePermissions }, "No tenés permiso."],
    ["sin el módulo Asistente", { ...employee, features: ["whatsapp"] }, "No encontramos esta página"],
  ])("%s no pide nada", async (_case, me, text) => {
    const api = ownServer(offered(first));
    mountWhatsApp(me, "/org/asistente/whatsapp");
    expect((await screen.findAllByText(text))[0]).toBeVisible();
    expect(api.reads).toBe(0);
  });

  it("un enlace de otra organización primero ofrece entrar a ella, sin leer nada de la actual", async () => {
    const other = { ...employee.organizations[0], id: "99999999-9999-4999-8999-999999999999", name: "Omega S.A." };
    const api = ownServer(offered(first));
    mountWhatsApp({ ...employee, organizations: [...employee.organizations, other] }, `/org/asistente/whatsapp?tenant=${other.id}`);
    expect(await screen.findByRole("heading", { level: 1, name: /Omega S\.A\./ })).toBeVisible();
    expect(api.reads).toBe(0);
    expect(screen.queryByText(/terminado en/)).not.toBeInTheDocument();
  });

  it("lo leído en otra organización no se muestra en esta", async () => {
    server.use(http.get(ownPath, () => new Promise<never>(() => {})));
    const { client } = mountWhatsApp(employee, "/cuenta");
    act(() => { client.setQueryData(ownConsentQuery("otra").queryKey, offered({ ...first, allowedAtUtc })); });
    await screen.findByRole("region", { name: "Cómo entrás" });
    expect(screen.queryByText(/terminado en 6203/)).not.toBeInTheDocument();
  });
});

describe("la caja de Mi cuenta", () => {
  it("con dos teléfonos va un renglón por cada uno, y cortar uno corta en el momento sin tocar el otro", async () => {
    const api = ownServer(offered({ ...first, allowedAtUtc }, { ...second, allowedAtUtc }));
    const { user } = mountWhatsApp(employee, "/cuenta");
    await user.click(await screen.findByRole("button", { name: "Cortar el WhatsApp terminado en 8812" }));
    expect(await screen.findByText(`Listo, lo cortaste. Por ese WhatsApp ya no te contesta tu Asistente en ningún número de ${organization}.`)).toBeVisible();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(api.writes).toEqual([{ phoneId: second.id, allowed: false }]);
    expect(await box()).toHaveTextContent("El WhatsApp terminado en 8812No está permitido. Cada teléfono se permite por separado.");
    expect(screen.getByRole("button", { name: "Cortar el WhatsApp terminado en 6203" })).toBeEnabled();
    expect(screen.getByRole("link", { name: "Permitir el WhatsApp terminado en 8812" })).toHaveFocus();
  });

  it.each<[string, MeResponse]>([
    ["con la función apagada", employee],
    ["sin permiso para usar el Asistente", { ...employee, effectivePermissions: whatsappOwner.effectivePermissions }],
    ["sin el módulo Asistente", { ...employee, features: ["whatsapp"] }],
  ])("%s, lo ya permitido se puede cortar y nada más", async (_case, me) => {
    const api = ownServer({ enabled: false, phones: [{ ...first, allowedAtUtc }, second] });
    const { container, user } = mountWhatsApp(me, "/cuenta");
    expect(await box()).toHaveTextContent("Lo permitiste el 26/12/2026. Ahora no está habilitado y no te contesta.");
    expect(screen.queryByText(/8812/)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Permitir/ })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole("button", { name: "Cortar el WhatsApp terminado en 6203" }));
    expect(await screen.findByText(/^Listo, lo cortaste\./)).toBeVisible();
    expect(api.writes).toEqual([{ phoneId: first.id, allowed: false }]);
    expect(screen.queryByRole("button", { name: /^(Cortar|Permitir)/ })).not.toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Tu Asistente por WhatsApp" })).toHaveFocus();
  });

  it("si no se pudo leer lo dice y deja reintentar sin perder el foco; un 404 no muestra nada", async () => {
    ownServer(offered({ ...first, allowedAtUtc }));
    let reads = 0;
    server.use(http.get(ownPath, () => { reads += 1; return HttpResponse.json({ code: "General.UnexpectedError" }, { status: 500 }); }, { once: true }));
    const { user, unmount } = mountWhatsApp(employee, "/cuenta");
    const region = await box();
    expect(within(region).getByRole("alert")).toHaveTextContent("Algo salió mal. Probá de nuevo en un rato.");
    expect(reads).toBe(1);
    await user.click(within(region).getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("button", { name: "Cortar el WhatsApp terminado en 6203" })).toBeEnabled();
    expect(screen.getByRole("group", { name: "Tu Asistente por WhatsApp" })).toHaveFocus();
    unmount();
    let missing = 0;
    server.use(http.get(ownPath, () => { missing += 1; return HttpResponse.json({ code: "General.NotFound" }, { status: 404 }); }));
    mountWhatsApp(employee, "/cuenta");
    await screen.findByRole("region", { name: "Cómo entrás" });
    await waitFor(() => expect(missing).toBe(1));
    expect(screen.queryByText("Tu Asistente por WhatsApp")).not.toBeInTheDocument();
  });

  it("si cambió de teléfono dice para cuál era", async () => {
    ownServer({ ...offered(first), formerPhoneEnding: "4410" });
    mountWhatsApp(employee, "/cuenta");
    expect(await box()).toHaveTextContent("El permiso era para el WhatsApp terminado en 4410, y ahora usás el terminado en 6203.");
  });

  it("sin un teléfono, ofrece agregarlo", async () => {
    ownServer(offered());
    server.use(http.get("/api/auth/methods", () => HttpResponse.json({ channels: [{ key: "email", countries: [] }, { key: "whatsapp", countries: [] }] })));
    const { user } = mountWhatsApp(employee, "/cuenta");
    expect(await box()).toHaveTextContent("Falta tu WhatsApp");
    await user.click(await screen.findByRole("button", { name: "Agregar WhatsApp" }));
    expect(await screen.findByRole("dialog")).toBeVisible();
  });

  it("si falta vincular el chat, lleva a Personal en lugar de ofrecer un permiso que el servidor rechaza", async () => {
    ownServer(offered({ ...first, requiresPersonal: true }));
    mountWhatsApp(employee, "/cuenta");
    expect(within(await box()).getByRole("button", { name: "Ir a Personal" })).toBeEnabled();
    expect(screen.queryByRole("link", { name: /^Permitir/ })).not.toBeInTheDocument();
  });
});

describe("qué teléfono se permite", () => {
  const pending = { ...second, pendingQuestionAtUtc: "2026-12-26T13:41:00Z" };
  it.each<[string, OwnConsentPhone[], string | null, string | undefined]>([
    ["el pedido, aunque otro espere", [first, pending], first.id, "6203"],
    ["el que espera", [first, pending], null, "8812"],
    ["el que espera hace menos", [{ ...first, pendingQuestionAtUtc: "2026-12-26T13:50:00Z" }, pending], null, "6203"],
    ["ninguno si el pedido ya no está", [first], second.id, undefined],
    ["ninguno si el que espera va por Personal", [first, { ...pending, requiresPersonal: true }], null, undefined],
    ["el que falta", [{ ...first, allowedAtUtc }, second], null, "8812"],
    ["ninguno si están todos", [{ ...first, allowedAtUtc }], null, undefined],
  ])("%s", (_case, phones, requested, ending) => { expect(choosePhone(phones, requested)?.ending).toBe(ending); });
});

describe("desde Personal", () => {
  const chat = "33333333-3333-4333-8333-333333333333";
  const personalPath = `/api/me/whatsapp/conversations/${chat}/assistant`;
  const route = `/mensajes/asistente?chat=${chat}`;
  const base: PersonalConsent = { enabled: true, organizationName: "Grupo Delta", linked: true, ending: "6203", noticeVersion };
  function personalServer(initial: PersonalConsent) {
    const api = { state: initial, writes: [] as unknown[] };
    server.use(http.get(personalPath, () => HttpResponse.json(api.state)), http.put(personalPath, async ({ request }) => {
      const body = await request.json() as { allowed: boolean };
      api.writes.push(body);
      api.state = { ...api.state, allowedAtUtc: body.allowed ? allowedAtUtc : null, pendingQuestionAtUtc: null };
      return HttpResponse.json(api.state);
    }));
    return api;
  }

  it("lo permite con una pregunta esperando y lo corta en la misma pantalla", async () => {
    asPhone();
    const api = personalServer({ ...base, pendingQuestionAtUtc: "2026-12-26T13:41:00Z" });
    const { container, user } = mountWhatsApp(whatsappPerson, route);
    const allow = await screen.findByRole("button", { name: "Permitir" });
    expect(allow).toHaveAccessibleDescription(/para toda tu cuenta/u);
    expect(await axe(container)).toHaveNoViolations();
    await user.click(allow);
    expect(await screen.findByText("Listo. Lo que preguntaste a las 10:41 te llega por WhatsApp.")).toBeVisible();
    expect(screen.getByRole("group", { name: "Tu Asistente por WhatsApp" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Cortar el WhatsApp terminado en 6203" }));
    expect(await screen.findByText(/^Listo, lo cortaste\./)).toBeVisible();
    expect(api.writes).toEqual([{ allowed: true, noticeVersion }, { allowed: false }]);
    expect(screen.getByRole("button", { name: "Permitir" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Permitir" }));
    expect(await screen.findByText(/Tus consultas las procesa un proveedor de IA/)).toBeVisible();
    expect(api.writes).toHaveLength(2);
  });

  it("un chat ajeno y uno apagado responden lo mismo; lo permitido antes se puede cortar aunque se haya apagado", async () => {
    server.use(http.get(personalPath, () => HttpResponse.json({ code: "WhatsApp.Link.NotFound" }, { status: 404 })));
    const foreign = mountWhatsApp(whatsappPerson, route);
    expect(await screen.findByText("No encontramos esta página")).toBeVisible();
    foreign.unmount();
    const api = personalServer({ ...base, enabled: false });
    const off = mountWhatsApp(whatsappPerson, route);
    expect(await screen.findByText("No encontramos esta página")).toBeVisible();
    off.unmount();
    api.state = { ...base, enabled: false, allowedAtUtc };
    const { user } = mountWhatsApp(whatsappPerson, route);
    await user.click(await screen.findByRole("button", { name: "Cortar el WhatsApp terminado en 6203" }));
    expect(await screen.findByText(/^Listo, lo cortaste\./)).toBeVisible();
    expect(screen.queryByRole("button", { name: "Permitir" })).not.toBeInTheDocument();
  });

  it("sin vincular, primero pide el código de ese chat y después muestra el aviso", async () => {
    const api = personalServer({ ...base, linked: false });
    server.use(
      http.post(`/api/me/whatsapp/chats/${chat}/code`, () => HttpResponse.json({ resendAfterSeconds: 60 }, { status: 202 })),
      http.post(`/api/me/whatsapp/chats/${chat}/link`, () => { api.state = base; return HttpResponse.json({ organizationId: "delta", organizationName: "Grupo Delta", organizationStatus: "Active", link: "Linked", linkId: chat }); }),
    );
    const { user } = mountWhatsApp(whatsappPerson, route);
    await user.click(await screen.findByRole("button", { name: "Vincular" }));
    const dialog = await screen.findByRole("dialog", { name: "Vincular Chat de WhatsApp" });
    await user.type(await within(dialog).findByRole("textbox", { name: "Código 1" }), "123456");
    await user.click(within(dialog).getByRole("button", { name: "Verificar" }));
    expect(await screen.findByRole("button", { name: "Permitir" })).toBeEnabled();
    expect(api.writes).toEqual([]);
  });

  it("si el servidor pide otro aviso, tampoco deja permitirlo", async () => {
    const api = personalServer({ ...base, noticeVersion: "otra" });
    mountWhatsApp(whatsappPerson, route);
    expect(await screen.findByText("El aviso cambió. Recargá la página y leelo antes de permitirlo.")).toBeVisible();
    expect(screen.getByRole("button", { name: "Permitir" })).toBeDisabled();
    expect(api.writes).toEqual([]);
  });

  it("el aviso es el mismo que el del Asistente en la app, y cambiarlo pide una versión nueva", () => {
    expect([es.notice, en.notice]).toEqual([assistantEs.notice.body, assistantEn.notice.body]);
    expect({ version: noticeVersion, es: [es.notice, es.noticeScope], en: [en.notice, en.noticeScope] }).toEqual({
      version: "1",
      es: ["Tus consultas las procesa un proveedor de IA; no subas datos sensibles.", "Al permitirlo, aceptás este aviso para toda tu cuenta, no solo para WhatsApp."],
      en: ["Your queries are processed by an AI provider; do not upload sensitive data.", "By allowing it, you accept this notice for your whole account, not just for WhatsApp."],
    });
  });

  it.skipIf(!existsSync(noticeSource))("la versión del aviso es la vigente en el back", () => {
    expect(/CurrentVersion => "([^"]+)"/.exec(readFileSync(noticeSource, "utf8"))?.[1]).toBe(noticeVersion);
  });
});

describe("la ficha de otra persona", () => {
  const member = { memberId: "member-1", userId: "user-9", displayName: "Bruno Díaz", state: "Active", version: 3, roles: [], companies: [], email: "bruno@ejemplo.com",
    hasManagedEmail: false, invitationId: null, invitationIssuedAtUtc: null, invitationExpiresAtUtc: null, createdAtUtc: allowedAtUtc, deletionScheduledForUtc: null };
  const memberPath = "/api/organization/whatsapp/members/member-1/assistant";
  const empty = { items: [], page: 1, pageSize: 10, totalCount: 0, totalPages: 1, hasPrevious: false, hasNext: false };
  function memberServer(phones: { ending: string; allowedAtUtc: string }[], user: object = member) {
    const api = { phones, reads: 0, cuts: 0 };
    server.use(http.get("/api/users/member-1", () => HttpResponse.json(user)), http.get("/api/roles/paged", () => HttpResponse.json(empty)), http.get("/api/companies/paged", () => HttpResponse.json(empty)),
      http.get(memberPath, () => { api.reads += 1; return HttpResponse.json({ phones: api.phones }); }),
      http.delete(memberPath, () => { api.cuts += 1; api.phones = []; return new HttpResponse(null, { status: 204 }); }));
    return api;
  }

  it("la pestaña aparece si lo permitió, corta y sigue a la vista para decirlo", async () => {
    const api = memberServer([{ ending: "6203", allowedAtUtc }]);
    const { container, user } = mountWhatsApp(whatsappOwner, "/org/usuarios/member-1");
    await user.click(await screen.findByRole("tab", { name: "WhatsApp" }));
    expect(await screen.findByText("Puede consultar desde el teléfono terminado en 6203")).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole("button", { name: "Cortar" }));
    expect(await screen.findByText("Listo, lo cortaste. Por WhatsApp ya no le contesta su Asistente.")).toBeVisible();
    expect(screen.getByText("No puede consultar desde su WhatsApp")).toBeVisible();
    expect(screen.getByRole("group", { name: "WhatsApp" })).toHaveFocus();
    expect(api.cuts).toBe(1);
  });

  it("si no se pudo saber si lo permitió, la pestaña aparece con el error y deja reintentar y cortar", async () => {
    const api = memberServer([{ ending: "6203", allowedAtUtc }]);
    let down = true;
    server.use(http.get(memberPath, () => down ? HttpResponse.json({ code: "General.UnexpectedError" }, { status: 500 }) : HttpResponse.json({ phones: api.phones })));
    const { user } = mountWhatsApp(whatsappOwner, "/org/usuarios/member-1");
    await user.click(await screen.findByRole("tab", { name: "WhatsApp" }));
    const panel = await screen.findByRole("group", { name: "WhatsApp" });
    expect(await within(panel).findByRole("alert")).toHaveTextContent("Algo salió mal. Probá de nuevo en un rato.");
    down = false;
    await user.click(within(panel).getByRole("button", { name: "Reintentar" }));
    expect(await screen.findByRole("button", { name: "Cortar" })).toBeEnabled();
    expect(panel).toHaveFocus();
  });

  it("un 404 al preguntarlo deja la ficha como siempre", async () => {
    memberServer([]);
    let reads = 0;
    server.use(http.get(memberPath, () => { reads += 1; return HttpResponse.json({ code: "General.NotFound" }, { status: 404 }); }));
    mountWhatsApp(whatsappOwner, "/org/usuarios/member-1");
    await waitFor(() => expect(reads).toBe(1));
    expect((await screen.findAllByText("Bruno Díaz"))[0]).toBeVisible();
    expect(screen.queryByRole("tab", { name: "WhatsApp" })).not.toBeInTheDocument();
  });

  it("si nadie lo permitió, la ficha queda como siempre", async () => {
    const api = memberServer([]);
    mountWhatsApp(whatsappOwner, "/org/usuarios/member-1");
    await waitFor(() => expect(api.reads).toBe(1));
    expect((await screen.findAllByText("Bruno Díaz"))[0]).toBeVisible();
    expect(screen.queryByRole("tab", { name: "WhatsApp" })).not.toBeInTheDocument();
  });

  it("sin «Administrar usuarios» ni se pregunta; en la ficha propia manda a Mi cuenta", async () => {
    const api = memberServer([{ ending: "6203", allowedAtUtc }], { ...member, userId: whatsappOwner.id });
    const reader = { ...whatsappOwner, effectivePermissions: { ...whatsappOwner.effectivePermissions, organization: ["users.read"] } } as MeResponse;
    const { unmount } = mountWhatsApp(reader, "/org/usuarios/member-1");
    expect((await screen.findAllByText("Bruno Díaz"))[0]).toBeVisible();
    expect(api.reads).toBe(0);
    unmount();
    const { user } = mountWhatsApp(whatsappOwner, "/org/usuarios/member-1");
    await user.click(await screen.findByRole("tab", { name: "WhatsApp" }));
    expect(await screen.findByRole("link", { name: "Ir a Mi cuenta" })).toHaveAttribute("href", "/cuenta");
    expect(screen.queryByRole("button", { name: "Cortar" })).not.toBeInTheDocument();
  });
});
