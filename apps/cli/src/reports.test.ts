import { expect, it, vi } from "vitest";
import { run } from "./cli.ts";
import { diagnose } from "./diagnostic.ts";

const base = "https://api.mercadopago.com/v1/account/settlement_report";
const token = "ficticio";
const csv = { name: "informe.CSV", type: "text/csv", url: "https://example.invalid/otro.csv" };
const xlsx = { name: "segundo.xlsx", type: "XLSX", last_download_date: null };
// Formatos y estado interno sintéticos. No se conocen los valores reales.
const detail = {
  id: "detalle-2",
  status: "available",
  created_by: "dato-reservado",
  report: { id: "reporte-3", status: "processed", name: "privado", processing_mode: null },
  files: [xlsx, csv],
  event: null,
  notifiers: [{ data: "privado" }],
};
const entry = { id: "entrada-4", status: "available", file_name: csv.name };
function search(results: unknown[]) {
  return Response.json({ results, paging: { total: results.length, offset: 0, limit: 30 } });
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

it("no descarga si la búsqueda devuelve otro nombre, varios candidatos o un archivo vencido", async () => {
  for (const entries of [
    [{ ...entry, file_name: "informe.csv" }],
    [entry, { ...entry, id: "otra-entrada" }],
    [{ ...entry, status: "expired" }],
  ]) {
    const transport = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json(detail))
      .mockResolvedValueOnce(search(entries));
    await expect(run(["analyze", detail.id], token, transport)).rejects.toThrow();
    expect(transport).toHaveBeenCalledTimes(2);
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
