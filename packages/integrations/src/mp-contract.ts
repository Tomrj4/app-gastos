import { z } from "zod";

export const id = z.union([
  z.string().regex(/^(?!APP_USR-|TEST-)[A-Za-z0-9_-]{1,128}$/i),
  z.number().int().nonnegative().transform(String),
]);
const attachmentName = z.string().regex(/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,240}\.(csv|xlsx|json)$/i);
// Los adjuntos complementarios nunca son destinos de descarga.
export const filename = attachmentName.regex(/\.csv$/i);
const format = z.enum(["CSV", "XLSX"]);
const taskStatus = z.enum([
  "pending",
  "processing",
  "processed",
  "failed",
  "deleted",
  // Estados publicados en el OpenAPI de GitHub.
  "in_progress",
  "done",
]);
const flat = z.object({
  id,
  status: taskStatus,
  report_id: id.nullish(),
  format: format.nullish(),
  // El nombre se valida en el momento de descargar.
  file_name: z.string().nullish(),
});
export const task = flat.extend({ report: z.null().optional(), files: z.null().optional() });
export const listEntry = flat.extend({ status: taskStatus.nullish() });
const reportStatus = z.enum([...taskStatus.options, "available", "expired"]);
const searchEntry = z.object({
  id,
  status: reportStatus,
  format: format.nullish(),
  file_name: z.string().nullish(),
});
export const offset = z.number().int().min(0).max(10000);
export const limit = z.number().int().min(1).max(500);
export const searchResponse = z.object({
  results: z.array(searchEntry),
  paging: z.object({
    total: z.number().int().nonnegative(),
    limit,
    offset,
  }),
});

export const configuration = z.object({
  scheduled: z.boolean(),
  frequency: z.object({ type: z.enum(["daily", "weekly", "monthly"]) }).nullish(),
});

// El detalle del panel no garantiza que id sea la tarea ni que report.id sea el ID de /search.
// No consumir URL, fechas, datos de creación ni notificadores.
const metadata = z.object({
  name: z.string().max(1024).nullish(),
  type: z.string().trim().min(1).max(128).nullish(),
});
const nested = z.object({
  id,
  status: reportStatus,
  report: z.object({
    id,
    status: z
      .string()
      .trim()
      .max(128)
      .nullish()
      .transform((value) => {
        if (!value) return value;
        return reportStatus.safeParse(value).data ?? "desconocido";
      }),
  }),
  files: z.array(metadata).nullish(),
  // Evitar elegir entre dos fuentes de archivos o identificadores contradictorias.
  report_id: z.null().optional(),
  file_name: z.null().optional(),
  format: z.null().optional(),
});
export const detail = z.union([task, nested]);
export type NestedDetail = z.infer<typeof nested>;
export type SearchEntry = z.infer<typeof searchEntry>;

export function ready(status: string) {
  return status === "processed" || status === "available" || status === "done";
}

function fileFormat(file: z.infer<typeof metadata>) {
  if (!file.name) return "sin_nombre";
  if (!attachmentName.safeParse(file.name).success) return "nombre_inseguro";
  const type = file.type?.split(";", 1)[0]?.trim().toLowerCase();
  if (type === "json" || type === "application/json")
    return /\.json$/i.test(file.name) ? "JSON" : "conflicto";
  if (type === "csv" || type === "text/csv" || type === "application/csv")
    return /\.csv$/i.test(file.name) ? "CSV" : "conflicto";
  if (
    type === "xlsx" ||
    type === "application/xlsx" ||
    type === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  )
    return /\.xlsx$/i.test(file.name) ? "XLSX" : "conflicto";
  return "tipo_desconocido";
}

export function selectCsv(files: NestedDetail["files"]) {
  const entries = (files ?? []).map((file) => ({ name: file.name, format: fileFormat(file) }));
  const hayXlsx = entries.some((entry) => entry.format === "XLSX");
  const unknown = entries.find(
    (entry) => entry.format !== "CSV" && entry.format !== "XLSX" && entry.format !== "JSON",
  );
  const csv = entries.filter((entry) => entry.format === "CSV");
  const selection =
    unknown?.format ?? (csv.length > 1 ? "ambiguo" : csv.length ? "unico" : "ausente");
  return { selection, hayXlsx, name: selection === "unico" ? csv[0]?.name : null };
}
