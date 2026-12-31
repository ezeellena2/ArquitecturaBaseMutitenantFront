/** Una dirección por destino, tanto para el menú como para volver desde el pedido. */
export const helpdeskPath = "/org/soporte";
export const noticePreferencesPath = "/org/avisos/preferencias";
export const newRequestPath = helpdeskPath + "/nuevo";
export const requestRoute = helpdeskPath + "/:id";
export const requestPath = (id: string) => helpdeskPath + "/" + encodeURIComponent(id);
export const platformHelpdeskPath = "/plataforma/soporte";
export const platformRequestRoute = platformHelpdeskPath + "/:id";
export const platformRequestPath = (id: string) => platformHelpdeskPath + "/" + encodeURIComponent(id);
export const platformHelpdeskSettingsPath = "/plataforma/configuracion/soporte";
