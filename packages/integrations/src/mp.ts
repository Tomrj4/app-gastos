import { z } from "zod";

const root = "https://api.mercadopago.com/v1/account/settlement_report";
const id = z.union([
  z.string().regex(/^(?!APP_USR-|TEST-)[A-Za-z0-9_-]{1,128}$/i),
  z.number().int().nonnegative().transform(String),
]);
const filename = z.string().regex(/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,240}\.(csv|xlsx)$/i);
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
const task = z.object({
  id,
  status: taskStatus,
  report_id: id.nullish(),
  format: format.nullish(),
  // El nombre se valida en el momento de descargar.
  file_name: z.string().nullish(),
});
const listEntry = task.extend({ status: taskStatus.nullish() });
const searchEntry = z.object({
  id,
  status: z.enum([...taskStatus.options, "available", "expired"]),
  format: format.nullish(),
  file_name: z.string().nullish(),
});
const offset = z.number().int().min(0).max(10000);
const limit = z.number().int().min(1).max(500);
const searchResponse = z.object({
  results: z.array(searchEntry),
  paging: z.object({
    total: z.number().int().nonnegative(),
    limit,
    offset,
  }),
});
const instant = z.iso.datetime({ offset: true }).refine((s) => Number.isFinite(Date.parse(s)));
const range = z
  .tuple([instant, instant])
  .refine(([start, end]) => Date.parse(start) < Date.parse(end));

export class ReportError extends Error {}
export class ReportHttpError extends ReportError {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function validate<T>(
  schema: z.ZodType<T>,
  value: unknown,
  message = "Respuesta incompatible con el contrato de reportes.",
): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new ReportError(message);
  return result.data;
}

function period(begin: string, end: string) {
  const [a, b] = validate(
    range,
    [begin, end],
    "Indicá dos instantes ISO 8601 con zona, en orden creciente.",
  );
  return { begin_date: new Date(a).toISOString(), end_date: new Date(b).toISOString() };
}

// El límite se aplica sobre lo leído, incluso con compresión o sin Content-Length.
async function read(response: Response, limit: number) {
  if (!response.body) throw new ReportError("Respuesta vacía.");
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let text = "";
  let bytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return text + decoder.decode();
      bytes += value.byteLength;
      if (bytes > limit)
        throw new ReportError("Reporte o respuesta demasiado grande. Reducí el período.");
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel().catch(() => undefined);
  }
}

