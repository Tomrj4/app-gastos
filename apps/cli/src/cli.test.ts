import { describe, expect, it, vi } from "vitest";
import { run } from "./cli.ts";

const base = "https://api.mercadopago.com/v1/account/settlement_report";
const dates = ["2026-01-01T00:00:00-03:00", "2026-01-02T00:00:00-03:00"];
const token = "ficticio";
const task = { id: 2222, status: "processed", report_id: 71, format: "CSV" };
const page = (results: unknown[], paging = { total: results.length, limit: 30, offset: 0 }) =>
  Response.json({ results, paging });
const file = () =>
  new Response("TYPE;AMOUNT\nTRANSFER;23,15", {
    headers: { "content-type": "text/csv; charset=utf-8" },
  });

describe("CLI con transporte simulado", () => {
  it("consulta, solicita una vez, comprueba el estado y procesa un archivo sin persistirlo", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json([]))
      .mockResolvedValueOnce(Response.json({ ...task, status: "pending" }, { status: 202 }))
      .mockResolvedValueOnce(
        Response.json({ ...task, status: "processing", report_id: null, file_name: null }),
      )
      .mockResolvedValueOnce(Response.json({ ...task, file_name: "r.csv" }))
      .mockResolvedValueOnce(file());
    await run(["check"], token, fetcher);
    expect(await run(["request", ...dates], token, fetcher)).toEqual({
      id: "2222",
      status: "pending",
      report_id: "71",
      format: "CSV",
    });
    expect(await run(["status", "2222"], token, fetcher)).toEqual({
      id: "2222",
      status: "processing",
      report_id: null,
      format: "CSV",
    });
    expect(await run(["analyze", "2222"], token, fetcher)).toMatchObject({
      tipos: { TRANSFER: 1 },
    });
    expect(fetcher.mock.calls.map(([url, opts]) => [url, opts?.method])).toEqual([
      [`${base}/list`, "GET"],
      [base, "POST"],
      [`${base}/task/2222`, "GET"],
      [`${base}/task/2222`, "GET"],
      [`${base}/r.csv`, "GET"],
    ]);
    for (const [, opts] of fetcher.mock.calls) {
      expect(opts).toMatchObject({
        headers: { Authorization: "Bearer ficticio" },
        redirect: "error",
      });
    }
    expect(fetcher.mock.calls[1]?.[1]?.body).toBe(
      JSON.stringify({
        begin_date: "2026-01-01T03:00:00.000Z",
        end_date: "2026-01-02T03:00:00.000Z",
      }),
    );
  });
  it("busca sin imprimir nombres de archivos y muestra el total de paginación", async () => {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(
      page([{ id: 71, status: "processed", file_name: "privado.csv", format: "CSV" }], {
        total: 3,
        limit: 2,
        offset: 2,
      }),
    );
    expect(await run(["search", ...dates, "2", "2"], token, transport)).toEqual({
      reportes: [{ id: "71", status: "processed", format: "CSV" }],
      total: 3,
      paging: { total: 3, limit: 2, offset: 2 },
    });
    expect(transport.mock.calls[0]?.[0]).toBe(
      `${base}/search?begin_date=2026-01-01T03%3A00%3A00.000Z&end_date=2026-01-02T03%3A00%3A00.000Z&offset=2&limit=2`,
    );
  });
  it("ignora URLs ajenas y solo usa un archivo disponible con ID coincidente", async () => {
    const transport = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json({ ...task, download_url: "https://example.invalid/robar.csv" }),
      )
      .mockResolvedValueOnce(
        page([
          { id: 2222, status: "processed", file_name: "otro.csv" },
          { id: 71, status: "processed", file_name: "ok.csv" },
        ]),
      )
      .mockResolvedValueOnce(file());
    await run(["analyze", "2222"], token, transport);
    expect(transport.mock.calls.map(([url]) => url)).toEqual([
      `${base}/task/2222`,
      `${base}/search?id=71`,
      `${base}/ok.csv`,
    ]);
  });
  it.each([
    { ...task, status: "pending", file_name: null },
    { ...task, status: "processing", file_name: null },
    { ...task, status: "deleted" },
    { ...task, status: "failed" },
    { ...task, id: "otro" },
    { ...task, file_name: "../archivo.csv" },
    { ...task, status: "desconocido" },
  ])("interrumpe ante tarea inválida o sin archivo %#", async (response) => {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(Response.json(response));
    await expect(run(["analyze", "2222"], token, transport)).rejects.toThrow();
    expect(transport).toHaveBeenCalledTimes(1);
  });
  it("rechaza un archivo ambiguo", async () => {
    const item = { id: 71, status: "processed", file_name: "test.csv" };
    const transport = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json(task))
      .mockResolvedValueOnce(page([item, item]));
    await expect(run(["analyze", "2222"], token, transport)).rejects.toThrow(/inequívoco/);
    expect(transport).toHaveBeenCalledTimes(2);
  });
  it.each([200, 203, 400, 401, 403, 404, 429, 500])(
    "informa HTTP %i sin repetir el POST ni exponer detalles",
    async (status) => {
      const transport = vi
        .fn<typeof fetch>()
        .mockResolvedValue(new Response("privado", { status }));
      await expect(run(["request", ...dates], token, transport)).rejects.toThrow(
        new RegExp(`^HTTP ${status}(?!.*privado)`),
      );
      expect(transport).toHaveBeenCalledTimes(1);
    },
  );
  it("descarta diagnósticos sensibles y JSON fuera del contrato", async () => {
    const transport = vi
      .fn<typeof fetch>()
      .mockRejectedValueOnce(new Error("privado"))
      .mockResolvedValueOnce(new Response("privado"))
      .mockResolvedValueOnce(Response.json({ data: "privado" }));
    for (const pattern of [/^Error de red/, /^Respuesta JSON/, /^Respuesta incompatible/]) {
      await expect(run(["check"], token, transport)).rejects.toThrow(pattern);
    }
  });
  it("no interpreta HTML como CSV", async () => {
    const transport = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ ...task, file_name: "a.csv" }))
      .mockResolvedValueOnce(new Response("<html>", { headers: { "content-type": "text/html" } }));
    await expect(run(["analyze", "2222"], token, transport)).rejects.toThrow(/Tipo/);
  });
  it("demo, ayuda y entradas rechazadas no acceden a red", async () => {
    const transport = vi.fn<typeof fetch>();
    expect(await run(["demo"], undefined, transport)).toMatchObject({ filas: 2 });
    await run([], undefined, transport);
    await expect(run(["check"], undefined, transport)).rejects.toThrow(/MP_ACCESS_TOKEN/);
    for (const args of [
      ["request", ...dates.toReversed()],
      ["request", "ayer", "hoy"],
      ["search", ...dates, "10001", "30"],
      ["search", ...dates, "0", "501"],
      ["search", ...dates, "0", "1e2"],
      ["entry", "72&access_token=privado"],
      ["status", "../config"],
      ["schedule"],
      ["check", "extra"],
    ]) {
      await expect(run(args, token, transport)).rejects.toThrow();
    }
    expect(transport).not.toHaveBeenCalled();
  });
});

