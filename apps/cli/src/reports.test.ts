import { expect, it, vi } from "vitest";
import { run } from "./cli.ts";
import { diagnose } from "./diagnostic.ts";

const base = "https://api.mercadopago.com/v1/account/settlement_report";
const token = "ficticio";
const csv = { name: "informe.CSV", type: "text/csv", url: "https://example.invalid/otro.csv" };
const xlsx = { name: "segundo.xlsx", type: "XLSX", last_download_date: null };
// Variantes sintéticas de los metadatos, sin datos de cuentas.
const detail = {
  id: "detalle-2",
  status: "available",
  created_by: "dato-reservado",
  report: { id: "reporte-3", status: "processed", name: "privado", processing_mode: null },
  files: [xlsx, csv],
  event: null,
  notifiers: [{ data: "privado" }],
};
const entry = { id: "entrada-4", status: "available", file_name: csv.name, format: "CSV" };
const panel = {
  ...detail,
  report: { id: "interno-3", status: "" },
  files: [
    { type: "json", name: "auxiliar.json", url: "https://example.invalid/privado" },
    { ...csv, type: "csv" },
  ],
};
const processed = { ...entry, status: "processed" };
function search(results: readonly unknown[], offset = 0, total = results.length) {
  return Response.json({ results, paging: { total, offset, limit: 30 } });
}

it("inspecciona el detalle sin equiparar IDs aun si report.id coincide con la tarea", async () => {
  const transport = vi.fn<typeof fetch>().mockImplementation(async () =>
    Response.json({
      ...detail,
      report: { id: "tarea-1", status: "dato-reservado" },
    }),
  );
  expect(await diagnose(["status", "tarea-1"], token, transport)).toEqual({
    ok: true,
    comando: "status",
    contrato: "anidado",
    coincideId: false,
    estado: "available",
    estadoInterno: "desconocido",
    csv: "unico",
    hayXlsx: true,
  });
  expect(await diagnose(["analyze", "tarea-1"], token, transport)).toEqual({
    ok: false,
    comando: "analyze",
    error: "identidad_diferente",
  });
  expect(transport.mock.calls.map(([url]) => url)).toEqual(Array(2).fill(`${base}/task/tarea-1`));
});

it("distingue las variantes sin estado interno y reconoce el CSV junto al JSON", async () => {
  for (const [status, kind] of [
    [undefined, "ausente"],
    [null, "nulo"],
    ["", "vacio"],
    ["  ", "vacio"],
  ] as const) {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        ...panel,
        report: { ...panel.report, status },
      }),
    );
    expect(await diagnose(["status", "tarea-1"], token, transport)).toEqual({
      ok: true,
      comando: "status",
      contrato: "anidado",
      estado: "available",
      estadoInterno: null,
      sinEstadoInterno: kind,
      coincideId: false,
      csv: "unico",
      hayXlsx: false,
    });
  }
});

it("resuelve y descarga el CSV por nombre con selección explícita sin consultar por ID", async () => {
  const transport = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json(panel))
    .mockResolvedValueOnce(search([processed], 1))
    .mockResolvedValueOnce(Response.json(panel))
    .mockResolvedValueOnce(search([processed], 1))
    .mockResolvedValueOnce(
      new Response("TYPE;AMOUNT\nSETTLEMENT;-2.51", { headers: { "content-type": "text/csv" } }),
    );
  expect(await run(["resolve", "tarea-1"], token, transport)).toEqual({
    idReporte: processed.id,
    status: "processed",
    format: "CSV",
  });
  expect(await run(["analyze", "tarea-1", processed.id], token, transport)).toMatchObject({
    filas: 1,
  });
  const lookup = [`${base}/task/tarea-1`, `${base}/search?file_name=informe.CSV`];
  expect(transport.mock.calls.map(([url]) => url)).toEqual([
    ...lookup,
    ...lookup,
    `${base}/informe.CSV`,
  ]);
  transport.mockResolvedValueOnce(Response.json(panel)).mockResolvedValueOnce(search([processed]));
  expect(await diagnose(["resolve", "tarea-1"], token, transport)).toEqual({
    ok: true,
    comando: "resolve",
    estado: "processed",
  });
});

it("no descarga sin selección o si el ID devuelto por nombre cambia", async () => {
  const transport = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json(panel))
    .mockResolvedValueOnce(Response.json(panel))
    .mockResolvedValueOnce(search([{ ...processed, id: "otro-reporte" }]));
  for (const args of [
    ["analyze", "tarea-1"],
    ["analyze", "tarea-1", processed.id],
  ]) {
    expect(await diagnose(args, token, transport)).toEqual({
      comando: "analyze",
      ok: false,
      error: "identidad_diferente",
    });
  }
  expect(transport).toHaveBeenCalledTimes(3);
});

