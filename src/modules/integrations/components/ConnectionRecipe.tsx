import { useState } from "react";
import { useTranslation } from "react-i18next";
import { copyToClipboard } from "@/shared/lib/clipboard";
import { Button } from "@/shared/ui/button";
import { FormField } from "@/shared/ui/FormField";
import { CopyIcon } from "@/shared/ui/icons";
import { Picker } from "@/shared/ui/Picker";
import { Section } from "@/shared/ui/Section";
import { toastError, toastSuccess } from "@/shared/ui/sonner";
import { connectionRecipe, programs, type Program } from "../lib/connectionRecipe";

/** Permite copiar la dirección y la configuración de cada cliente sin incluir el secreto de la credencial. */
export function ConnectionRecipe({ address, empty }: { address: string; empty: boolean }) {
  const { t } = useTranslation(["integrations", "common"]);
  const [program, setProgram] = useState<Program>("code");
  const recipe = connectionRecipe(address, program);
  async function copy(value: string) {
    if (await copyToClipboard(value)) toastSuccess(t("connect.copied"));
    else toastError(t("common:states.error"));
  }
  return <>
    <Section title={t("connect.address")}>
      <div className="flex flex-wrap items-center justify-between gap-3 p-4">
        <code className="min-w-0 [overflow-wrap:anywhere]">{address}</code>
        <Button type="button" className="max-md:w-full" aria-label={t("secret.copyUrl")} onClick={() => { void copy(address); }}>
          <CopyIcon />{t("secret.copy")}
        </Button>
      </div>
    </Section>
    {!empty && <Section title={t("connect.recipe")}>
      <div className="space-y-3 p-4">
        <div className="md:max-w-xs">
          <FormField label={t("connect.program")}>
            <Picker value={program} options={programs.map((value) => ({ value, label: t(`connect.programs.${value}`) }))}
              onChange={(value) => setProgram(programs.find((item) => item === value) ?? "code")} />
          </FormField>
        </div>
        <pre className="whitespace-pre-wrap rounded-md border border-[var(--borde)] bg-[var(--s2)] p-3 [overflow-wrap:anywhere]">{recipe}</pre>
        <div className="flex flex-col items-center gap-3 md:flex-row">
          <Button type="button" variant="outline" className="shrink-0 max-md:w-full" aria-label={t("connect.copy")}
            onClick={() => { void copy(recipe); }}><CopyIcon />{t("secret.copy")}</Button>
          <p className="text-[var(--t2)]">{t(program === "codex" ? "connect.codex" : "connect.placeholder")}</p>
        </div>
      </div>
    </Section>}
  </>;
}
