import { useTranslation } from "react-i18next";
import { companyRoleOptions } from "@/shared/api/resourceOptions";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { Picker, type PickerProps } from "@/shared/ui/Picker";

/**
 * Los roles de una persona en una empresa, en «Agregar miembro» y en «Roles de …» (tablero Empresa, v100): los de cada
 * empresa y los propios, de a páginas, con su descripción; el que tiene permisos que quien edita no tiene ahí va apagado y
 * con el motivo (269). Ya elegidos se nombran también los que ya conoce el diálogo (`known`), aunque no vengan en la
 * página de opciones. El valor, el cambio y el error son del formulario; `id` y los `aria-*` los pone su `FormField`.
 */
export function CompanyRolesPicker({ companyId, companyName, known, ...field }: Pick<PickerProps, "id" | "className" | "aria-invalid" | "aria-describedby"> & {
  companyId: string;
  /** El nombre de la empresa: el motivo de un rol que quien edita no puede dar ahí (269). */
  companyName: string;
  known: readonly { id: string; name: string }[];
  value: readonly string[];
  onChange: (value: string[]) => void;
}) {
  const { t } = useTranslation(["companies", "common"]);
  const roleQuery = useResourceOptions(companyRoleOptions(companyId, true));
  return <Picker multiple {...field} remote={roleQuery.remote} selectedOptions={[...known, ...roleQuery.knownItems].map((role) => ({ value: role.id, label: role.name }))}
    options={roleQuery.items.map((role) => ({ value: role.id, label: role.name, description: role.description ?? undefined, disabledReason: role.grantable === false ? t("common:roleChoice.notGrantableIn", { company: companyName }) : undefined }))}
    placeholder={t("companies:addMember.noRoles")} />;
}
