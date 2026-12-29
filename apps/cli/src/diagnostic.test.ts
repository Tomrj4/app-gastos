import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { settlementCsv } from "../../../packages/parsers/src/settlement.fixture.ts";
import { syntheticPdf } from "../../../packages/parsers/src/statement.fixture.ts";
import { run } from "./cli.ts";
import { diagnose } from "./diagnostic.ts";

const base = "https://api.mercadopago.com/v1/account/settlement_report";
const dates = ["2026-01-01T03:00:00Z", "2026-01-08T03:00:00Z"];
const privateId = "4400";
const token = "clave_ficticia";
const record = { id: 4400, report_id: 91, status: "processed", file_name: "privado.csv" };

it("lista IDs solo en modo local", async () => {
  const transport = vi.fn<typeof fetch>().mockImplementation(async (url) =>
    url === `${base}/list`
      ? Response.json([record])
      : Response.json({
          results: [{ ...record, id: 91 }],
          paging: { total: 1, limit: 30, offset: 0 },
        }),
  );
  expect(await run(["list"], token, transport)).toEqual({
    reportes: [{ id: privateId, status: "processed", report_id: "91" }],
  });
  expect(transport.mock.calls[0]?.[0]).toBe(`${base}/list`);
  for (const args of [["check"], ["list"], ["search", ...dates]]) {
    expect(await diagnose(args, token, transport)).toEqual({ ok: true, comando: args[0] });
  }
  for (const [, opts] of transport.mock.calls)
    expect(opts).toMatchObject({ method: "GET", redirect: "error" });
});
it("comparte solo esquema y banderas, sin IDs, texto arbitrario, fechas, conteos, tipos ni importes", async () => {
  const transport = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      Response.json({ ...record, download_url: "https://example.invalid/privado" }),
    )
    .mockResolvedValueOnce(
      new Response(
        "TYPE;AMOUNT;SOURCE_ID;FECHA_PRIVADA;PERSONA\nREFUND;1234,56;99123;2026-01-07;Persona\nDatoPrivado;12,50;99124;2026-01-08;Otra",
      ),
    );
  expect(await diagnose(["analyze", privateId], token, transport)).toEqual({
    ok: true,
    comando: "analyze",
    csv: {
      columnas: ["TYPE", "AMOUNT", "SOURCE_ID"],
      columnasAdicionales: true,
      camposAusentes: ["fecha", "moneda", "medio", "contraparte"],
      hayTiposDesconocidos: true,
      revisarFormatoImporte: false,
    },
  });
});
it("no publica IDs de tarea, mensajes HTTP ni errores internos", async () => {
  const transport = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json(record))
    .mockResolvedValueOnce(new Response(token, { status: 403 }))
    .mockRejectedValueOnce(new Error(privateId));
  expect(await diagnose(["status", privateId], token, transport)).toEqual({
    comando: "status",
    ok: true,
    estado: "processed",
  });
  expect(await diagnose(["check"], token, transport)).toEqual({
    comando: "check",
    ok: false,
    http: 403,
  });
  expect(await diagnose(["list"], token, transport)).toEqual({
    comando: "list",
    ok: false,
    error: "consulta_no_completada",
  });
});
it("diagnose nunca solicita reportes ni ejecuta comandos arbitrarios", async () => {
  const transport = vi.fn<typeof fetch>();
  for (const command of [
    "request",
    "payments",
    "transfers",
    "orders",
    "schedule",
    "config",
    privateId,
  ]) {
    expect(await diagnose([command, ...dates], token, transport)).toEqual({
      ok: false,
      error: "solo_consultas",
    });
  }
  expect(transport).not.toHaveBeenCalled();
});
it.each(["payments", "orders", "transfers", "config", "schedule", "https://example.invalid"])(
  "sin comandos de escritura o destinos libres (%s)",
  async (command) => {
    const transport = vi.fn<typeof fetch>();
    await expect(run([command, ...dates], token, transport)).rejects.toThrow();
    expect(transport).not.toHaveBeenCalled();
  },
);
it.each([
  "../../payments",
  "%2e%2e%2fconfig",
  "test?secret=1",
  "t#frag",
  "//example.invalid",
  "a\\b",
])("impide inyectar rutas desde IDs %#", async (id) => {
  const transport = vi.fn<typeof fetch>();
  await expect(run(["analyze", id], token, transport)).rejects.toThrow();
  expect(transport).not.toHaveBeenCalled();
});
it("no envía el token a enlaces con parámetros y bloquea nombres de archivo no seguros", async () => {
  const transport = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(
      Response.json({ ...record, file_name: null, download_url: `${base}/r.csv?token=privado` }),
    )
    .mockResolvedValueOnce(
      Response.json({
        results: [{ ...record, id: 91, file_name: "../payments.csv" }],
        paging: { total: 1, limit: 30, offset: 0 },
      }),
    );
  await expect(run(["analyze", privateId], token, transport)).rejects.toThrow();
  expect(transport.mock.calls.map(([url]) => url)).toEqual([
    `${base}/task/${privateId}`,
    `${base}/search?id=91`,
  ]);
});

