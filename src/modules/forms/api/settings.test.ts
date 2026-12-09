import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { server } from "@/test/mocks/server";
import {
  fetchOrganizationFormSettings,
  fetchPlatformFormSettings,
  updateOrganizationFormSettings,
  updatePlatformFormSettings,
} from "./settings";
import type { FormOrganizationSettingsResponse, FormPlatformSettingsResponse } from "./types";

const platformSettingsSchema = z.strictObject({
  maxFileMiB: z.number().int().positive(),
  version: z.number().int().nonnegative(),
}) satisfies z.ZodType<FormPlatformSettingsResponse>;
const organizationSettingsSchema = platformSettingsSchema.extend({
  platformMaxFileMiB: z.number().int().positive(),
}) satisfies z.ZodType<FormOrganizationSettingsResponse>;

describe("Configuración de archivos de Formularios (E18)", () => {
  it("separa las lecturas y envía la versión leída en cada edición", async () => {
    const organizationPath = "/api/organization/forms/settings";
    const platformPath = "/api/platform/forms/settings";
    const organization = { maxFileMiB: 10, platformMaxFileMiB: 8, version: 2 };
    const platform = { maxFileMiB: 8, version: 7 };
    const updates: unknown[] = [];
    server.use(
      http.get(organizationPath, () => HttpResponse.json(organization)),
      http.get(platformPath, () => HttpResponse.json(platform)),
      http.put(organizationPath, async ({ request }) => {
        updates.push(await request.json());
        return HttpResponse.json({ version: 3 });
      }),
      http.put(platformPath, async ({ request }) => {
        updates.push(await request.json());
        return HttpResponse.json({ version: 8 });
      }),
    );

    expect(organizationSettingsSchema.parse(await fetchOrganizationFormSettings())).toEqual(organization);
    expect(platformSettingsSchema.parse(await fetchPlatformFormSettings())).toEqual(platform);
    await expect(updateOrganizationFormSettings({ maxFileMiB: 6, version: 2 })).resolves.toEqual({ version: 3 });
    await expect(updatePlatformFormSettings({ maxFileMiB: 7, version: 7 })).resolves.toEqual({ version: 8 });
    expect(updates).toEqual([{ maxFileMiB: 6, version: 2 }, { maxFileMiB: 7, version: 7 }]);
  });
});
