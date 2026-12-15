import Papa from "papaparse";

// Hipótesis de columnas para la auditoría. No convertir estos indicios en asientos.
const candidates = {
  referencia: ["SOURCE_ID", "TRANSACTION_ID", "EXTERNAL_REFERENCE"],
  fecha: ["TRANSACTION_DATE", "SETTLEMENT_DATE", "DATE", "RELEASE_DATE"],
  tipo: ["TRANSACTION_TYPE", "RECORD_TYPE", "TYPE"],
  moneda: ["TRANSACTION_CURRENCY", "SETTLEMENT_CURRENCY", "CURRENCY"],
  importe: [
    "TRANSACTION_AMOUNT",
    "GROSS_AMOUNT",
    "AMOUNT",
    "NET_CREDIT_AMOUNT",
    "NET_DEBIT_AMOUNT",
    "SETTLEMENT_NET_AMOUNT",
  ],
  medio: ["PAYMENT_METHOD_TYPE", "PAYMENT_METHOD"],
  contraparte: ["COUNTERPARTY", "MERCHANT_NAME"],
};
const known = Object.values(candidates).flat();
const types = new Set([
  "PAYMENT",
  "PURCHASE",
  "SETTLEMENT",
  "REFUND",
  "REVERSAL",
  "CHARGEBACK",
  "TRANSFER",
  "TRANSFER_IN",
  "TRANSFER_OUT",
  "MONEY_TRANSFER",
  "PAYOUT",
  "WITHDRAWAL",
  "CASHBACK",
  "FEE",
  "TAX",
  "QR",
  "BILL_PAYMENT",
  "ADJUSTMENT",
  "CANCELATION",
  "CANCELLATION",
  "DISPUTE",
  "RELEASE",
  "RESERVE",
  "BLOCK",
  "UNBLOCK",
]);
export class CsvError extends Error {}

// Solo decimales sin agrupación, para ARS y USD. Un separador con tres
// dígitos finales es ambiguo: no adivinar si representa miles o fracción.
export function minorUnits(value: string): bigint | null {
  const m = /^([+-]?)(\d{1,24})(?:[.,](\d{1,2}))?$/.exec(value.trim());
  if (!m?.[2]) return null;
  const cents = BigInt(m[2]) * 100n + BigInt((m[3] ?? "").padEnd(2, "0"));
  return m[1] === "-" ? -cents : cents;
}

export function inspectCsv(csv: string) {
  if (!csv.trim() || csv.includes("\0")) throw new CsvError("Archivo vacío o binario.");
  const result = Papa.parse<string[]>(csv, {
    skipEmptyLines: "greedy",
    delimitersToGuess: [",", ";", "\t", "|"],
    dynamicTyping: false,
    preview: 50002,
  });
  const [raw, ...rows] = result.data;
  if (
    result.errors.length ||
    !raw ||
    raw.length > 150 ||
    rows.length > 50000 ||
    result.meta.truncated
  ) {
    throw new CsvError("CSV inválido o por encima del límite de filas o columnas.");
  }
  const headers = raw.map((h) => h.trim().toUpperCase());
  if (
    headers.includes("") ||
    new Set(headers).size !== headers.length ||
    !headers.some((h) => known.includes(h))
  ) {
    throw new CsvError("Cabecera desconocida, vacía o duplicada.");
  }
  const columns = Object.entries(candidates).map(([key, names]) => ({
    key,
    indices: names.map((n) => headers.indexOf(n)).filter((i) => i >= 0),
  }));
  const missing: Record<string, number> = {};
  const counts: Record<string, number> = {};
  let invalidAmounts = 0;
  for (const row of rows) {
    if (row.length !== headers.length) throw new CsvError("Cantidad irregular de columnas.");
    for (const { key, indices } of columns) {
      const values = indices.map((i) => row[i]?.trim() ?? "").filter(Boolean);
      if (!values.length) missing[key] = (missing[key] ?? 0) + 1;
      if (key === "tipo") {
        const type = values[0]?.toUpperCase();
        const safe = !type ? "SIN_TIPO" : types.has(type) ? type : "OTRO";
        counts[safe] = (counts[safe] ?? 0) + 1;
      }
      if (key === "importe" && values.some((v) => minorUnits(v) === null)) invalidAmounts++;
    }
  }
  return {
    filas: rows.length,
    columnasReconocidas: headers.filter((h) => known.includes(h)),
    otrasColumnas: headers.filter((h) => !known.includes(h)).length,
    camposAusentes: columns.filter((c) => !c.indices.length).map((c) => c.key),
    filasSinDato: missing,
    filasConImporteNoInterpretable: invalidAmounts,
    tipos: counts,
  };
}
