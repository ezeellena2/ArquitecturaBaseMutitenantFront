export const integrationSettingsPath = "/org/configuracion";
export const integrationListPath = `${integrationSettingsPath}/integraciones`;
export const newCredentialPath = `${integrationListPath}/nueva`;
export const integrationConnectPath = `${integrationListPath}/conectar`;
export const integrationDetailRoute = `${integrationListPath}/:id`;
export const integrationDetailPath = (id: string) => `${integrationListPath}/${encodeURIComponent(id)}`;
