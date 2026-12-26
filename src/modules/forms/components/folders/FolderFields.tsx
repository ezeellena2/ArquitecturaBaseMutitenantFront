import { useTranslation } from "react-i18next";
import { EmojiField } from "@/shared/ui/EmojiField";
import { FormField } from "@/shared/ui/FormField";
import { formLimits } from "../../lib/formLimits";
import { MaxLengthInput } from "../catalog/CatalogCells";
import type { FolderFieldsState } from "./useFolderFields";

/** «Nombre» e «Ícono» de una carpeta (CM2), iguales al crearla, al editarla y al sumarla desde «Carpetas…». */
export function FolderFields({ fields, saving, errors, onEdit }: {
  readonly fields: FolderFieldsState;
  readonly saving: boolean;
  readonly errors: { readonly name?: string; readonly icon?: string };
  /** Lo rechazado era de lo anterior: al escribir, el error se va. */
  readonly onEdit: () => void;
}) {
  const { t } = useTranslation("forms");
  return (
    <>
      <FormField label={t("folders.fields.name")} required error={fields.nameMissing ? t("folders.dialogs.nameRequired") : errors.name}>
        <MaxLengthInput
          autoFocus={!fields.focusIcon}
          value={fields.values.name}
          maxLength={formLimits.folderName}
          autoComplete="off"
          readOnly={saving}
          onChange={(event) => { fields.change({ name: event.target.value }); onEdit(); }}
        />
      </FormField>
      <FormField label={t("folders.fields.icon")} error={errors.icon}>
        <EmojiField value={fields.icon} autoFocus={fields.focusIcon} disabled={saving} onOpenPicker={fields.openPicker} />
      </FormField>
    </>
  );
}
