import { describe, expect, it } from "vitest";
import { api } from "@/shared/api/httpClient";
import type {
  ScheduledJobDetailResponse, ScheduledJobRunsCursorResponse, ScheduledJobsResponse, StuckWorkResponse, TechnicalWorkResponse,
} from "@/shared/api/types";
import { platformJobsHandlers } from "./platformJobs";
import { server } from "./server";

const schedules = "/api/platform/scheduled-jobs";
const work = "/api/platform/stuck-work";

describe("contrato de lectura de Trabajos de Plataforma", () => {
  it("distingue una corrida fallida, una demorada y un trabajo del que aún no se recibió información", async () => {
    server.use(...platformJobsHandlers());
    const { jobs, attention, firstPriority } = await api.get<ScheduledJobsResponse>(schedules);
    expect(firstPriority).toBe(20);
    expect(jobs.filter(job => job.needsAttention)).toHaveLength(attention);
    expect(jobs.map(job => job.state)).toEqual(["failed", "late", "partial", "skipped", "noData", "completed", "running"]);
    expect(jobs.find(row => row.state === "noData")?.schedule.timeOfDay).toBe("01:05:00");
    expect(jobs.find(row => row.state === "noData")?.lastRun).toBeNull();
    expect(jobs.find(row => row.state === "noData")?.lastExecutionAtUtc).toBe("2026-12-26T01:05:00Z");
    const detail = await api.get<ScheduledJobDetailResponse>(schedules + "/files.safety-net");
    expect(jobs.find(job => job.id === detail.id)?.purpose).toBe(detail.purpose);
    expect(detail.purpose).toContain("archivos");
    expect(detail.work?.measurement).toContain("archivos liberados");
    expect(detail.work?.key).toBe(detail.function.key);
    expect(detail.work?.jobs).toContainEqual({ id: detail.id, name: detail.name });
    const cleanup = await api.get<ScheduledJobDetailResponse>(schedules + "/rate-limit.counter-cleanup");
    expect(cleanup.work).toBeNull();
    await expect(api.get(schedules + "/quitado")).rejects.toMatchObject({ status: 404, code: "Platform.ScheduledJob.NotFound" });
  });

  it("al consultar el historial de límites coinciden los dos resultados parciales y el último completo", async () => {
    server.use(...platformJobsHandlers());
    const job = await api.get<ScheduledJobDetailResponse>(schedules + "/rate-limit.counter-cleanup");
    const { items } = await api.get<ScheduledJobRunsCursorResponse>(schedules + "/runs?jobId=" + job.id);
    expect(items.map(row => row.outcome)).toEqual(["partial", "completed", "partial"]);
    expect(items[0].number).toBe(job.lastRun?.number);
    expect(items[1].finishedAtUtc).toBe(job.lastCompletedAtUtc);
    expect(job.partialLast30Days).toBe(items.filter(row => row.outcome === "partial").length);
    expect(items.map(row => row.startedAtUtc)).toEqual([
      "2026-12-26T03:35:00Z", "2026-12-25T03:35:00Z", "2026-12-24T03:35:00Z",
    ]);
  });

  it("pagina de a diez, sigue con el cursor y combina los filtros antes de paginar", async () => {
    server.use(...platformJobsHandlers());
    const path = schedules + "/runs?jobId=whatsapp.template-sync";
    const first = await api.get<ScheduledJobRunsCursorResponse>(path);
    expect(first.items).toHaveLength(10);
    expect(first.hasMore).toBe(true);
    const last = await api.get<ScheduledJobRunsCursorResponse>(path + "&cursor=" + first.nextCursor);
    expect(last).toMatchObject({ hasMore: false, nextCursor: null });
    expect(last.items.length).toBeGreaterThan(0);
    const rows = [...first.items, ...last.items];
    expect(rows.every(run => run.jobId === "whatsapp.template-sync")).toBe(true);
    expect(new Set(rows.map(run => run.number)).size).toBe(rows.length);
    const filtered = await api.get<ScheduledJobRunsCursorResponse>(path + "&number=" + last.items[0].number);
    expect(filtered.items).toEqual([last.items[0]]);
    await expect(api.get(path + "&cursor=invalido")).rejects.toMatchObject({ status: 400, code: "Validation.Failed" });
  });

  it("diferencia cero cuentas derivadas de una derivación parcial y de una copia con otras claves", async () => {
    server.use(...platformJobsHandlers());
    const path = schedules + "/runs?jobId=whatsapp.template-sync";
    const { items } = await api.get<ScheduledJobRunsCursorResponse>(path);
    expect(items).toContainEqual(expect.objectContaining({ outcome: "skipped", reason: "processingDisabled", affected: 0 }));
    expect(items).toContainEqual(expect.objectContaining({ outcome: "skipped", reason: "keyRingMismatch", affected: 3 }));
    expect(items).toContainEqual(expect.objectContaining({ outcome: "partial", reason: "handOverFailed", affected: 2, failedScopes: 1 }));
    const attention = await api.get<ScheduledJobRunsCursorResponse>(path + "&attention=true");
    expect(attention.items.map(run => run.reason)).toEqual(["keyRingMismatch", "handOverFailed"]);
  });

  it("distingue los límites, cantidades desconocidas y lo de otra versión, sin mostrar el contrato técnico en el resumen", async () => {
    server.use(...platformJobsHandlers());
    const summary = await api.get<StuckWorkResponse>(work);
    expect(summary.firstPriority).toBe(-90);
    expect(summary.functions.every(row => row.measurement.length > 0)).toBe(true);
    expect(summary.functions.filter(row => row.needsAttention)).toHaveLength(summary.attention);
    expect(summary.functions.find(row => row.key === "deliveries")).toMatchObject({ items: 1000, limitReached: true, people: null });
    expect(summary.functions).toContainEqual(expect.objectContaining({ name: "Otros", organizations: null }));
    const technical = await api.get<TechnicalWorkResponse>(work + "/technical");
    expect(technical.queues).toContainEqual({ queue: "files", enabled: true, listening: false });
    expect(technical.messages.map(message => message.contract)).toContain("files.delete-stored-files");
    expect(JSON.stringify(summary)).not.toContain("files.delete-stored-files");
  });

  it("cuando todo está al día mantiene las funciones instaladas y el diagnóstico sin mensajes demorados", async () => {
    server.use(...platformJobsHandlers({ upToDate: true }));
    const summary = await api.get<StuckWorkResponse>(work);
    expect(await api.get(schedules)).toMatchObject({ attention: 0, firstPriority: null });
    expect(summary).toMatchObject({ attention: 0, firstPriority: null, older: 0 });
    expect(summary.functions.length).toBeGreaterThan(0);
    expect(summary.functions.every(row => row.state === "upToDate" && row.items === 0)).toBe(true);
    expect(await api.get(work + "/technical")).toMatchObject({ older: 0, messages: [] });
  });
});