it("no bloquea el listado por un nombre de archivo ajeno con espacios", async () => {
  const transport = vi
    .fn<typeof fetch>()
    .mockResolvedValue(Response.json([{ ...record, file_name: "archivo anterior.csv" }]));
  expect(await run(["check"], token, transport)).toEqual({ acceso: "listado autorizado" });
});
it("no devuelve el secreto como ID ni siquiera en salida privada", async () => {
  const transport = vi
    .fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json([{ ...record, report_id: token }]))
    .mockResolvedValueOnce(Response.json({ id: token, status: "pending" }, { status: 202 }));
  await expect(run(["list"], token, transport)).rejects.toThrow("ID de reporte inválido");
  await expect(run(["request", ...dates], token, transport)).rejects.toThrow(
    "ID de tarea inválido",
  );
});

it("analiza el CSV personal sin red, rutas en el diagnóstico ni recuentos compartidos", async () => {
  const dir = await mkdtemp(join(tmpdir(), "gastos-"));
  const path = join(dir, "archivo privado.csv");
  const transport = vi.fn<typeof fetch>();
  try {
    await writeFile(path, settlementCsv);
    expect(await run(["local", path], undefined, transport)).toMatchObject({
      filas: 3,
      signos: { positivo: 2, negativo: 1 },
    });
    expect(await diagnose(["local", path], undefined, transport)).toEqual({
      comando: "local",
      ok: true,
      csv: {
        columnas: settlementCsv.split("\r\n")[0]?.split(";"),
        columnasAdicionales: false,
        camposAusentes: ["moneda", "contraparte"],
        hayTiposDesconocidos: false,
        revisarFormatoImporte: false,
        revisarFormatoFecha: false,
      },
    });
    await writeFile(path, new Uint8Array(8 * 1024 * 1024 + 1));
    await expect(run(["local", path], undefined, transport)).rejects.toThrow(/8 MiB/);
    for (const input of ["https://example.invalid/data.csv", "//example.invalid/dato.csv", path]) {
      expect(await diagnose(["local", input], undefined, transport)).toEqual({
        comando: "local",
        ok: false,
        error: "csv_incompatible",
      });
    }
    expect(transport).not.toHaveBeenCalled();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

it("procesa un PDF de dos páginas sin token ni red y limita las dos salidas", async () => {
  const dir = await mkdtemp(join(tmpdir(), "gastos-"));
  const path = join(dir, "documento privado.PDF");
  const transport = vi.fn<typeof fetch>();
  const diagnostic = () => diagnose(["statement", path], undefined, transport);
  try {
    const pdf = syntheticPdf();
    await writeFile(path, pdf);
    expect(await run(["statement", path], undefined, transport)).toEqual({
      entidad: "Mercado Pago",
      moneda: "ARS",
      desde: "2040-02-01",
      hasta: "2040-02-29",
      movimientos: 4,
      conciliado: true,
    });
    expect(await diagnostic()).toEqual({ comando: "statement", ok: true, conciliado: true });
    await writeFile(path, pdf.toString("latin1").replace("6.045,10", "6.045,11"), "latin1");
    expect(await diagnostic()).toEqual({
      comando: "statement",
      ok: false,
      error: "saldo_inconsistente",
    });
    await writeFile(path, "%PDF-1.4 documento dañado");
    expect(await diagnostic()).toEqual({ comando: "statement", ok: false, error: "pdf_ilegible" });
    expect(transport).not.toHaveBeenCalled();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 20000);
