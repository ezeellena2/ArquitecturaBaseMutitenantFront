/** Proyección K1 ya autorizada y textos localizados por el canal. No transporta claves, enlaces ni comprobantes. */
import type { AssistantActionContract } from "@/shared/api/generated/assistant-actions";
import type { Edit, FieldContext, FieldDefinition, FieldProps, FieldValue } from "./fields";

export interface Proposal {
  readonly id: string;
  readonly version: number;
  readonly title: string;
  readonly button: string;
  readonly effect: string;
  readonly confirmIn: "screen" | "chat";
  readonly expiresAtUtc?: string;
  readonly connectionName?: string;
  readonly target?: { label: string; detail?: string | null };
  readonly details?: readonly string[];
  readonly fields: readonly FieldDefinition[];
  readonly values: readonly FieldValue[];
}

export interface Issue {
  readonly field?: string;
  readonly code: string;
  readonly message: string;
  readonly retryAfterSeconds?: number;
}

type Reason = "accessLost" | "expired" | "moduleOff" | "clientDenied" | "secondPrompt" | "unsupported";
export type ActionState = { viewVersion: 1 } & (
  | { state: "ready" | "sending"; proposal: Proposal }
  | { state: "review"; proposal: Proposal; issues: readonly Issue[] }
  | { state: "done"; summary: string }
  | { state: "blocked"; reason: Reason }
  | { state: "unconfirmed"; currentSummary?: string }
);

export type ViewMessages = FieldProps["messages"] & {
  cancel: string;
  open: string;
  review: string;
  refresh: string;
  pending: string;
  before: string;
  after: string;
  changes: string;
  operations: Record<"add" | "remove" | "change", string>;
  detailsTitle?: string;
  targetTitle?: string;
  targetDetailTitle?: string;
  noChanges: string;
  done: string;
  unconfirmed: string;
  check: string;
  remaining: (seconds: number) => string;
  reasons: Record<Reason, string>;
};

export interface ActionViewProps {
  readonly model: ActionState;
  readonly messages: ViewMessages;
  readonly kind?: AssistantActionContract["kind"];
  /** Lo indica la definición de la acción, nunca el texto de la propuesta. */
  readonly destructive?: boolean;
  readonly controls?: Readonly<Record<string, FieldContext>>;
  readonly onEdit: (edit: { field: string; value: Edit; clear: readonly string[] }) => void;
  readonly onIntent: (intent: "open" | "cancel" | "review") => void;
}
