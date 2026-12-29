import { createReports, ReportError } from "@gastos/integrations/mp";
import { inspectCsv } from "@gastos/parsers/settlement";
import { inspectLocal, inspectStatement } from "./local.ts";

const usage = `Uso: npm run mp -- <comando>
  demo                       CSV ficticio, sin conexión
  local RUTA_CSV             analiza un archivo local sin conexión
  statement RUTA_PDF         verifica el resumen mensual en pesos sin conexión
  check                      prueba de acceso al listado
  list                       lista tareas y sus reportes
  schedule-info              consulta la programación actual
  request DESDE HASTA        genera un reporte puntual
  search DESDE HASTA [OFFSET LIMITE]   busca reportes por período
  status ID_TAREA            consulta la tarea
  resolve ID_TAREA           verifica el CSV del detalle y muestra el ID del reporte
  analyze ID_TAREA [ID_REPORTE]        descarga y analiza el CSV verificado
  entry ID_REPORTE [DESDE HASTA]       analiza el CSV de un reporte
  diagnose COMANDO [args]    diagnóstico compartible, solo lecturas
DESDE y HASTA son instantes ISO 8601 con zona.`;

export async function run(args: string[], token?: string, transport?: typeof fetch) {
  const [action, ...params] = args;
  if (!action || action === "--help") return usage;
  if (action === "demo" && !params.length) {
    return {
      origen: "simulación local",
      ...inspectCsv(
        [
          "SOURCE_ID;TRANSACTION_TYPE;TRANSACTION_AMOUNT;TRANSACTION_CURRENCY;TRANSACTION_DATE",
          "A;PAYMENT;125,30;ARS;2026-01-04",
          "B;REFUND;25,50;ARS;2026-01-05",
        ].join("\n"),
      ),
    };
  }
  const client = () => createReports(token, transport);
  const [first, second, third, fourth] = params;
  if (action === "schedule-info" && !params.length) return client().scheduleInfo();
  if (action === "list" && !params.length) return client().list();
  if (action === "check" && !params.length) return client().check();
  if (action === "entry" && params.length === 3 && first && second && third)
    return inspectCsv(await client().downloadEntry(first, [second, third]));
  if (action === "search" && params.length === 4 && first && second && third && fourth) {
    if (!/^\d+$/.test(third) || !/^\d+$/.test(fourth)) throw new ReportError(usage);
    return client().search(first, second, { offset: Number(third), limit: Number(fourth) });
  }
  if (params.length === 2 && first && second) {
    if (action === "analyze") return inspectCsv(await client().download(first, second));
    if (action === "request") return client().requestReport(first, second);
    if (action === "search") return client().search(first, second);
  }
  if (params.length === 1 && first) {
    if (action === "statement") return inspectStatement(first);
    if (action === "local") return inspectLocal(first);
    if (action === "resolve") return client().resolve(first);
    if (action === "status") return client().status(first);
    if (action === "entry") return inspectCsv(await client().downloadEntry(first));
    if (action === "analyze") return inspectCsv(await client().download(first));
  }
  throw new ReportError(usage);
}
