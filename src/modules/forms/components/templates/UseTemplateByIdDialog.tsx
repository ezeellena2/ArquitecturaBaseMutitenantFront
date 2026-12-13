import { useQuery } from "@tanstack/react-query";
import type { ComponentProps } from "react";
import { useTranslation } from "react-i18next";
import { apiErrorMessage } from "@/shared/api/errorMessage";
import { Button } from "@/shared/ui/button";
import { FormError } from "@/shared/ui/FormError";
import { FormSkeleton } from "@/shared/ui/FormSkeleton";
import { fetchTemplate, templateQueryKey } from "../../api/templates";
import { UseTemplateDialog } from "./UseTemplateDialog";

export function UseTemplateByIdDialog({ templateId, onClose, create }: {
  templateId: string;
  onClose: () => void;
  create?: ComponentProps<typeof UseTemplateDialog>["create"];
}) {
  const { t } = useTranslation(["forms", "common", "errors"]);
  const query = useQuery({ queryKey: templateQueryKey(templateId), queryFn: ({ signal }) => fetchTemplate(templateId, signal),
    meta: { silent: true }, staleTime: 0 });
  if (query.isPending) return <FormSkeleton zones={1} />;
  if (!query.data || query.isError) return <FormError message={<>
    <span>{apiErrorMessage(query.error, t)}</span>
    <Button type="button" variant="outline" onClick={onClose}>{t("common:actions.close")}</Button>
  </>} />;
  return <UseTemplateDialog template={query.data} onClose={onClose} create={create} />;
}
