import { createReports, ReportError } from "@gastos/integrations/mp";
import { inspectCsv } from "@gastos/parsers/settlement";

const usage = `Uso: npm run mp -- <comando>
  demo                       CSV ficticio, sin conexión
  check                      prueba de acceso al listado
  list                       lista reportes (primera página)
  request DESDE HASTA        genera un reporte puntual
  search DESDE HASTA         busca reportes (primera página)
  status ID                  consulta la tarea
  analyze ID                 descarga y analiza en memoria
  entry ID DESDE HASTA       analiza un reporte disponible de search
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
  const [first, second, third] = params;
  if (action === "list" && !params.length) return client().list();
  if (action === "check" && !params.length) return client().check();
  if (action === "entry" && params.length === 3 && first && second && third)
    return inspectCsv(await client().downloadEntry(first, second, third));
  if (params.length === 2 && first && second) {
    if (action === "request") return client().requestReport(first, second);
    if (action === "search") return client().search(first, second);
  }
  if (params.length === 1 && first) {
    if (action === "status") return client().status(first);
    if (action === "analyze") return inspectCsv(await client().download(first));
  }
  throw new ReportError(usage);
}
