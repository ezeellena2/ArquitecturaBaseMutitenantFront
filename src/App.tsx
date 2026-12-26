import { RouterProvider } from "react-router";
import { router } from "@/app/router";

/** Monta las rutas del dominio que se abrió: el principal o el subdominio de una organización. */
export function App() {
  return <RouterProvider router={router} />;
}