export function createReports(token: string | undefined, transport: typeof fetch = fetch) {
  const secret = validate(
    z.string().regex(/^[\x21-\x7e]{1,4096}$/),
    token,
    "Falta MP_ACCESS_TOKEN o su formato es inválido.",
  );
  // Ningún argumento del usuario elige destino, método, cabeceras ni campos del POST.
  type Query = "/list" | `/task/${string}` | `/search?${string}`;
  type Operation =
    | { kind: "query"; path: Query }
    | { kind: "generate"; period: ReturnType<typeof period> }
    | { kind: "download"; name: string };

  async function request(operation: Operation) {
    const csv = operation.kind === "download";
    const path = csv
      ? `/${validate(filename, operation.name)}`
      : operation.kind === "query"
        ? operation.path
        : "";
    const body = operation.kind === "generate" ? operation.period : undefined;
    try {
      const response = await transport(root + path, {
        method: body ? "POST" : "GET",
        headers: {
          Authorization: `Bearer ${secret}`,
          Accept: csv ? "text/csv" : "application/json",
          ...(body ? { "Content-Type": "application/json" } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
        redirect: "error",
        signal: AbortSignal.timeout(30000),
      });
      const expectedStatus = operation.kind === "generate" ? 202 : 200;
      if (response.status !== expectedStatus) {
        await response.body?.cancel();
        const hints: Record<number, string> = {
          203: "El proveedor no creó el reporte. Revisá el rango y el listado antes de volver a solicitarlo.",
          400: "Revisá el período y requisitos del reporte.",
          401: "Revisá la credencial.",
          403: "Revisá permisos y habilitación de la cuenta.",
          404: "Recurso o ruta no disponible.",
          429: "Límite alcanzado. Esperá antes de volver a consultar.",
        };
        throw new ReportHttpError(
          response.status,
          `HTTP ${response.status}. ${hints[response.status] ?? "No se pudo confirmar la operación."}`,
        );
      }
      if (
        csv &&
        !/^(text\/csv|text\/plain|application\/(csv|octet-stream))(;|$)/i.test(
          response.headers.get("content-type") ?? "",
        )
      ) {
        await response.body?.cancel();
        throw new ReportError("Tipo de archivo inesperado.");
      }
      return await read(response, csv ? 8 * 1024 * 1024 : 1024 * 1024);
    } catch (e) {
      if (e instanceof ReportError) throw e;
      throw new ReportError(
        "Error de red, tiempo agotado o codificación inválida. Revisá el listado antes de repetir una solicitud.",
      );
    }
  }
  async function json(operation: Exclude<Operation, { kind: "download" }>): Promise<unknown> {
    const text = await request(operation);
    try {
      return JSON.parse(text);
    } catch {
      throw new ReportError("Respuesta JSON inválida.");
    }
  }
  function allowedId(value: string | undefined | null, message: string) {
    if (value === secret) throw new ReportError(message);
  }

  function taskSummary(item: z.infer<typeof listEntry>) {
    allowedId(item.id, "ID de tarea inválido.");
    allowedId(item.report_id, "ID de reporte inválido.");
    return {
      id: item.id,
      status: item.status ?? undefined,
      report_id: item.report_id,
      format: item.format ?? undefined,
    };
  }

  async function status(taskId: string) {
    const safe = validate(id, taskId, "ID de tarea inválido.");
    allowedId(safe, "ID de tarea inválido.");
    const result = validate(task, await json({ kind: "query", path: `/task/${safe}` }));
    if (result.id !== safe) throw new ReportError("La tarea devuelta no coincide.");
    allowedId(result.report_id, "ID de reporte inválido.");
    return result;
  }

  async function listing() {
    const items = validate(z.array(listEntry), await json({ kind: "query", path: "/list" }));
    return items.map(taskSummary);
  }

  async function searchPage(params: URLSearchParams) {
    const page = validate(searchResponse, await json({ kind: "query", path: `/search?${params}` }));
    for (const row of page.results) allowedId(row.id, "ID de reporte inválido.");
    return page;
  }

  async function downloadFile(item: Pick<z.infer<typeof searchEntry>, "file_name" | "format">) {
    if (item.format === "XLSX" || item.file_name?.toLowerCase().endsWith(".xlsx")) {
      throw new ReportError(
        "El proveedor ofrece un XLSX. La CLI analiza CSV. Buscá un CSV existente para ese período.",
      );
    }
    if (!item.file_name) throw new ReportError("El reporte todavía no tiene nombre de archivo.");
    const name = validate(filename, item.file_name, "Nombre o extensión de archivo no admitidos.");
    if (name.includes(secret)) throw new ReportError("Nombre de archivo no admitido.");
    return request({ kind: "download", name });
  }

  async function downloadByReportId(reportId: string, dates?: ReturnType<typeof period>) {
    const safe = validate(id, reportId, "ID de reporte inválido.");
    allowedId(safe, "ID de reporte inválido.");
    const page = await searchPage(new URLSearchParams({ id: safe, ...dates }));
    const matches = page.results.filter((row) => row.id === safe);
    const result = matches[0];
    if (matches.length !== 1 || !result || page.paging.total > page.results.length) {
      throw new ReportError("No hay un reporte inequívoco para el ID consultado.");
    }
    if (
      result.status !== "processed" &&
      result.status !== "available" &&
      result.status !== "done"
    ) {
      throw new ReportError(`Reporte sin archivo disponible: ${result.status}`);
    }
    return downloadFile(result);
  }

  return {
    async downloadEntry(reportId: string, dates?: [string, string]) {
      return downloadByReportId(reportId, dates && period(...dates));
    },
    async check() {
      await listing();
      return { acceso: "listado autorizado" };
    },
    async list() {
      return { reportes: await listing() };
    },
    async search(begin: string, end: string, pagination?: { offset: number; limit: number }) {
      const params = new URLSearchParams(period(begin, end));
      if (pagination) {
        params.set(
          "offset",
          String(validate(offset, pagination.offset, "Offset inválido (0 a 10000).")),
        );
        params.set(
          "limit",
          String(validate(limit, pagination.limit, "Límite inválido (1 a 500).")),
        );
      }
      const { results, paging } = await searchPage(params);
      return {
        reportes: results.map(({ id, status, format }) => ({
          id,
          status,
          format: format ?? undefined,
        })),
        total: paging.total,
        paging,
      };
    },
    async requestReport(begin: string, end: string) {
      const item = validate(task, await json({ kind: "generate", period: period(begin, end) }));
      return { ...taskSummary(item), status: item.status };
    },
    async status(taskId: string) {
      const item = await status(taskId);
      return { ...taskSummary(item), status: item.status };
    },
    async download(taskId: string) {
      const current = await status(taskId);
      if (current.status !== "processed" && current.status !== "done") {
        throw new ReportError(`Tarea sin reporte disponible: ${current.status}`);
      }
      // Las URL de respuesta se descartan. El nombre proviene de los metadatos del reporte.
      if (current.file_name || current.format === "XLSX") return downloadFile(current);
      if (current.report_id) return downloadByReportId(current.report_id);
      throw new ReportError("La tarea procesada todavía no identifica un archivo ni un reporte.");
    },
  };
}
