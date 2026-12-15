import { ReportHttpError } from "@gastos/integrations/mp";
import { CsvError } from "@gastos/parsers/settlement";
import { run } from "./cli.ts";

// Proyección cerrada. No serializar el resultado original, argumentos ni excepciones.
const commands = ["demo", "check", "list", "search", "status", "analyze", "entry"];
export async function diagnose(args: string[], token?: string, transport?: typeof fetch) {
  const command = commands.find((name) => name === args[0]);
  if (!command) return { ok: false, error: "solo_consultas" };
  const base = { comando: command };
  if (command !== "demo" && !token) return { ...base, ok: false, error: "sin_credencial" };
  try {
    const output = await run(args, token, transport);
    if (typeof output === "string") return { ...base, ok: false, error: "argumentos" };
    const success = { ...base, ok: true };
    if ("columnasReconocidas" in output) {
      return {
        ...success,
        csv: {
          columnas: output.columnasReconocidas,
          columnasAdicionales: output.otrasColumnas > 0,
          camposAusentes: output.camposAusentes,
          hayTiposDesconocidos: Boolean(output.tipos.OTRO),
          revisarFormatoImporte: output.filasConImporteNoInterpretable > 0,
        },
      };
    }
    if ("status" in output) return { ...success, estado: output.status };
    return success;
  } catch (error) {
    if (error instanceof ReportHttpError) return { ...base, ok: false, http: error.status };
    return {
      ...base,
      ok: false,
      error: error instanceof CsvError ? "csv_incompatible" : "consulta_no_completada",
    };
  }
}
