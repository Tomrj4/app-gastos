import { createReadStream } from "node:fs";
import { lstat } from "node:fs/promises";
import { isAbsolute } from "node:path";
import { buffer } from "node:stream/consumers";
import { CsvError, inspectCsv } from "@gastos/parsers/settlement";
import { parseStatementPdf, StatementError } from "@gastos/parsers/statement";

// El límite se aplica al leer aunque el archivo crezca después de comprobar su tamaño.
async function localBytes(path: string, extension: ".csv" | ".pdf") {
  const limit = 8 * 1024 * 1024;
  if (!isAbsolute(path) || /^[\\/]{2}/.test(path) || !path.toLowerCase().endsWith(extension))
    throw new Error();
  const info = await lstat(path);
  if (!info.isFile() || info.size > limit) throw new Error();
  const bytes = await buffer(createReadStream(path, { end: limit }));
  if (bytes.length > limit) throw new Error();
  return bytes;
}

export async function inspectLocal(path: string) {
  try {
    const bytes = await localBytes(path, ".csv");
    return inspectCsv(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
  } catch (error) {
    if (error instanceof CsvError) throw error;
    throw new CsvError("Indicá la ruta absoluta de un CSV local UTF-8 de hasta 8 MiB.");
  }
}

export async function inspectStatement(path: string) {
  try {
    const statement = await parseStatementPdf(await localBytes(path, ".pdf"));
    return {
      entidad: statement.entity,
      moneda: statement.currency,
      desde: statement.period.start,
      hasta: statement.period.end,
      movimientos: statement.movements.length,
      conciliado: true,
    };
  } catch (error) {
    if (error instanceof StatementError) throw error;
    throw new StatementError("pdf_ilegible");
  }
}