it("recupera una entrada disponible por ID de reporte sin confundirlo con una tarea", async () => {
  const transport = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(page([{ id: 81, status: "processed", file_name: "uno.csv" }]))
    .mockResolvedValueOnce(file());
  expect(await run(["entry", "81", ...dates], token, transport)).toMatchObject({ filas: 1 });
  expect(transport.mock.calls[1]?.[0]).toBe(`${base}/uno.csv`);
});
it("limita bytes aunque el transporte omita Content-Length", async () => {
  const transport = vi
    .fn<typeof fetch>()
    .mockResolvedValue(new Response(" ".repeat(1024 * 1024 + 1)));
  await expect(run(["check"], token, transport)).rejects.toThrow(/demasiado grande/);
});

it("verifica un listado vacío en la ruta confirmada", async () => {
  const transport = vi.fn<typeof fetch>().mockImplementation(async () => Response.json([]));
  expect(await run(["check"], token, transport)).toEqual({ acceso: "listado autorizado" });
  expect(await run(["list"], token, transport)).toEqual({ reportes: [] });
  expect(transport.mock.calls.map(([url, opts]) => [url, opts?.method])).toEqual([
    [`${base}/list`, "GET"],
    [`${base}/list`, "GET"],
  ]);
});

it("acepta el listado de la guía sin estado y el listado de tareas sin archivo", async () => {
  const transport = vi.fn<typeof fetch>().mockResolvedValue(
    Response.json([
      { id: 4101, created_from: "manual", file_name: "reporte.csv" },
      { id: 4102, user_id: 93, account_id: 92, report_id: 17, status: "processed", format: "XLSX" },
    ]),
  );
  expect(await run(["list"], token, transport)).toEqual({
    reportes: [
      { id: "4101" },
      { id: "4102", report_id: "17", status: "processed", format: "XLSX" },
    ],
  });
});

