/** Los seis colores se editan juntos. Un valor ausente en una lectura es automático y un campo omitido en la propuesta queda intacto. */
import { z } from "zod";
import type { OrganizationBrandResponse } from "@/shared/api/types";
import type { AssistantProposalValues } from "@/shared/assistant-actions";
import { brandFontDefinition, brandFontKeys, resolveBrandFont } from "@/shared/brand/fonts";
import { readColorCode } from "@/shared/format/colorCode";

export const basics = ["primary", "menu", "menuAccent"] as const;
export const extras = ["topBar", "header", "alternateRow"] as const;
export const pieces = [...basics, ...extras];
export type Piece = typeof pieces[number];

const color = z.string().nullable();
export const brandSchema = z.object({
  colors: z.object({ primary: color, menu: color, menuAccent: color, topBar: color, header: color, alternateRow: color }),
  font: z.enum(brandFontKeys),
});
export type BrandValues = z.infer<typeof brandSchema>;

export function brandValues({ colors, font }: Pick<OrganizationBrandResponse, "colors" | "font">): BrandValues {
  return {
    colors: {
      primary: colors.primary ?? null, menu: colors.menu ?? null, menuAccent: colors.menuAccent ?? null,
      topBar: colors.topBar ?? null, header: colors.header ?? null, alternateRow: colors.alternateRow ?? null,
    },
    font: resolveBrandFont(font),
  };
}

export function proposalBase({ colors, font }: BrandValues): AssistantProposalValues {
  return {
    fields: {
      ...Object.fromEntries(pieces.map((piece) => [piece, { value: colors[piece] ?? "auto" }])),
      font: { value: font, label: brandFontDefinition(font).label },
    },
    lists: {}, rows: {},
  };
}

export function fromProposal({ fields }: AssistantProposalValues): BrandValues | undefined {
  const colors: Partial<BrandValues["colors"]> = {};
  for (const piece of pieces) {
    const value = fields[piece]?.value;
    if (typeof value !== "string") return undefined;
    colors[piece] = value === "auto" ? null : readColorCode(value);
  }
  const parsed = brandSchema.safeParse({ colors, font: fields.font?.value });
  return parsed.success ? parsed.data : undefined;
}
