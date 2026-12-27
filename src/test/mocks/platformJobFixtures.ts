/// Datos de lectura para probar los dos paneles con corridas, demoras y mensajes de otra versión.
import type {
  JobExecutionResponse, ScheduledJobResponse, ScheduledJobRunResponse, ScheduledJobsResponse, StuckWorkResponse,
  TechnicalWorkResponse, WorkFunctionResponse, WorkState,
} from "@/shared/api/types";

const observedAtUtc = "2026-12-26T12:40:00Z";
const lastCompletedAtUtc = "2026-12-25T03:35:09Z";
const noAction = "Nada por ahora.";
const callSupport = "Avisale a quien mantiene el servicio.";
const retry = "Nada por ahora. A la próxima vuelve a probar. Si mañana sigue igual, avisale a quien mantiene el servicio.";

function execution(number: number, outcome: WorkState, fields: Partial<JobExecutionResponse> = {}): JobExecutionResponse {
  return {
    number, outcome, startedAtUtc: "2026-12-26T03:35:00Z", finishedAtUtc: "2026-12-26T03:35:09Z",
    reason: null, reasonText: null, failedScopes: null, failedScopesLimitReached: false, affected: null, unit: null,
    hasPendingWork: false, limitReached: false,
    ...fields,
  };
}

const failedFiles = execution(485, "failed", {
  startedAtUtc: "2026-12-26T09:30:00Z", finishedAtUtc: "2026-12-26T09:31:00Z",
  reason: "interrupted", reasonText: "Se cortó la corrida.",
});
const partialCounters = execution(481, "partial", {
  reason: "scopesFailed", reasonText: "Falló una organización.", failedScopes: 1,
  affected: 1000, limitReached: true, unit: "contadores",
});
const keyMismatch = execution(487, "skipped", {
  startedAtUtc: "2026-12-26T12:15:00Z", finishedAtUtc: "2026-12-26T12:15:04Z",
  reason: "keyRingMismatch", reasonText: "Las claves de esta copia no coinciden.", affected: 3, unit: "cuentas",
});
const inProgress = execution(488, "running", { startedAtUtc: "2026-12-26T12:35:00Z", finishedAtUtc: null });

const daily = {
  schedule: { kind: "daily", timeOfDay: "03:35:00", minuteOfHour: null, intervalMinutes: null, timeZoneId: "UTC" },
  nextRunAtUtc: "2026-12-27T03:35:00Z", lastCompletedAtUtc, failuresLast30Days: 0,
  editable: false, notEditableReason: "Todavía no se puede cambiar desde acá.",
} as const;

const files: ScheduledJobResponse = {
  ...daily, id: "files.safety-net", purpose: "Borra los archivos que alguien empezó a subir y no terminó.", name: "Limpieza de cargas sin confirmar",
  function: { key: "files", name: "Archivos" }, state: "failed", needsAttention: true, lastRun: failedFiles,
  schedule: { ...daily.schedule, kind: "custom", timeOfDay: null }, nextRunAtUtc: "2026-12-26T15:30:00Z",
  meanwhile: "Nadie lo nota. Ocupan lugar.", nextStep: callSupport, failuresLast30Days: 1,
};
const counters: ScheduledJobResponse = {
  ...daily, id: "rate-limit.counter-cleanup", purpose: "Borra los contadores que ya no cuentan.", name: "Limpieza de límites de uso",
  function: { key: "limits", name: "Límites de uso" }, state: "partial", needsAttention: true, lastRun: partialCounters,
  meanwhile: "Nadie lo nota. Los límites siguen andando.", nextStep: retry, failuresLast30Days: 2,
};
const templates: ScheduledJobResponse = {
  ...daily, id: "whatsapp.template-sync", purpose: "Compara nuestras plantillas con las de Meta.", name: "Revisión de plantillas de WhatsApp",
  function: { key: "whatsapp.templates", name: "Plantillas de WhatsApp" }, state: "skipped", needsAttention: true,
  schedule: { ...daily.schedule, kind: "hourly", timeOfDay: null, minuteOfHour: 15 }, nextRunAtUtc: "2026-12-26T13:15:00Z",
  lastRun: keyMismatch, lastCompletedAtUtc: "2026-12-25T09:15:03Z",
  meanwhile: "Una plantilla que Meta cambió se ve como antes.", nextStep: callSupport, failuresLast30Days: 1,
};
const invitations: ScheduledJobResponse = {
  ...daily, id: "invitations.retention", purpose: "Borra las invitaciones cerradas o vencidas que pasaron el plazo de Configuración.", name: "Limpieza de invitaciones",
  function: { key: "invitations", name: "Invitaciones" }, state: "running", needsAttention: false, lastRun: inProgress,
  schedule: { ...daily.schedule, kind: "interval", intervalMinutes: 15, timeOfDay: null },
  nextRunAtUtc: "2026-12-26T12:50:00Z", meanwhile: "Quien nunca aceptó sigue figurando en Usuarios.", nextStep: noAction,
};
const outbox: ScheduledJobResponse = {
  ...daily, id: "messaging.outbox-retention", purpose: "Borra los correos y mensajes 30 días después de terminados.", name: "Limpieza de envíos viejos",
  function: { key: "deliveries", name: "Correos y mensajes" }, state: "completed", needsAttention: false,
  lastRun: execution(480, "completed", { affected: 23, unit: "envíos" }), lastCompletedAtUtc: "2026-12-26T03:35:09Z",
  meanwhile: "Nadie lo nota. Ocupan lugar.", nextStep: noAction,
};

