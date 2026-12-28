/// Datos de lectura para probar los dos paneles con corridas, demoras y mensajes de otra versión.
import type {
  JobExecutionResponse, ScheduledJobResponse, ScheduledJobRunResponse, ScheduledJobsResponse, StuckWorkResponse,
  TechnicalWorkResponse, WorkFunctionResponse, WorkState,
} from "@/shared/api/types";

const observedAtUtc = "2026-12-26T12:40:00Z";
const lastCompletedAtUtc = "2026-12-25T03:35:09Z";
const noAction = "No tenés que hacer nada.";
const healthyWork = { meanwhile: "No encontramos demoras en lo que revisamos.", nextStep: "Por ahora no tenés que hacer nada." };
const retry = "Nada por ahora. A la próxima vuelve a probar. Si mañana sigue igual, avisale a quien mantiene el servicio.";

function execution(number: number, outcome: WorkState, fields: Partial<JobExecutionResponse> = {}): JobExecutionResponse {
  return {
    number, outcome, startedAtUtc: "2026-12-26T03:35:00Z", finishedAtUtc: "2026-12-26T03:35:09Z",
    reason: null, reasonText: null, resultText: null, failedScopes: null, failedScopesLimitReached: false, affected: null, unit: null,
    hasPendingWork: false, limitReached: false,
    ...fields,
  };
}

const failedFiles = execution(485, "failed", {
  startedAtUtc: "2026-12-26T09:30:00Z", finishedAtUtc: "2026-12-26T09:31:00Z",
  reason: "interrupted", reasonText: "La ejecución se cortó antes de terminar.",
  resultText: "La ejecución se cortó antes de terminar.",
});
const partialCounters = execution(481, "partial", {
  reason: "scopesFailed", reasonText: "No se pudo completar una parte del trabajo.", failedScopes: 1,
  resultText: "Falló en 1 organización. En las demás borró más de 1.000 contadores.",
  affected: 1000, limitReached: true, unit: "contadores",
});
const keyMismatch = execution(487, "skipped", {
  startedAtUtc: "2026-12-26T12:15:00Z", finishedAtUtc: "2026-12-26T12:15:04Z",
  reason: "keyRingMismatch", reasonText: "Las claves de esta copia no coinciden con las que usa el servicio.", affected: 3, unit: "cuentas",
  resultText: "Las claves de esta copia no coinciden con las que usa el servicio. Pasó 3 cuentas a la cola.",
});
const inProgress = execution(488, "running", { startedAtUtc: "2026-12-26T12:35:00Z", finishedAtUtc: null });

const daily = {
  schedule: { kind: "daily", timeOfDay: "03:35:00", minuteOfHour: null, intervalMinutes: null, timeZoneId: "UTC" },
  nextRunAtUtc: "2026-12-27T03:35:00Z", lastCompletedAtUtc, failuresLast30Days: 0, partialLast30Days: 0, reasonText: null,
  editable: false, notEditableReason: "Todavía no se puede cambiar desde acá.",
} as const;

const files: ScheduledJobResponse = {
  ...daily, id: "files.safety-net", purpose: "Borra los archivos que alguien empezó a subir y no terminó.", name: "Limpieza de cargas sin confirmar",
  function: { key: "files", name: "Archivos" }, state: "failed", needsAttention: true, lastRun: failedFiles,
  schedule: { ...daily.schedule, kind: "custom", timeOfDay: null }, nextRunAtUtc: "2026-12-26T15:30:00Z",
  meanwhile: "Nadie lo nota. Ocupan lugar.", nextStep: "Pasale el número de ejecución a quien mantiene el servicio para que la revise.", failuresLast30Days: 1,
};
const counters: ScheduledJobResponse = {
  ...daily, id: "rate-limit.counter-cleanup", purpose: "Borra los contadores que ya no cuentan.", name: "Limpieza de límites de uso",
  function: { key: "limits", name: "Límites de uso" }, state: "partial", needsAttention: true, lastRun: partialCounters,
  meanwhile: "Nadie lo nota. Los límites siguen andando.", nextStep: retry, partialLast30Days: 2,
};
const templates: ScheduledJobResponse = {
  ...daily, id: "whatsapp.template-sync", purpose: "Compara nuestras plantillas con las de Meta.", name: "Revisión de plantillas de WhatsApp",
  function: { key: "whatsapp.templates", name: "Plantillas de WhatsApp" }, state: "skipped", needsAttention: true,
  schedule: { ...daily.schedule, kind: "hourly", timeOfDay: null, minuteOfHour: 15 }, nextRunAtUtc: "2026-12-26T13:15:00Z",
  lastRun: keyMismatch, lastCompletedAtUtc: "2026-12-26T08:15:03Z",
  meanwhile: "Una plantilla que Meta cambió se sigue viendo como antes.", partialLast30Days: 1,
  nextStep: "Avisale a quien mantiene el servicio para que revise las claves de esta copia.",
};
const invitations: ScheduledJobResponse = {
  ...daily, id: "invitations.retention", purpose: "Borra las invitaciones cerradas o vencidas que pasaron el plazo de Configuración.", name: "Limpieza de invitaciones",
  function: { key: "invitations", name: "Invitaciones" }, state: "running", needsAttention: false, lastRun: inProgress,
  schedule: { ...daily.schedule, kind: "interval", intervalMinutes: 15, timeOfDay: null },
  nextRunAtUtc: "2026-12-26T12:50:00Z", meanwhile: "Quien nunca aceptó sigue figurando en Usuarios.", nextStep: noAction,
  notEditableReason: "Primero tiene que quedar registrado el vencimiento.",
};
const outbox: ScheduledJobResponse = {
  ...daily, id: "messaging.outbox-retention", purpose: "Borra los correos y mensajes 30 días después de terminados.", name: "Limpieza de envíos viejos",
  function: { key: "deliveries", name: "Correos y mensajes" }, state: "completed", needsAttention: false,
  lastRun: execution(480, "completed", { affected: 23, unit: "envíos", resultText: "Borró 23 envíos." }), lastCompletedAtUtc: "2026-12-26T03:35:09Z",
  meanwhile: "Nadie lo nota. Ocupan lugar.", nextStep: noAction, notEditableReason: "El plazo de conservación es fijo.",
};

