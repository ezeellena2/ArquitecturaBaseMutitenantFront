/** Representación local de System.Decimal para la vista previa, con 96 bits de coeficiente y escala de 0 a 28. */
export interface ExactDecimal {
  readonly units: bigint;
  readonly scale: number;
}

const maxUnits = (1n << 96n) - 1n;
const maxScale = 28;
const powerOfTen = (exponent: number) => 10n ** BigInt(exponent);
const abs = (value: bigint) => value < 0n ? -value : value;

function halfEven(numerator: bigint, denominator: bigint): bigint {
  const quotient = numerator / denominator;
  const twiceRemainder = 2n * abs(numerator % denominator);
  const magnitude = abs(denominator);
  return twiceRemainder > magnitude || (twiceRemainder === magnitude && quotient % 2n !== 0n)
    ? quotient + ((numerator < 0n) !== (denominator < 0n) ? -1n : 1n) : quotient;
}

function fit(units: bigint, scale: number): ExactDecimal | null {
  for (let target = Math.min(maxScale, scale); target >= 0; target -= 1) {
    const value = halfEven(units, powerOfTen(scale - target));
    if (abs(value) <= maxUnits) return { units: value, scale: target };
  }
  return null;
}

export function exactDecimal(value: string): ExactDecimal | null {
  if (!/^-?\d+(\.\d+)?$/.test(value)) return null;
  return fit(BigInt(value.replace(".", "")), value.split(".")[1]?.length ?? 0);
}

export function decimalOperation(left: ExactDecimal, operator: "+" | "-" | "*" | "/", right: ExactDecimal): ExactDecimal | null {
  if (operator === "*") return fit(left.units * right.units, left.scale + right.scale);
  if (operator === "/") {
    if (right.units === 0n) return null;
    for (let target = maxScale; target >= 0; target -= 1) {
      const numerator = left.units * powerOfTen(target + right.scale);
      const denominator = right.units * powerOfTen(left.scale);
      const units = halfEven(numerator, denominator);
      if (abs(units) <= maxUnits) return { units, scale: target };
    }
    return null;
  }
  const scale = Math.max(left.scale, right.scale);
  const one = left.units * powerOfTen(scale - left.scale);
  const two = right.units * powerOfTen(scale - right.scale);
  return fit(operator === "+" ? one + two : one - two, scale);
}

export function roundDecimal(value: ExactDecimal, digits: number, maxIntegerDigits: number): string | null {
  if (!Number.isInteger(digits) || digits < 0 || digits > maxScale) return null;
  const units = value.scale > digits ? halfEven(value.units, powerOfTen(value.scale - digits))
    : value.units * powerOfTen(digits - value.scale);
  if (abs(units) >= powerOfTen(maxIntegerDigits + digits)) return null;
  const text = abs(units).toString().padStart(digits + 1, "0");
  const sign = units < 0n ? "-" : "";
  return digits ? `${sign}${text.slice(0, -digits)}.${text.slice(-digits)}` : sign + text;
}
