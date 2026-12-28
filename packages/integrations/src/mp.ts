import { z } from "zod";
import {
  configuration,
  detail,
  filename,
  id,
  limit,
  listEntry,
  type NestedDetail,
  offset,
  ready,
  type SearchEntry,
  searchResponse,
  selectCsv,
  task,
} from "./mp-contract.ts";

const root = "https://api.mercadopago.com/v1/account/settlement_report";
const instant = z.iso.datetime({ offset: true }).refine((s) => Number.isFinite(Date.parse(s)));
const range = z
  .tuple([instant, instant])
  .refine(([start, end]) => Date.parse(start) < Date.parse(end));

type Failure =
  | "consulta_no_completada"
  | "esquema_incompatible"
  | "identidad_diferente"
  | "archivo_ausente"
  | "archivo_ambiguo"
  | "archivo_no_admitido"
  | "no_disponible";

export class ReportError extends Error {
  readonly code: Failure;
  readonly field?: string;
  constructor(message: string, code: Failure = "consulta_no_completada", field?: string) {
    super(message);
    this.code = code;
    if (field) this.field = field;
  }
}
export class ReportHttpError extends ReportError {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function validate<T>(schema: z.ZodType<T>, value: unknown, message?: string): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    if (message) throw new ReportError(message);
    // Identificar el primer campo conocido sin exponer valores, índices ni claves externas.
    const path = result.error.issues[0]?.path;
    const field = ["id", "status", "report_id", "format", "file_name"].find(
      (key) => path?.at(-1) === key,
    );
    throw new ReportError(
      "Respuesta incompatible con el contrato de reportes.",
      "esquema_incompatible",
      field,
    );
  }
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
  type Query = "/config" | "/list" | `/task/${string}` | `/search?${string}`;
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
          404:
            operation.kind === "generate"
              ? "Generación sin confirmar. Revisá los reportes existentes y la habilitación antes de repetir."
              : "Recurso o ruta no disponible.",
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
    const result = validate(detail, await json({ kind: "query", path: `/task/${safe}` }));
    allowedId(result.id, "ID de detalle inválido.");
    if (result.report) {
      allowedId(result.report.id, "ID de reporte inválido.");
    } else if (result.id !== safe) {
      throw new ReportError("La tarea devuelta no coincide.", "identidad_diferente");
    }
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

  async function downloadFile(item: Pick<SearchEntry, "file_name" | "format">) {
    if (item.format === "XLSX" || item.file_name?.toLowerCase().endsWith(".xlsx")) {
      throw new ReportError(
        "El proveedor ofrece un XLSX. La CLI analiza CSV. Buscá un CSV existente para ese período.",
        "archivo_no_admitido",
      );
    }
    if (!item.file_name)
      throw new ReportError("El reporte todavía no tiene nombre de archivo.", "archivo_ausente");
    const name = item.file_name;
    if (!filename.safeParse(name).success || name.includes(secret))
      throw new ReportError("Nombre o extensión de archivo no admitidos.", "archivo_no_admitido");
    return request({ kind: "download", name });
  }

  async function downloadByReportId(reportId: string, dates?: ReturnType<typeof period>) {
    const safe = validate(id, reportId, "ID de reporte inválido.");
    allowedId(safe, "ID de reporte inválido.");
    const page = await searchPage(new URLSearchParams({ id: safe, ...dates }));
    return downloadMatch(page, (row) => row.id === safe);
  }

  function downloadMatch(
    page: z.infer<typeof searchResponse>,
    matches: (row: SearchEntry) => boolean,
  ) {
    const candidates = page.results.filter(matches);
    const result = candidates[0];
    if (
      page.paging.offset !== 0 ||
      page.paging.total !== page.results.length ||
      candidates.length > 1
    )
      throw new ReportError("No hay un reporte inequívoco para la consulta.", "archivo_ambiguo");
    if (!result) throw new ReportError("No se encontró el reporte exacto.", "archivo_ausente");
    if (!ready(result.status)) {
      throw new ReportError(`Reporte sin archivo disponible: ${result.status}`, "no_disponible");
    }
    return downloadFile(result);
  }

  async function downloadNested(current: NestedDetail, taskId: string) {
    if (current.id !== taskId)
      throw new ReportError(
        "El ID del detalle difiere de la tarea. Usá search y entry de forma independiente.",
        "identidad_diferente",
      );
    if (current.status !== "available" || (current.report.status && !ready(current.report.status)))
      throw new ReportError("Disponibilidad del reporte sin confirmar.", "no_disponible");
    const { name, selection } = selectCsv(current.files);
    if (selection === "ambiguo")
      throw new ReportError("Hay varios CSV. No se puede elegir uno.", "archivo_ambiguo");
    if (selection === "ausente" || selection === "sin_nombre")
      throw new ReportError("El detalle no identifica un CSV.", "archivo_ausente");
    if (!name || name.includes(secret))
      throw new ReportError("Nombre o tipo de archivo sin confirmar.", "archivo_no_admitido");
    // files[].name no está documentado como file_name. Exigir confirmación independiente.
    const page = await searchPage(new URLSearchParams({ file_name: name }));
    return downloadMatch(page, (row) => row.file_name === name);
  }

  return {
    async scheduleInfo() {
      const config = validate(configuration, await json({ kind: "query", path: "/config" }));
      return { programado: config.scheduled, frecuencia: config.frequency?.type ?? null };
    },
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
      if (item.report) {
        const { selection, hayXlsx } = selectCsv(item.files);
        return {
          contrato: "anidado" as const,
          coincideId: item.id === taskId,
          status: item.status,
          estadoInterno: item.report.status,
          csv: selection,
          hayXlsx,
        };
      }
      return { ...taskSummary(item), status: item.status };
    },
    async download(taskId: string) {
      const current = await status(taskId);
      if (current.report) return downloadNested(current, taskId);
      if (current.status !== "processed" && current.status !== "done") {
        throw new ReportError(`Tarea sin reporte disponible: ${current.status}`, "no_disponible");
      }
      // Las URL de respuesta se descartan. El nombre proviene de los metadatos del reporte.
      if (current.file_name || current.format === "XLSX") return downloadFile(current);
      if (current.report_id) return downloadByReportId(current.report_id);
      throw new ReportError(
        "La tarea procesada todavía no identifica un archivo ni un reporte.",
        "archivo_ausente",
      );
    },
  };
}
