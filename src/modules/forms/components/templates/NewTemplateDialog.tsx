import { useQueryClient } from "@tanstack/react-query";
import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { actionErrorMessage } from "@/shared/api/errorMessage";
import { validationConstraints } from "@/shared/api/generated/validation";
import { useRecentAuthenticationPurpose } from "@/shared/api/recentAuthentication";
import { useIdempotentMutation } from "@/shared/api/useIdempotentMutation";
import { Button } from "@/shared/ui/button";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Input } from "@/shared/ui/input";
import { toastSuccess } from "@/shared/ui/sonner";
import { createPlatformTemplate, platformTemplatesQueryRoot } from "../../api/platformTemplates";
import { platformTemplatePath } from "../../platformTemplateRegistration";
import { TemplateCategoryPicker } from "./TemplateCategoryPicker";

export function NewTemplateDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation(["formsLibrary", "common"]);
  const client = useQueryClient();
  const navigate = useNavigate();
  const form = useId();
  const [name, setName] = useState("");
  const [category, setCategory] = useState<{ id: string; name: string } | null>(null);
  const [attempted, setAttempted] = useState(false);
  useRecentAuthenticationPurpose(t("formsLibrary:reauth.create"));
  const create = useIdempotentMutation(createPlatformTemplate, {
    sameOperation: (a, b) => a.name === b.name && a.categoryId === b.categoryId,
    meta: { silent: true },
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    setAttempted(true);
    if (!create.isPending && category && name.trim()) create.mutate({ name: name.trim(), categoryId: category.id }, {
      onSuccess: ({ id }) => {
        void client.invalidateQueries({ queryKey: platformTemplatesQueryRoot });
        toastSuccess(t("formsLibrary:created"));
        onClose();
        void navigate(platformTemplatePath(id));
      },
    });
  }

  return <Dialog open onOpenChange={(open) => { if (!open && !create.isPending) onClose(); }}>
    <DialogContent aria-describedby={undefined}>
      <DialogHeader><DialogTitle>{t("formsLibrary:create")}</DialogTitle></DialogHeader>
      <DialogBody>
        <form id={form} className="space-y-3" noValidate onSubmit={submit}>
          <FormField label={t("formsLibrary:name")} required error={attempted && !name.trim() ? t("formsLibrary:required") : create.error?.errors?.name?.[0]}>
            <Input value={name} disabled={create.isPending} maxLength={validationConstraints.FormTemplateDraft.name.maxLength}
              onChange={(event) => { setName(event.target.value); create.reset(); }} />
          </FormField>
          <FormField label={t("formsLibrary:category")} required error={attempted && !category ? t("formsLibrary:required") : create.error?.errors?.categoryId?.[0]}>
            <TemplateCategoryPicker value={category?.id ?? null} label={category?.name} disabled={create.isPending}
              onChange={(id, label) => { setCategory({ id, name: label }); create.reset(); }} />
          </FormField>
          <FormError message={actionErrorMessage(create.error, t)} />
        </form>
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" disabled={create.isPending} onClick={onClose}>{t("common:actions.cancel")}</Button>
        <Button type="submit" form={form} pending={create.isPending} pendingLabel={t("formsLibrary:creating")}>{t("formsLibrary:createSubmit")}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
