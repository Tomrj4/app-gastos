import { expect, it, vi } from "vitest";
import { run } from "./cli.ts";
import { diagnose } from "./diagnostic.ts";

const base = "https://api.mercadopago.com/v1/account/settlement_report";
const dates = ["2026-01-01T03:00:00Z", "2026-01-08T03:00:00Z"];
const privateId = "tarea_privada";
const token = "clave_ficticia";
const record = { id: privateId, status: "available", file_name: "privado.csv" };

it("lista IDs solo en modo local", async () => {
  const transport = vi
    .fn<typeof fetch>()
    .mockImplementation(async () => Response.json({ results: [record] }));
  expect(await run(["list"], token, transport)).toEqual({
    reportes: [{ id: privateId, status: "available" }],
  });
  expect(transport.mock.calls[0]?.[0]).toBe(base);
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
      Response.json({ ...record, status: "done", download_url: "https://example.invalid/privado" }),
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
    .mockResolvedValueOnce(Response.json({ ...record, status: "pending" }))
    .mockResolvedValueOnce(new Response(token, { status: 403 }))
    .mockRejectedValueOnce(new Error(privateId));
  expect(await diagnose(["status", privateId], token, transport)).toEqual({
    comando: "status",
    ok: true,
    estado: "pending",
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
      Response.json({ id: privateId, status: "done", download_url: `${base}/r.csv?token=privado` }),
    )
    .mockResolvedValueOnce(Response.json([{ ...record, file_name: "../payments.csv" }]));
  await expect(run(["analyze", privateId], token, transport)).rejects.toThrow();
  expect(transport.mock.calls.map(([url]) => url)).toEqual([`${base}/task/${privateId}`, base]);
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
    .mockResolvedValueOnce(Response.json([{ ...record, id: token }]))
    .mockResolvedValueOnce(Response.json({ id: token, status: "pending" }));
  await expect(run(["list"], token, transport)).rejects.toThrow("ID de reporte inválido");
  await expect(run(["request", ...dates], token, transport)).rejects.toThrow(
    "ID de tarea inválido",
  );
});
