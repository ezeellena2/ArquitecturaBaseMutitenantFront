import { screen } from "@testing-library/react";
import type { TFunction } from "i18next";
import { beforeAll, describe, expect, it } from "vitest";
import type { OrganizationUserResponse } from "@/shared/api/types";
import { configureI18n } from "@/shared/i18n";
import { referenceDataFixture } from "@/test/mocks/handlers";
import { renderWithProviders } from "@/test/utils/renderWithProviders";
import { userDetails, userSortColumns } from "./columns";

beforeAll(async () => { await configureI18n(referenceDataFixture().cultures); });

const t = ((key: string) => key) as unknown as TFunction;
const user = (patch: Partial<OrganizationUserResponse>) => ({ memberId: "member-1", userId: null, displayName: "", email: null, phone: null,
  state: "Invited", hasManagedEmail: false, roles: [], companies: [], ...patch }) as unknown as OrganizationUserResponse;
describe("Consulta breve de Usuarios", () => {
  it("la invitación por teléfono usa su canal sin mostrar un correo ficticio", () => {
    const fields = userDetails(user({ phone: "+5491155558812", state: "Invited" }), t);
    expect(fields.find((item) => item.key === "phone")?.label).toBe("common:invitationDelivery.box.phone");
    expect(fields.some((item) => item.key === "expires")).toBe(true);
  });

  it("el correo queda disponible en el detalle y se puede seguir ordenando por él", () => {
    const fields = userDetails(user({ email: "lucia.fernandez@delta.ejemplo.com", displayName: "Lucía Fernández", state: "Active" }), t);
    renderWithProviders(<p>{fields.find((item) => item.key === "email")?.value}</p>);
    expect(screen.getByText("lucia.fernandez@delta.ejemplo.com")).toBeVisible();
    expect(userSortColumns(t).map((field) => field.id)).toEqual(["displayName", "email", "state", "invitationDelivery", "invitationExpiresAtUtc"]);
  });
});