export const scheduledJobsFixture: ScheduledJobsResponse = {
  observedAtUtc, attention: 4, firstPriority: 20,
  jobs: [
    files,
    { ...daily, id: "identity.retention", purpose: "Borra códigos, ingresos y sesiones vencidos. El plazo se elige en Configuración.", name: "Limpieza de códigos y sesiones",
      function: { key: "accounts", name: "Cuentas y bajas" }, state: "late", needsAttention: true,
      schedule: { ...daily.schedule, timeOfDay: "03:10:00" }, nextRunAtUtc: "2026-12-27T03:10:00Z",
      reasonText: "Tenía que correr a las 00:10 y no corrió.", lastCompletedAtUtc: "2026-12-25T03:10:09Z",
      lastRun: execution(469, "completed", { startedAtUtc: "2026-12-25T03:10:00Z", finishedAtUtc: "2026-12-25T03:10:09Z",
        resultText: "Borró 13 registros.", affected: 13, unit: "registros" }),
      meanwhile: "Nadie lo nota. Un código vencido no sirve igual.", notEditableReason: "Protege los datos de ingreso de las personas.",
      nextStep: "Avisale a quien mantiene el servicio para que revise por qué no arrancó el trabajo." },
    counters, templates,
    { ...daily, id: "notifications.read-cleanup", purpose: "Olvida qué avisos se abrieron hace más de 90 días.", name: "Limpieza de avisos leídos",
      function: { key: "notifications", name: "Avisos de la campana" }, state: "noData", needsAttention: false,
      lastRun: null, lastExecutionAtUtc: "2026-12-26T01:05:00Z", lastCompletedAtUtc: null, schedule: { ...daily.schedule, timeOfDay: "01:05:00" },
      nextRunAtUtc: "2026-12-27T01:05:00Z", meanwhile: "Nadie lo nota. Un aviso muy viejo puede volver a verse sin leer después de la limpieza.",
      nextStep: "Revisá de nuevo después de la próxima ejecución.", notEditableReason: "El plazo de conservación es fijo." },
    outbox, invitations,
  ],
};

