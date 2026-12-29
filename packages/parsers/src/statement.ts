import { Worker } from "node:worker_threads";
import { minorUnits, validCivilDate } from "./values.ts";

const errors = {
  pdf_ilegible: "No se pudo leer el PDF local. Revisá el formato, el cifrado y los límites.",
  formato_incompatible: "No se reconoció la estructura del resumen de Mercado Pago en pesos.",
  periodo_invalido: "No se pudo verificar el período del resumen.",
  fila_invalida: "Hay una fila incompleta o con un formato inesperado.",
  fecha_invalida: "La fecha de operación es inválida o está fuera del período.",
  saldo_inconsistente: "El saldo posterior no coincide con el saldo anterior más el movimiento.",
  entradas_inconsistentes: "La suma de entradas difiere del total informado.",
  salidas_inconsistentes: "La suma de salidas difiere del total informado.",
  saldo_final_inconsistente: "El saldo final no coincide con los movimientos.",
};

export class StatementError extends Error {
  readonly code: keyof typeof errors;
  constructor(code: keyof typeof errors, page?: number, row?: number) {
    super(errors[code] + (page && row ? ` Página ${page}, fila ${row}.` : ""));
    this.code = code;
  }
}

function date(day = "", month = "", year = "") {
  return `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
}

function period(header: string) {
  const numeric =
    /(\d{2})[-/](\d{2})[-/](\d{4}) (?:al|a|hasta el|hasta|-) (\d{2})[-/](\d{2})[-/](\d{4})\b/i.exec(
      header,
    );
  let start: string, end: string;
  if (numeric) {
    start = date(numeric[1], numeric[2], numeric[3]);
    end = date(numeric[4], numeric[5], numeric[6]);
  } else {
    const months =
      "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(
        " ",
      );
    const span =
      /\b(\d{1,2})(?: de ([a-z]+)(?: de (\d{4}))?)? al (\d{1,2}) de ([a-z]+) de (\d{4})\b/.exec(
        header.toLowerCase(),
      );
    if (!span?.[5]) throw new StatementError("periodo_invalido");
    const month = (name: string) => String(months.indexOf(name) + 1);
    start = date(span[1], month(span[2] ?? span[5]), span[3] ?? span[6]);
    end = date(span[4], month(span[5]), span[6]);
  }
  if (!validCivilDate(start) || !validCivilDate(end) || start > end)
    throw new StatementError("periodo_invalido");
  return { start, end };
}

// Primero verificar la agrupación argentina. Quitar puntos sin validarla alteraría el valor.
const money = String.raw`(?:[+−-] ?\$?|\$ ?[+−-]?)? ?(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}`;
function cents(value = "") {
  const amount = minorUnits(value.replace(/[ .$]/g, "").replace("−", "-"));
  if (amount === null) throw new StatementError("fila_invalida");
  return amount;
}

function totals(header: string) {
  const labels = [
    "saldo inicial",
    "(?:total de entradas|entradas(?: totales)?)",
    "(?:total de salidas|salidas(?: totales)?)",
    "saldo final",
  ];
  const horizontal = [...labels, ...labels.map(() => `(${money})`)].join(" ");
  const vertical = labels.map((label) => `${label} (${money})`).join(" ");
  const text = header.replace(/ *: */g, " ");
  const read = (pattern: string) => new RegExp(`\\b${pattern}(?= |$)`, "i").exec(text);
  const values = read(horizontal) ?? read(vertical);
  if (!values) throw new StatementError("formato_incompatible");
  const [, opening, inflows, outflows, closing] = values;
  return {
    opening: cents(opening),
    inflows: cents(inflows),
    outflows: cents(outflows),
    closing: cents(closing),
  };
}

const columns = /^fecha +descripci[oó]n +id +de +la +operaci[oó]n +valor +saldo$/i;
const provider = /\bmercado ?pago\b|\bmercado ?libre s\.?r\.?l\.?/i;
const footer =
  /^(?:mercado ?libre s\.?r\.?l\.?|mercado ?pago (?:s\.?r\.?l\.?|es una marca\b)|fecha de (?:generaci[oó]n|emisi[oó]n)\b|www\.mercadopago\.)/i;
const pageNumber = /^(?:p[aá]gina )?(\d+) *(?:\/|de) *(\d+)$/i;
const amounts = new RegExp(`(?:^| )(\\d+) +(${money}) +(${money})$`);

function movement(lines: string[], page: number, row: number) {
  const head = lines[0] ?? "";
  const first = head.match(/^(\d{2})-(\d{2})-(\d{4})(?: +|$)/);
  if (!first) throw new StatementError("fila_invalida", page, row);
  const civil = date(first[1], first[2], first[3]);
  lines[0] = head.slice(first[0].length);
  const description: string[] = [];
  let fields: RegExpExecArray | null = null;
  for (const line of lines) {
    const match = amounts.exec(line);
    if (match) {
      if (fields) throw new StatementError("fila_invalida", page, row);
      fields = match;
    }
    const part = match ? line.slice(0, match.index).trimEnd() : line;
    if (/\d+,\d{2}(?: |$)|^\d{1,2}[-/]\d{1,2}[-/]/.test(part))
      throw new StatementError("fila_invalida", page, row);
    if (part) description.push(part);
  }
  if (!fields?.[1] || !description.length) throw new StatementError("fila_invalida", page, row);
  return {
    date: civil,
    description: description.join("\n"),
    reference: fields[1],
    amount: cents(fields[2]),
    balance: cents(fields[3]),
    page,
    row,
  };
}

// Cada página conserva el orden visual de sus renglones. La referencia puede repetirse.
export function parseStatement(pages: readonly string[]) {
  const movements: ReturnType<typeof movement>[] = [];
  let header = "";
  let recognizedProvider = false;
  for (const [index, text] of pages.entries()) {
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim().replace(/[\t\u00a0]/g, " "))
      .filter(Boolean);
    if (lines.some((line) => line.length > 4096)) throw new StatementError("formato_incompatible");
    const start = lines.findIndex((line) => columns.test(line));
    if (start < 0) throw new StatementError("formato_incompatible");
    const top = lines.slice(0, start).join(" ").replace(/ +/g, " ");
    if (
      lines.slice(0, start).some((line) => /^\d{2}-\d{2}-\d{4} /.test(line) && amounts.test(line))
    )
      throw new StatementError("formato_incompatible");
    if (index === 0) header = top;
    recognizedProvider ||= provider.test(top);
    const page = index + 1;
    let row = 0;
    let pending: string[] = [];
    function finish() {
      if (pending.length) movements.push(movement(pending, page, ++row));
      pending = [];
    }
    let inFooter = false;
    for (const line of lines.slice(start + 1)) {
      const number = pageNumber.exec(line);
      if (number) {
        if (Number(number[1]) !== page || Number(number[2]) !== pages.length)
          throw new StatementError("formato_incompatible");
        inFooter = true;
      }
      if (footer.test(line)) inFooter = true;
      if (inFooter) {
        if (/^\d{2}-\d{2}-\d{4}\b/.test(line) || amounts.test(line))
          throw new StatementError("fila_invalida", page, row + 1);
        recognizedProvider ||= provider.test(line);
        continue;
      }
      if (columns.test(line)) continue;
      if (/^\d{2}-\d{2}-\d{4}\b/.test(line)) finish();
      pending.push(line);
    }
    finish();
    if (!row) throw new StatementError("fila_invalida", page, 1);
  }
  if (!recognizedProvider || !/\bresumen de cuenta en pesos\b/i.test(header))
    throw new StatementError("formato_incompatible");
  const range = period(header);
  const summary = totals(header);
  let balance = summary.opening,
    incoming = 0n,
    outgoing = 0n;
  for (const item of movements) {
    if (!validCivilDate(item.date) || item.date < range.start || item.date > range.end)
      throw new StatementError("fecha_invalida", item.page, item.row);
    balance += item.amount;
    if (balance !== item.balance)
      throw new StatementError("saldo_inconsistente", item.page, item.row);
    if (item.amount > 0n) incoming += item.amount;
    if (item.amount < 0n) outgoing -= item.amount;
  }
  if (incoming !== summary.inflows) throw new StatementError("entradas_inconsistentes");
  // El resumen puede expresar el total de salidas con signo o como magnitud.
  if (outgoing !== (summary.outflows < 0n ? -summary.outflows : summary.outflows))
    throw new StatementError("salidas_inconsistentes");
  if (balance !== summary.closing) throw new StatementError("saldo_final_inconsistente");
  return { entity: "Mercado Pago", currency: "ARS", period: range, ...summary, movements };
}

// El hilo permite interrumpir la extracción y evita que advertencias de PDF.js lleguen a la terminal.
export async function parseStatementPdf(data: Uint8Array) {
  if (data.length > 8 * 1024 * 1024 || new TextDecoder().decode(data.subarray(0, 5)) !== "%PDF-")
    throw new StatementError("pdf_ilegible");
  const worker = new Worker(new URL("./pdf-text.ts", import.meta.url), {
    workerData: data,
    stdout: true,
    stderr: true,
    env: {},
    execArgv: [],
    resourceLimits: { maxOldGenerationSizeMb: 256 },
  });
  worker.stdout.resume();
  worker.stderr.resume();
  const timeout = setTimeout(() => void worker.terminate(), 30000);
  try {
    const pages = await new Promise<string[]>((resolve, reject) => {
      const fail = () => reject(new StatementError("pdf_ilegible"));
      worker.once("message", resolve);
      worker.once("error", fail);
      worker.once("exit", fail);
    });
    return parseStatement(pages);
  } finally {
    clearTimeout(timeout);
    await worker.terminate();
  }
}
