import type { CurrencyRate } from "./types";

export function fmtMoney(
  value: number,
  currency: string,
  currencies: CurrencyRate[],
): string {
  const c = currencies.find((x) => x.code === currency);
  const sym = c?.symbol ?? "";
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  const str = abs.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${sign}${sym}${str}`;
}

export function fmtDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function plusDaysISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function daysBetween(a: string, b: string): number {
  const ms = new Date(b).getTime() - new Date(a).getTime();
  return Math.floor(ms / (1000 * 60 * 60 * 24));
}

export function convert(
  amount: number,
  fromCode: string,
  toCode: string,
  currencies: CurrencyRate[],
): number {
  if (fromCode === toCode) return amount;
  const from = currencies.find((c) => c.code === fromCode);
  const to = currencies.find((c) => c.code === toCode);
  if (!from || !to) return amount;
  // rate is "1 unit of code = rate base"
  const inBase = amount * from.rate;
  return inBase / to.rate;
}

export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
}
