import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createMemoryRouter, RouterProvider } from "react-router";
import type { AuthContextProps } from "react-oidc-context";
import { AppProviders } from "@/app/providers";
import { routes, routesForHost } from "@/app/routes";
import { createQueryClient } from "@/shared/api/queryClient";
import { publicSiteHost } from "@/tenancy/publicSite";
import { PublicSiteHostContext } from "@/tenancy/usePublicSite";
import { fixtureAuth } from "./mocks/authContext";
import { currentUsers, type CurrentUserFixture } from "./mocks/currentUsers";
import "@fontsource-variable/inter";
import "@/index.css";

// Sólo entrada visual de tests: los componentes y providers son los del producto.
const params = new URLSearchParams(globalThis.location.search);
const fixture = params.get("as") ?? "anonymous";
if (fixture !== "anonymous" && !(fixture in currentUsers)) throw new Error("Fixture E8 desconocido");
const route = params.get("route") ?? "/login";
if (!route.startsWith("/") || route.startsWith("//")) throw new Error("Ruta visual inválida");
// La página publicada de una organización vive en su subdominio: `site` la muestra sin cambiar el origen.
const site = params.get("site");
const host = site ? publicSiteHost(site) : undefined;
const anonymous = {
  isAuthenticated: false, isLoading: false, user: undefined,
  signinSilent: async () => null, signinRedirect: async () => {}, signoutRedirect: async () => {}, removeUser: async () => {},
} as unknown as AuthContextProps;
const authContext = fixture === "anonymous" ? anonymous : { ...fixtureAuth(fixture as CurrentUserFixture), removeUser: async () => {} };
const router = createMemoryRouter(host ? routesForHost(host) : routes, { initialEntries: [route] });
const root = document.getElementById("root");
if (!root) throw new Error("Falta raíz visual");
createRoot(root).render(<StrictMode><PublicSiteHostContext.Provider value={host}><AppProviders client={createQueryClient()} authContext={authContext}><RouterProvider router={router} /></AppProviders></PublicSiteHostContext.Provider></StrictMode>);
