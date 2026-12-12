import { http, HttpResponse } from "msw";
import { expect } from "vitest";
import type { conversationTopicsApi } from "@/shared/api/conversationTopics";
import { server } from "@/test/mocks/server";

export async function assertE23TopicTransport(route: string, topics: ReturnType<typeof conversationTopicsApi>) {
  const counts = { pending: { topics: 3, questions: 4 }, unreviewed: { topics: 2, questions: 3 },
    open: { topics: 1, questions: 1 }, dismissed: { topics: 0, questions: 0 } };
  const empty = { items: [], page: 2, pageSize: 10, totalCount: 0, totalPages: 0, hasPrevious: true, hasNext: false };
  server.use(
    http.get(route, ({ request }) => {
      expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual({ page: "2", pageSize: "10", search: "horário", status: "pending", sort: "-lastAtUtc" });
      return HttpResponse.json(empty);
    }),
    http.get(`${route}/filter-counts`, ({ request }) => {
      expect(Object.fromEntries(new URL(request.url).searchParams)).toEqual({ search: "horário" });
      return HttpResponse.json(counts);
    }),
    http.post(`${route}/t%2F1/review`, async ({ request }) => {
      expect(await request.json()).toEqual({ version: 2 });
      return HttpResponse.json({ version: 3 });
    }),
  );
  expect(await topics.fetch({ page: 2, pageSize: 10, search: "horário", status: "pending", sort: "-lastAtUtc" })).toEqual(empty);
  expect(await topics.counts("horário")).toEqual(counts);
  expect(await topics.review("t/1", { version: 2 })).toEqual({ version: 3 });
}
