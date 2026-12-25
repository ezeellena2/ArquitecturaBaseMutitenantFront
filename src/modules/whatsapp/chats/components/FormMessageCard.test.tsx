import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { AppProviders } from "@/app/providers";
import { moduleComposition } from "@/app/moduleComposition";
import { currentUserQueryKey } from "@/auth/useCurrentUser";
import { createQueryClient } from "@/shared/api/queryClient";
import { fixtureAuth } from "@/test/mocks/authContext";
import { meHandlerFor } from "@/test/mocks/handlers";
import { server } from "@/test/mocks/server";
import type { WhatsAppChatMessageFormResponse, WhatsAppChatMessageResponse } from "../../api/types";
import { whatsappOwner } from "../../test/support";
import { MessageThread, type MessageReview, type ThreadPerspective } from "./MessageThread";

function formMessage(
  form: WhatsAppChatMessageFormResponse,
  overrides: Partial<WhatsAppChatMessageResponse> = {},
): WhatsAppChatMessageResponse {
  const outbound = ["Waiting", "Answered", "Unanswered"].includes(form.state);
  return {
    id: "m-form-1",
    kind: "Form",
    direction: outbound ? "Outbound" : "Inbound",
    author: outbound ? "Lucía Fernández" : null,
    text: outbound ? "Completá el formulario «Visita a cliente»." : null,
    mediaKind: null,
    status: outbound ? "Read" : "Received",
    failureReason: null,
    createdAtUtc: "2026-09-27T13:31:00Z",
    form,
    ...overrides,
  };
}

function mountFormThread(
  messages: readonly WhatsAppChatMessageResponse[],
  options: {
    phone?: boolean;
    perspective?: ThreadPerspective;
    review?: MessageReview;
    onResendForm?: () => void;
    contactName?: string;
  } = {},
) {
  server.use(meHandlerFor(whatsappOwner));
  const client = createQueryClient({ queries: { retry: false }, mutations: { retry: false } });
  client.setQueryData(currentUserQueryKey, whatsappOwner);
  const result = render(
    <MemoryRouter>
      <AppProviders client={client} authContext={fixtureAuth("business-e6-admin")} modules={moduleComposition}>
        <MessageThread
          messages={messages}
          perspective={options.perspective ?? { kind: "team" }}
          label="Mensajes con Tomás Acosta"
          phone={options.phone ?? false}
          hasEarlier={false}
          loadingEarlier={false}
          onLoadEarlier={() => {}}
          review={options.review}
          onResendForm={options.onResendForm}
          contactName={options.contactName ?? "Tomás Acosta"}
        />
      </AppProviders>
    </MemoryRouter>,
  );
  return { ...result, user: userEvent.setup() };
}

const fileAnswer: WhatsAppChatMessageFormResponse = {
  state: "Saved", canReadValues: true, formId: "f-1", recordId: "r-1", displayNumber: "VIS-000126",
  values: [
    { fieldId: "photo", label: "Fotos de la visita", type: "Photo", value: null },
    { fieldId: "doc", label: "Remito firmado", type: "Document", value: null },
  ],
  files: [
    ...[1, 2, 3, 4, 5].map((n) => ({
      id: `photo-${n}`, fieldId: "photo", name: `visita-${n}.jpg`, kind: "Image" as const, mediaType: "image/jpeg",
      size: 1200, hasThumbnail: false,
    })),
    { id: "remito", fieldId: "doc", name: "remito-0810.pdf", kind: "Document", mediaType: "application/pdf", size: 1200000, hasThumbnail: false },
  ],
};

