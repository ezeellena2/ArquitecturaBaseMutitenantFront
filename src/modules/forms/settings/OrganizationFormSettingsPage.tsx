import type { ModuleContentProps } from "@/shared/modules/types";
import { FormSettingsPage } from "./FormSettingsPage";

export function OrganizationFormSettingsPage(props: ModuleContentProps) {
  return <FormSettingsPage {...props} platform={false} />;
}
