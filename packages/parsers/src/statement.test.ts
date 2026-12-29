import { expect, it } from "vitest";
import { pages, pdfPages, syntheticPdf } from "./statement.fixture.ts";
import { parseStatement, parseStatementPdf } from "./statement.ts";

it("lee encabezados en tres líneas, concilia totales reordenados y asigna cada descripción a su fila", async () => {
  const result = await parseStatementPdf(syntheticPdf());
  expect(result).toMatchObject({
    entity: "Mercado Pago",
    currency: "ARS",
    period: { start: "2040-02-01", end: "2040-02-29" },
    opening: 104510n,
    inflows: 500423n,
    outflows: -520007n,
    closing: 84926n,
  });
  expect(result.movements).toEqual([
    {
      page: 1,
      row: 1,
      date: "2040-02-03",
      description: "Fondeo\nIngreso de dinero\nCuenta de prueba",
      reference: "0009007199254740993007",
      amount: 500000n,
      balance: 604510n,
    },
    {
      page: 1,
      row: 2,
      date: "2040-02-03",
      description: "Transferencia enviada\nDestinatario Ficticio",
      reference: "0009007199254740993007",
      amount: -500000n,
      balance: 104510n,
    },
    {
      page: 2,
      row: 1,
      date: "2040-02-14",
      description: "Rendimientos",
      reference: "011",
      amount: 423n,
      balance: 104933n,
    },
    {
      page: 2,
      row: 2,
      date: "2040-02-29",
      description: "Pago con QR",
      reference: "012",
      amount: -20007n,
      balance: 84926n,
    },
  ]);
});

it.each([
  ["fuera de la columna", "\t\tDestinatario Ficticio"],
  ["sin centrar", "\n\tDestinatario Ficticio"],
])("rechaza una descripción %s aunque los importes concilien", async (_, misplaced) => {
  const changed = pdfPages.map((page) => page.replace("\tDestinatario Ficticio", misplaced));
  await expect(parseStatementPdf(syntheticPdf(changed))).rejects.toMatchObject({
    code: "fila_invalida",
  });
});

it("lee fechas escritas y totales por renglón sin redondear una centésima", () => {
  const page = [
    "Mercado Pago RESUMEN DE CUENTA EN PESOS",
    "Del 1 al 30 de abril de 2040",
    "Saldo inicial: $ 90.071.992.547.409,93",
    "Entradas: $ 0,00",
    "Salidas: $ 0,01",
    "Saldo final: $ 90.071.992.547.409,92",
    "Fecha Descripción ID de la operación Valor Saldo",
    "01-04-2040 Débito por deuda",
    "Créditos de Mercado Pago 042 -0,01 90.071.992.547.409,92",
  ].join("\n");
  expect(parseStatement([page]).movements[0]).toMatchObject({
    description: "Débito por deuda\nCréditos de Mercado Pago",
    amount: -1n,
    balance: 9007199254740992n,
  });
});

it.each([
  ["6.045,10", "6.045,11", "saldo_inconsistente"],
  ["5.004,23", "5.004,24", "entradas_inconsistentes"],
  ["5.200,07", "5.200,06", "salidas_inconsistentes"],
  ["849,26", "849,25", "saldo_final_inconsistente"],
  ["03-02-2040", "30-02-2040", "fecha_invalida"],
  ["03-02-2040", "31-01-2040", "fecha_invalida"],
  ["29-02-2040", "31-02-2040", "periodo_invalido"],
  ["5.000,00", "50.00,00", "fila_invalida"],
  ["0009007199254740993007", "abc", "fila_invalida"],
  ["EN PESOS", "EN DÓLARES", "formato_incompatible"],
  ["Página 1 de 2", "Página 1 de 3", "formato_incompatible"],
])("bloquea un resumen alterado (%s → %s)", (from, to, code) => {
  const changed = pages.join("\f").replace(from, to).split("\f");
  expect(() => parseStatement(changed)).toThrow(expect.objectContaining({ code }));
});
