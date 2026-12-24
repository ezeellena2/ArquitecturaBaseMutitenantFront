import type { ReactNode } from "react";
import type { IntegrationCredentialDetail, IntegrationScope } from "../api/credentials";
import type { useIntegrationCredentialEditor } from "../lib/useIntegrationCredentialEditor";
import { IntegrationCredentialFields } from "./IntegrationCredentialFields";

export function IntegrationCredentialEditor({ editor, credential, scope, formId, onSubmit = editor.submit, children }: {
  editor: ReturnType<typeof useIntegrationCredentialEditor>;
  credential?: IntegrationCredentialDetail;
  scope?: IntegrationScope;
  formId: string;
  /** El alta de la organización valida acá y manda recién desde la revisión. */
  onSubmit?: ReturnType<typeof useIntegrationCredentialEditor>["submit"];
  children?: ReactNode;
}) {
  return <form id={formId} noValidate className="flex flex-col gap-3.5 md:gap-4" onSubmit={(event) => { void onSubmit(event); }}>
    <IntegrationCredentialFields form={editor.form} pending={editor.pending} credential={credential} scope={scope} />
    {children}
  </form>;
}