describe("FormMessageCard en MessageThread (E14 · F8)", () => {
  it.each([false, true])("muestra el documento prellenado al equipo en desktop y teléfono (%s)", async (phone) => {
    const message = formMessage({ state: "Waiting", canReadValues: false, formName: "Cobro a cliente",
      documentPrefill: { originalAttached: true, fieldCount: 1, fieldLabels: ["Monto"] } });
    const team = mountFormThread([message], { phone });
    expect(await screen.findByText("Con el documento")).toBeVisible();
    expect(screen.getByText("Prellenado")).toBeVisible();
    expect(screen.getByText("Abrir formulario")).toBeVisible();
    team.unmount();
    mountFormThread([message], { phone, perspective: { kind: "person", organizationName: "La organización" } });
    await screen.findByText("Cobro a cliente");
    expect(screen.queryByText("Prellenado")).not.toBeInTheDocument();
  });

  it("usa las etiquetas selladas y admite un envío anterior con sólo el conteo", async () => {
    const form: WhatsAppChatMessageFormResponse = { state: "Waiting", canReadValues: false, formName: "Cobro a cliente",
      documentPrefill: { originalAttached: false, fieldCount: 2, fieldLabels: ["Importe", "Fecha"] } };
    const named = mountFormThread([formMessage(form)]);
    expect(await screen.findByText("Importe y Fecha")).toBeVisible();
    named.unmount();
    mountFormThread([formMessage({ ...form, documentPrefill: { originalAttached: false, fieldCount: 2, fieldLabels: [] } })]);
    expect(await screen.findByText("2 campos")).toBeVisible();
  });

  it.each([
    ["Corrected", /Después se corrigió VIS-000126/u],
    ["Voided", /Después se anuló VIS-000126/u],
  ] as const)("conserva la copia recibida y muestra %s solo a la organización", async (kind, notice) => {
    const message = formMessage({ state: "Saved", formName: "Visita", canReadValues: true, displayNumber: "VIS-000126",
      after: { kind, displayNumber: "VIS-000126" }, values: [{ fieldId: "note", label: "Observaciones", type: "ShortText", value: "Respuesta original" }] });
    const team = mountFormThread([message]);
    expect(await screen.findByText(notice)).toBeVisible();
    expect(screen.getByText("Respuesta original")).toBeVisible();
    // La tarjeta es angosta a 768: el rótulo de una pregunta no se parte en medio de una palabra.
    expect(screen.getByText("Observaciones")).toHaveClass("wrap-break-word");
    team.unmount();
    mountFormThread([message], { perspective: { kind: "person", organizationName: "La organización" } });
    expect(await screen.findByText("Respuesta original")).toBeVisible();
    expect(screen.queryByText(notice)).not.toBeInTheDocument();
  });

  it.each([true, false])("reserva una línea para el subtítulo de la respuesta del equipo solo en móvil (%s)", async (phone) => {
    mountFormThread([formMessage({ state: "Saved", canReadValues: true, formName: "Pedido de materiales" })], { phone });
    const title = await screen.findByText("Pedido de materiales");
    const subtitle = screen.getByText("Respuesta del formulario");
    expect(title.nextElementSibling).toBe(subtitle);
    if (phone) expect(subtitle).toHaveClass("col-span-2");
    else expect(subtitle).toHaveClass("shrink-0");
  });

  it("muestra cada ítem del bloque en una línea, conserva el monto y los oculta sin permiso", async () => {
    const form: WhatsAppChatMessageFormResponse = {
      state: "Saved", canReadValues: true, displayNumber: "PED-000001", formName: "Pedido",
      values: [
        { fieldId: "rows", label: "Productos", type: "Rows", value: ["Caño · 10", "Codo · 2"] },
        { fieldId: "total", label: "Total", type: "Calculation", value: "$ 125,50" },
      ],
    };
    const first = mountFormThread([formMessage(form)]);
    const list = (await screen.findByText("Caño · 10")).closest("ol")!;
    expect(within(list).getAllByRole("listitem")).toHaveLength(2);
    expect(within(list).getByText("Codo · 2")).toBeVisible();
    expect(screen.getByText("$ 125,50")).toBeVisible();
    first.unmount();
    mountFormThread([formMessage({ ...form, canReadValues: false })]);
    expect(await screen.findByText("PED-000001")).toBeVisible();
    expect(screen.queryByText("Caño · 10")).not.toBeInTheDocument();
    expect(screen.queryByText("$ 125,50")).not.toBeInTheDocument();
  });

  it("explica que no se guardaron ítems inválidos en lugar de decir que no reconoce la respuesta", async () => {
    mountFormThread([formMessage({ state: "Rejected", canReadValues: true, errorCode: "Forms.Record.RowsInvalid" })]);
    expect(await screen.findByText("No pudimos guardar la respuesta. Hay un ítem incompleto o la cantidad de ítems no es válida.")).toBeVisible();
  });

  it("muestra la descarga de la respuesta y cuántos archivos espera el equipo autorizado", async () => {
    const { container } = mountFormThread([formMessage({
      formName: "Visita a cliente", state: "Receiving", canReadValues: true, fileCount: 3,
    })]);

    const label = await screen.findByText("Tomás Acosta envió el formulario con 3 archivos. Los estamos bajando de WhatsApp y guardando…");
    expect(label.closest('[role="status"]')).toBeVisible();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("muestra los reintentos de descarga recibidos del back sin ofrecer volver a mandar", async () => {
    mountFormThread([formMessage({
      formName: "Visita a cliente", state: "Receiving", canReadValues: true, fileCount: 3, retrying: true,
    })], { onResendForm: vi.fn() });

    expect(await screen.findByText("Seguimos intentando bajar los archivos de WhatsApp. No hace falta hacer nada.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Mandar de nuevo" })).not.toBeInTheDocument();
  });

  it.each([
    ["Forms.Record.FileDownloadFailed", "Fotos de la visita", "No pudimos bajar «Fotos de la visita» de WhatsApp."],
    ["Forms.Record.FileRejected", "Remito firmado", "El archivo de «Remito firmado» no es un PDF, Excel, Word ni imagen válido."],
  ])("explica el rechazo %s y permite volver a mandar el formulario", async (errorCode, field, reason) => {
    const resend = vi.fn();
    const { user } = mountFormThread([formMessage({
      state: "Rejected", canReadValues: true, errorCode, errorFieldLabel: field,
    })], { phone: true, onResendForm: resend });

    expect(await screen.findByText(`${reason} No se guardó la respuesta.`)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Mandar de nuevo" }));
    expect(resend).toHaveBeenCalledOnce();
  });

  it("agrupa archivos por pregunta, abre todas las fotos y cierra si el servidor quita el permiso", async () => {
    const requested = vi.fn();
    server.use(http.get("/api/organization/forms/f-1/records/r-1/files/:fileId/content", ({ params }) => {
      requested(params.fileId);
      return HttpResponse.json({ code: "Auth.Forbidden" }, { status: 403 });
    }));
    const { container, user } = mountFormThread([formMessage(fileAnswer)], { phone: true });

    const more = await screen.findByRole("button", { name: "Ver las 5 fotos" });
    expect(more).toHaveTextContent("+1");
    expect(screen.getByRole("button", { name: "Ver la foto 4 de 5" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Ver la foto 5 de 5" })).not.toBeInTheDocument();
    expect(screen.getByText("Fotos de la visita")).toBeVisible();
    expect(screen.getByText("Remito firmado")).toBeVisible();
    const download = screen.getByRole("button", { name: "Descargar remito-0810.pdf" });
    expect(download).toHaveTextContent("remito-0810.pdf");
    expect(download).toHaveClass("max-w-full", "whitespace-normal");
    expect(requested).not.toHaveBeenCalled();
    expect(await axe(container)).toHaveNoViolations();

    await user.click(more);
    await waitFor(() => expect(requested).toHaveBeenCalledWith("photo-1"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(more).toHaveFocus();
  });

  it("omite los archivos de una respuesta tanto sin permiso como en Personal", async () => {
    const unauthorized = mountFormThread([formMessage({ ...fileAnswer, canReadValues: false })]);
    expect(await screen.findByText("No tenés permiso para ver las respuestas de este formulario.")).toBeVisible();
    expect(screen.queryByText("remito-0810.pdf")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ver las 5 fotos" })).not.toBeInTheDocument();
    unauthorized.unmount();

    mountFormThread([formMessage({
      ...fileAnswer,
      values: [{ fieldId: "doc", label: "Remito firmado", type: "Document", value: "remito-0810.pdf" }],
    })], { perspective: { kind: "person", organizationName: "La organización" } });
    expect(await screen.findByText("Tu respuesta")).toBeVisible();
    expect(screen.queryByText("remito-0810.pdf")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ver las 5 fotos" })).not.toBeInTheDocument();
  });

  it("cuenta fotos y documentos en todas las respuestas de la hoja móvil y deja el PNG de Documento como descarga", async () => {
    const { user } = mountFormThread([formMessage({
      ...fileAnswer,
      formName: "Visita a cliente",
      values: [...Array.from({ length: 5 }, (_, index) => ({
        fieldId: `text-${index}`, label: `Pregunta ${index + 1}`, type: "ShortText" as const, value: `Respuesta ${index + 1}`,
      })), ...fileAnswer.values ?? []],
      files: [...fileAnswer.files ?? [], {
        id: "document-image", fieldId: "doc", name: "remito-foto.png", kind: "Image", mediaType: "image/png", size: 1200, hasThumbnail: false,
      }],
    })], { phone: true });
    server.use(http.get("/api/organization/forms/f-1/records/r-1/files/photo-1/content", () => new HttpResponse("foto")));
    await user.click(await screen.findByRole("button", { name: "Ver las 7 respuestas" }));
    const sheet = screen.getByRole("dialog", { name: "Visita a cliente" });
    expect(within(sheet).getByText("Respuesta 5")).toBeVisible();
    expect(within(sheet).getByRole("button", { name: "Descargar remito-0810.pdf" })).toBeVisible();
    expect(within(sheet).getByRole("button", { name: "Descargar remito-foto.png" })).toBeVisible();
    await user.click(within(sheet).getByRole("button", { name: "Ver la foto 1 de 5" }));
    const viewer = await screen.findByRole("dialog", { name: "Fotos de la visita" });
    expect(sheet).not.toBeInTheDocument();
    expect(within(viewer).getAllByRole("term").map((term) => term.textContent)).toContain("Fecha del mensaje");
    expect(within(viewer).getByText("27/09/2026, 10:31")).toHaveAttribute("datetime", "2026-09-27T13:31:00Z");
    expect(within(viewer).queryByText("Fecha de respuesta")).not.toBeInTheDocument();
    await user.click(within(viewer).getByRole("button", { name: "Cerrar" }));
    const restored = await screen.findByRole("dialog", { name: "Visita a cliente" });
    await waitFor(() => expect(within(restored).getByRole("button", { name: "Ver la foto 1 de 5" })).toHaveFocus());
  });

  it("dibuja el envío en cola, leído, vencido sin respuesta y fallido con motivo sin reintento", async () => {
    const { container } = mountFormThread([
      formMessage(
        { sessionId: "s-1", formName: "Visita a cliente", versionNumber: 3, state: "Waiting", canReadValues: true },
        { id: "m-1", status: "Pending" },
      ),
      formMessage(
        { sessionId: "s-2", formName: "Visita a cliente", versionNumber: 3, state: "Answered", canReadValues: true },
        { id: "m-2", status: "Read" },
      ),
      formMessage(
        { sessionId: "s-3", formName: "Visita a cliente", versionNumber: 3, state: "Unanswered", canReadValues: true },
        { id: "m-3", status: "Read" },
      ),
      formMessage(
        { sessionId: "s-4", formName: "Visita a cliente", versionNumber: 3, state: "Waiting", canReadValues: true },
        { id: "m-4", status: "Failed", failureReason: "WhatsApp no pudo entregarlo a ese número." },
      ),
    ]);

    const cards = await screen.findAllByRole("group", { name: "Formulario: Visita a cliente" });
    expect(cards).toHaveLength(4);
    expect(within(cards[0]!).getByText("Versión")).toBeVisible();
    expect(within(cards[0]!).getByText("3")).toBeVisible();
    expect(within(cards[0]!).getByText("Abrir formulario")).toBeVisible();
    expect(screen.getByText(/En cola · 10:31/)).toBeVisible();
    expect(screen.getByText(/Lucía Fernández · 10:31 · Leído/)).toBeVisible();
    expect(screen.getByText(/Lucía Fernández · 10:31 · Venció sin respuesta/)).toBeVisible();
    expect(screen.getByText("No se pudo mandar")).toBeVisible();
    expect(screen.getByText("WhatsApp no pudo entregarlo a ese número.")).toBeVisible();
    expect(screen.queryByRole("button", { name: /reintentar/i })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("muestra «Sin confirmar» con su revisión sin reenviar, y quién y cuándo cuando ya fue revisado (240, 0066)", async () => {
    const onReview = vi.fn();
    const unreviewed = formMessage(
      { sessionId: "s-u1", formName: "Visita a cliente", versionNumber: 3, state: "Waiting", canReadValues: true },
      { id: "m-u1", status: "Uncertain" },
    );
    const reviewed = formMessage(
      { sessionId: "s-u2", formName: "Control de vehículo", versionNumber: 1, state: "Waiting", canReadValues: true },
      { id: "m-u2", status: "Uncertain", reviewedByName: "Ana Gómez", reviewedAtUtc: "2026-11-19T17:35:00Z" },
    );
    const { container, user } = mountFormThread([unreviewed, reviewed], {
      review: { onReview, pendingId: null },
    });

    expect(await screen.findAllByText("Sin confirmar")).toHaveLength(2);
    expect(screen.getByText("Lo revisó Ana Gómez · 19/11/2026, 14:35")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Marcar como revisado" }));
    expect(onReview).toHaveBeenCalledTimes(1);
    expect(onReview).toHaveBeenCalledWith(unreviewed);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("muestra las primeras 3 respuestas, despliega todas con «elegir varias», «Sin respuesta» y renglones propios de catálogo (263 y 285)", async () => {
    const saved = formMessage(
      {
        sessionId: "s-saved",
        formName: "Visita a cliente",
        state: "Saved",
        displayNumber: "VIS-000125",
        canReadValues: true,
        values: [
          { fieldId: "f1", label: "Cliente", type: "ShortText", value: "Ferretería Rosales" },
          { fieldId: "f2", label: "Fecha de la visita", type: "Date", value: "2026-09-26" },
          { fieldId: "f3", label: "¿Se concretó la venta?", type: "YesNo", value: "No" },
          { fieldId: "f4", label: "Monto estimado", type: "Number", value: "0" },
          {
            fieldId: "f5",
            label: "Motivo",
            type: "Choice",
            value: "Seguimiento",
            code: "SEG",
            catalogName: "Motivos de visita",
          },
          { fieldId: "f6", label: "Fallas", type: "MultiChoice", value: ["Frío", "Ruido"] },
          { fieldId: "f7", label: "Observaciones", type: "LongText", value: null },
          {
            fieldId: "f8",
            label: "Supervisor a cargo",
            type: "Choice",
            value: "Martín Paz",
            detail: "Delta S.A.",
            catalogName: "Supervisores",
          },
        ],
      },
      { createdAtUtc: "2026-09-27T13:44:00Z" },
    );

    const { container, user } = mountFormThread([saved]);

    expect(await screen.findByText("Respuesta del formulario")).toBeVisible();
    expect(screen.getByText("Ferretería Rosales")).toBeVisible();
    expect(screen.getByText("26/09/2026")).toBeVisible();
    expect(screen.getByText("No")).toBeVisible();
    expect(screen.queryByText("Seguimiento")).not.toBeInTheDocument();
    expect(screen.getByText("VIS-000125")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Ver las 8 respuestas" }));

    expect(screen.getByText("Seguimiento")).toBeVisible();
    expect(screen.getByText("Motivo · Código").nextElementSibling).toHaveTextContent("SEG");
    expect(screen.getByText("Motivo · Catálogo").nextElementSibling).toHaveTextContent("Motivos de visita");
    expect(screen.getByText("Frío, Ruido")).toBeVisible();
    expect(screen.getByText("Sin respuesta")).toBeVisible();
    expect(screen.getByText("Supervisor a cargo · Detalle").nextElementSibling).toHaveTextContent("Delta S.A.");
    expect(screen.getByText("Supervisor a cargo · Catálogo").nextElementSibling).toHaveTextContent("Supervisores");

    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole("button", { name: "Mostrar menos" }));
    expect(screen.queryByText("Seguimiento")).not.toBeInTheDocument();
  });

  it("la respuesta propia en «Mis mensajes» ocupa el ancho del tablero y dice «Tu respuesta» al lado del nombre (T16)", async () => {
    const saved = formMessage(
      {
        sessionId: "s-own",
        formName: "Retiro de pedido",
        state: "Saved",
        displayNumber: "RET-000018",
        canReadValues: true,
        values: [{ fieldId: "f1", label: "¿Retiraste el pedido?", type: "YesNo", value: "Sí" }],
      },
      { createdAtUtc: "2026-09-27T13:44:00Z" },
    );

    for (const phone of [false, true]) {
      const { unmount } = mountFormThread([saved], { phone, perspective: { kind: "person", organizationName: "La Clementina" } });
      const subtitle = await screen.findByText("Tu respuesta");
      const header = subtitle.parentElement!;
      // Tablero «Mis mensajes» (.r-cab): el nombre y «Tu respuesta» van juntos, sin empujar el subtítulo a la derecha.
      expect(within(header).getByText("Retiro de pedido")).not.toHaveClass("flex-1");
      // .w-m:has(.r-gl) al 72 % y .ap-m:has(.r-gl) al 88 %, no el 86 % y el 90 % de la respuesta que ve el equipo.
      expect(header.parentElement!.parentElement).toHaveClass(phone ? "w-[88%]" : "w-[72%]");
      unmount();
    }
  });

  it("en el teléfono abre la hoja con todas las respuestas y sus renglones de catálogo", async () => {
    const saved = formMessage(
      {
        sessionId: "s-phone",
        formName: "Visita a cliente",
        state: "Saved",
        displayNumber: "VIS-000125",
        canReadValues: true,
        values: [
          { fieldId: "f1", label: "Cliente", type: "ShortText", value: "Ferretería Rosales" },
          { fieldId: "f2", label: "Fecha de la visita", type: "Date", value: "26/09/2026" },
          { fieldId: "f3", label: "¿Se concretó la venta?", type: "YesNo", value: "No" },
          { fieldId: "f4", label: "Motivo", type: "Choice", value: "Seguimiento", code: "SEG", catalogName: "Motivos de visita" },
        ],
      },
      { createdAtUtc: "2026-09-27T13:44:00Z" },
    );

    const { container, user } = mountFormThread([saved], { phone: true, contactName: "Tomás Acosta" });

    await user.click(await screen.findByRole("button", { name: "Ver las 4 respuestas" }));
    const dialog = await screen.findByRole("dialog", { name: "Visita a cliente" });
    expect(within(dialog).getByText("VIS-000125 · Tomás Acosta · 27/09/2026, 10:44")).toBeVisible();
    expect(within(dialog).getByText("Motivo · Código").nextElementSibling).toHaveTextContent("SEG");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("cubre sin permiso para ver valores, guardando, no reconocida, no guardada, tardía, mensaje ya no disponible y opción dada de baja con «Mandar de nuevo»", async () => {
    const onResendForm = vi.fn();
    const { container, user } = mountFormThread(
      [
        formMessage(
          {
            sessionId: "s-no-perm",
            formName: "Visita a cliente",
            state: "Saved",
            displayNumber: "VIS-000123",
            canReadValues: false,
            values: null,
          },
          { id: "m-no-perm" },
        ),
        formMessage(
          { sessionId: "s-saving", formName: "Visita a cliente", state: "Saving", canReadValues: false },
          { id: "m-saving" },
        ),
        formMessage(
          { sessionId: null, formName: null, state: "Unrecognized", canReadValues: false },
          { id: "m-unrec" },
        ),
        formMessage(
          { sessionId: "s-rej", formName: "Control de vehículo", state: "Rejected", errorCode: "Forms.Record.InvalidResponse", canReadValues: false },
          { id: "m-rej" },
        ),
        formMessage(
          { sessionId: "s-late", formName: "Entrega de pedido", state: "Late", errorCode: "WhatsApp.Flow.SessionExpired", canReadValues: false },
          { id: "m-late" },
        ),
        formMessage(
          {
            sessionId: "s-missing",
            formName: "Visita a cliente",
            state: "Saved",
            errorCode: "WhatsApp.Message.Unavailable",
            displayNumber: "VIS-000129",
            canReadValues: true,
            values: [{ fieldId: "f1", label: "Cliente", type: "ShortText", value: "Taller Sur" }],
          },
          { id: "m-missing" },
        ),
        formMessage(
          {
            sessionId: "s-opt",
            formName: "Visita a cliente",
            state: "Rejected",
            errorCode: "Forms.Record.OptionWithdrawn",
            errorFieldLabel: "Motivo",
            canReadValues: false,
          },
          { id: "m-opt" },
        ),
      ],
      { onResendForm },
    );

    expect(await screen.findByText("No tenés permiso para ver las respuestas de este formulario.")).toBeVisible();
    expect(screen.getByText("VIS-000123")).toBeVisible();
    expect(screen.getByText("Llegó una respuesta de formulario. La estamos guardando…")).toBeVisible();
    expect(screen.getByText("Llegó una respuesta de formulario que no pudimos relacionar con un envío. No se guardó.")).toBeVisible();
    expect(screen.getByText("No pudimos guardar la respuesta del formulario. Podés escribirle o mandárselo de nuevo.")).toBeVisible();
    expect(screen.getByText("La respuesta del formulario llegó vencida y no se guardó.")).toBeVisible();
    expect(screen.getByText("El mensaje de WhatsApp ya no está disponible. La respuesta sigue guardada.")).toBeVisible();
    expect(screen.getByText("Motivo: una opción se dio de baja. No se guardó la respuesta.")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Mandar de nuevo" }));
    expect(onResendForm).toHaveBeenCalledTimes(1);
    expect(await axe(container)).toHaveNoViolations();
  });
});
