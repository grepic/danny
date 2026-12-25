/** Pure cost split used by the rates calculator (server tests and the browser script). Returns null for invalid input. */
export function splitCost(base: number, extra: number, people: number): number | null {
  if (![base, extra, people].every(Number.isFinite)) return null;
  if (base < 0 || extra < 0 || people < 1 || !Number.isInteger(people)) return null;
  return Math.round(((base + extra) / people) * 100) / 100;
}
