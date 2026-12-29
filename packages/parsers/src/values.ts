// Solo decimales sin agrupación, para ARS y USD. Un separador con tres
// dígitos finales es ambiguo: no adivinar si representa miles o fracción.
export function minorUnits(value: string): bigint | null {
  const m = /^([+-]?)(\d{1,24})(?:[.,](\d{1,2}))?$/.exec(value.trim());
  if (!m?.[2]) return null;
  const cents = BigInt(m[2]) * 100n + BigInt((m[3] ?? "").padEnd(2, "0"));
  return m[1] === "-" ? -cents : cents;
}

// Date.parse puede normalizar días imposibles. Comparar con la fecha civil original.
export function validCivilDate(iso: string) {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === iso;
}
