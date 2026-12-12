import { parseUtcInstant } from "@/shared/time/parseUtcInstant";
import type { FormWorkflowActivity, FormWorkflowDeliveryEvent } from "../api/types";

type DeliveryEvent = Omit<FormWorkflowDeliveryEvent, "id">;

function eventKey({ kind, executionId, recipientId, atUtc }: DeliveryEvent, ignoreRecipient = false) {
  return `${kind}:${executionId}:${ignoreRecipient ? "" : recipientId ?? ""}:${atUtc}`;
}

/** Durante la convivencia, los registros anteriores conservan el último reintento y la revisión que seguían vigentes. */
export function mergeRecordDeliveryHistory(
  activity: readonly FormWorkflowActivity[],
  pages: readonly FormWorkflowDeliveryEvent[],
): FormWorkflowDeliveryEvent[] {
  const events = new Map(pages.map((event) => [eventKey(event), event]));
  // El campo legado LastRequest de un reintento por persona conserva la fecha, pero no su destinatario.
  const recipientRetries = new Set(pages.filter(({ kind }) => kind === "RetryRecipient").map((event) => eventKey(event, true)));
  function addLegacy(event: DeliveryEvent) {
    const key = eventKey(event);
    if (!events.has(key) && (event.kind !== "RetryRecipient" || !recipientRetries.has(key))) {
      events.set(key, { ...event, id: `legacy:${key}` });
    }
  }

  for (const { lastRequest, recipients, moment, executionId } of activity) {
    if (lastRequest && executionId) addLegacy({ ...lastRequest, moment, executionId });
    for (const recipient of recipients) {
      if (recipient.review) addLegacy({ ...recipient.review, kind: "Review", moment, executionId: recipient.executionId, recipientId: recipient.id });
    }
  }
  return [...events.values()].sort((left, right) => parseUtcInstant(left.atUtc).getTime() - parseUtcInstant(right.atUtc).getTime());
}