export const scheduledJobsFixture: ScheduledJobsResponse = {
  observedAtUtc, attention: 4, firstPriority: 20,
  jobs: [
    files,
    { ...daily, id: "identity.retention", purpose: "Borra códigos, ingresos y sesiones vencidos.", name: "Limpieza de códigos y sesiones",
      function: { key: "accounts", name: "Cuentas y bajas" }, state: "late", needsAttention: true,
      lastRun: execution(469, "completed", { startedAtUtc: "2026-12-25T03:35:00Z", finishedAtUtc: lastCompletedAtUtc }),
      meanwhile: "Un código vencido no sirve igual.", nextStep: callSupport },
    counters, templates,
    { ...daily, id: "notifications.read-cleanup", purpose: "Olvida qué avisos se abrieron hace más de 90 días.", name: "Limpieza de avisos leídos",
      function: { key: "notifications", name: "Avisos de la campana" }, state: "noData", needsAttention: false,
      lastRun: null, lastExecutionAtUtc: "2026-12-26T01:05:00Z", lastCompletedAtUtc: null, schedule: { ...daily.schedule, timeOfDay: "01:05:00" },
      nextRunAtUtc: "2026-12-27T01:05:00Z", meanwhile: "Un aviso muy viejo puede volver a verse sin leer.", nextStep: noAction },
    outbox, invitations,
  ],
};

export const healthyJobsFixture: ScheduledJobsResponse = {
  observedAtUtc, attention: 0, firstPriority: null,
  jobs: scheduledJobsFixture.jobs.map(job => job.needsAttention ? {
    ...job, state: "completed", needsAttention: false, nextStep: noAction, failuresLast30Days: 0,
    lastRun: execution(job.lastRun?.number ?? 1, "completed"), lastCompletedAtUtc: "2026-12-26T03:35:09Z",
  } : job),
};

function run(job: ScheduledJobResponse, value: JobExecutionResponse): ScheduledJobRunResponse {
  return { jobId: job.id, jobName: job.name, origin: "scheduled", ...value };
}

function lastRuns(jobs: ScheduledJobsResponse) {
  return jobs.jobs.flatMap(job => job.lastRun ? [run(job, job.lastRun)] : []);
}

export const healthyRunsFixture = lastRuns(healthyJobsFixture);
export const scheduledRunsFixture: ScheduledJobRunResponse[] = [
  ...lastRuns(scheduledJobsFixture),
  // El intento superpuesto queda en el historial sin tapar la corrida que sigue en curso.
  run(invitations, execution(489, "skipped", {
    startedAtUtc: "2026-12-26T12:36:00Z", finishedAtUtc: "2026-12-26T12:36:00Z",
    reason: "alreadyRunning", reasonText: "La corrida anterior sigue en curso.",
  })),
  run(templates, execution(486, "skipped", {
    startedAtUtc: "2026-12-26T11:15:00Z", finishedAtUtc: "2026-12-26T11:15:02Z",
    reason: "processingDisabled", reasonText: "El proceso de WhatsApp está apagado en esta copia.", affected: 0, unit: "cuentas",
  })),
  run(templates, execution(484, "partial", {
    startedAtUtc: "2026-12-26T09:15:00Z", finishedAtUtc: "2026-12-26T09:15:03Z", reason: "handOverFailed",
    reasonText: "Una cuenta no se pudo pasar a la cola.", failedScopes: 1, affected: 2, unit: "cuentas",
  })),
  ...Array.from({ length: 10 }, (_, index) => {
    const hour = String(9 - index).padStart(2, "0");
    return run(templates, execution(479 - index, "completed", {
      startedAtUtc: "2026-12-25T" + hour + ":15:00Z", finishedAtUtc: "2026-12-25T" + hour + ":15:03Z",
    }));
  }),
].sort((a, b) => b.number - a.number);

const sinceUtc = "2026-12-26T09:30:00Z";

function backlog(row: Omit<WorkFunctionResponse, "breakdown">): WorkFunctionResponse {
  const { state, items, limitReached, sinceUtc } = row;
  return { ...row, breakdown: items ? [{ state, items, limitReached, sinceUtc }] : [] };
}

const waiting = {
  measurement: "Revisamos los pedidos en cola. No comprobamos el resultado final de cada uno.",
  needsAttention: true, noticed: true, sinceUtc, limitReached: false,
  people: null, peopleLimitReached: false, organizations: null, organizationsLimitReached: false, jobs: [] };
