// La configuración de Vitest para Stryker (stryker.config.json): sin los dos proyectos, porque con ellos no respeta `dir` y
// corre toda la app en lugar de src/shared/lib.
import configuracion from "../vite.config.ts";

export default (entorno) => {
  const { test, ...resto } = configuracion(entorno);
  const { projects: _projects, ...comun } = test;
  return { ...resto, test: { ...comun, environment: "jsdom", setupFiles: "./src/test/setup.ts" } };
};
