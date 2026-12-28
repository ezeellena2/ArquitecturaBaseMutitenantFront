/// Cada cantidad tiene su propio tope. El plural y el formato corresponden a la cifra de esa unidad.
import { useTranslation } from "react-i18next";
import { countOf } from "@/shared/format/countOf";
import { useFormat } from "@/shared/format/useFormat";

export function useCountLabel() {
  const format = useFormat();
  const { t } = useTranslation("platformJobs");
  return (value: number, limitReached: boolean) => {
    const { count, n } = countOf(format, value);
    return { count, n: limitReached ? t("over", { total: n }) : n };
  };
}
