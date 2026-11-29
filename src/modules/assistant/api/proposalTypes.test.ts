import { describe, expectTypeOf, it } from "vitest";
import type {
  ApiSchemas,
  AssistantProposalAppliedRequest,
  AssistantProposalAttemptResponse,
  AssistantProposalResponse,
  AssistantProposalValueResponse,
  NeutralAssistantProposalContracts,
} from "@/shared/api/types";

// ADR 0068: mientras el módulo Assistant esté instalado, el contrato neutral de respaldo en `shared/api/types.ts`
// debe coincidir exactamente con los schemas generados del OpenAPI. Al retirar el módulo, este test sale con él y el
// núcleo conserva el puerto neutral sin romper `tsc -b`.
describe("paridad del contrato neutral de propuestas del asistente", () => {
  it("los alias públicos resuelven al schema generado y el respaldo neutral coincide campo por campo", () => {
    expectTypeOf<AssistantProposalResponse>().toEqualTypeOf<ApiSchemas["AssistantProposalResponse"]>();
    expectTypeOf<AssistantProposalValueResponse>().toEqualTypeOf<ApiSchemas["AssistantProposalValueResponse"]>();
    expectTypeOf<AssistantProposalAttemptResponse>().toEqualTypeOf<ApiSchemas["AssistantProposalAttemptResponse"]>();
    expectTypeOf<AssistantProposalAppliedRequest>().toEqualTypeOf<ApiSchemas["AssistantProposalAppliedHttpRequest"]>();

    expectTypeOf<NeutralAssistantProposalContracts["AssistantProposalResponse"]>().toEqualTypeOf<ApiSchemas["AssistantProposalResponse"]>();
    expectTypeOf<NeutralAssistantProposalContracts["AssistantProposalValueResponse"]>().toEqualTypeOf<ApiSchemas["AssistantProposalValueResponse"]>();
    expectTypeOf<NeutralAssistantProposalContracts["AssistantProposalAttemptResponse"]>().toEqualTypeOf<ApiSchemas["AssistantProposalAttemptResponse"]>();
    expectTypeOf<NeutralAssistantProposalContracts["AssistantProposalAppliedHttpRequest"]>().toEqualTypeOf<ApiSchemas["AssistantProposalAppliedHttpRequest"]>();
  });
});
