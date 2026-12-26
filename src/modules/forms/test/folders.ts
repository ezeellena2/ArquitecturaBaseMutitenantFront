import { http, HttpResponse } from "msw";
import { server } from "@/test/mocks/server";
import type { FormFolderOptionRow } from "../api/types";

// Un servidor simulado que pagina, busca y trae carpetas por id como el de verdad: prueba lo que no entra en la primera página.
export const folderRow = (id: string, name: string, extra: Partial<FormFolderOptionRow> = {}): FormFolderOptionRow =>
  ({ id, name, icon: "📁", parentFolderId: null, parentName: null, systemKey: null, ...extra });

/** «Ventas» y su subcarpeta «Visitas» quedan después de doce carpetas: afuera de la primera página de un selector. */
export const manyFolders: readonly FormFolderOptionRow[] = [
  ...Array.from({ length: 12 }, (_, index) => folderRow(`f-area-${index + 1}`, `Área ${String(index + 1).padStart(2, "0")}`)),
  folderRow("f-ventas", "Ventas", { icon: "💼" }),
  folderRow("f-visitas", "Visitas", { icon: "🧭", parentFolderId: "f-ventas", parentName: "Ventas" }),
];

/** `GET /folders/options` con sus páginas, la búsqueda e `ids`. Devuelve los pedidos que recibió. */
export function serveFolderOptions(folders: readonly FormFolderOptionRow[] = manyFolders): URL[] {
  const reads: URL[] = [];
  server.use(http.get("/api/organization/forms/folders/options", ({ request }) => {
    const url = new URL(request.url);
    reads.push(url);
    const ids = url.searchParams.getAll("ids");
    const search = url.searchParams.get("search")?.toLowerCase() ?? "";
    const page = Number(url.searchParams.get("page") ?? 1);
    const pageSize = Number(url.searchParams.get("pageSize") ?? 10);
    const found = folders.filter((folder) => (ids.length === 0 || ids.includes(folder.id)) && folder.name.toLowerCase().includes(search));
    return HttpResponse.json({
      items: found.slice((page - 1) * pageSize, page * pageSize), page, pageSize, totalCount: found.length,
      totalPages: Math.ceil(found.length / pageSize), hasPrevious: page > 1, hasNext: page * pageSize < found.length,
    });
  }));
  return reads;
}
