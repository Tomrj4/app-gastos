import { createReadStream } from "node:fs";
import { lstat } from "node:fs/promises";
import { isAbsolute } from "node:path";
import { CsvError, inspectCsv } from "@gastos/parsers/settlement";

// Solo un archivo local elegido explícitamente. Nunca aceptar rutas de una respuesta HTTP.
export async function inspectLocal(path: string) {
  const limit = 8 * 1024 * 1024;
  if (!isAbsolute(path) || /^[\\/]{2}/.test(path) || !/\.csv$/i.test(path))
    throw new CsvError("Indicá la ruta absoluta de un CSV local.");
  try {
    const info = await lstat(path);
    if (!info.isFile() || info.size > limit)
      throw new CsvError("Se requiere un CSV de hasta 8 MiB.");
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let csv = "";
    let size = 0;
    for await (const chunk of createReadStream(path, { end: limit })) {
      size += chunk.length;
      if (size > limit) throw new CsvError("El CSV excede 8 MiB.");
      csv += decoder.decode(chunk, { stream: true });
    }
    return inspectCsv(csv + decoder.decode());
  } catch (error) {
    if (error instanceof CsvError) throw error;
    throw new CsvError("No se pudo leer el CSV local como UTF-8.");
  }
}
