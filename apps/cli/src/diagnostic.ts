import { AmbiguousReportError, ReportError, ReportHttpError } from "@gastos/integrations/mp";
import { CsvError } from "@gastos/parsers/settlement";
import { StatementError } from "@gastos/parsers/statement";
import { run } from "./cli.ts";

// Proyección cerrada. No serializar el resultado original, argumentos ni excepciones.
const offline = ["demo", "local", "statement"];
const commands = [
  ...offline,
  "schedule-info",
  "check",
  "list",
  "search",
  "status",
  "resolve",
  "analyze",
  "entry",
];
export async function diagnose(args: string[], token?: string, transport?: typeof fetch) {
  const command = commands.find((name) => name === args[0]);
  if (!command) return { ok: false, error: "solo_consultas" };
  const base = { comando: command };
  if (!offline.includes(command) && !token) return { ...base, ok: false, error: "sin_credencial" };
  try {
    const output = await run(args, token, transport);
    if (typeof output === "string") return { ...base, ok: false, error: "argumentos" };
    const success = { ...base, ok: true };
    if ("conciliado" in output) return { ...success, conciliado: output.conciliado };
    if ("columnasReconocidas" in output) {
      return {
        ...success,
        csv: {
          columnas: output.columnasReconocidas,
          columnasAdicionales: output.otrasColumnas > 0,
          camposAusentes: output.camposAusentes,
          hayTiposDesconocidos: Boolean(output.tipos.OTRO),
          ...(output.filasConFechaNoInterpretable !== undefined && {
            revisarFormatoFecha: output.filasConFechaNoInterpretable > 0,
          }),
          revisarFormatoImporte: output.filasConImporteNoInterpretable > 0,
        },
      };
    }
    if ("contrato" in output)
      return {
        ...success,
        contrato: output.contrato,
        estado: output.status,
        estadoInterno: output.estadoInterno,
        sinEstadoInterno: output.sinEstadoInterno,
        coincideId: output.coincideId,
        csv: output.csv,
        hayXlsx: output.hayXlsx,
      };
    if ("status" in output) return { ...success, estado: output.status };
    return success;
  } catch (error) {
    if (error instanceof StatementError) return { ...base, ok: false, error: error.code };
    if (error instanceof ReportHttpError) return { ...base, ok: false, http: error.status };
    if (error instanceof AmbiguousReportError)
      return { ...base, ok: false, error: error.code, motivo: error.reason };
    if (error instanceof ReportError)
      return { ...base, ok: false, error: error.code, ...(error.field && { campo: error.field }) };
    return {
      ...base,
      ok: false,
      error: error instanceof CsvError ? "csv_incompatible" : "consulta_no_completada",
    };
  }
}
