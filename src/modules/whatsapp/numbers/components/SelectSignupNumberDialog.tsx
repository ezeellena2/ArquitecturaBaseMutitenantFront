import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useFormat } from "@/shared/format/useFormat";
import { useAppChrome } from "@/shared/ui/app/AppChrome";
import { Button } from "@/shared/ui/button";
import { DetailGrid } from "@/shared/ui/DetailGrid";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/shared/ui/dialog";
import { FormError } from "@/shared/ui/FormError";
import { FormField } from "@/shared/ui/FormField";
import { Picker } from "@/shared/ui/Picker";
import type { WhatsAppNumberSelectionResponse } from "../../api/types";
import { formatPhoneOrRaw } from "../../lib/values";

/// WA-Alta / M-WA-Alta («Elegí qué número conectar»): cuando Meta devuelve varios números en la misma cuenta en
/// coexistencia (`202 Accepted`), permite elegir cuál conectar sin reabrir la ventana de Facebook. Los ya conectados se
/// muestran deshabilitados con su motivo «Ya está conectado». Lo que el back rechaza al confirmar va arriba de los botones,
/// con el selector abierto para elegir otro o reintentar.
export function SelectSignupNumberDialog({ selection, connecting, error, onChoose, onConfirm, onCancel }: {
  selection: WhatsAppNumberSelectionResponse;
  connecting: boolean;
  error?: string | null;
  onChoose?: () => void;
  onConfirm: (selectedPhoneNumberId: string) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation(["whatsapp", "common"]);
  const format = useFormat();
  const { phone } = useAppChrome();
  const [selectedPhoneNumberId, setSelectedPhoneNumberId] = useState("");

  const options = selection.candidates.map((candidate) => ({
    value: candidate.phoneNumberId,
    label: formatPhoneOrRaw(format, candidate.displayNumber),
    description: candidate.verifiedName ?? undefined,
    disabledReason: candidate.alreadyConnected ? t("whatsapp:numbers.select.alreadyConnected") : null,
  }));

  return <Dialog open onOpenChange={(open) => { if (!open) onCancel(); }}>
    <DialogContent size="sm" aria-describedby={undefined}>
      <DialogHeader><DialogTitle>{t("whatsapp:numbers.select.title")}</DialogTitle></DialogHeader>
      <DialogBody>
        <div className="[&>*]:p-0!">
          <DetailGrid phone={phone} items={[{ key: "waba", label: t("whatsapp:numbers.select.metaAccount"), value: selection.wabaName || selection.wabaId }]} />
        </div>
        <FormField label={t("whatsapp:numbers.select.number")} required>
          <Picker value={selectedPhoneNumberId || null} placeholder={t("whatsapp:numbers.select.placeholder")} describeChosen
            onChange={(value) => { setSelectedPhoneNumberId(value); onChoose?.(); }} options={options} />
        </FormField>
        <FormError message={error} />
      </DialogBody>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>{t("common:actions.cancel")}</Button>
        <Button type="button" pending={connecting} pendingLabel={t("whatsapp:numbers.actions.connecting")}
          disabledReason={!selectedPhoneNumberId ? t("whatsapp:numbers.select.chooseFirst") : undefined}
          onClick={() => { if (selectedPhoneNumberId) onConfirm(selectedPhoneNumberId); }}>
          {t("whatsapp:numbers.select.confirm")}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
