import type { ModuleContentProps } from "@/shared/modules/types";
import { FormSettingsPage } from "./FormSettingsPage";

export function PlatformFormSettingsPage(props: ModuleContentProps) {
  return <FormSettingsPage {...props} platform />;
}
