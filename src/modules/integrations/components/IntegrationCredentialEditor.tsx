import type { ReactNode } from "react";
import type { IntegrationCredentialDetail, IntegrationScope } from "../api/credentials";
import type { useIntegrationCredentialEditor } from "../lib/useIntegrationCredentialEditor";
import { IntegrationCredentialFields } from "./IntegrationCredentialFields";

export function IntegrationCredentialEditor({ editor, credential, scope, formId, children }: {
  editor: ReturnType<typeof useIntegrationCredentialEditor>;
  credential?: IntegrationCredentialDetail;
  scope?: IntegrationScope;
  formId: string;
  children?: ReactNode;
}) {
  return <form id={formId} noValidate className="flex flex-col gap-3.5 md:gap-4" onSubmit={(event) => { void editor.submit(event); }}>
    <IntegrationCredentialFields form={editor.form} pending={editor.pending} credential={credential} scope={scope} />
    {children}
  </form>;
}
