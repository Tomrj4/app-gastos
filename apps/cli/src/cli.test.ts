import { describe, expect, it, vi } from "vitest";
import { run } from "./cli.ts";

const base = "https://api.mercadopago.com/v1/account/settlement_report";
const dates = ["2026-01-01T00:00:00-03:00", "2026-01-02T00:00:00-03:00"];
const token = "ficticio";
const task = { id: "t1", status: "done" };
const file = () =>
  new Response("TYPE;AMOUNT\nTRANSFER;23,15", {
    headers: { "content-type": "text/csv; charset=utf-8" },
  });

describe("CLI con transporte simulado", () => {
  it("consulta, solicita una vez, comprueba el estado y procesa un archivo sin persistirlo", async () => {
    const fetcher = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ results: [] }))
      .mockResolvedValueOnce(Response.json({ ...task, status: "pending" }, { status: 202 }))
      .mockResolvedValueOnce(Response.json({ ...task, status: "in_progress" }))
      .mockResolvedValueOnce(Response.json({ ...task, download_url: `${base}/r.csv` }))
      .mockResolvedValueOnce(file());
    await run(["check"], token, fetcher);
    expect(await run(["request", ...dates], token, fetcher)).toEqual({
      id: "t1",
      status: "pending",
    });
    expect(await run(["status", "t1"], token, fetcher)).toEqual({
      id: "t1",
      status: "in_progress",
    });
    expect(await run(["analyze", "t1"], token, fetcher)).toMatchObject({ tipos: { TRANSFER: 1 } });
    expect(fetcher.mock.calls.map(([url, opts]) => [url, opts?.method])).toEqual([
      [base, "GET"],
      [base, "POST"],
      [`${base}/task/t1`, "GET"],
      [`${base}/task/t1`, "GET"],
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
      Response.json({
        paging: { total: 3 },
        results: [{ id: "a", status: "available", file_name: "privado.csv" }],
      }),
    );
    expect(await run(["search", ...dates], token, transport)).toEqual({
      reportes: [{ id: "a", status: "available" }],
      total: 3,
    });
    expect(transport.mock.calls[0]?.[0]).toBe(
      `${base}/search?begin_date=2026-01-01T03%3A00%3A00.000Z&end_date=2026-01-02T03%3A00%3A00.000Z`,
    );
  });
  it("ignora URLs ajenas y solo usa un archivo disponible con ID coincidente", async () => {
    const transport = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        Response.json({ ...task, download_url: "https://example.invalid/robar.csv" }),
      )
      .mockResolvedValueOnce(
        Response.json([
          { id: "t2", status: "available", file_name: "otro.csv" },
          { id: "t1", status: "available", file_name: "ok.csv" },
        ]),
      )
      .mockResolvedValueOnce(file());
    await run(["analyze", "t1"], token, transport);
    expect(transport.mock.calls.map(([url]) => url)).toEqual([
      `${base}/task/t1`,
      base,
      `${base}/ok.csv`,
    ]);
  });
  it.each([
    { ...task, status: "pending" },
    { ...task, status: "failed" },
    { ...task, id: "otro" },
    { ...task, file_name: "../archivo.csv" },
    { ...task, status: "desconocido" },
  ])("interrumpe ante tarea inválida o sin archivo %#", async (response) => {
    const transport = vi.fn<typeof fetch>().mockResolvedValue(Response.json(response));
    await expect(run(["analyze", "t1"], token, transport)).rejects.toThrow();
    expect(transport).toHaveBeenCalledTimes(1);
  });
  it("rechaza un archivo ambiguo", async () => {
    const item = { id: "t1", status: "available", file_name: "test.csv" };
    const transport = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json(task))
      .mockResolvedValueOnce(Response.json([item, item]));
    await expect(run(["analyze", "t1"], token, transport)).rejects.toThrow(/inequívoco/);
    expect(transport).toHaveBeenCalledTimes(2);
  });
  it.each([401, 403, 404, 429, 500])(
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
    await expect(run(["analyze", "t1"], token, transport)).rejects.toThrow(/Tipo/);
  });
  it("demo, ayuda y entradas rechazadas no acceden a red", async () => {
    const transport = vi.fn<typeof fetch>();
    expect(await run(["demo"], undefined, transport)).toMatchObject({ filas: 2 });
    await run([], undefined, transport);
    await expect(run(["check"], undefined, transport)).rejects.toThrow(/MP_ACCESS_TOKEN/);
    for (const args of [
      ["request", ...dates.toReversed()],
      ["request", "ayer", "hoy"],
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
    .mockResolvedValueOnce(
      Response.json({ results: [{ id: "r1", status: "available", file_name: "uno.csv" }] }),
    )
    .mockResolvedValueOnce(file());
  expect(await run(["entry", "r1", ...dates], token, transport)).toMatchObject({ filas: 1 });
  expect(transport.mock.calls[1]?.[0]).toBe(`${base}/uno.csv`);
});
it("limita bytes aunque el transporte omita Content-Length", async () => {
  const transport = vi
    .fn<typeof fetch>()
    .mockResolvedValue(new Response(" ".repeat(1024 * 1024 + 1)));
  await expect(run(["check"], token, transport)).rejects.toThrow(/demasiado grande/);
});
