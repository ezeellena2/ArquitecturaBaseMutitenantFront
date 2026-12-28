// Los pedidos del núcleo se proponen en el acceso de empresa y siempre se confirman en sus cuadros.
import { lazy } from "react";
import type { AssistantActionAdapter } from "@/shared/assistant-actions";
import { homeOf } from "@/tenancy/access";

const RequestProposalDialog = lazy(() =>
  import("./ModuleProposals").then((module) => ({ default: module.RequestProposalDialog })),
);
const path = "/org/modulos";

export const modulesAssistantActions: readonly AssistantActionAdapter[] = [
  { action: "modules.request@1", href: () => homeOf("business"), Dialog: RequestProposalDialog, appliedHref: () => path, reviewHref: path },
  { action: "modules.withdraw@1", href: () => path, appliedHref: () => path },
];