it("confirma el nombre exacto con search, omite XLSX y descarta la URL del CSV", async () => {
  const transport = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json(detail))
    .mockResolvedValueOnce(search([entry]))
    .mockResolvedValueOnce(
      new Response("TYPE;AMOUNT\nSETTLEMENT;-1.04", {
        headers: { "content-type": "application/csv" },
      }),
    );
  expect(await run(["analyze", detail.id], token, transport)).toMatchObject({ filas: 1 });
  expect(transport.mock.calls.map(([url]) => url)).toEqual([
    `${base}/task/detalle-2`,
    `${base}/search?file_name=informe.CSV`,
    `${base}/informe.CSV`,
  ]);
  for (const [, opts] of transport.mock.calls) {
    expect(opts).toMatchObject({
      method: "GET",
      redirect: "error",
      headers: { Authorization: "Bearer ficticio" },
    });
  }
});

it.each([
  [{ status: "processing" }, "no_disponible"],
  [{ report: { ...detail.report, status: "failed" } }, "no_disponible"],
  [{ files: null }, "archivo_ausente"],
  [{ files: [csv, { name: "otro.csv", type: "json" }] }, "archivo_no_admitido"],
  [{ files: [csv, { ...csv, name: "otro.csv" }] }, "archivo_ambiguo"],
  [{ files: [{ ...csv, type: "xlsx" }] }, "archivo_no_admitido"],
  [{ files: [csv, { name: "otro.csv", type: "no-confirmado" }] }, "archivo_no_admitido"],
  [{ files: [{ ...csv, name: csv.url }] }, "archivo_no_admitido"],
  [{ files: [{ ...csv, name: "../config.csv" }] }, "archivo_no_admitido"],
  [{ files: [{ ...csv, type: 42 }] }, "esquema_incompatible"],
  [{ status: "processed", file_name: "otro.csv", report: { id: [] } }, "esquema_incompatible"],
] as const)("detiene la resolución antes de buscar o descargar (%#)", async (change, error) => {
  const transport = vi
    .fn<typeof fetch>()
    .mockResolvedValue(Response.json({ ...detail, ...change }));
  expect(await diagnose(["analyze", detail.id], token, transport)).toEqual({
    ok: false,
    comando: "analyze",
    error,
  });
  expect(transport).toHaveBeenCalledTimes(1);
});

it("exige un único resultado disponible con el nombre y formato exactos", async () => {
  for (const page of [
    search([entry], 2),
    search([entry], 1, 2),
    search([entry, entry], 1, 1),
    search([{ ...entry, file_name: "informe.csv" }], 1),
    search([entry, { ...entry, id: "otra-entrada" }]),
    search([{ ...entry, status: "expired" }], 1),
    search([entry, { ...entry, id: "otra-entrada", file_name: "distinto.csv" }]),
    search([{ ...entry, format: null }]),
    search([{ ...entry, format: "XLSX" }], 1),
  ]) {
    const transport = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json(detail))
      .mockResolvedValueOnce(page);
    await expect(run(["analyze", detail.id], token, transport)).rejects.toThrow();
    expect(transport).toHaveBeenCalledTimes(2);
  }
});

it("diagnostica la ambigüedad de entry sin exponer la página ni descargar", async () => {
  for (const [results, offset, total, motivo] of [
    [[entry], 1, 1, "offset_no_inicial"],
    [[entry], 0, 2, "pagina_incompleta"],
    [[entry], 0, 0, "paginacion_inconsistente"],
    [[entry, entry], 0, 2, "coincidencias_multiples"],
    [[entry, { ...entry, id: "otro" }], 0, 2, "coincidencias_multiples"],
  ] as const) {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(search(results, offset, total));
    expect(await diagnose(["entry", entry.id], token, transport)).toEqual({
      comando: "entry",
      ok: false,
      error: "archivo_ambiguo",
      motivo,
    });
    expect(transport).toHaveBeenCalledTimes(1);
  }
});

it("conserva el listado procesado con report_id nulo y señala solo campos conocidos si cambia", async () => {
  const row = { id: "tarea-1", status: "processed", report_id: null, format: "CSV" };
  const transport = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json([row]))
    .mockResolvedValueOnce(Response.json([{ ...row, status: "valor-privado" }]));
  expect(await run(["list"], token, transport)).toEqual({ reportes: [row] });
  expect(await diagnose(["list"], token, transport)).toEqual({
    comando: "list",
    ok: false,
    error: "esquema_incompatible",
    campo: "status",
  });
});

it("consulta la programación sin modificar ni divulgar la configuración", async () => {
  const transport = vi.fn<typeof fetch>().mockImplementation(async () =>
    Response.json({
      scheduled: false,
      frequency: { type: "weekly", value: "monday" },
      file_name_prefix: "privado",
      sftp_info: { username: "privado" },
    }),
  );
  expect(await run(["schedule-info"], token, transport)).toEqual({
    programado: false,
    frecuencia: "weekly",
  });
  expect(await diagnose(["schedule-info"], token, transport)).toEqual({
    ok: true,
    comando: "schedule-info",
  });
  for (const [url, opts] of transport.mock.calls) {
    expect(url).toBe(`${base}/config`);
    expect(opts).toMatchObject({ method: "GET", redirect: "error" });
    expect(opts?.body).toBeUndefined();
  }
});
