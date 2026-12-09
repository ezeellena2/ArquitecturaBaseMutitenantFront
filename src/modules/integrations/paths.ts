export const integrationSettingsPath = "/org/configuracion";
const credentialsPath = `${integrationSettingsPath}/integraciones`;
export const newCredentialPath = `${credentialsPath}/nueva`;
export const integrationDetailRoute = `${credentialsPath}/:id`;
export const integrationDetailPath = (id: string) => `${credentialsPath}/${encodeURIComponent(id)}`;
