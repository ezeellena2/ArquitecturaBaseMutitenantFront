import { createContext, useContext } from "react";
import type { Brand } from "@/shared/lib/brand";

export const BrandContext = createContext<{ brand: Brand | null; select: (brand: Brand) => void } | null>(null);

export function useBrand() {
  return useContext(BrandContext)?.brand ?? null;
}
