import { useState } from "react";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import type { FormEntry, FormEntryLocation, FormRecordDetailResponse } from "../../api/types";
import type { EntryValues } from "../../lib/recordForm";
import { RecordForm } from "../records/RecordForm";

const fieldId = "00000000-0000-4000-8000-000000000101";
const question = { fieldId, type: "Location", label: "Visita", required: true } satisfies FormEntry["questions"][number];
const point = { latitude: -34.603722, longitude: -58.381592, accuracyMeters: 2400 } satisfies FormEntryLocation;
const position: GeolocationPosition = { coords: {
  latitude: point.latitude, longitude: point.longitude, accuracy: point.accuracyMeters,
  altitude: null, altitudeAccuracy: null, heading: null, speed: null, toJSON: () => ({}),
}, timestamp: 0, toJSON: () => ({}) };
const originalGeolocation = Object.getOwnPropertyDescriptor(navigator, "geolocation");

function fakeLocation(value: Geolocation | undefined) {
  Object.defineProperty(navigator, "geolocation", { configurable: true, value });
}

afterEach(() => {
  if (originalGeolocation) Object.defineProperty(navigator, "geolocation", originalGeolocation);
  else Reflect.deleteProperty(navigator, "geolocation");
});

function Capture({ otherField, onValues }: { otherField?: boolean; onValues?: (values: EntryValues) => void }) {
  const [values, setValues] = useState<EntryValues>({});
  onValues?.(values);
  const questions: FormEntry["questions"] = [question];
  if (otherField) questions.push({ fieldId: "note", type: "ShortText", label: "Nota", required: false });
  return <RecordForm mode="entry" formId="form" entry={{ versionId: "v1", questions, titles: [] }}
    values={values} onChange={setValues} />;
}

describe("Ubicación al cargar una respuesta", () => {
  it("la pide solo al accionar, muestra la precisión aproximada y deja volver a pedirla o quitarla", async () => {
    const getCurrentPosition = vi.fn((success: PositionCallback) => success(position));
    fakeLocation({ getCurrentPosition, watchPosition: vi.fn(), clearWatch: vi.fn() });
    const user = userEvent.setup();
    const { container } = renderWithProviders(<Capture />);
    const request = await screen.findByRole("button", { name: "Usar mi ubicación" });
    expect(getCurrentPosition).not.toHaveBeenCalled();
    await user.click(request);
    expect(getCurrentPosition).toHaveBeenCalledWith(expect.any(Function), expect.any(Function),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 });
    expect(screen.getByText("-34.603722, -58.381592")).toBeVisible();
    expect(await screen.findByText("± 2.400 m")).toBeVisible();
    expect(screen.getByRole("button", { name: /Más información sobre Visita/ })).toBeVisible();
    expect(screen.getByRole("link", { name: "Ver en el mapa" })).toHaveAttribute("rel", "noopener noreferrer");
    await user.click(screen.getByRole("button", { name: "Volver a pedirla" }));
    expect(getCurrentPosition).toHaveBeenCalledTimes(2);
    await user.click(screen.getByRole("button", { name: "Quitar la ubicación" }));
    expect(screen.queryByRole("link", { name: "Ver en el mapa" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Usar mi ubicación" })).toHaveFocus();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("con una precisión de más de 100 km la muestra en ámbar con su aviso, pero no la manda", async () => {
    const coarse = { ...position, coords: { ...position.coords, accuracy: 150_000 } };
    fakeLocation({ getCurrentPosition: vi.fn((success: PositionCallback) => success(coarse)), watchPosition: vi.fn(), clearWatch: vi.fn() });
    const user = userEvent.setup();
    let values: EntryValues = {};
    renderWithProviders(<Capture onValues={(next) => { values = next; }} />);
    await user.click(await screen.findByRole("button", { name: "Usar mi ubicación" }));
    expect(await screen.findByText("± 150.000 m")).toBeVisible();
    expect(screen.getByRole("button", { name: /Más información sobre Visita/ })).toBeVisible();
    expect(values[fieldId]).toEqual({ latitude: point.latitude, longitude: point.longitude, accuracyMeters: undefined });
  });

  it("si el resultado tarda, preserva lo escrito y el foco del otro campo", async () => {
    const getCurrentPosition = vi.fn<(accept: PositionCallback) => void>();
    fakeLocation({ getCurrentPosition, watchPosition: vi.fn(), clearWatch: vi.fn() });
    const user = userEvent.setup();
    renderWithProviders(<Capture otherField />);
    await user.click(await screen.findByRole("button", { name: "Usar mi ubicación" }));
    expect(screen.getByRole("button", { name: "Buscando tu ubicación…" })).toBeDisabled();
    const note = screen.getByRole("textbox", { name: "Nota" });
    await user.type(note, "Llegamos al local");
    const accept = getCurrentPosition.mock.calls[0]![0];
    act(() => { accept(position); });
    expect(note).toHaveFocus();
    expect(note).toHaveValue("Llegamos al local");
    expect(screen.getByText("-34.603722, -58.381592")).toBeVisible();
  });

  it.each([[1, /No hay permiso/], [2, /No se pudo obtener/], [3, /No se pudo obtener/]] as const)(
    "explica el fallo del navegador (%s) y deja volver a intentar", async (code, message) => {
      const getCurrentPosition = vi.fn((_: PositionCallback, error: PositionErrorCallback) => error({
        code, message: "", PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3,
      }));
      fakeLocation({ getCurrentPosition, watchPosition: vi.fn(), clearWatch: vi.fn() });
      renderWithProviders(<Capture />);
      await userEvent.click(await screen.findByRole("button", { name: "Usar mi ubicación" }));
      expect(screen.getByRole("alert")).toHaveTextContent(message);
      expect(screen.getByRole("button", { name: "Usar mi ubicación" })).toBeEnabled();
    },
  );

  it("explica por qué el navegador no puede pedir la ubicación", async () => {
    fakeLocation(undefined);
    renderWithProviders(<Capture />);
    const request = await screen.findByRole("button", { name: "Usar mi ubicación" });
    expect(request).toHaveAttribute("aria-disabled", "true");
    expect(request).toHaveAccessibleDescription(/Este navegador no da la ubicación/);
  });

  it("muestra el punto sellado en el detalle, sin volver a pedir ubicación", async () => {
    const detail = {
      id: "record", questions: [question], titles: [], submittedAtUtc: "2026-12-11T12:00:00Z",
      values: { [fieldId]: { kind: "location", ...point } },
    } satisfies Pick<FormRecordDetailResponse, "id" | "questions" | "titles" | "submittedAtUtc" | "values">;
    renderWithProviders(<RecordForm detail={detail} formId="form" scopeKey="scope" />);
    expect(await screen.findByText("-34.603722, -58.381592")).toBeVisible();
    expect(screen.getByRole("link", { name: "Ver en el mapa" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Usar mi ubicación" })).not.toBeInTheDocument();
  });
});
