import { z } from "zod";

const root = "https://api.mercadopago.com/v1/account/settlement_report";
const id = z.union([
  z.string().regex(/^(?!APP_USR-|TEST-)[A-Za-z0-9_-]{1,128}$/i),
  z.number().int().nonnegative().transform(String),
]);
const filename = z.string().regex(/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,240}\.csv$/i);
const task = z.object({
  id,
  status: z.enum(["pending", "in_progress", "done", "failed"]),
  download_url: z.string().nullish(),
  file_name: filename.nullish(),
});
const entry = z.object({
  id,
  status: z.enum(["available", "expired"]),
  // Los alias de otros reportes no deben bloquear la prueba de acceso.
  // Se valida el nombre del archivo seleccionado antes de cualquier descarga.
  file_name: z.string().nullish(),
});
const list = z.union([
  z.object({
    results: z.array(entry),
    paging: z.object({ total: z.number().int().nonnegative() }).partial().optional(),
  }),
  z.array(entry).transform((results) => ({ results, paging: undefined })),
]);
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
  type Query = "" | `/task/${string}` | `/search?${string}`;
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
      if (!response.ok) {
        await response.body?.cancel();
        const hints: Record<number, string> = {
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
  async function json(path: Query, body?: ReturnType<typeof period>): Promise<unknown> {
    const text = await request(body ? { kind: "generate", period: body } : { kind: "query", path });
    try {
      return JSON.parse(text);
    } catch {
      throw new ReportError("Respuesta JSON inválida.");
    }
  }
  async function status(taskId: string) {
    const safe = validate(id, taskId, "ID de tarea inválido.");
    if (safe === secret) throw new ReportError("ID de tarea inválido.");
    const result = validate(task, await json(`/task/${safe}`));
    if (result.id !== safe) throw new ReportError("La tarea devuelta no coincide.");
    return result;
  }
  async function listing(path: "" | `/search?${string}`) {
    const page = validate(list, await json(path));
    if (page.results.some((r) => r.id === secret)) throw new ReportError("ID de reporte inválido.");
    return page;
  }
  function searchPage(begin: string, end: string) {
    return listing(`/search?${new URLSearchParams(period(begin, end))}`);
  }

  function summarize(page: z.infer<typeof list>) {
    return {
      reportes: page.results.map(({ id, status }) => ({ id, status })),
      total: page.paging?.total,
    };
  }

  function availableFile(page: z.infer<typeof list>, reportId: string) {
    const matches = page.results.filter((r) => r.id === reportId && r.status === "available");
    const name = matches.length === 1 ? matches[0]?.file_name : undefined;
    if (!name)
      throw new ReportError("No hay archivo inequívoco para el ID en la página consultada.");
    return name;
  }
  return {
    async downloadEntry(reportId: string, begin: string, end: string) {
      const safe = validate(id, reportId, "ID de reporte inválido.");
      const name = availableFile(await searchPage(begin, end), safe);
      return request({ kind: "download", name });
    },
    async check() {
      await listing("");
      return { acceso: "listado autorizado" };
    },
    async list() {
      return summarize(await listing(""));
    },
    async search(begin: string, end: string) {
      return summarize(await searchPage(begin, end));
    },
    async requestReport(begin: string, end: string) {
      const { id, status } = validate(task, await json("", period(begin, end)));
      if (id === secret) throw new ReportError("ID de tarea inválido.");
      return { id, status };
    },
    async status(taskId: string) {
      const { id, status: state } = await status(taskId);
      return { id, status: state };
    },
    async download(taskId: string) {
      const current = await status(taskId);
      if (current.status !== "done")
        throw new ReportError(`Tarea sin reporte disponible: ${current.status}`);
      // Nunca reenviar credenciales a una URL provista en la respuesta.
      const prefix = `${root}/`;
      let name = current.file_name;
      if (!name && current.download_url?.startsWith(prefix)) {
        name = filename.safeParse(current.download_url.slice(prefix.length)).data;
      }
      name ??= availableFile(await listing(""), current.id);
      return request({ kind: "download", name });
    },
  };
}
