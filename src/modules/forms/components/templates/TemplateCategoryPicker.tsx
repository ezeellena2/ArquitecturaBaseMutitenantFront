import { useState, type ComponentProps } from "react";
import { useResourceOptions } from "@/shared/hooks/useResourceOptions";
import { Picker } from "@/shared/ui/Picker";
import { platformTemplateCategoryOptions } from "../../api/platformTemplates";

export function TemplateCategoryPicker({ value, label, disabled, onChange, ...field }: {
  value: string | null;
  label?: string;
  disabled?: boolean;
  onChange: (id: string, label: string) => void;
} & Pick<ComponentProps<typeof Picker>, "id" | "className" | "aria-invalid" | "aria-describedby">) {
  const [open, setOpen] = useState(false);
  const page = useResourceOptions(platformTemplateCategoryOptions, open && !disabled);
  const selected = page.knownItems.find(({ id }) => id === value)?.name ?? label;
  return <Picker {...field} value={value} disabled={disabled} options={page.items.map(({ id, name }) => ({ value: id, label: name }))}
    selectedOptions={value && selected ? [{ value, label: selected }] : undefined}
    remote={page.remote} onOpenChange={setOpen}
    onChange={(id) => {
      const found = page.knownItems.find((item) => item.id === id);
      if (found) onChange(found.id, found.name);
    }} />;
}