it.each([{}, { results: [] }, [{ id: 4.2 }], [{ id: Number.MAX_SAFE_INTEGER + 1 }]])(
  "rechaza listados fuera del contrato %#",
  async (body) => {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(Response.json(body));
    await expect(run(["check"], token, transport)).rejects.toThrow(/Respuesta incompatible/);
  },
);

it.each(["pending", "processing", "processed", "failed", "deleted"])(
  "consulta el estado regional %s aunque no haya nombre",
  async (status) => {
    const transport = vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json({ id: 4321, status, report_id: null, file_name: null }));
    expect(await run(["status", "4321"], token, transport)).toEqual({
      id: "4321",
      status,
      report_id: null,
    });
  },
);

it("detiene una tarea procesada sin archivo ni ID de reporte", async () => {
  const transport = vi
    .fn<typeof fetch>()
    .mockResolvedValue(
      Response.json({ id: 2222, status: "processed", file_name: null, report_id: null }),
    );
  await expect(run(["analyze", "2222"], token, transport)).rejects.toThrow(/no identifica/);
  expect(transport).toHaveBeenCalledTimes(1);
});

it("detiene un reporte identificado que aún no tiene nombre", async () => {
  const transport = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json(task))
    .mockResolvedValueOnce(page([{ id: 71, status: "processed", file_name: null }]));
  await expect(run(["analyze", "2222"], token, transport)).rejects.toThrow(/no tiene nombre/);
  expect(transport).toHaveBeenCalledTimes(2);
});

it("descarga por ID aunque el reporte no haya aparecido en la primera página", async () => {
  const transport = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      page([{ id: 71, status: "processed", file_name: "ok.CSV", format: "CSV" }]),
    )
    .mockResolvedValueOnce(file());
  expect(await run(["entry", "71"], token, transport)).toMatchObject({ filas: 1 });
  expect(transport.mock.calls.map(([url]) => url)).toEqual([
    `${base}/search?id=71`,
    `${base}/ok.CSV`,
  ]);
});

it.each([
  { file_name: "test.xlsx" },
  { file_name: "test.csv", format: "XLSX" },
  { file_name: null, format: "XLSX" },
])("identifica XLSX sin descargarlo %#", async (metadata) => {
  const transport = vi
    .fn<typeof fetch>()
    .mockResolvedValue(Response.json({ ...task, ...metadata }));
  await expect(run(["analyze", "2222"], token, transport)).rejects.toThrow(/XLSX/);
  expect(transport).toHaveBeenCalledTimes(1);
});

it("rechaza un XLSX etiquetado como binario en una ruta CSV", async () => {
  const transport = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ ...task, file_name: "test.csv" }))
    .mockResolvedValueOnce(
      new Response(Uint8Array.of(0x50, 0x4b, 3, 4, 0, 0), {
        headers: { "content-type": "application/octet-stream" },
      }),
    );
  await expect(run(["analyze", "2222"], token, transport)).rejects.toThrow(/binario/);
});

it("rechaza respuestas de búsqueda que imitan el formato de listado", async () => {
  const transport = vi.fn<typeof fetch>().mockResolvedValue(Response.json([]));
  await expect(run(["search", ...dates], token, transport)).rejects.toThrow(
    /Respuesta incompatible/,
  );
});
