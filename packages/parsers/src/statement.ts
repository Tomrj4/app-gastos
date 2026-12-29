import { Worker } from "node:worker_threads";
import type { PdfLine } from "./pdf-text.ts";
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
  const text = header.replace(/ *: */g, " ");
  const ordered = new RegExp(`\\b${horizontal}(?= |$)`, "i").exec(text);
  // En el resumen con etiquetas cada importe acompaña a su propio rótulo.
  const [opening, inflows, outflows, closing] =
    ordered?.slice(1) ??
    labels.map((label) => {
      const pattern = new RegExp(`\\b${label} (${money})(?= |$)`, "gi");
      const [match, duplicate] = text.matchAll(pattern);
      if (!match || duplicate) throw new StatementError("formato_incompatible");
      return match[1];
    });
  return {
    opening: cents(opening),
    inflows: cents(inflows),
    outflows: cents(outflows),
    closing: cents(closing),
  };
}

const columns = /^fecha +descripci[oó]n +id +de +la +operaci[oó]n +valor +saldo$/i;
const splitColumns = /^fecha +descripci[oó]n +valor +saldo$/i;
const dated = /^\d{2}-\d{2}-\d{4}\b/;
const provider = /\bmercado ?pago\b|\bmercado ?libre s\.?r\.?l\.?/i;
const footer =
  /^(?:mercado ?libre s\.?r\.?l\.?|mercado ?pago (?:s\.?r\.?l\.?|es una marca\b)|fecha de (?:generaci[oó]n|emisi[oó]n)\b|www\.mercadopago\.)/i;
const pageNumber = /^(?:p[aá]gina )?(\d+) *(?:\/|de) *(\d+)$/i;
const amounts = new RegExp(`(?:^| )(\\d+) +(${money}) +(${money})$`);

function movement(lines: string[], page: number, row: number, dateIndex = 0) {
  const head = lines[dateIndex] ?? "";
  const first = head.match(/^(\d{2})-(\d{2})-(\d{4})(?: +|$)/);
  if (!first) throw new StatementError("fila_invalida", page, row);
  const civil = date(first[1], first[2], first[3]);
  lines[dateIndex] = head.slice(first[0].length);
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

// En la tabla con encabezado de tres renglones, la fecha está a mitad de altura de la descripción.
// Reflejar el primer renglón respecto de la fecha delimita el último, incluso si
// las filas vecinas tienen distinta cantidad de líneas.
function centeredRows(lines: PdfLine[], page: number) {
  const rows: ReturnType<typeof movement>[] = [];
  const tolerance = 2; // Puntos del PDF, como al agrupar fragmentos en un renglón.
  let start = 0;
  for (const [index, anchor] of lines.entries()) {
    const stamp = dated.exec(anchor.text)?.[0];
    if (!stamp) continue;
    const invalid = () => new StatementError("fila_invalida", page, rows.length + 1);
    const first = lines[start];
    const fields = amounts.exec(anchor.text);
    if (!first || !fields) throw invalid();
    // Los extremos de la fecha y la referencia delimitan la columna de descripción.
    const dateBox = anchor.spans.findLast((span) => span.start < stamp.length);
    const idBox = anchor.spans.find((span) => span.start === fields.index + 1);
    if (!dateBox || !idBox || dateBox.right >= idBox.x) throw invalid();

    const bottom = 2 * anchor.y - first.y;
    let end = index;
    while ((lines[end]?.y ?? -Infinity) > bottom + tolerance) end++;
    const last = lines[end],
      next = lines[end + 1];
    if (!last || Math.abs(last.y - bottom) > tolerance || (next && next.y >= bottom - tolerance))
      throw invalid();

    const group = lines.slice(start, end + 1);
    for (const line of group) {
      if (line !== anchor && dated.test(line.text)) throw invalid();
      for (const span of line.spans) {
        if (line === anchor && (span.start < stamp.length || span.start >= idBox.start)) continue;
        if (span.x < dateBox.right || span.right > idBox.x) throw invalid();
      }
    }
    const text = group.map((line) => line.text);
    rows.push(movement(text, page, rows.length + 1, index - start));
    start = end + 1;
  }
  if (start !== lines.length) throw new StatementError("fila_invalida", page, rows.length + 1);
  return rows;
}

// En el formato con encabezado horizontal, la fecha abre el movimiento.
function sequentialRows(lines: string[], page: number) {
  const rows: string[][] = [];
  for (const line of lines) {
    if (columns.test(line)) continue;
    const previous = rows.at(-1);
    if (!previous || dated.test(line)) rows.push([line]);
    else previous.push(line);
  }
  return rows.map((group, index) => movement(group, page, index + 1));
}

// Cada página conserva el orden visual de sus renglones. La referencia puede repetirse.
export function parseStatement(pages: readonly (string | PdfLine[])[]) {
  const movements: ReturnType<typeof movement>[] = [];
  let header = "";
  let recognizedProvider = false;
  for (const [index, source] of pages.entries()) {
    const lines =
      typeof source === "string"
        ? source
            .split(/\r?\n/)
            .map((line) => line.trim().replace(/[\t\u00a0]/g, " "))
            .filter(Boolean)
        : source.map((line) => line.text);
    if (lines.some((line) => line.length > 4096)) throw new StatementError("formato_incompatible");
    const start = lines.findIndex((line) => columns.test(line) || splitColumns.test(line));
    if (start < 0) throw new StatementError("formato_incompatible");
    const split = splitColumns.test(lines[start] ?? "");
    if (
      split &&
      (!/^id +de +la$/i.test(lines[start - 1] ?? "") ||
        !/^operaci[oó]n$/i.test(lines[start + 1] ?? "") ||
        typeof source === "string")
    )
      throw new StatementError("formato_incompatible");
    const intro = lines.slice(0, split ? start - 1 : start);
    if (intro.some((line) => dated.test(line) && amounts.test(line)))
      throw new StatementError("formato_incompatible");
    const top = intro.join(" ").replace(/ +/g, " ");
    if (index === 0) header = top;
    recognizedProvider ||= provider.test(top);

    const page = index + 1;
    const from = split ? start + 2 : start + 1;
    const foot = lines.findIndex(
      (line, i) => i >= from && (footer.test(line) || pageNumber.test(line)),
    );
    const end = foot === -1 ? lines.length : foot;
    const rows =
      split && typeof source !== "string"
        ? centeredRows(source.slice(from, end), page)
        : sequentialRows(lines.slice(from, end), page);
    if (!rows.length) throw new StatementError("fila_invalida", page, 1);
    movements.push(...rows);

    for (const line of lines.slice(end)) {
      const number = pageNumber.exec(line);
      if (number && (Number(number[1]) !== page || Number(number[2]) !== pages.length))
        throw new StatementError("formato_incompatible");
      if (dated.test(line) || amounts.test(line))
        throw new StatementError("fila_invalida", page, rows.length + 1);
      recognizedProvider ||= provider.test(line);
    }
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
    const pages = await new Promise<PdfLine[][]>((resolve, reject) => {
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
