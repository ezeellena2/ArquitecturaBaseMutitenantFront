import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useCurrentUser } from "@/auth/useCurrentUser";
import { useEditPage } from "@/shared/hooks/useEditPage";
import { useListReturn } from "@/shared/hooks/useListReturn";
import { Page } from "@/shared/ui/Page";
import { requestAccess } from "../access";
import { RequestForm } from "../components/RequestForm";
import { helpdeskPath, requestPath } from "../paths";

/** El alta tiene su propia guarda de salida. Un cambio de identidad retira también esa guarda. */
export function NewRequestPage() {
  const { data: me } = useCurrentUser();
  if (!me?.activeTenantId || requestAccess(me) !== "allowed") return null;
  const name = me.organizations.find(item => item.id === me.activeTenantId)?.name;
  return <NewRequestEditor key={JSON.stringify([me.id, me.activeTenantId])} organization={name} />;
}

function NewRequestEditor({ organization }: { organization?: string }) {
  const { t } = useTranslation("helpdeskNew");
  const navigate = useNavigate();
  const back = useListReturn(helpdeskPath);
  const [isDirty, setDirty] = useState(false);
  const cancel = useRef<(() => void) | null>(null);
  const edit = useEditPage({
    isDirty, error: null, onSeeNew: () => {}, onContinueEditing: () => {},
    onNavigationAttempt: () => cancel.current?.(),
  });
  return <RequestForm
    onCancel={() => { void navigate(back.to, { state: back.state }); }}
    onCreated={id => {
      if (!edit.canAct()) return;
      edit.allowNextNavigation();
      void navigate(requestPath(id) + back.to.slice(helpdeskPath.length), { replace: true });
    }}
    page={{ setDirty, registerCancel: callback => { cancel.current = callback; }, render: (content, actions) => <>
      <Page title={t("heading")} backTo={{ ...back, label: t("back") }}
        summary={organization} phoneSubtitle={organization} actions={actions}>{content}</Page>
      {edit.leaveDialog}
    </> }} />;
}