export const stuckWorkFixture: StuckWorkResponse = {
  observedAtUtc, attention: 3, firstPriority: -90, older: 1, limitReached: false,
  functions: [
    backlog({ ...waiting, key: "whatsapp.broadcasts", name: "Difusiones", includes: "Promociones y envíos a muchos",
      measurement: "Revisamos la cola y las difusiones en pausa que pueden continuar. Excluimos las organizaciones suspendidas o con WhatsApp apagado.",
      state: "review", items: 1, unit: "difusión", organizations: 1, people: 3,
      meanwhile: "3 personas no recibieron la difusión.", nextStep: "Revisá el resultado antes de volver a enviarla." }),
    backlog({ ...waiting, ...outbox.function, includes: "Códigos, invitaciones y avisos", state: "late",
      measurement: "Revisamos la cola, los envíos que esperan hace más de diez minutos y los que vencieron sin salir en las últimas 24 horas.",
      items: 1000, limitReached: true, organizations: 1000, organizationsLimitReached: true, unit: "envíos", jobs: [{ id: outbox.id, name: outbox.name }],
      meanwhile: "Hay gente que no recibe códigos ni avisos.", nextStep: "Avisale ya a quien mantiene el servicio." }),
    backlog({ ...waiting, ...files.function, includes: "Fotos, audios y documentos que ya no se usan", state: "failed",
      measurement: "Revisamos la cola y los archivos liberados hace más de una hora que siguen guardados.",
      items: 2, unit: "archivos", organizations: 1, noticed: false, jobs: [{ id: files.id, name: files.name }],
      meanwhile: "Siguen ocupando lugar. No los ve nadie.", nextStep: callSupport }),
    backlog({ ...waiting, key: "other", name: "Otros", includes: "Pedidos de otra versión o de una función que ya no está instalada", state: "retrying",
      measurement: "Contamos pedidos de la cola que esta versión no reconoce.",
      sinceUtc: "2026-12-26T12:37:00Z", items: 1, unit: "pedido", needsAttention: false, noticed: false,
      meanwhile: "Se está reintentando el pedido.", nextStep: noAction }),
    backlog({ ...waiting, key: "assistant.budget", name: "Avisos del tope de IA", includes: "Avisos del consumo del mes",
      measurement: "Revisamos la cola y los avisos vigentes de este mes que todavía no se encolaron en organizaciones activas con el Asistente habilitado.",
      state: "upToDate", items: 0, unit: "avisos", needsAttention: false, sinceUtc: null,
      meanwhile: "No hay pedidos demorados.", nextStep: noAction }),
    backlog({ ...waiting, key: "accounts", name: "Cuentas y bajas", includes: "Recuperar el acceso y borrar una cuenta",
      state: "upToDate", items: 0, jobs: [{ id: "identity.retention", name: "Limpieza de códigos y sesiones" }],
      unit: "pedidos", needsAttention: false, sinceUtc: null, meanwhile: "No hay pedidos demorados.", nextStep: noAction }),
    backlog({ ...waiting, key: "invitations", name: "Invitaciones", includes: "El vencimiento de las invitaciones",
      state: "upToDate", items: 0, jobs: [{ id: "invitations.retention", name: "Limpieza de invitaciones" }],
      unit: "pedidos", needsAttention: false, noticed: false, sinceUtc: null, meanwhile: "No hay pedidos demorados.", nextStep: noAction }),
    backlog({ ...waiting, ...templates.function, includes: "Los cambios que hace Meta", state: "upToDate", items: 0,
      jobs: [{ id: templates.id, name: templates.name }], unit: "pedidos", needsAttention: false,
      noticed: false, sinceUtc: null, meanwhile: "No hay pedidos demorados.", nextStep: noAction }),
  ],
};

export const upToDateWorkFixture: StuckWorkResponse = {
  ...stuckWorkFixture, attention: 0, firstPriority: null, older: 0,
  functions: stuckWorkFixture.functions.filter(row => row.key !== "other").map(row => ({
    ...row, state: "upToDate", unit: row.key === "whatsapp.broadcasts" ? "difusiones" : row.unit, needsAttention: false, items: 0, sinceUtc: null, limitReached: false,
    organizations: null, people: null, breakdown: [], meanwhile: "No hay pedidos demorados.", nextStep: noAction,
  })),
};

export const technicalWorkFixture: TechnicalWorkResponse = {
  observedAtUtc, version: "1.2.3", startedAtUtc: "2026-12-26T01:00:00Z", publisherConnected: true,
  older: 1, limitReached: false,
  queues: [
    { queue: "files", enabled: true, listening: false },
    { queue: "outbox", enabled: true, listening: true },
    { queue: "work", enabled: false, listening: false },
  ],
  messages: [
    { contract: "files.delete-stored-files", queue: "files", functionName: "Archivos", state: "failed", items: 2, sinceUtc, limitReached: false },
    { contract: "legacy.job", queue: "work", functionName: "Otros", state: "retrying", items: 1, sinceUtc: "2026-12-26T12:37:00Z", limitReached: false },
  ],
};
