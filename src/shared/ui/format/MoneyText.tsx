import { useFormat, type MoneyValue } from "@/shared/format/useFormat";
import { cn } from "@/shared/lib/utils";
import { EmptyValue, FormatLoading } from "./EmptyValue";

export function MoneyText({ value, className, precision }: { precision?: "currency" | "technical-tariff"; value: MoneyValue | null | undefined; className?: string }) {
  const format = useFormat();
  const classes = cn("inline-block text-right tabular-nums", className);
  if (format.isLoading) return <FormatLoading className={classes} />;
  if (value == null) return <EmptyValue className={classes} />;

  const text = precision === "technical-tariff" ? format.formatTariff(value) : format.formatMoney(value);
  return <span className={classes} aria-label={`${text} ${value.currency}`}>{text}</span>;
}
