import type { ReactNode } from "react";
import { Maximize2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { IconButton } from "@/shared/ui/IconButton";
import { SidePanel } from "@/shared/ui/SidePanel";

interface Props {
  readonly subtitle?: string;
  readonly busy?: boolean;
  readonly onClose: () => void;
  readonly onExpand: () => void;
  readonly actions?: ReactNode;
  readonly children: ReactNode;
}

export function EntryPanel({ subtitle, busy, onClose, onExpand, actions, children }: Props) {
  const { t } = useTranslation("forms");
  const title = t("forms:recordEntry.newResponse");
  return <SidePanel open label={title} title={<h2 className="text-base font-semibold">{title}</h2>}
    subheader={subtitle} onClose={onClose} footer={actions}
    headerActions={<IconButton label={t("forms:recordEntry.fullScreen")} disabled={busy} onClick={onExpand}>
      <Maximize2 aria-hidden="true" />
    </IconButton>}>
    {children}
  </SidePanel>;
}

