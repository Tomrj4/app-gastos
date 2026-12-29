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
const personalColumns = [
  "SOURCE_ID",
  "PAYMENT_METHOD_TYPE",
  "TRANSACTION_TYPE",
  "TRANSACTION_AMOUNT",
  "TRANSACTION_DATE",
  "FEE_AMOUNT",
  "SETTLEMENT_DATE",
  "REAL_AMOUNT",
  "TAXES_AMOUNT",
  "BUSINESS_UNIT",
  "SUB_UNIT",
  "MONEY_RELEASE_DATE",
];
const core = Object.values(candidates).flat();
const known = new Set([...core, ...personalColumns]);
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

// Validar la fecha civil antes de convertir a UTC. Date.parse normaliza algunos días imposibles.
function instant(value: string) {
  if (
    !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(
      value,
    )
  )
    return null;
  const civil = value.slice(0, 10);
  const ms = Date.parse(value);
  if (!Number.isFinite(ms) || new Date(civil).toISOString().slice(0, 10) !== civil) return null;
  return { civil, utc: new Date(ms).toISOString() };
}

function signOf(amount: bigint | null) {
  if (amount === null) return "indeterminado";
  if (amount === 0n) return "cero";
  return amount < 0n ? "negativo" : "positivo";
}

// Proyección privada de una fila. Preservar las celdas y los IDs como texto, incluso ante dudas.
export function normalizeSettlement(raw: Readonly<Record<string, string>>) {
  const amount = minorUnits(raw.TRANSACTION_AMOUNT ?? "");

  return {
    raw,
    amount,
    sign: signOf(amount),
    category: null,
    currency: raw.TRANSACTION_CURRENCY?.trim() || null,
    fee: minorUnits(raw.FEE_AMOUNT ?? ""),
    real: minorUnits(raw.REAL_AMOUNT ?? ""),
    taxes: minorUnits(raw.TAXES_AMOUNT ?? ""),
    transaction: instant(raw.TRANSACTION_DATE ?? ""),
    settlement: instant(raw.SETTLEMENT_DATE ?? ""),
    release: instant(raw.MONEY_RELEASE_DATE ?? ""),
  } as const;
}

export function inspectCsv(csv: string) {
  if (!csv.trim() || csv.includes("\0")) throw new CsvError("Archivo vacío o binario.");
  const result = Papa.parse<string[]>(csv, {
    skipEmptyLines: "greedy",
    delimitersToGuess: [",", ";", "\t", "|"],
    dynamicTyping: false,
    preview: 50002,
  });
  const [header, ...rows] = result.data;
  if (
    result.errors.length ||
    !header ||
    header.length > 150 ||
    rows.length > 50000 ||
    result.meta.truncated
  ) {
    throw new CsvError("CSV inválido o por encima del límite de filas o columnas.");
  }
  const headers = header.map((h) => h.trim().toUpperCase());
  if (
    headers.includes("") ||
    new Set(headers).size !== headers.length ||
    !headers.some((h) => core.includes(h))
  ) {
    throw new CsvError("Cabecera desconocida, vacía o duplicada.");
  }
  const personal = personalColumns.every((h) => headers.includes(h))
    ? {
        signos: { positivo: 0, negativo: 0, cero: 0, indeterminado: 0 },
        filasConFechaNoInterpretable: 0,
      }
    : undefined;
  const columns = Object.entries(candidates).map(([key, names]) => ({
    key,
    indices: names.map((n) => headers.indexOf(n)).filter((i) => i >= 0),
  }));
  // El perfil personal ya interpreta TRANSACTION_AMOUNT al normalizar la fila.
  const extraAmounts = headers.flatMap((name, index) =>
    candidates.importe.includes(name) && !(personal && name === "TRANSACTION_AMOUNT")
      ? [index]
      : [],
  );
  const missing: Record<string, number> = {};
  const counts: Record<string, number> = {};
  let invalidAmounts = 0;
  for (const row of rows) {
    if (row.length !== headers.length) throw new CsvError("Cantidad irregular de columnas.");
    let invalidAmount = extraAmounts.some((index) => {
      const value = row[index]?.trim();
      return value && minorUnits(value) === null;
    });
    if (personal) {
      const raw = Object.fromEntries(headers.map((h, i) => [h, row[i] ?? ""]));
      const item = normalizeSettlement(raw);
      personal.signos[item.sign]++;
      if (
        (raw.TRANSACTION_DATE && !item.transaction) ||
        (raw.SETTLEMENT_DATE && !item.settlement) ||
        (raw.MONEY_RELEASE_DATE && !item.release)
      )
        personal.filasConFechaNoInterpretable++;
      if (
        (raw.TRANSACTION_AMOUNT && item.amount === null) ||
        (raw.FEE_AMOUNT && item.fee === null) ||
        (raw.REAL_AMOUNT && item.real === null) ||
        (raw.TAXES_AMOUNT && item.taxes === null)
      )
        invalidAmount = true;
    }
    for (const { key, indices } of columns) {
      const values = indices.map((i) => row[i]?.trim() ?? "").filter(Boolean);
      if (!values.length) missing[key] = (missing[key] ?? 0) + 1;
      if (key === "tipo") {
        const type = values[0]?.toUpperCase();
        const safe = !type ? "SIN_TIPO" : types.has(type) ? type : "OTRO";
        counts[safe] = (counts[safe] ?? 0) + 1;
      }
    }
    if (invalidAmount) invalidAmounts++;
  }
  return {
    ...personal,
    filas: rows.length,
    columnasReconocidas: headers.filter((h) => known.has(h)),
    otrasColumnas: headers.filter((h) => !known.has(h)).length,
    camposAusentes: columns.filter((c) => !c.indices.length).map((c) => c.key),
    filasSinDato: missing,
    filasConImporteNoInterpretable: invalidAmounts,
    tipos: counts,
  };
}