export const healthyJobsFixture: ScheduledJobsResponse = {
  observedAtUtc, attention: 0, firstPriority: null,
  jobs: scheduledJobsFixture.jobs.map(job => job.needsAttention || job.state === "noData" ? {
    ...job, state: "completed", needsAttention: false, nextStep: noAction, failuresLast30Days: 0, partialLast30Days: 0, reasonText: null,
    lastExecutionAtUtc: "2026-12-26T03:35:00Z", lastRun: execution(job.lastRun?.number ?? 1, "completed"),
    lastCompletedAtUtc: "2026-12-26T03:35:09Z",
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
    reason: "alreadyRunning", reasonText: "La ejecución anterior todavía estaba en curso.",
    resultText: "La ejecución anterior todavía estaba en curso.",
  })),
  run(templates, execution(486, "skipped", {
    startedAtUtc: "2026-12-26T11:15:00Z", finishedAtUtc: "2026-12-26T11:15:02Z",
    reason: "processingDisabled", reasonText: "El proceso de WhatsApp está apagado en esta copia.", affected: 0, unit: "cuentas",
    resultText: "El proceso de WhatsApp está apagado en esta copia. No había cuentas para pasar a la cola.",
  })),
  run(templates, execution(484, "partial", {
    startedAtUtc: "2026-12-26T09:15:00Z", finishedAtUtc: "2026-12-26T09:15:03Z", reason: "handOverFailed",
    reasonText: "Esta copia no pudo pasar todas las cuentas pendientes a la cola.", failedScopes: 1, affected: 2, unit: "cuentas",
    resultText: "No pudo pasar 1 cuenta a la cola. Pasó 2 cuentas a la cola.",
  })),
  run(templates, execution(483, "completed", {
    startedAtUtc: "2026-12-26T08:15:00Z", finishedAtUtc: "2026-12-26T08:15:03Z",
  })),
  run(counters, execution(471, "completed", {
    startedAtUtc: "2026-12-25T03:35:00Z", finishedAtUtc: lastCompletedAtUtc,
    affected: 815, unit: "contadores", resultText: "Borró 815 contadores.",
  })),
  run(counters, {
    ...partialCounters, number: 468, startedAtUtc: "2026-12-24T03:35:00Z", finishedAtUtc: "2026-12-24T03:35:09Z",
    affected: 720, limitReached: false, resultText: "Falló en 1 organización. En las demás borró 720 contadores.",
  }),
  // Entre las revisiones de las 03:15 y las 04:15 se ejecutó la limpieza 471.
  ...[470, 472, 473, 474, 475, 476, 477, 478, 479].map((number, index) => {
    const hour = String(3 + index).padStart(2, "0");
    return run(templates, execution(number, "completed", {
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
      meanwhile: "Hay personas que todavía no recibieron la difusión. Una difusión en pausa no sigue sola.",
      nextStep: "La organización puede ver el motivo de la pausa y reanudar el envío en WhatsApp, en Difusiones." }),
    backlog({ ...waiting, ...outbox.function, includes: "Códigos, invitaciones y avisos", state: "late",
      measurement: "Revisamos la cola, los envíos que esperan hace más de diez minutos y los que vencieron o se cerraron por una falla del servicio en las últimas 24 horas.",
      items: 1000, limitReached: true, organizations: 1000, organizationsLimitReached: true, unit: "envíos", jobs: [{ id: outbox.id, name: outbox.name }],
      meanwhile: "Hay personas que no reciben sus códigos o avisos.",
      nextStep: "Avisale ya a quien mantiene el servicio para que revise la conexión y las credenciales del correo." }),
    backlog({ ...waiting, ...files.function, includes: "Fotos, audios y documentos que ya no se usan", state: "failed",
      measurement: "Revisamos la cola y los archivos liberados hace más de una hora que siguen guardados.",
      items: 2, unit: "archivos", organizations: 1, noticed: false, jobs: [{ id: files.id, name: files.name }],
      meanwhile: "Siguen ocupando lugar. No los ve nadie.",
      nextStep: "Avisale a quien mantiene el servicio para que revise por qué no se borran." }),
    backlog({ ...waiting, key: "other", name: "Otros", includes: "Pedidos de otra versión o de una función que ya no está instalada", state: "retrying",
      measurement: "Contamos pedidos de la cola que esta versión no reconoce.",
      sinceUtc: "2026-12-26T12:37:00Z", items: 1, unit: "pedido", needsAttention: false, noticed: false,
      meanwhile: "El sistema está esperando el próximo intento.", nextStep: "Nada. Se vuelve a intentar solo." }),
    backlog({ ...waiting, key: "assistant.budget", name: "Avisos del tope de IA", includes: "Avisos del consumo del mes",
      measurement: "Revisamos la cola y los avisos vigentes de este mes que todavía no se encolaron en organizaciones activas con el Asistente habilitado.",
      state: "upToDate", items: 0, unit: "avisos", needsAttention: false, sinceUtc: null,
      ...healthyWork }),
    backlog({ ...waiting, key: "accounts", name: "Cuentas y bajas", includes: "Recuperar el acceso y borrar una cuenta",
      state: "upToDate", items: 0, jobs: [{ id: "identity.retention", name: "Limpieza de códigos y sesiones" }],
      unit: "solicitudes", needsAttention: false, sinceUtc: null, ...healthyWork }),
    backlog({ ...waiting, key: "invitations", name: "Invitaciones", includes: "El vencimiento de las invitaciones",
      state: "upToDate", items: 0, jobs: [{ id: "invitations.retention", name: "Limpieza de invitaciones" }],
      unit: "invitaciones", needsAttention: false, noticed: false, sinceUtc: null, ...healthyWork }),
    backlog({ ...waiting, ...templates.function, includes: "Los cambios que hace Meta", state: "upToDate", items: 0,
      jobs: [{ id: templates.id, name: templates.name }], unit: "cuentas", needsAttention: false,
      noticed: false, sinceUtc: null, ...healthyWork }),
  ],
};

export const upToDateWorkFixture: StuckWorkResponse = {
  ...stuckWorkFixture, attention: 0, firstPriority: null, older: 0,
  functions: stuckWorkFixture.functions.filter(row => row.key !== "other").map(row => ({
    ...row, state: "upToDate", unit: row.key === "whatsapp.broadcasts" ? "difusiones" : row.unit, needsAttention: false, items: 0, sinceUtc: null, limitReached: false,
    organizations: null, people: null, breakdown: [], ...healthyWork,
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
